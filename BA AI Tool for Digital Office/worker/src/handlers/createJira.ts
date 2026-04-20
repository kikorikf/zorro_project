import { Submission } from '../types';

const BACKEND = process.env.BACKEND_API || 'http://backend:3000';
const ZORROBPM = process.env.ZORROBPM_API || 'http://172.20.0.9';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

interface JobMessage {
  serviceTaskId: string;
  processInstanceId: string;
  processDefinitionId: string;
  variables: unknown;
}

async function mockCreateJira(submission: Submission): Promise<{ key: string }> {
  await sleep(600);
  const key = `BA-MOCK-${Math.floor(Math.random() * 9000) + 1000}`;
  console.log(`[jira mock] created ticket ${key}`);
  return { key };
}

export async function handleCreateJira(job: JobMessage): Promise<void> {
  const { serviceTaskId, processInstanceId } = job;
  console.log(`[worker:createJira] serviceTaskId=${serviceTaskId} instanceId=${processInstanceId}`);

  const submRes = await fetch(`${BACKEND}/internal/submissions/${processInstanceId}`);
  if (!submRes.ok) throw new Error(`Submission for instance ${processInstanceId} not found`);
  const submission: Submission = await submRes.json() as Submission;

  const { key } = await mockCreateJira(submission);

  await fetch(`${BACKEND}/internal/submissions/${submission.id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'jira_created', jiraKey: key, jiraAssignee: null }),
  });

  await fetch(`${ZORROBPM}/service-tasks/${serviceTaskId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      variables: [{ name: 'jira_key', value: key, type: 'STRING' }],
    }),
  });
  console.log(`[worker:createJira] completed, jira key: ${key}`);
}
