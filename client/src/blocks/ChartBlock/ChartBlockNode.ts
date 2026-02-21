import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { ChartBlockView } from './ChartBlockView';

export interface ChartDataPoint {
  name: string;
  value: number;
}

export interface ChartBlockAttrs {
  chartType: 'bar' | 'line' | 'pie';
  data: ChartDataPoint[];
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    chartBlock: {
      insertChartBlock: (attrs: ChartBlockAttrs) => ReturnType;
    };
  }
}

export const ChartBlockNode = Node.create({
  name: 'chartBlock',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      chartType: {
        default: 'bar',
        parseHTML: (el) => el.getAttribute('data-chart-type') || 'bar',
        renderHTML: (attrs) => ({ 'data-chart-type': attrs.chartType }),
      },
      data: {
        default: [],
        parseHTML: (el) => {
          try {
            return JSON.parse(el.getAttribute('data-chart-data') || '[]');
          } catch {
            return [];
          }
        },
        renderHTML: (attrs) => ({ 'data-chart-data': JSON.stringify(attrs.data) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="chart-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'chart-block' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChartBlockView);
  },

  addCommands() {
    return {
      insertChartBlock:
        (attrs: ChartBlockAttrs) =>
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
