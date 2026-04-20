import { Router } from 'express';
import { store } from '../store/InMemoryStore';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, (req: AuthRequest, res) => {
  const order = store.getPriorities(req.user!.id);
  const all = store.getAllSubmissions();

  if (order.length === 0) {
    res.json(all.map((s, i) => ({ ...s, priorityOrder: i + 1 })));
    return;
  }

  const indexed = new Map(all.map(s => [s.id, s]));
  const ordered = order
    .map((id, i) => {
      const s = indexed.get(id);
      return s ? { ...s, priorityOrder: i + 1 } : null;
    })
    .filter(Boolean);

  const rest = all.filter(s => !order.includes(s.id)).map((s, i) => ({
    ...s,
    priorityOrder: ordered.length + i + 1,
  }));

  res.json([...ordered, ...rest]);
});

router.put('/', requireAuth, (req: AuthRequest, res) => {
  const { order } = req.body as { order: string[] };
  if (!Array.isArray(order)) {
    res.status(400).json({ error: 'order must be an array of submission ids' });
    return;
  }
  store.savePriorities(req.user!.id, order);
  res.json({ ok: true });
});

export default router;
