import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { findUserByUsername } from '../modules/users/users.service';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Missing token' });
  }

  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as {
      username: string;
    };
    const user = await findUserByUsername(decoded.username);
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'User not found or disabled' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

export function hasPermission(
  user: { permissions?: string[] } | undefined | null,
  permission: string
): boolean {
  return Boolean(user?.permissions?.includes(permission));
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!hasPermission(req.user, permission)) {
      return res.status(403).json({ message: 'Forbidden: permission required ' + permission });
    }
    next();
  };
}

/** Pass if the user has any of the listed permissions. */
export function requireAnyPermission(...permissions: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ok = permissions.some((p) => hasPermission(req.user, p));
    if (!ok) {
      return res.status(403).json({
        message: 'Forbidden: requires one of ' + permissions.join(', '),
      });
    }
    next();
  };
}
