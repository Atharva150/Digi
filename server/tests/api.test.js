import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

let server;
let baseUrl;

const suffix = Date.now();
const userAEmail = `usera.${suffix}@example.com`;
const userBEmail = `userb.${suffix}@example.com`;
const verifierEmail = `verifier.${suffix}@example.com`;
const adminEmail = `admin.${suffix}@example.com`;

let userAToken = '';
let userBToken = '';
let verifierToken = '';
let adminToken = '';

let userBId = '';
let verifierId = '';
let verificationDemoToken = '';
let uploadedDocId = '';
let shareToken = '';
let shareId = '';
let verifierGrantId = '';
let submittedReportId = '';

before(async () => {
  const passwordHash = await bcrypt.hash('StrongPassword1', 10);

  const [verifier, admin] = await Promise.all([
    prisma.user.create({
      data: {
        fullName: 'Test Verifier',
        email: verifierEmail,
        passwordHash,
        role: 'VERIFIER',
        isActive: true,
        emailVerified: true
      }
    }),
    prisma.user.create({
      data: {
        fullName: 'Test Admin',
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
        emailVerified: true
      }
    })
  ]);

  verifierId = verifier.id;

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  // Log in Verifier & Admin
  const verLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: verifierEmail, password: 'StrongPassword1' })
  });
  verifierToken = (await verLogin.json()).token;

  const admLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminEmail, password: 'StrongPassword1' })
  });
  adminToken = (await admLogin.json()).token;
});

after(async () => {
  await prisma.user.deleteMany({
    where: {
      email: { in: [userAEmail, userBEmail, verifierEmail, adminEmail] }
    }
  });
  await prisma.$disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('1. Health check & Helmet security headers', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('2. Registration enforces Zod rules and assigns USER role (ignores privilege escalation)', async () => {
  const badRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'A', email: 'bad', password: 'weak' })
  });
  assert.equal(badRes.status, 400);

  const okResA = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'User A',
      email: userAEmail,
      password: 'StrongPassword1',
      role: 'ADMIN' // attempted self-escalation must be ignored
    })
  });
  assert.equal(okResA.status, 201);
  const dataA = await okResA.json();
  assert.equal(dataA.user.role, 'USER');
  assert.equal(dataA.user.passwordHash, undefined);
  userAToken = dataA.token;
  verificationDemoToken = dataA.verificationDemoToken;

  const okResB = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'User B',
      email: userBEmail,
      password: 'StrongPassword1'
    })
  });
  assert.equal(okResB.status, 201);
  const dataB = await okResB.json();
  userBToken = dataB.token;
  userBId = dataB.user.id;
});

test('3. Optional email verification works', async () => {
  const res = await fetch(`${baseUrl}/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: verificationDemoToken })
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).user.emailVerified, true);
});

test('4. Spoofed file upload rejected; Role permission checks block Verifier/Admin from User upload', async () => {
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

  // VERIFIER cannot upload documents (403)
  const verForm = new FormData();
  verForm.append('title', 'Unauthorized Upload');
  verForm.append('category', 'IDENTITY');
  verForm.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'doc.pdf');
  const verUp = await fetch(`${baseUrl}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${verifierToken}` },
    body: verForm
  });
  assert.equal(verUp.status, 403);

  // ADMIN cannot upload documents (403)
  const admForm = new FormData();
  admForm.append('title', 'Admin Upload');
  admForm.append('category', 'IDENTITY');
  admForm.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'doc.pdf');
  const admUp = await fetch(`${baseUrl}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: admForm
  });
  assert.equal(admUp.status, 403);

  // Spoofed PDF magic bytes rejected (400)
  const fakeForm = new FormData();
  fakeForm.append('title', 'Spoofed');
  fakeForm.append('category', 'IDENTITY');
  fakeForm.append('file', new Blob(['<html>bad</html>'], { type: 'application/pdf' }), 'bad.pdf');
  const spoofRes = await fetch(`${baseUrl}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userAToken}` },
    body: fakeForm
  });
  assert.equal(spoofRes.status, 400);
});

test('5. User A uploads, reads, downloads, and User B / unshared Verifier / Admin are isolated', async () => {
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
  const form = new FormData();
  form.append('title', 'User A Driving Licence');
  form.append('category', 'DRIVING_LICENCE');
  form.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'dl-usera.pdf');

  const uploadRes = await fetch(`${baseUrl}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userAToken}` },
    body: form
  });
  assert.equal(uploadRes.status, 201);
  uploadedDocId = (await uploadRes.json()).document.id;

  // User B cannot view, download, or delete User A's document
  const userBRead = await fetch(`${baseUrl}/documents/${uploadedDocId}/view`, {
    headers: { Authorization: `Bearer ${userBToken}` }
  });
  assert.equal(userBRead.status, 404);

  const userBDel = await fetch(`${baseUrl}/documents/${uploadedDocId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userBToken}` }
  });
  assert.equal(userBDel.status, 404);

  // Unshared Verifier cannot read or verify User A's document (403)
  const verRead = await fetch(`${baseUrl}/documents/${uploadedDocId}/view`, {
    headers: { Authorization: `Bearer ${verifierToken}` }
  });
  assert.equal(verRead.status, 403);

  const verVerify = await fetch(`${baseUrl}/documents/${uploadedDocId}/verification`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${verifierToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'VERIFIED' })
  });
  assert.equal(verVerify.status, 403);

  // User A cannot self-verify directly (403 - requires VERIFIER role)
  const selfVerify = await fetch(`${baseUrl}/documents/${uploadedDocId}/verification`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${userAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'VERIFIED' })
  });
  assert.equal(selfVerify.status, 403);

  // Admin cannot stream private document bytes (403)
  const adminRead = await fetch(`${baseUrl}/documents/${uploadedDocId}/view`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(adminRead.status, 403);
});

test('6. User A explicitly shares with Verifier -> Verifier reads & verifies -> User A revokes', async () => {
  const grantRes = await fetch(`${baseUrl}/verifier/grants`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      documentId: uploadedDocId,
      verifierEmail,
      canVerify: true,
      note: 'Verify my DL'
    })
  });
  assert.equal(grantRes.status, 201);
  verifierGrantId = (await grantRes.json()).grant.id;

  // Verifier lists assigned docs & reads file
  const listRes = await fetch(`${baseUrl}/verifier/documents`, {
    headers: { Authorization: `Bearer ${verifierToken}` }
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.equal(listData.assignedDocuments.length, 1);

  const verView = await fetch(`${baseUrl}/documents/${uploadedDocId}/view`, {
    headers: { Authorization: `Bearer ${verifierToken}` }
  });
  assert.equal(verView.status, 200);

  // Verifier performs authorized verification
  const verifyRes = await fetch(`${baseUrl}/documents/${uploadedDocId}/verification`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${verifierToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'VERIFIED', note: 'Verified by authorized verifier' })
  });
  assert.equal(verifyRes.status, 200);
  assert.equal((await verifyRes.json()).document.verificationStatus, 'VERIFIED');

  // User A sees verification history
  const histRes = await fetch(`${baseUrl}/documents/${uploadedDocId}/verification-history`, {
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  assert.equal(histRes.status, 200);
  assert.equal((await histRes.json()).history.length, 2);

  // User A revokes Verifier access -> Verifier loses access immediately
  const revGrantRes = await fetch(`${baseUrl}/verifier/grants/${verifierGrantId}/revoke`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  assert.equal(revGrantRes.status, 200);

  const afterRevokeView = await fetch(`${baseUrl}/documents/${uploadedDocId}/view`, {
    headers: { Authorization: `Bearer ${verifierToken}` }
  });
  assert.equal(afterRevokeView.status, 403);
});

test('7. Temporary public share link & Admin account/report/system-record operations', async () => {
  // User A creates temporary public share link
  const shareRes = await fetch(`${baseUrl}/shares`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      documentId: uploadedDocId,
      expiresInMinutes: 60,
      label: 'Temp share'
    })
  });
  assert.equal(shareRes.status, 201);
  const shareData = await shareRes.json();
  shareToken = shareData.shareLink.token;
  shareId = shareData.shareLink.id;

  // User A submits a report
  const repRes = await fetch(`${baseUrl}/reports`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      documentId: uploadedDocId,
      reason: 'Check shared link security'
    })
  });
  assert.equal(repRes.status, 201);
  submittedReportId = (await repRes.json()).report.id;

  // Non-admin (User A & Verifier) blocked from Admin endpoints (403)
  const userAdm = await fetch(`${baseUrl}/admin/users`, {
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  assert.equal(userAdm.status, 403);

  const verAdm = await fetch(`${baseUrl}/admin/reports`, {
    headers: { Authorization: `Bearer ${verifierToken}` }
  });
  assert.equal(verAdm.status, 403);

  // Admin manages User B (suspend -> blocked -> reactivate), investigates report, revokes share link
  const suspendRes = await fetch(`${baseUrl}/admin/users/${userBId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ isActive: false })
  });
  assert.equal(suspendRes.status, 200);

  const suspendedCall = await fetch(`${baseUrl}/documents`, {
    headers: { Authorization: `Bearer ${userBToken}` }
  });
  assert.equal(suspendedCall.status, 403);

  const reactivateRes = await fetch(`${baseUrl}/admin/users/${userBId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ isActive: true })
  });
  assert.equal(reactivateRes.status, 200);

  const invRes = await fetch(`${baseUrl}/admin/reports/${submittedReportId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'RESOLVED', resolutionNote: 'Verified audit trail' })
  });
  assert.equal(invRes.status, 200);
  assert.equal((await invRes.json()).report.status, 'RESOLVED');

  const admRevokeShare = await fetch(`${baseUrl}/admin/records/shares/${shareId}/revoke`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(admRevokeShare.status, 200);

  const publicAfterRevoke = await fetch(`${baseUrl}/shares/public/${shareToken}`);
  assert.equal(publicAfterRevoke.status, 410);
});

test('8. User A deletes own document & Logout revokes JWT server-side', async () => {
  const delRes = await fetch(`${baseUrl}/documents/${uploadedDocId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  assert.equal(delRes.status, 200);

  const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${userAToken}` }
  });
  assert.equal(afterLogoutRes.status, 401);
});
