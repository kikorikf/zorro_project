import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { submissionsApi } from '../api/submissions';
import { api } from '../api/client';
import { Submission } from '../types';
import { GripVertical, Save } from 'lucide-react';

function SortableRow({ submission, index }: { submission: Submission; index: number }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: submission.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg px-3 py-3 mb-2">
      <div className="text-gray-400 w-6 text-center text-sm font-medium">{index + 1}</div>
      <div {...attributes} {...listeners} className="cursor-grab text-gray-300 hover:text-gray-500">
        <GripVertical size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm text-gray-900 truncate">{submission.title}</div>
        <div className="text-xs text-gray-400">{submission.authorName}</div>
      </div>
      <div className="flex gap-1 text-xs">
        {submission.bvScore > 0 && <>
          <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded">BV:{submission.bvScore}</span>
          <span className="bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded">CT:{submission.ctScore}</span>
          <span className="bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded">RR:{submission.rrScore}</span>
        </>}
      </div>
    </div>
  );
}

export function Priority() {
  const qc = useQueryClient();
  const { data: submissions = [] } = useQuery<Submission[]>({
    queryKey: ['submissions'],
    queryFn: submissionsApi.list,
  });

  const [order, setOrder] = useState<string[]>([]);
  const sorted = order.length > 0
    ? order.map(id => submissions.find(s => s.id === id)).filter(Boolean) as Submission[]
    : [...submissions].sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99));

  const saveMutation = useMutation({
    mutationFn: (ord: string[]) => api.put('/priorities', { order: ord }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['submissions'] }),
  });

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = sorted.map(s => s.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    setOrder(arrayMove(ids, from, to));
  };

  const currentOrder = sorted.map(s => s.id);

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Приоритизация заявок</h1>
          <p className="text-sm text-gray-500 mt-1">Перетащите заявки для изменения порядка</p>
        </div>
        <button
          onClick={() => saveMutation.mutate(currentOrder)}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          <Save size={16} /> {saveMutation.isPending ? 'Сохранение...' : 'Сохранить порядок'}
        </button>
      </div>

      {saveMutation.isSuccess && (
        <div className="mb-4 bg-green-50 text-green-700 px-4 py-2 rounded-lg text-sm">Порядок сохранён</div>
      )}

      <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={sorted.map(s => s.id)} strategy={verticalListSortingStrategy}>
          {sorted.map((s, i) => <SortableRow key={s.id} submission={s} index={i} />)}
        </SortableContext>
      </DndContext>

      {sorted.length === 0 && <div className="text-center py-12 text-gray-400">Нет заявок</div>}
    </div>
  );
}
