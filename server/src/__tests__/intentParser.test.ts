/**
 * Intent Parser Tests
 * Run with: npx vitest run src/__tests__/intentParser.test.ts
 */
import { describe, it, expect } from 'vitest';
import { detectIntentRegex } from '../services/intentParser.js';

describe('Intent Parser — Regex Detection', () => {
  describe('Chart Detection', () => {
    it('detects "Label Value" pairs as bar chart', () => {
      const text = 'Jan 100, Feb 200, Mar 300';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('chart');
      expect(result?.chartType).toBe('bar');
      expect(result?.data).toHaveLength(3);
      expect(result?.data?.[0]).toEqual({ name: 'Jan', value: 100 });
    });

    it('detects "Label: Value" format', () => {
      const text = 'Revenue: 500\nExpenses: 300\nProfit: 200';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('chart');
      expect(result?.data).toHaveLength(3);
    });

    it('infers pie chart when values sum to ~100', () => {
      const text = 'Chrome 65, Firefox 20, Safari 15';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('chart');
      expect(result?.chartType).toBe('pie');
    });

    it('infers line chart with trend keywords', () => {
      const text = 'growth trend Jan 100, Feb 200, Mar 300';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('chart');
      expect(result?.chartType).toBe('line');
    });

    it('returns null for insufficient data points', () => {
      const text = 'Jan 100';
      const result = detectIntentRegex(text);
      expect(result).toBeNull();
    });

    it('returns null for plain text', () => {
      const text = 'This is just a regular paragraph about nothing.';
      const result = detectIntentRegex(text);
      expect(result).toBeNull();
    });
  });

  describe('Code Detection', () => {
    it('detects code fences', () => {
      const text = '```javascript\nconsole.log("hello");\n```';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('code');
      expect(result?.language).toBe('javascript');
      expect(result?.code).toBe('console.log("hello");');
    });

    it('detects python code blocks', () => {
      const text = '```python\nprint("hello world")\n```';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('code');
      expect(result?.language).toBe('python');
    });

    it('defaults language to javascript for unspecified fences', () => {
      const text = '```\nlet x = 42;\n```';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('code');
      expect(result?.language).toBe('javascript');
    });
  });

  describe('Kanban Detection', () => {
    it('detects kanban board structure', () => {
      const text = 'TODO:\n- Buy groceries\n- Clean house\nDONE:\n- Pay bills';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('kanban');
      expect(result?.columns).toHaveLength(2);
      expect(result?.columns?.[0].title).toBe('TODO');
      expect(result?.columns?.[0].items).toHaveLength(2);
      expect(result?.columns?.[1].title).toBe('DONE');
    });

    it('handles multiple kanban columns', () => {
      const text = 'BACKLOG\n- Research\nDOING\n- Development\nDONE\n- Design';
      const result = detectIntentRegex(text);
      expect(result).not.toBeNull();
      expect(result?.type).toBe('kanban');
      expect(result?.columns).toHaveLength(3);
    });
  });
});
