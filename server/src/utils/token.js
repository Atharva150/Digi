import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signAuthToken(user) {
  const jti = crypto.randomUUID();
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti
  };

  const token = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: 'digilocker-replica'
  });

  return { token, jti };
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: 'digilocker-replica'
  });
}

export function generateOpaqueToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}
