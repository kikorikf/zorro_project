import { Router } from 'express';
import { store } from '../store/InMemoryStore';
import { SubmissionStatus } from '../types';

const router = Router();

router.get('/submissions/:id', (req, res) => {
  const s = store.getSubmission(req.params.id)
    ?? store.getSubmissionByZorroInstance(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(s);
});

router.put('/submissions/:id/status', (req, res) => {
  const s = store.getSubmission(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }

  const { status, aiResult, aiGaps, jiraKey, jiraAssignee } = req.body as {
    status: SubmissionStatus;
    aiResult?: 'PASS' | 'FAIL';
    aiGaps?: string[];
    jiraKey?: string;
    jiraAssignee?: string | null;
  };

  const updated = {
    ...s,
    status,
    ...(aiResult !== undefined && { aiResult }),
    ...(aiGaps !== undefined && { aiGaps }),
    ...(jiraKey !== undefined && { jiraKey }),
    ...(jiraAssignee !== undefined && { jiraAssignee }),
  };
  store.saveSubmission(updated);
  res.json(updated);
});

export default router;
