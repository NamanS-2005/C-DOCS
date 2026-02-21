import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { KanbanBlockView } from './KanbanBlockView';

export interface KanbanColumn {
  id: string;
  title: string;
  items: KanbanItem[];
}

export interface KanbanItem {
  id: string;
  content: string;
}

export interface KanbanBlockAttrs {
  columns: KanbanColumn[];
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    kanbanBlock: {
      insertKanbanBlock: (attrs: KanbanBlockAttrs) => ReturnType;
    };
  }
}

export const KanbanBlockNode = Node.create({
  name: 'kanbanBlock',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      columns: {
        default: [
          { id: 'todo', title: 'TODO', items: [] },
          { id: 'doing', title: 'DOING', items: [] },
          { id: 'done', title: 'DONE', items: [] },
        ],
        parseHTML: (el) => {
          try {
            return JSON.parse(el.getAttribute('data-kanban-columns') || '[]');
          } catch {
            return [];
          }
        },
        renderHTML: (attrs) => ({ 'data-kanban-columns': JSON.stringify(attrs.columns) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="kanban-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'kanban-block' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(KanbanBlockView);
  },

  addCommands() {
    return {
      insertKanbanBlock:
        (attrs: KanbanBlockAttrs) =>
        ({ chain }) => {
          return chain()
            .insertContent({
              type: this.name,
              attrs,
            })
            .run();
        },
    };
  },
});
