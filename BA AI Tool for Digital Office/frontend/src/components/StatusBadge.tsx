import { SubmissionStatus } from '../types';

const CONFIG: Record<SubmissionStatus, { label: string; className: string }> = {
  draft:        { label: 'Черновик',          className: 'bg-gray-100 text-gray-600' },
  ai_failed:    { label: 'Не прошло AI',      className: 'bg-red-100 text-red-700' },
  submitted:    { label: 'На валидации',      className: 'bg-blue-100 text-blue-700' },
  jira_created: { label: 'Jira создана',      className: 'bg-cyan-100 text-cyan-700' },
  in_progress:  { label: 'В работе',          className: 'bg-blue-200 text-blue-800' },
  in_review:    { label: 'На ревью',          className: 'bg-yellow-100 text-yellow-700' },
  done:         { label: 'Выполнено',         className: 'bg-green-100 text-green-700' },
};

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  const cfg = CONFIG[status] ?? { label: status, className: 'bg-gray-100 text-gray-600' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}
