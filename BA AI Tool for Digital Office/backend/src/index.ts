import express from 'express';
import cors from 'cors';
import { store } from './store/InMemoryStore';
import { zorroBpm } from './services/ZorroBpmService';
import authRouter from './routes/auth';
import submissionsRouter from './routes/submissions';
import prioritiesRouter from './routes/priorities';
import filesRouter from './routes/files';
import internalRouter from './routes/internal';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/health', (_, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/submissions', submissionsRouter);
app.use('/api/v1/priorities', prioritiesRouter);
app.use('/api/v1/submissions', filesRouter);
app.use('/internal', internalRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

async function main() {
  const seedFile = process.env.SEED_FILE || './seed/submissions.json';
  store.load(seedFile);

  if (process.env.ZORROBPM_AUTODEPLOY === 'true') {
    const bpmnFile = process.env.BPMN_FILE || './camunda/ba-intake-process.bpmn';
    try {
      await zorroBpm.deployProcess(bpmnFile);
    } catch (err) {
      console.warn('[startup] ZorroBPM deploy failed (non-fatal):', (err as Error).message);
    }
  }

  app.listen(PORT, () => {
    console.log(`[backend] listening on :${PORT}`);
  });
}

main();
