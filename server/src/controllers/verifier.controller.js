import { DOCUMENT_CATEGORIES } from '../config/constants.js';
import { prisma } from '../config/prisma.js';
import { ROLES } from '../config/rbac.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

function formatGrant(grant) {
  const now = new Date();
  const isRevoked = Boolean(grant.revokedAt);
  const isExpired = Boolean(grant.expiresAt && grant.expiresAt <= now);
  const status = isRevoked ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE';

  return {
    id: grant.id,
    documentId: grant.documentId,
    verifierId: grant.verifierId,
    canVerify: grant.canVerify,
    note: grant.note,
    expiresAt: grant.expiresAt,
    revokedAt: grant.revokedAt,
    createdAt: grant.createdAt,
    status,
    verifier: grant.verifier
      ? {
          id: grant.verifier.id,
          fullName: grant.verifier.fullName,
          email: grant.verifier.email
        }
      : undefined,
    grantedBy: grant.grantedBy
      ? {
          id: grant.grantedBy.id,
          fullName: grant.grantedBy.fullName,
          email: grant.grantedBy.email
        }
      : undefined,
    document: grant.document
      ? {
          id: grant.document.id,
          title: grant.document.title,
          description: grant.document.description,
          category: grant.document.category,
          categoryLabel:
            DOCUMENT_CATEGORIES[grant.document.category]?.label || grant.document.category,
          originalFileName: grant.document.originalFileName,
          mimeType: grant.document.mimeType,
          fileSize: grant.document.fileSize,
          sha256Hash: grant.document.sha256Hash,
          verificationStatus: grant.document.verificationStatus,
          verifiedAt: grant.document.verifiedAt,
          createdAt: grant.document.createdAt,
          verificationLogs: grant.document.verificationLogs
        }
      : undefined
  };
}

export async function listVerifierDirectory(_req, res, next) {
  try {
    const verifiers = await prisma.user.findMany({
      where: { role: ROLES.VERIFIER, isActive: true },
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        fullName: true,
        email: true
      }
    });
    return res.json({ verifiers });
  } catch (err) {
    return next(err);
  }
}

export async function grantVerifierAccess(req, res, next) {
  try {
    const { documentId, verifierEmail, canVerify, expiresInMinutes, note } = req.body;

    const doc = await prisma.document.findFirst({
      where: { id: documentId, userId: req.user.id }
    });
    if (!doc) {
      throw new AppError('Document not found.', 404);
    }

    const verifier = await prisma.user.findUnique({
      where: { email: verifierEmail }
    });
    if (!verifier || verifier.role !== ROLES.VERIFIER || !verifier.isActive) {
      throw new AppError('No active Verifier account found with that email.', 404);
    }

    const expiresAt = expiresInMinutes
      ? new Date(Date.now() + expiresInMinutes * 60 * 1000)
      : null;

    // Revoke any prior active grant for the same document+verifier to avoid duplicates
    await prisma.verifierAccess.updateMany({
      where: {
        documentId: doc.id,
        verifierId: verifier.id,
        revokedAt: null
      },
      data: { revokedAt: new Date() }
    });

    const grant = await prisma.verifierAccess.create({
      data: {
        documentId: doc.id,
        verifierId: verifier.id,
        grantedById: req.user.id,
        canVerify,
        expiresAt,
        note: note || null
      },
      include: {
        verifier: true,
        document: true
      }
    });

    await recordAuditLog({
      actor: req.user,
      action: 'VERIFIER_ACCESS_GRANTED',
      targetType: 'VerifierAccess',
      targetId: grant.id,
      details: `Shared document '${doc.title}' with verifier ${verifier.email} (canVerify=${canVerify})`
    });

    return res.status(201).json({
      message: `Document explicitly shared with verifier ${verifier.fullName}.`,
      grant: formatGrant(grant)
    });
  } catch (err) {
    return next(err);
  }
}

export async function listMyVerifierGrants(req, res, next) {
  try {
    const where = { grantedById: req.user.id };
    if (req.query.documentId) {
      where.documentId = String(req.query.documentId);
    }

    const grants = await prisma.verifierAccess.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        verifier: true,
        document: true
      }
    });

    return res.json({ grants: grants.map(formatGrant) });
  } catch (err) {
    return next(err);
  }
}

export async function revokeVerifierAccess(req, res, next) {
  try {
    const grant = await prisma.verifierAccess.findFirst({
      where: { id: req.params.id, grantedById: req.user.id },
      include: { verifier: true, document: true }
    });
    if (!grant) {
      throw new AppError('Verifier access grant not found.', 404);
    }

    if (grant.revokedAt) {
      return res.json({
        message: 'Verifier access is already revoked.',
        grant: formatGrant(grant)
      });
    }

    const updated = await prisma.verifierAccess.update({
      where: { id: grant.id },
      data: { revokedAt: new Date() },
      include: { verifier: true, document: true }
    });

    await recordAuditLog({
      actor: req.user,
      action: 'VERIFIER_ACCESS_REVOKED',
      targetType: 'VerifierAccess',
      targetId: grant.id,
      details: `Revoked verifier ${grant.verifier.email} access to '${grant.document.title}'`
    });

    return res.json({
      message: 'Verifier access revoked.',
      grant: formatGrant(updated)
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAssignedDocumentsForVerifier(req, res, next) {
  try {
    const now = new Date();
    const grants = await prisma.verifierAccess.findMany({
      where: {
        verifierId: req.user.id,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
      },
      orderBy: { createdAt: 'desc' },
      include: {
        grantedBy: true,
        document: {
          include: {
            verificationLogs: { orderBy: { createdAt: 'desc' } }
          }
        }
      }
    });

    return res.json({
      assignedDocuments: grants.map(formatGrant)
    });
  } catch (err) {
    return next(err);
  }
}
