import fs from 'fs';

const API = process.env.ZORROBPM_API || 'https://bpm.zorro.kt';
const PROCESS_KEY = process.env.ZORROBPM_PROCESS_KEY || 'ba-intake-process';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function fetchWithRetry(url: string, opts: RequestInit, retries = 5, delayMs = 10000): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, opts);
      if (res.ok) return res;
      throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      if (i === retries - 1) throw err;
      console.warn(`[zorrobpm] attempt ${i + 1} failed, retrying in ${delayMs / 1000}s...`);
      await sleep(delayMs);
    }
  }
  throw new Error('unreachable');
}

export class ZorroBpmService {
  async deployProcess(bpmnFilePath: string): Promise<void> {
    if (!fs.existsSync(bpmnFilePath)) {
      console.warn(`[zorrobpm] BPMN file not found: ${bpmnFilePath}, skipping deploy`);
      return;
    }
    const bpmn = fs.readFileSync(bpmnFilePath, 'utf8');
    const res = await fetchWithRetry(`${API}/process-definitions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bpmn }),
    });
    const data = await res.json() as { key: string; version: number };
    console.log(`[zorrobpm] deployed process key=${data.key} v=${data.version}`);
  }

  async startInstance(submissionId: string, submittedBy: string): Promise<string> {
    const res = await fetchWithRetry(`${API}/process-instances`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        processDefinitionKey: PROCESS_KEY,
        variables: [
          { name: 'submissionId', value: submissionId, type: 'STRING' },
          { name: 'submittedBy',  value: submittedBy,  type: 'STRING' },
        ],
      }),
    });
    const data = await res.json() as { id: string };
    console.log(`[zorrobpm] started instance ${data.id} for submission ${submissionId}`);
    return data.id;
  }

  async completeServiceTask(taskId: string, variables: Record<string, string>): Promise<void> {
    await fetchWithRetry(`${API}/service-tasks/${taskId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        variables: Object.entries(variables).map(([name, value]) => ({
          name, value, type: 'STRING',
        })),
      }),
    });
  }
}

export const zorroBpm = new ZorroBpmService();
