import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { getPermissionsForRole, ROLES } from '../config/rbac.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateOpaqueToken, signAuthToken } from '../utils/token.js';

const BCRYPT_ROUNDS = 12;

export function sanitizeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    permissions: getPermissionsForRole(user.role),
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}

function setAuthCookie(res, token) {
  res.cookie('digilocker_token', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

export async function register(req, res, next) {
  try {
    const { fullName, email, password, phone } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const emailVerificationToken = generateOpaqueToken(24);
    const emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        phone: phone || null,
        role: ROLES.USER,
        isActive: true,
        emailVerified: false,
        emailVerificationToken,
        emailVerificationExpiresAt
      }
    });

    await recordAuditLog({
      actor: user,
      action: 'USER_REGISTERED',
      targetType: 'User',
      targetId: user.id,
      details: `Self-registered with role ${ROLES.USER}`
    });

    const { token } = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Account created successfully.',
      user: sanitizeUser(user),
      token,
      // Returned in demo mode so optional email verification can be tested without SMTP
      verificationDemoToken: emailVerificationToken
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError('Invalid email or password.', 401);
    }

    if (!user.isActive) {
      throw new AppError('Account is suspended. Please contact an administrator.', 403);
    }

    await recordAuditLog({
      actor: user,
      action: 'USER_LOGIN',
      targetType: 'User',
      targetId: user.id,
      details: `Logged in as ${user.role}`
    });

    const { token } = signAuthToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: 'Logged in successfully.',
      user: sanitizeUser(user),
      token
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const { jti, exp } = req.auth;
    const expiresAt = exp ? new Date(exp * 1000) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.revokedToken.upsert({
      where: { jti },
      update: { expiresAt },
      create: { jti, expiresAt }
    });

    // Opportunistically clean expired revoked tokens
    await prisma.revokedToken.deleteMany({
      where: { expiresAt: { lt: new Date() } }
    });

    res.clearCookie('digilocker_token', {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax'
    });

    return res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.json({ user: req.user });
}

export async function verifyEmail(req, res, next) {
  try {
    const token = req.body?.token || req.query?.token;
    if (!token || typeof token !== 'string') {
      throw new AppError('Verification token is required.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { emailVerificationToken: token }
    });

    if (!user) {
      throw new AppError('Invalid or already used verification token.', 400);
    }

    if (user.emailVerificationExpiresAt && user.emailVerificationExpiresAt < new Date()) {
      throw new AppError('Verification token has expired. Please request a new one.', 400);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpiresAt: null
      }
    });

    return res.json({
      message: 'Email verified successfully.',
      user: sanitizeUser(updated)
    });
  } catch (err) {
    return next(err);
  }
}

export async function resendVerification(req, res, next) {
  try {
    if (req.user.emailVerified) {
      return res.json({
        message: 'Email is already verified.',
        user: req.user
      });
    }

    const emailVerificationToken = generateOpaqueToken(24);
    const emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: req.user.id },
      data: {
        emailVerificationToken,
        emailVerificationExpiresAt
      }
    });

    return res.json({
      message: 'Verification link generated (simulated demo delivery).',
      verificationDemoToken: emailVerificationToken
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAccount(req, res, next) {
  try {
    const { fullName, phone } = req.body;
    const data = {};
    if (fullName !== undefined) data.fullName = fullName;
    if (phone !== undefined) data.phone = phone || null;

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data
    });

    return res.json({
      message: 'Account settings updated.',
      user: sanitizeUser(updated)
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      throw new AppError('Account not found.', 404);
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect.', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash }
    });

    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
}
