import React, { useEffect, useState, useRef } from 'react';
import { Flame } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

interface EditActivity {
  userId: string;
  userName: string;
  timestamp: number;
  section?: number; // Computed paragraph index
}

interface HeatCell {
  top: number;
  height: number;
  intensity: number; // 0-1
  users: string[];
}

interface Props {
  docName: string;
}

export function HeatmapOverlay({ docName }: Props) {
  const [heatCells, setHeatCells] = useState<HeatCell[]>([]);
  const [editCount, setEditCount] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Poll for recent operations and build heatmap
    async function fetchHeatData() {
      try {
        const since = Date.now() - 300000; // Last 5 minutes
        const res = await fetch(`${API_URL}/api/documents/${docName}/operations?since=${since}`);
        if (!res.ok) return;

        const ops: EditActivity[] = await res.json();
        setEditCount(ops.length);

        // Build heatmap from operations
        // Group by time buckets (30-second windows)
        const buckets = new Map<number, { count: number; users: Set<string> }>();
        const bucketSize = 30000;

        ops.forEach((op) => {
          const bucket = Math.floor(op.timestamp / bucketSize);
          if (!buckets.has(bucket)) {
            buckets.set(bucket, { count: 0, users: new Set() });
          }
          const b = buckets.get(bucket)!;
          b.count++;
          b.users.add(op.userName);
        });

        // Map buckets to visual cells
        const editorEl = document.querySelector('.tiptap');
        if (!editorEl) return;

        const editorRect = editorEl.getBoundingClientRect();
        const paragraphs = editorEl.querySelectorAll('p, h1, h2, h3, li, blockquote');

        if (paragraphs.length === 0) return;

        const maxCount = Math.max(...Array.from(buckets.values()).map((b) => b.count), 1);
        const cells: HeatCell[] = [];

        // Distribute heat across paragraphs based on edit density
        const bucketsArr = Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]);

        paragraphs.forEach((p, idx) => {
          const rect = p.getBoundingClientRect();
          const relTop = rect.top - editorRect.top;

          // Find relevant bucket for this paragraph position
          const bucketIdx = Math.floor((idx / paragraphs.length) * bucketsArr.length);
          const bucket = bucketsArr[bucketIdx];

          if (bucket) {
            const intensity = bucket[1].count / maxCount;
            if (intensity > 0.1) {
              cells.push({
                top: relTop,
                height: rect.height,
                intensity,
                users: Array.from(bucket[1].users),
              });
            }
          }
        });

        setHeatCells(cells);
      } catch (err) {
        // Silently handle
      }
    }

    fetchHeatData();
    pollRef.current = setInterval(fetchHeatData, 5000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [docName]);

  return (
    <>
      {/* Heatmap legend */}
      <div className="absolute top-2 right-2 z-10 bg-editor-surface/90 border border-editor-border rounded-lg p-3 backdrop-blur-sm">
        <div className="flex items-center gap-2 mb-2">
          <Flame className="w-3.5 h-3.5 text-orange-400" />
          <span className="text-xs font-semibold text-editor-text">Edit Heatmap</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-editor-muted">
          <span>Low</span>
          <div className="flex gap-0.5">
            {[0.2, 0.4, 0.6, 0.8, 1.0].map((i) => (
              <div
                key={i}
                className="w-4 h-3 rounded-sm"
                style={{ backgroundColor: getHeatColor(i) }}
              />
            ))}
          </div>
          <span>High</span>
        </div>
        <div className="text-[10px] text-editor-muted mt-1">
          {editCount} edits in last 5 min
        </div>
      </div>

      {/* Heat cells */}
      <div className="heatmap-overlay">
        {heatCells.map((cell, idx) => (
          <div
            key={idx}
            className="heatmap-cell group"
            style={{
              top: `${cell.top}px`,
              left: 0,
              right: 0,
              height: `${Math.max(cell.height, 4)}px`,
              backgroundColor: getHeatColor(cell.intensity),
              opacity: 0.15 + cell.intensity * 0.25,
            }}
          >
            {/* Tooltip */}
            <div className="absolute right-2 top-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-20">
              <div className="bg-editor-bg border border-editor-border rounded px-2 py-1 text-[10px] text-white whitespace-nowrap shadow-lg">
                Active: {cell.users.join(', ')}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function getHeatColor(intensity: number): string {
  // Blue -> Yellow -> Orange -> Red
  if (intensity < 0.25) return `rgba(66, 133, 244, ${intensity * 2})`;
  if (intensity < 0.5) return `rgba(251, 188, 4, ${intensity * 1.5})`;
  if (intensity < 0.75) return `rgba(234, 134, 58, ${intensity * 1.3})`;
  return `rgba(233, 69, 96, ${intensity})`;
}
