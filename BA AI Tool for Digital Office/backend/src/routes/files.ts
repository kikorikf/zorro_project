import { Router } from 'express';
import multer from 'multer';
import { store } from '../store/InMemoryStore';
import { requireAuth } from '../middleware/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/:id/diagram', requireAuth, upload.single('diagram'), (req, res) => {
  if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return; }
  const s = store.getSubmission(req.params.id);
  if (!s) { res.status(404).json({ error: 'Not found' }); return; }

  store.saveDiagram(req.params.id, req.file.buffer);
  const updated = { ...s, diagramData: `data:image/png;base64,${req.file.buffer.toString('base64')}` };
  store.saveSubmission(updated);
  res.json({ ok: true, url: `/api/v1/submissions/${req.params.id}/diagram` });
});

router.get('/:id/diagram', requireAuth, (req, res) => {
  const diagram = store.getDiagram(req.params.id);
  if (!diagram) { res.status(404).json({ error: 'No diagram' }); return; }
  res.setHeader('Content-Type', 'image/png');
  res.send(diagram);
});

export default router;
