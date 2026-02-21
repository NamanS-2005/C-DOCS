import React, { useCallback, useState, useRef } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import type { ChartDataPoint } from './ChartBlockNode';

const COLORS = ['#e94560', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#F7DC6F', '#85C1E9'];

export function ChartBlockView({ node, updateAttributes, selected }: NodeViewProps) {
  const { chartType, data } = node.attrs as { chartType: string; data: ChartDataPoint[] };
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [localChartType, setLocalChartType] = useState(chartType);
  const dragRef = useRef<{ index: number; startValue: number; startY: number } | null>(null);

  // Bi-directional: update text from data
  const dataToText = useCallback((d: ChartDataPoint[]) => {
    return d.map((p) => `${p.name}: ${p.value}`).join('\n');
  }, []);

  // Bi-directional: parse text to data
  const textToData = useCallback((text: string): ChartDataPoint[] => {
    return text
      .split('\n')
      .map((line) => {
        const match = line.trim().match(/^(.+?)[\s:,\-]+(\d+(?:\.\d+)?)$/);
        if (match) return { name: match[1].trim(), value: parseFloat(match[2]) };
        return null;
      })
      .filter(Boolean) as ChartDataPoint[];
  }, []);

  const handleStartEdit = () => {
    setEditText(dataToText(data));
    setEditing(true);
  };

  const handleSaveEdit = () => {
    const newData = textToData(editText);
    if (newData.length >= 2) {
      updateAttributes({ data: newData });
    }
    setEditing(false);
  };

  const handleChartTypeChange = (type: string) => {
    setLocalChartType(type);
    updateAttributes({ chartType: type });
  };

  // D3-style drag handler for bar chart values
  const handleBarMouseDown = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    dragRef.current = {
      index,
      startValue: data[index].value,
      startY: e.clientY,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!dragRef.current) return;
      const dy = dragRef.current.startY - moveEvent.clientY;
      const sensitivity = 2;
      const newValue = Math.max(0, Math.round(dragRef.current.startValue + dy * sensitivity));
      const newData = [...data];
      newData[dragRef.current.index] = { ...newData[dragRef.current.index], value: newValue };
      updateAttributes({ data: newData });
    };

    const handleMouseUp = () => {
      dragRef.current = null;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const renderChart = () => {
    if (!data || data.length < 2) {
      return (
        <div className="text-center py-8 text-editor-muted">
          Not enough data points. Need at least 2.
        </div>
      );
    }

    switch (localChartType) {
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#0f3460" />
              <XAxis dataKey="name" stroke="#8b8b9e" fontSize={12} />
              <YAxis stroke="#8b8b9e" fontSize={12} />
              <Tooltip
                contentStyle={{ backgroundColor: '#16213e', border: '1px solid #0f3460', borderRadius: '8px' }}
                labelStyle={{ color: '#eaeaea' }}
                itemStyle={{ color: '#e94560' }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#e94560"
                strokeWidth={2}
                dot={{ fill: '#e94560', strokeWidth: 2, r: 5 }}
                activeDot={{ r: 7 }}
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={({ name, percent }: any) => `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`}
                labelLine
              >
                {data.map((_: ChartDataPoint, index: number) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: '#16213e', border: '1px solid #0f3460', borderRadius: '8px' }}
                labelStyle={{ color: '#eaeaea' }}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        );

      default: // bar
        return (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#0f3460" />
              <XAxis dataKey="name" stroke="#8b8b9e" fontSize={12} />
              <YAxis stroke="#8b8b9e" fontSize={12} />
              <Tooltip
                contentStyle={{ backgroundColor: '#16213e', border: '1px solid #0f3460', borderRadius: '8px' }}
                labelStyle={{ color: '#eaeaea' }}
                itemStyle={{ color: '#e94560' }}
              />
              <Legend />
              <Bar
                dataKey="value"
                fill="#e94560"
                radius={[4, 4, 0, 0]}
                cursor="ns-resize"
                onMouseDown={(_: any, index: number, e: React.MouseEvent) => handleBarMouseDown(index, e)}
              >
                {data.map((_: ChartDataPoint, index: number) => (
                  <Cell
                    key={`bar-${index}`}
                    fill={COLORS[index % COLORS.length]}
                    cursor="ns-resize"
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );
    }
  };

  return (
    <NodeViewWrapper
      className={`chart-block my-4 rounded-xl border ${
        selected
          ? 'border-editor-accent shadow-lg shadow-editor-accent/20'
          : 'border-editor-border'
      } bg-editor-surface overflow-hidden`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-editor-bg/50 border-b border-editor-border">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-editor-accent uppercase tracking-wider">Chart</span>
          <div className="flex gap-1">
            {(['bar', 'line', 'pie'] as const).map((type) => (
              <button
                key={type}
                onClick={() => handleChartTypeChange(type)}
                className={`px-2 py-0.5 text-xs rounded ${
                  localChartType === type
                    ? 'bg-editor-accent text-white'
                    : 'text-editor-muted hover:text-editor-text hover:bg-editor-bg'
                }`}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={editing ? handleSaveEdit : handleStartEdit}
          className="px-2 py-0.5 text-xs rounded bg-editor-bg text-editor-muted hover:text-editor-text"
        >
          {editing ? 'Save' : 'Edit Data'}
        </button>
      </div>

      {/* Chart or Editor */}
      {editing ? (
        <div className="p-4">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full h-40 bg-editor-bg text-editor-text border border-editor-border rounded p-3 font-mono text-sm resize-none focus:outline-none focus:border-editor-accent"
            placeholder="Label: Value (one per line)&#10;Jan: 100&#10;Feb: 200&#10;Mar: 300"
          />
          <p className="text-xs text-editor-muted mt-1">Format: Label: Value (one per line, min 2 entries)</p>
        </div>
      ) : (
        <div className="p-4">{renderChart()}</div>
      )}

      {/* Drag hint for bar charts */}
      {localChartType === 'bar' && !editing && (
        <p className="text-center text-xs text-editor-muted pb-2">
          Drag bars up/down to edit values
        </p>
      )}
    </NodeViewWrapper>
  );
}
