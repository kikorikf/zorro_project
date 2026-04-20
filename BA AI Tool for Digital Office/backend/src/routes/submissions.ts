import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { store } from '../store/InMemoryStore';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { zorroBpm } from '../services/ZorroBpmService';
import { Submission } from '../types';

const router = Router();

router.get('/', requireAuth, (req: AuthRequest, res) => {
  const all = store.getAllSubmissions();
  res.json(all);
});

router.post('/', requireAuth, (req: AuthRequest, res) => {
  const now = new Date().toISOString();
  const submission: Submission = {
    id: uuidv4(),
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    authorId: req.user!.id,
    authorName: req.user!.name,
    department: '',
    contact: '',
    title: '',
    problemDescription: '',
    affectedParties: [],
    desiredSolution: '',
    businessRules: '',
    userStory: '',
    userStoryFormula: '',
    businessValue: '',
    bvScore: 0,
    urgencyReason: '',
    ctScore: 0,
    riskOpportunity: '',
    rrScore: 0,
    justification: '',
    ...req.body,
  };
  store.saveSubmission(submission);
  res.status(201).json(submission);
});

router.get('/:id', requireAuth, (req, res) => {
  const s = store.getSubmission(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(s);
});

router.put('/:id', requireAuth, (req, res) => {
  const s = store.getSubmission(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }
  const updated = { ...s, ...req.body, id: s.id, createdAt: s.createdAt };
  store.saveSubmission(updated);
  res.json(updated);
});

router.post('/:id/validate', requireAuth, async (req: AuthRequest, res) => {
  const s = store.getSubmission(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }

  try {
    const instanceId = await zorroBpm.startInstance(s.id, req.user!.id);
    const updated = { ...s, status: 'submitted' as const, zorroInstanceId: instanceId };
    store.saveSubmission(updated);
    res.json({ message: 'Валидация запущена', instanceId, submission: updated });
  } catch (err) {
    console.error('[validate] ZorroBPM error:', err);
    res.status(502).json({ error: 'Не удалось запустить процесс в ZorroBPM' });
  }
});

router.post('/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  const s = store.getSubmission(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }
  if (s.aiResult !== 'PASS') {
    res.status(400).json({ error: 'AI-валидация не пройдена' });
    return;
  }
  res.json(s);
});

export default router;
