import React, { useState, useCallback } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import type { KanbanColumn, KanbanItem } from './KanbanBlockNode';

const COLUMN_COLORS: Record<string, string> = {
  todo: 'border-blue-500/40',
  doing: 'border-yellow-500/40',
  done: 'border-green-500/40',
  backlog: 'border-gray-500/40',
  'in-progress': 'border-yellow-500/40',
  review: 'border-purple-500/40',
};

export function KanbanBlockView({ node, updateAttributes, selected }: NodeViewProps) {
  const { columns } = node.attrs as { columns: KanbanColumn[] };
  const [newItemText, setNewItemText] = useState<Record<string, string>>({});

  const handleDragEnd = useCallback(
    (result: any) => {
      if (!result.destination) return;

      const { source, destination } = result;
      const newColumns = columns.map((col) => ({
        ...col,
        items: [...col.items],
      }));

      const sourceColIdx = newColumns.findIndex((c) => c.id === source.droppableId);
      const destColIdx = newColumns.findIndex((c) => c.id === destination.droppableId);
      if (sourceColIdx === -1 || destColIdx === -1) return;

      const [moved] = newColumns[sourceColIdx].items.splice(source.index, 1);
      newColumns[destColIdx].items.splice(destination.index, 0, moved);

      updateAttributes({ columns: newColumns });
    },
    [columns, updateAttributes]
  );

  const addItem = useCallback(
    (columnId: string) => {
      const text = newItemText[columnId]?.trim();
      if (!text) return;

      const newColumns = columns.map((col) => {
        if (col.id !== columnId) return col;
        return {
          ...col,
          items: [
            ...col.items,
            { id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, content: text },
          ],
        };
      });

      updateAttributes({ columns: newColumns });
      setNewItemText((prev) => ({ ...prev, [columnId]: '' }));
    },
    [columns, newItemText, updateAttributes]
  );

  const removeItem = useCallback(
    (columnId: string, itemId: string) => {
      const newColumns = columns.map((col) => {
        if (col.id !== columnId) return col;
        return {
          ...col,
          items: col.items.filter((item) => item.id !== itemId),
        };
      });
      updateAttributes({ columns: newColumns });
    },
    [columns, updateAttributes]
  );

  const addColumn = useCallback(() => {
    const id = `col-${Date.now()}`;
    updateAttributes({
      columns: [...columns, { id, title: 'NEW', items: [] }],
    });
  }, [columns, updateAttributes]);

  const renameColumn = useCallback(
    (columnId: string, title: string) => {
      const newColumns = columns.map((col) =>
        col.id === columnId ? { ...col, title } : col
      );
      updateAttributes({ columns: newColumns });
    },
    [columns, updateAttributes]
  );

  const removeColumn = useCallback(
    (columnId: string) => {
      updateAttributes({ columns: columns.filter((c) => c.id !== columnId) });
    },
    [columns, updateAttributes]
  );

  return (
    <NodeViewWrapper
      className={`kanban-block my-4 rounded-xl border ${
        selected
          ? 'border-editor-accent shadow-lg shadow-editor-accent/20'
          : 'border-editor-border'
      } bg-editor-surface overflow-hidden`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-editor-bg/50 border-b border-editor-border">
        <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">Kanban Board</span>
        <button
          onClick={addColumn}
          className="px-2 py-0.5 text-xs rounded bg-editor-bg text-editor-muted hover:text-editor-text"
        >
          + Column
        </button>
      </div>

      {/* Board */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-3 p-4 overflow-x-auto min-h-[200px]">
          {columns.map((column) => (
            <div
              key={column.id}
              className={`flex-shrink-0 w-56 rounded-lg border-t-2 ${
                COLUMN_COLORS[column.id] || 'border-editor-border'
              } bg-editor-bg/50`}
            >
              {/* Column header */}
              <div className="flex items-center justify-between px-3 py-2">
                <input
                  value={column.title}
                  onChange={(e) => renameColumn(column.id, e.target.value)}
                  className="text-xs font-bold uppercase tracking-wider bg-transparent text-editor-text border-none outline-none w-full"
                />
                <div className="flex items-center gap-1">
                  <span className="text-xs text-editor-muted">{column.items.length}</span>
                  {columns.length > 1 && (
                    <button
                      onClick={() => removeColumn(column.id)}
                      className="text-xs text-red-400 hover:text-red-300 ml-1"
                      title="Remove column"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* Items */}
              <Droppable droppableId={column.id}>
                {(provided: any, snapshot: any) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`px-2 pb-2 min-h-[100px] transition-colors ${
                      snapshot.isDraggingOver ? 'bg-editor-accent/5' : ''
                    }`}
                  >
                    {column.items.map((item, index) => (
                      <Draggable key={item.id} draggableId={item.id} index={index}>
                        {(dragProvided: any, dragSnapshot: any) => (
                          <div
                            ref={dragProvided.innerRef}
                            {...dragProvided.draggableProps}
                            {...dragProvided.dragHandleProps}
                            className={`group mb-1.5 p-2 rounded-lg text-xs text-editor-text ${
                              dragSnapshot.isDragging
                                ? 'bg-editor-accent/20 shadow-lg'
                                : 'bg-editor-surface hover:bg-editor-bg/80'
                            } border border-editor-border/50 cursor-grab active:cursor-grabbing`}
                          >
                            <div className="flex items-start justify-between">
                              <span className="flex-1">{item.content}</span>
                              <button
                                onClick={() => removeItem(column.id, item.id)}
                                className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300 ml-1 text-xs"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>

              {/* Add item */}
              <div className="px-2 pb-2">
                <div className="flex gap-1">
                  <input
                    value={newItemText[column.id] || ''}
                    onChange={(e) => setNewItemText((prev) => ({ ...prev, [column.id]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && addItem(column.id)}
                    placeholder="Add item..."
                    className="flex-1 text-xs bg-editor-surface border border-editor-border/50 rounded px-2 py-1 text-editor-text placeholder:text-editor-muted/50 focus:outline-none focus:border-editor-accent/50"
                  />
                  <button
                    onClick={() => addItem(column.id)}
                    className="text-xs px-2 py-1 rounded bg-editor-accent/20 text-editor-accent hover:bg-editor-accent/30"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </DragDropContext>
    </NodeViewWrapper>
  );
}
