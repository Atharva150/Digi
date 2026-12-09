import { prisma } from '../config/prisma.js';
import { getPermissionsForRole } from '../config/rbac.js';
import { AppError } from '../utils/AppError.js';
import { verifyAuthToken } from '../utils/token.js';

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.digilocker_token) {
    return req.cookies.digilocker_token;
  }
  return null;
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      throw new AppError('Authentication required. Please log in.', 401);
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch {
      throw new AppError('Invalid or expired authentication token.', 401);
    }

    if (!decoded?.sub || !decoded?.jti) {
      throw new AppError('Malformed authentication token.', 401);
    }

    const revoked = await prisma.revokedToken.findUnique({
      where: { jti: decoded.jti }
    });
    if (revoked) {
      throw new AppError('Session has been logged out. Please log in again.', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true
      }
    });

    if (!user) {
      throw new AppError('User account no longer exists.', 401);
    }

    if (!user.isActive) {
      throw new AppError('Account has been suspended by an administrator.', 403);
    }

    req.user = {
      ...user,
      permissions: getPermissionsForRole(user.role)
    };
    req.auth = {
      token,
      jti: decoded.jti,
      exp: decoded.exp
    };
    next();
  } catch (err) {
    next(err);
  }
}
