import fs from 'node:fs';
import path from 'node:path';
import { DOCUMENT_CATEGORIES, VERIFICATION_STATUS } from '../config/constants.js';
import { prisma } from '../config/prisma.js';
import { ROLES } from '../config/rbac.js';
import { safeRemoveFile, UPLOADS_DIR, verifyMagicBytesAndHash } from '../middleware/upload.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

export function formatDocument(doc) {
  return {
    id: doc.id,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    categoryLabel: DOCUMENT_CATEGORIES[doc.category]?.label || doc.category,
    originalFileName: doc.originalFileName,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    sha256Hash: doc.sha256Hash,
    verificationStatus: doc.verificationStatus,
    verifiedAt: doc.verifiedAt,
    isSimulatedVerification: true,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    activeShareCount: doc._count?.shareLinks ?? undefined,
    verificationLogs: doc.verificationLogs
  };
}

function sanitizeDownloadFilename(name) {
  return name.replace(/["\r\n\\/]/g, '_');
}

function resolveStoredFilePath(storedFileName) {
  const safeBase = path.basename(storedFileName);
  const fullPath = path.resolve(UPLOADS_DIR, safeBase);
  if (!fullPath.startsWith(UPLOADS_DIR)) {
    throw new AppError('Invalid file path.', 400);
  }
  return fullPath;
}

async function getOwnedDocument(documentId, userId, include = undefined) {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, userId },
    include
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }
  return doc;
}

async function getVerifierSharedDocument(documentId, verifierId, include = undefined) {
  const now = new Date();
  const grant = await prisma.verifierAccess.findFirst({
    where: {
      documentId,
      verifierId,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
    },
    include: {
      document: include ? { include } : true
    }
  });
  if (!grant || !grant.document) {
    throw new AppError('Access denied: document has not been explicitly shared with you.', 403);
  }
  return { doc: grant.document, grant };
}

async function getAccessibleDocumentForRead(documentId, user, include = undefined) {
  if (user.role === ROLES.USER) {
    return getOwnedDocument(documentId, user.id, include);
  }
  if (user.role === ROLES.VERIFIER) {
    const { doc } = await getVerifierSharedDocument(documentId, user.id, include);
    return doc;
  }
  throw new AppError('Forbidden: role cannot access private user document contents directly.', 403);
}

export async function listCategories(_req, res) {
  return res.json({ categories: Object.values(DOCUMENT_CATEGORIES) });
}

export async function uploadDocument(req, res, next) {
  const uploadedFile = req.file;
  try {
    if (!uploadedFile) {
      throw new AppError('Please attach a PDF, JPG, or PNG file to upload.', 400);
    }

    const { sha256Hash } = await verifyMagicBytesAndHash(uploadedFile.path, uploadedFile.mimetype);
    const { title, description, category } = req.body;

    const doc = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          userId: req.user.id,
          title,
          description: description || null,
          category,
          originalFileName: uploadedFile.originalname,
          storedFileName: uploadedFile.filename,
          mimeType: uploadedFile.mimetype,
          fileSize: uploadedFile.size,
          sha256Hash,
          verificationStatus: VERIFICATION_STATUS.UNVERIFIED
        }
      });

      await tx.verificationLog.create({
        data: {
          documentId: created.id,
          status: VERIFICATION_STATUS.UNVERIFIED,
          note: 'Initial upload — pending simulated internal demo verification.',
          actorName: req.user.fullName,
          actorRole: req.user.role,
          isSimulated: true
        }
      });

      return created;
    });

    await recordAuditLog({
      actor: req.user,
      action: 'DOCUMENT_UPLOADED',
      targetType: 'Document',
      targetId: doc.id,
      details: `Uploaded '${doc.title}' (${doc.category})`
    });

    return res.status(201).json({
      message: 'Document uploaded successfully.',
      document: formatDocument(doc)
    });
  } catch (err) {
    if (uploadedFile?.path) {
      await safeRemoveFile(uploadedFile.path);
    }
    return next(err);
  }
}

export async function listDocuments(req, res, next) {
  try {
    const { category, verificationStatus, search } = req.query;
    const where = { userId: req.user.id };

    if (category) where.category = category;
    if (verificationStatus) where.verificationStatus = verificationStatus;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { originalFileName: { contains: search } }
      ];
    }

    const now = new Date();
    const docs = await prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            shareLinks: {
              where: {
                revokedAt: null,
                expiresAt: { gt: now }
              }
            }
          }
        }
      }
    });

    return res.json({
      documents: docs.map(formatDocument)
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDocumentDetails(req, res, next) {
  try {
    const doc = await getAccessibleDocumentForRead(req.params.id, req.user, {
      verificationLogs: { orderBy: { createdAt: 'desc' } }
    });
    return res.json({ document: formatDocument(doc) });
  } catch (err) {
    return next(err);
  }
}

export async function updateDocument(req, res, next) {
  try {
    await getOwnedDocument(req.params.id, req.user.id);
    const { title, description, category } = req.body;
    const data = {};
    if (title !== undefined) data.title = title;
    if (description !== undefined) data.description = description || null;
    if (category !== undefined) data.category = category;

    const updated = await prisma.document.update({
      where: { id: req.params.id },
      data
    });

    return res.json({
      message: 'Document updated.',
      document: formatDocument(updated)
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteDocument(req, res, next) {
  try {
    const doc = await getOwnedDocument(req.params.id, req.user.id);
    const filePath = resolveStoredFilePath(doc.storedFileName);

    await prisma.document.delete({ where: { id: doc.id } });
    await safeRemoveFile(filePath);

    await recordAuditLog({
      actor: req.user,
      action: 'DOCUMENT_DELETED',
      targetType: 'Document',
      targetId: doc.id,
      details: `Deleted '${doc.title}'`
    });

    return res.json({ message: 'Document deleted permanently.' });
  } catch (err) {
    return next(err);
  }
}

export async function streamDocumentFile(req, res, next) {
  try {
    const doc = await getAccessibleDocumentForRead(req.params.id, req.user);
    const filePath = resolveStoredFilePath(doc.storedFileName);

    if (!fs.existsSync(filePath)) {
      throw new AppError('Document file missing on storage.', 404);
    }

    const isDownload = req.query.download === '1' || req.path.endsWith('/download');
    const disposition = isDownload ? 'attachment' : 'inline';
    const safeName = sanitizeDownloadFilename(doc.originalFileName);

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}

export async function updateVerificationStatus(req, res, next) {
  try {
    const { doc, grant } = await getVerifierSharedDocument(req.params.id, req.user.id);
    if (!grant.canVerify) {
      throw new AppError(
        'Forbidden: this share grant allows read-only viewing without verification permission.',
        403
      );
    }

    const { status, note } = req.body;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.document.update({
        where: { id: doc.id },
        data: {
          verificationStatus: status,
          verifiedAt: status === VERIFICATION_STATUS.VERIFIED ? new Date() : null
        }
      });

      await tx.verificationLog.create({
        data: {
          documentId: doc.id,
          status,
          note:
            note ||
            (status === VERIFICATION_STATUS.VERIFIED
              ? 'Marked as verified by authorized verifier (simulated internal demo verification).'
              : 'Marked as unverified by authorized verifier (simulated internal demo verification).'),
          actorName: req.user.fullName,
          actorRole: req.user.role,
          isSimulated: true
        }
      });

      return tx.document.findUnique({
        where: { id: saved.id },
        include: {
          verificationLogs: { orderBy: { createdAt: 'desc' } }
        }
      });
    });

    await recordAuditLog({
      actor: req.user,
      action: 'DOCUMENT_VERIFICATION_UPDATED',
      targetType: 'Document',
      targetId: doc.id,
      details: `Verifier set status of '${doc.title}' to ${status}`
    });

    return res.json({
      message: `Document marked as ${status.toLowerCase()} (simulated demo status).`,
      document: formatDocument(updated)
    });
  } catch (err) {
    return next(err);
  }
}

export async function getVerificationHistory(req, res, next) {
  try {
    const doc = await getAccessibleDocumentForRead(req.params.id, req.user, {
      verificationLogs: { orderBy: { createdAt: 'desc' } }
    });

    return res.json({
      documentId: doc.id,
      currentStatus: doc.verificationStatus,
      isSimulated: true,
      disclaimer: 'Internal demo verification status only — not an official government verification.',
      history: doc.verificationLogs
    });
  } catch (err) {
    return next(err);
  }
}
