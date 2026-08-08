import { Request, Response, Router } from 'express';
import { register, login, getUserList } from './auth.service';
import { requireAuth, requirePermission } from '../../middleware/auth.middleware';

const router = Router();

router.post('/register', requireAuth, requirePermission('users:manage'), async (req: Request, res: Response) => {
  try {
    const { username, email, password, displayName, roleNames } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password required' });
    }
    const user = await register({ username, email, password, displayName, roleNames });
    res.status(201).json(user);
  } catch (err: any) {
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
    res.json(result);
  } catch (err: any) {
    res.status(401).json({ message: err.message });
  }
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json(req.user);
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
