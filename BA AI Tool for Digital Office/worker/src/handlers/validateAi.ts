import { Submission, AIValidationResult } from '../types';

const BACKEND = process.env.BACKEND_API || 'http://backend:3000';
const ZORROBPM = process.env.ZORROBPM_API || 'http://172.20.0.9';

interface JobMessage {
  serviceTaskId: string;
  processInstanceId: string;
  processDefinitionId: string;
  variables: unknown;
}

function mockValidate(submission: Submission): AIValidationResult {
  const gaps: string[] = [];

  if (!submission.title || submission.title.trim().length < 5)
    gaps.push('Название задачи слишком короткое или не заполнено');
  if (!submission.problemDescription || submission.problemDescription.trim().length < 100)
    gaps.push('Описание проблемы должно быть не менее 100 символов');
  if (!submission.desiredSolution || submission.desiredSolution.trim().length < 50)
    gaps.push('Раздел «Ожидаемое решение» не заполнен или слишком короткий');
  if (!submission.businessRules || submission.businessRules.trim().length < 10)
    gaps.push('Бизнес-правила и ограничения не указаны');
  if (!submission.userStory || submission.userStory.trim().length < 20)
    gaps.push('User Story не сформулирована');
  if (!submission.userStoryFormula || submission.userStoryFormula.trim().length < 20)
    gaps.push('Формула User Story не заполнена');
  if (!submission.bvScore || submission.bvScore < 1)
    gaps.push('Не указана оценка бизнес-ценности (BV)');
  if (!submission.ctScore || submission.ctScore < 1)
    gaps.push('Не указана оценка срочности (CT)');
  if (!submission.rrScore || submission.rrScore < 1)
    gaps.push('Не указана оценка рисков/возможностей (RR)');
  if (!submission.justification || submission.justification.trim().length < 30)
    gaps.push('Обоснование оценок не заполнено — укажите цифры и расчёты');

  return { result: gaps.length === 0 ? 'PASS' : 'FAIL', gaps };
}

export async function handleValidateAi(job: JobMessage): Promise<void> {
  const { serviceTaskId, processInstanceId } = job;
  console.log(`[worker:validateAi] serviceTaskId=${serviceTaskId} instanceId=${processInstanceId}`);

  // Ищем заявку по processInstanceId (он хранится как zorroInstanceId)
  const submRes = await fetch(`${BACKEND}/internal/submissions/${processInstanceId}`);
  if (!submRes.ok) throw new Error(`Submission for instance ${processInstanceId} not found`);
  const submission: Submission = await submRes.json() as Submission;
  console.log(`[worker:validateAi] found submission: ${submission.id} "${submission.title}"`);

  const { result, gaps } = mockValidate(submission);
  console.log(`[worker:validateAi] result=${result} gaps=${gaps.length}`);

  await fetch(`${BACKEND}/internal/submissions/${submission.id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: result === 'PASS' ? 'submitted' : 'ai_failed',
      aiResult: result,
      aiGaps: gaps,
    }),
  });

  await fetch(`${ZORROBPM}/service-tasks/${serviceTaskId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      variables: [
        { name: 'ai_result', value: result, type: 'STRING' },
        { name: 'ai_gaps',   value: JSON.stringify(gaps), type: 'STRING' },
      ],
    }),
  });
  console.log(`[worker:validateAi] completed task ${serviceTaskId}`);
}
