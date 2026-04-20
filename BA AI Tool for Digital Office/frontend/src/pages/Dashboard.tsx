import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { submissionsApi } from '../api/submissions';
import { StatusBadge } from '../components/StatusBadge';
import { Submission } from '../types';
import { Plus } from 'lucide-react';

export function Dashboard() {
  const { data: submissions = [], isLoading } = useQuery<Submission[]>({
    queryKey: ['submissions'],
    queryFn: submissionsApi.list,
    refetchInterval: 10000,
  });

  if (isLoading) return <div className="p-8 text-gray-500">Загрузка...</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Заявки</h1>
        <Link
          to="/new"
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          <Plus size={16} /> Новая заявка
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">#</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Название</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Статус</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Исполнитель</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Jira</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Дата</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">BV/CT/RR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {submissions.map((s, i) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-gray-400">{s.priorityOrder ?? i + 1}</td>
                <td className="px-4 py-3">
                  <Link to={`/submissions/${s.id}`} className="font-medium text-blue-700 hover:underline">
                    {s.title || '—'}
                  </Link>
                  <div className="text-xs text-gray-400">{s.authorName}</div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={s.status} />
                  {s.status === 'ai_failed' && s.aiGaps && s.aiGaps.length > 0 && (
                    <details className="mt-1">
                      <summary className="text-xs text-red-500 cursor-pointer">Gaps ({s.aiGaps.length})</summary>
                      <ul className="text-xs text-red-600 mt-1 space-y-0.5 list-disc list-inside">
                        {s.aiGaps.map((g, i) => <li key={i}>{g}</li>)}
                      </ul>
                    </details>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-600">{s.jiraAssignee || '—'}</td>
                <td className="px-4 py-3">
                  {s.jiraKey
                    ? <span className="font-mono text-xs bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded">{s.jiraKey}</span>
                    : <span className="text-gray-300">—</span>}
                </td>
                <td className="px-4 py-3 text-gray-400 text-xs">
                  {new Date(s.createdAt).toLocaleDateString('ru')}
                </td>
                <td className="px-4 py-3">
                  {s.bvScore > 0 && (
                    <div className="flex gap-1 text-xs">
                      <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded">BV:{s.bvScore}</span>
                      <span className="bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded">CT:{s.ctScore}</span>
                      <span className="bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded">RR:{s.rrScore}</span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {submissions.length === 0 && (
          <div className="text-center py-12 text-gray-400">Заявок пока нет</div>
        )}
      </div>
    </div>
  );
}
