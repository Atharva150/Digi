import fs from 'node:fs';
import path from 'node:path';
import { DOCUMENT_CATEGORIES } from '../config/constants.js';
import { prisma } from '../config/prisma.js';
import { UPLOADS_DIR } from '../middleware/upload.js';
import { AppError } from '../utils/AppError.js';
import { generateOpaqueToken } from '../utils/token.js';

function formatShareLink(share) {
  const now = new Date();
  const isRevoked = Boolean(share.revokedAt);
  const isExpired = share.expiresAt <= now;
  const status = isRevoked ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE';

  return {
    id: share.id,
    documentId: share.documentId,
    token: share.token,
    label: share.label,
    expiresAt: share.expiresAt,
    revokedAt: share.revokedAt,
    accessCount: share.accessCount,
    lastAccessedAt: share.lastAccessedAt,
    createdAt: share.createdAt,
    status,
    document: share.document
      ? {
          id: share.document.id,
          title: share.document.title,
          category: share.document.category,
          categoryLabel:
            DOCUMENT_CATEGORIES[share.document.category]?.label || share.document.category,
          mimeType: share.document.mimeType,
          verificationStatus: share.document.verificationStatus
        }
      : undefined
  };
}

export async function createShareLink(req, res, next) {
  try {
    const { documentId, expiresInMinutes, label } = req.body;

    const doc = await prisma.document.findFirst({
      where: { id: documentId, userId: req.user.id }
    });
    if (!doc) {
      throw new AppError('Document not found.', 404);
    }

    const token = generateOpaqueToken(24);
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    const share = await prisma.shareLink.create({
      data: {
        documentId: doc.id,
        userId: req.user.id,
        token,
        label: label || null,
        expiresAt
      },
      include: {
        document: true
      }
    });

    return res.status(201).json({
      message: 'Temporary read-only sharing link generated.',
      shareLink: formatShareLink(share)
    });
  } catch (err) {
    return next(err);
  }
}

export async function listShareLinks(req, res, next) {
  try {
    const where = { userId: req.user.id };
    if (req.query.documentId) {
      where.documentId = String(req.query.documentId);
    }

    const shares = await prisma.shareLink.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        document: true
      }
    });

    return res.json({
      shareLinks: shares.map(formatShareLink)
    });
  } catch (err) {
    return next(err);
  }
}

export async function revokeShareLink(req, res, next) {
  try {
    const share = await prisma.shareLink.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: { document: true }
    });

    if (!share) {
      throw new AppError('Share link not found.', 404);
    }

    if (share.revokedAt) {
      return res.json({
        message: 'Share link is already revoked.',
        shareLink: formatShareLink(share)
      });
    }

    const updated = await prisma.shareLink.update({
      where: { id: share.id },
      data: { revokedAt: new Date() },
      include: { document: true }
    });

    return res.json({
      message: 'Shared access revoked immediately.',
      shareLink: formatShareLink(updated)
    });
  } catch (err) {
    return next(err);
  }
}

async function resolveActivePublicShare(token) {
  const share = await prisma.shareLink.findUnique({
    where: { token },
    include: {
      document: true,
      user: {
        select: { fullName: true }
      }
    }
  });

  if (!share) {
    throw new AppError('Shared document link not found.', 404);
  }
  if (share.revokedAt) {
    throw new AppError('This sharing link has been revoked by the document owner.', 410);
  }
  if (share.expiresAt <= new Date()) {
    throw new AppError('This sharing link has expired.', 410);
  }
  return share;
}

export async function getPublicSharedDocument(req, res, next) {
  try {
    const share = await resolveActivePublicShare(req.params.token);

    const updated = await prisma.shareLink.update({
      where: { id: share.id },
      data: {
        accessCount: { increment: 1 },
        lastAccessedAt: new Date()
      }
    });

    const doc = share.document;
    return res.json({
      accessMode: 'READ_ONLY',
      share: {
        label: share.label,
        expiresAt: share.expiresAt,
        accessCount: updated.accessCount,
        ownerName: share.user.fullName
      },
      document: {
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
        createdAt: doc.createdAt
      }
    });
  } catch (err) {
    return next(err);
  }
}

export async function streamPublicSharedFile(req, res, next) {
  try {
    const share = await resolveActivePublicShare(req.params.token);
    const doc = share.document;
    const safeBase = path.basename(doc.storedFileName);
    const filePath = path.resolve(UPLOADS_DIR, safeBase);

    if (!filePath.startsWith(UPLOADS_DIR) || !fs.existsSync(filePath)) {
      throw new AppError('Shared file is unavailable.', 404);
    }

    const isDownload = req.query.download === '1';
    const disposition = isDownload ? 'attachment' : 'inline';
    const safeName = doc.originalFileName.replace(/["\r\n\\/]/g, '_');

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}
