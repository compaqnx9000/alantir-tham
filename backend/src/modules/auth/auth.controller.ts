import { Request, Response, Router } from 'express';
import { register, login, getUserList } from './auth.service';
import { requireAuth, requirePermission } from '../../middleware/auth.middleware';
import { auditReq } from '../audit/audit.service';

const router = Router();

router.post('/register', requireAuth, requirePermission('users:manage'), async (req: Request, res: Response) => {
  try {
    const { username, email, password, displayName, roleNames } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password required' });
    }
    const user = await register({ username, email, password, displayName, roleNames });
    auditReq(req, {
      action: 'auth.register',
      entityType: 'user',
      entityId: (user as any)?.id || null,
      summary: `Registered user ${username}`,
      detail: { username, roleNames: roleNames || [] },
    });
    res.status(201).json(user);
  } catch (err: any) {
    auditReq(req, {
      action: 'auth.register',
      entityType: 'user',
      summary: `Register failed: ${req.body?.username || ''}`,
      detail: { error: err.message },
      success: false,
    });
    res.status(400).json({ message: err.message });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password required' });
    }
    const result = await login(username, password);
    auditReq(req, {
      action: 'auth.login',
      actorId: result.user?.id || null,
      actorUsername: username,
      entityType: 'user',
      entityId: result.user?.id || null,
      summary: `Login ${username}`,
      detail: { username },
    });
    res.json(result);
  } catch (err: any) {
    auditReq(req, {
      action: 'auth.login',
      actorUsername: req.body?.username || null,
      entityType: 'user',
      summary: `Login failed: ${req.body?.username || ''}`,
      detail: { username: req.body?.username, error: err.message },
      success: false,
    });
    res.status(401).json({ message: err.message });
  }
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  const user = req.user as { passwordHash?: string } | undefined;
  if (!user) return res.status(401).json({ message: 'Unauthorized' });
  const { passwordHash: _pw, ...publicUser } = user;
  res.json(publicUser);
});

router.get('/users', requireAuth, requirePermission('users:manage'), async (req: Request, res: Response) => {
  try {
    const users = await getUserList();
    res.json(users);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
