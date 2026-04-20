import { Router } from 'express';
import { USERS } from '../store/users';
import { signToken, requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/login', (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  const user = USERS.find(u => u.email === email && u.password === password);
  if (!user) {
    res.status(401).json({ error: 'Неверный email или пароль' });
    return;
  }
  const token = signToken({ id: user.id, email: user.email, role: user.role, name: user.name });
  res.json({ token, user: { id: user.id, email: user.email, role: user.role, name: user.name } });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json(req.user);
});

export default router;
