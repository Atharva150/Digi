import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function buildSimplePdfBuffer(lines) {
  const escaped = lines.map((line) =>
    line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );

  let y = 740;
  const textOps = escaped
    .map((line, idx) => {
      const fontSize = idx === 0 ? 18 : idx === 1 ? 12 : 11;
      const op = `BT /F1 ${fontSize} Tf 50 ${y} Td (${line}) Tj ET`;
      y -= idx === 0 ? 30 : 22;
      return op;
    })
    .join('\n');

  const streamContent = `${textOps}\n`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildSamplePngBuffer(width = 320, height = 200) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 3;
      const isBorder = x < 8 || x >= width - 8 || y < 8 || y >= height - 8;
      const isHeader = y >= 8 && y < 48;
      if (isBorder || isHeader) {
        raw[px] = 29;
        raw[px + 1] = 78;
        raw[px + 2] = 216;
      } else {
        raw[px] = 248;
        raw[px + 1] = 250;
        raw[px + 2] = 252;
      }
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

async function main() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const demoEmail = 'demo@digilocker.local';
  const passwordHash = await bcrypt.hash('DemoUser@123', 12);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: { role: 'USER', isActive: true },
    create: {
      fullName: 'Aarav Sharma (User A)',
      email: demoEmail,
      phone: '+91 98765 43210',
      role: 'USER',
      isActive: true,
      passwordHash,
      emailVerified: true
    }
  });

  const userB = await prisma.user.upsert({
    where: { email: 'userb@digilocker.local' },
    update: { role: 'USER', isActive: true },
    create: {
      fullName: 'Priya Nair (User B)',
      email: 'userb@digilocker.local',
      phone: '+91 98765 11223',
      role: 'USER',
      isActive: true,
      passwordHash,
      emailVerified: true
    }
  });

  const verifier = await prisma.user.upsert({
    where: { email: 'verifier@digilocker.local' },
    update: { role: 'VERIFIER', isActive: true },
    create: {
      fullName: 'Rohan Verma (Verifier)',
      email: 'verifier@digilocker.local',
      phone: '+91 90000 12345',
      role: 'VERIFIER',
      isActive: true,
      passwordHash,
      emailVerified: true
    }
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@digilocker.local' },
    update: { role: 'ADMIN', isActive: true },
    create: {
      fullName: 'Kavya Iyer (Admin)',
      email: 'admin@digilocker.local',
      phone: '+91 99999 00001',
      role: 'ADMIN',
      isActive: true,
      passwordHash,
      emailVerified: true
    }
  });

  const existingDocs = await prisma.document.count({ where: { userId: user.id } });
  let drivingLicenceDocId = '';
  let degreeDocId = '';

  if (existingDocs > 0) {
    const existingDegree = await prisma.document.findFirst({
      where: { userId: user.id, category: 'EDUCATIONAL' }
    });
    degreeDocId = existingDegree?.id || '';
    console.log(`User A already has ${existingDocs} documents; ensured RBAC role accounts exist.`);
  } else {

  const samples = [
    {
      title: 'Driving Licence (Dummy)',
      description: 'Simulated sample Driving Licence PDF for internal DigiLocker replica demo.',
      category: 'DRIVING_LICENCE',
      originalFileName: 'dummy-driving-licence.pdf',
      ext: '.pdf',
      mimeType: 'application/pdf',
      verificationStatus: 'VERIFIED',
      buffer: buildSimplePdfBuffer([
        'DIGILOCKER REPLICA - DUMMY DRIVING LICENCE',
        'NOTE: Internal Demo Document Only - Not Government Issued',
        '-----------------------------------------------------------',
        'Holder Name : Aarav Sharma',
        'Licence No  : DL-MH12-2026-0009182 (DUMMY)',
        'Vehicle Class: LMV / MCWG',
        'Valid Until : 31-Dec-2036 (Simulated)',
        'Issuer      : Demo Transport Authority (Simulated)'
      ]),
      logs: [
        {
          status: 'UNVERIFIED',
          note: 'Initial upload — pending simulated internal demo verification.'
        },
        {
          status: 'VERIFIED',
          note: 'Simulated internal verification passed for demo Driving Licence.'
        }
      ]
    },
    {
      title: 'Aadhaar Identity Card (Replica)',
      description: 'Sample identity document PDF for testing categories and previews.',
      category: 'IDENTITY',
      originalFileName: 'aadhaar-identity-replica.pdf',
      ext: '.pdf',
      mimeType: 'application/pdf',
      verificationStatus: 'VERIFIED',
      buffer: buildSimplePdfBuffer([
        'DIGILOCKER REPLICA - IDENTITY DOCUMENT',
        'NOTE: Simulated Sample Only - Not Official ID',
        '-----------------------------------------------------------',
        'Name        : Aarav Sharma',
        'Demo ID Ref : XXXX-XXXX-4821',
        'DOB         : 15-Aug-1999',
        'Address     : Pune, Maharashtra'
      ]),
      logs: [
        {
          status: 'UNVERIFIED',
          note: 'Initial upload — pending simulated internal demo verification.'
        },
        {
          status: 'VERIFIED',
          note: 'Verified in internal demo registry.'
        }
      ]
    },
    {
      title: 'B.Tech Degree Certificate',
      description: 'Sample educational certificate awaiting simulated verification.',
      category: 'EDUCATIONAL',
      originalFileName: 'btech-degree-certificate.pdf',
      ext: '.pdf',
      mimeType: 'application/pdf',
      verificationStatus: 'UNVERIFIED',
      buffer: buildSimplePdfBuffer([
        'DIGILOCKER REPLICA - EDUCATIONAL CERTIFICATE',
        'Sample University Transcript / Degree Record',
        '-----------------------------------------------------------',
        'Graduate    : Aarav Sharma',
        'Program     : B.Tech Computer Science',
        'Graduated   : 2024',
        'Status      : Pending internal demo verification'
      ]),
      logs: [
        {
          status: 'UNVERIFIED',
          note: 'Initial upload — pending simulated internal demo verification.'
        }
      ]
    },
    {
      title: 'Utility Bill Receipt (Sample Image)',
      description: 'Sample PNG image uploaded under Other documents.',
      category: 'OTHER',
      originalFileName: 'utility-bill-sample.png',
      ext: '.png',
      mimeType: 'image/png',
      verificationStatus: 'UNVERIFIED',
      buffer: buildSamplePngBuffer(),
      logs: [
        {
          status: 'UNVERIFIED',
          note: 'Initial upload — pending simulated internal demo verification.'
        }
      ]
    }
  ];

  for (const sample of samples) {
    const storedFileName = `${crypto.randomUUID()}${sample.ext}`;
    const destPath = path.join(UPLOADS_DIR, storedFileName);
    await fs.writeFile(destPath, sample.buffer);

    const sha256Hash = crypto.createHash('sha256').update(sample.buffer).digest('hex');

    const created = await prisma.document.create({
      data: {
        userId: user.id,
        title: sample.title,
        description: sample.description,
        category: sample.category,
        originalFileName: sample.originalFileName,
        storedFileName,
        mimeType: sample.mimeType,
        fileSize: sample.buffer.length,
        sha256Hash,
        verificationStatus: sample.verificationStatus,
        verifiedAt: sample.verificationStatus === 'VERIFIED' ? new Date() : null,
        verificationLogs: {
          create: sample.logs.map((log) => ({
            status: log.status,
            note: log.note,
            actorName: user.fullName,
            actorRole: 'USER',
            isSimulated: true
          }))
        }
      }
    });

    if (sample.category === 'DRIVING_LICENCE') {
      drivingLicenceDocId = created.id;
    }
    if (sample.category === 'EDUCATIONAL') {
      degreeDocId = created.id;
    }
  }

  if (drivingLicenceDocId) {
    await prisma.shareLink.create({
      data: {
        documentId: drivingLicenceDocId,
        userId: user.id,
        token: crypto.randomBytes(24).toString('base64url'),
        label: 'Demo Traffic Check (7-day read-only link)',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });
  }
  }

  if (degreeDocId) {
    const existingGrant = await prisma.verifierAccess.findFirst({
      where: { documentId: degreeDocId, verifierId: verifier.id, revokedAt: null }
    });
    if (!existingGrant) {
      await prisma.verifierAccess.create({
        data: {
          documentId: degreeDocId,
          verifierId: verifier.id,
          grantedById: user.id,
          canVerify: true,
          note: 'Please verify my B.Tech degree transcript (simulated demo).'
        }
      });
    }
  }

  const existingReports = await prisma.report.count();
  if (existingReports === 0) {
    await prisma.report.create({
      data: {
        reporterId: userB.id,
        reason: 'Suspicious share link check',
        details: 'Sample report for Admin investigation queue demo.',
        status: 'OPEN'
      }
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'RBAC_SEED_INITIALIZED',
      targetType: 'System',
      details: 'Initialized USER (User A & User B), VERIFIER, and ADMIN demo accounts.'
    }
  });

  console.log('Seeded RBAC demo accounts: demo@digilocker.local (USER), userb@digilocker.local (USER), verifier@digilocker.local (VERIFIER), admin@digilocker.local (ADMIN) — Password: DemoUser@123');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
