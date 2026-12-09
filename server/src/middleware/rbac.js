import { roleHasPermission } from '../config/rbac.js';
import { AppError } from '../utils/AppError.js';

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
          403
        )
      );
    }
    return next();
  };
}

export function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!roleHasPermission(req.user.role, permission)) {
      return next(
        new AppError(
          `Forbidden: role '${req.user.role}' lacks permission '${permission}'.`,
          403
        )
      );
    }
    return next();
  };
}
