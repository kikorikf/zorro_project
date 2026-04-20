import { useRef, useState, useCallback, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { submissionsApi } from '../api/submissions';
import { Download, Plus, Minus, ArrowRight } from 'lucide-react';

type NodeType = 'start' | 'end' | 'task' | 'decision';

interface CanvasNode {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  label: string;
}

interface CanvasEdge {
  from: string;
  to: string;
}

const NODE_COLORS: Record<NodeType, string> = {
  start: '#22c55e',
  end: '#ef4444',
  task: '#3b82f6',
  decision: '#f59e0b',
};

const NODE_LABELS: Record<NodeType, string> = {
  start: 'Старт',
  end: 'Финиш',
  task: 'Шаг',
  decision: 'Решение',
};

let idCtr = 0;
const uid = () => `n${++idCtr}`;

export function Canvas() {
  const { id } = useParams<{ id: string }>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nodes, setNodes] = useState<CanvasNode[]>([
    { id: uid(), type: 'start', x: 80, y: 200, label: 'Старт' },
  ]);
  const [edges, setEdges] = useState<CanvasEdge[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{ id: string; ox: number; oy: number } | null>(null);
  const [saved, setSaved] = useState(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // grid
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
    for (let y = 0; y < canvas.height; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

    // edges
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    for (const e of edges) {
      const from = nodes.find(n => n.id === e.from);
      const to = nodes.find(n => n.id === e.to);
      if (!from || !to) continue;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      // arrowhead
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const ar = 10;
      ctx.beginPath();
      ctx.moveTo(to.x, to.y);
      ctx.lineTo(to.x - ar * Math.cos(angle - 0.4), to.y - ar * Math.sin(angle - 0.4));
      ctx.lineTo(to.x - ar * Math.cos(angle + 0.4), to.y - ar * Math.sin(angle + 0.4));
      ctx.closePath();
      ctx.fillStyle = '#6b7280';
      ctx.fill();
    }

    // nodes
    for (const node of nodes) {
      const color = NODE_COLORS[node.type];
      const isSelected = selected === node.id || connecting === node.id;

      if (node.type === 'decision') {
        ctx.save();
        ctx.translate(node.x, node.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = isSelected ? '#fbbf24' : color;
        ctx.fillRect(-22, -22, 44, 44);
        ctx.strokeStyle = isSelected ? '#1d4ed8' : 'white';
        ctx.lineWidth = 2;
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.restore();
      } else if (node.type === 'start' || node.type === 'end') {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 24, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#16a34a' : color;
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#1d4ed8' : 'white';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        const w = 100, h = 44;
        ctx.fillStyle = isSelected ? '#2563eb' : color;
        ctx.beginPath();
        ctx.roundRect(node.x - w / 2, node.y - h / 2, w, h, 8);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#1d4ed8' : 'white';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = 'white';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.label.length > 12 ? node.label.slice(0, 11) + '…' : node.label, node.x, node.y);
    }
  }, [nodes, edges, selected, connecting]);

  useEffect(() => { draw(); }, [draw]);

  const getNodeAt = (x: number, y: number) =>
    nodes.find(n => Math.hypot(n.x - x, n.y - y) < 32);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const node = getNodeAt(x, y);
    if (node) {
      if (connecting) {
        if (connecting !== node.id) {
          setEdges(prev => [...prev, { from: connecting, to: node.id }]);
        }
        setConnecting(null);
      } else {
        setSelected(node.id);
        setDragging({ id: node.id, ox: x - node.x, oy: y - node.y });
      }
    } else {
      setSelected(null);
      if (connecting) setConnecting(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragging) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left - dragging.ox;
    const y = e.clientY - rect.top - dragging.oy;
    setNodes(prev => prev.map(n => n.id === dragging.id ? { ...n, x, y } : n));
  };

  const handleMouseUp = () => setDragging(null);

  const addNode = (type: NodeType) => {
    setNodes(prev => [...prev, {
      id: uid(),
      type,
      x: 200 + Math.random() * 300,
      y: 100 + Math.random() * 200,
      label: NODE_LABELS[type],
    }]);
  };

  const deleteSelected = () => {
    if (!selected) return;
    setNodes(prev => prev.filter(n => n.id !== selected));
    setEdges(prev => prev.filter(e => e.from !== selected && e.to !== selected));
    setSelected(null);
  };

  const exportPng = async () => {
    const canvas = canvasRef.current!;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'diagram.png';
      a.click();
      URL.revokeObjectURL(url);

      if (id) {
        await submissionsApi.uploadDiagram(id, blob);
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    });
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">Конструктор схемы</h1>
        <div className="flex items-center gap-2">
          {saved && <span className="text-sm text-green-600">Сохранено в заявке</span>}
          <button onClick={exportPng} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            <Download size={16} /> Скачать PNG
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-3 flex-wrap">
        {(['start', 'task', 'decision', 'end'] as NodeType[]).map(type => (
          <button key={type} onClick={() => addNode(type)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 hover:border-gray-300 bg-white"
            style={{ color: NODE_COLORS[type] }}>
            <Plus size={12} /> {NODE_LABELS[type]}
          </button>
        ))}
        <button onClick={() => setConnecting(selected)}
          disabled={!selected}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 hover:border-gray-300 bg-white text-gray-600 disabled:opacity-40">
          <ArrowRight size={12} /> Соединить от выбранного
        </button>
        <button onClick={deleteSelected}
          disabled={!selected}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-200 hover:border-red-300 bg-white text-red-500 disabled:opacity-40">
          <Minus size={12} /> Удалить
        </button>
      </div>

      {connecting && (
        <div className="mb-2 bg-blue-50 text-blue-700 text-sm px-3 py-2 rounded-lg">
          Кликните на узел назначения для создания стрелки
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={800}
        height={480}
        className="border border-gray-200 rounded-xl bg-white cursor-crosshair w-full"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />

      <p className="text-xs text-gray-400 mt-2">
        Клик по узлу — выбрать / перетащить. «Соединить» — выберите узел → нажмите кнопку → кликните на целевой узел.
      </p>
    </div>
  );
}
