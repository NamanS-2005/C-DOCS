/**
 * Client-side Intent Detector tests
 * Run with: npx vitest run src/__tests__/intentDetector.test.ts
 */
import { describe, it, expect } from 'vitest';
import { detectIntent, detectChartData, detectCodeBlock, detectKanban } from '../utils/intentDetector';

describe('Client Intent Detector', () => {
  describe('detectChartData', () => {
    it('parses comma-separated label-value pairs', () => {
      const data = detectChartData('Jan: 100, Feb: 200, Mar: 300');
      expect(data).not.toBeNull();
      expect(data).toHaveLength(3);
      expect(data![0]).toEqual({ name: 'Jan', value: 100 });
    });

    it('parses newline-separated pairs', () => {
      const data = detectChartData('Revenue: 500\nExpenses: 300');
      expect(data).toHaveLength(2);
    });

    it('returns null for non-chart text', () => {
      expect(detectChartData('hello world')).toBeNull();
    });
  });

  describe('detectCodeBlock', () => {
    it('detects JS code fences', () => {
      const result = detectCodeBlock('```javascript\nconst x = 1;\n```');
      expect(result).not.toBeNull();
      expect(result?.language).toBe('javascript');
      expect(result?.code).toBe('const x = 1;');
    });

    it('returns null for non-code text', () => {
      expect(detectCodeBlock('hello world')).toBeNull();
    });
  });

  describe('detectKanban', () => {
    it('detects kanban structure', () => {
      const result = detectKanban('TODO:\n- Task 1\nDONE:\n- Task 2');
      expect(result).not.toBeNull();
      expect(result).toHaveLength(2);
    });

    it('returns null for non-kanban text', () => {
      expect(detectKanban('regular text')).toBeNull();
    });
  });

  describe('detectIntent (combined)', () => {
    it('prioritizes code blocks', () => {
      const result = detectIntent('```python\nprint("hello")\n```');
      expect(result.type).toBe('code');
    });

    it('detects chart data', () => {
      const result = detectIntent('Sales: 100, Revenue: 200, Profit: 50');
      expect(result.type).toBe('chart');
    });

    it('falls back to text', () => {
      const result = detectIntent('Just a regular sentence.');
      expect(result.type).toBe('text');
    });
  });
});
