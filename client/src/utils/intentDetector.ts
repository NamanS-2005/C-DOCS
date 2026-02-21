/**
 * Client-side regex-based intent detection.
 * Used to detect chart data, code blocks, and kanban patterns in real-time
 * without requiring a server round-trip.
 */

export interface ChartDataPoint {
  name: string;
  value: number;
}

export interface DetectedIntent {
  type: 'chart' | 'code' | 'kanban' | 'text';
  chartType?: 'bar' | 'line' | 'pie';
  data?: ChartDataPoint[];
  language?: string;
  code?: string;
  columns?: { id: string; title: string; items: string[] }[];
}

// ── Chart Detection ──────────────────────────────────────
const CHART_REGEX_PATTERNS = [
  // "Jan 100, Feb 200, Mar 300"
  /^(?:(\w+)\s+(\d+(?:\.\d+)?)\s*[,;\n]\s*)+(\w+)\s+(\d+(?:\.\d+)?)$/m,
  // "Label: Value" repeated
  /(?:^(\w[\w\s]*?):\s*(\d+(?:\.\d+)?)\s*$\n?){2,}/m,
];

export function detectChartData(text: string): ChartDataPoint[] | null {
  const results: ChartDataPoint[] = [];
  const lines = text.split(/[,;\n]+/).map((l) => l.trim()).filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([A-Za-z][\w\s]*?)[\s:\-]+(\d+(?:\.\d+)?)$/);
    if (match) {
      results.push({ name: match[1].trim(), value: parseFloat(match[2]) });
    }
  }

  return results.length >= 2 ? results : null;
}

export function inferChartType(text: string, data: ChartDataPoint[]): 'bar' | 'line' | 'pie' {
  const lower = text.toLowerCase();
  if (lower.includes('pie') || lower.includes('percentage') || lower.includes('share')) return 'pie';
  if (lower.includes('trend') || lower.includes('growth') || lower.includes('line')) return 'line';

  const sum = data.reduce((s, d) => s + d.value, 0);
  if (Math.abs(sum - 100) < 5 && data.length <= 8) return 'pie';

  return 'bar';
}

// ── Code Block Detection ─────────────────────────────────
const CODE_FENCE_REGEX = /^```(\w+)?\n([\s\S]*?)```$/m;

export function detectCodeBlock(text: string): { language: string; code: string } | null {
  const match = text.match(CODE_FENCE_REGEX);
  if (match) {
    return {
      language: match[1] || 'javascript',
      code: match[2].trim(),
    };
  }
  return null;
}

// ── Kanban Detection ─────────────────────────────────────
const KANBAN_HEADERS = /^(?:#+\s*)?(TODO|DOING|DONE|BACKLOG|IN\s*PROGRESS|REVIEW)\s*:?\s*$/im;

export function detectKanban(text: string): { id: string; title: string; items: string[] }[] | null {
  if (!KANBAN_HEADERS.test(text)) return null;

  const columns: { id: string; title: string; items: string[] }[] = [];
  const lines = text.split('\n');
  let current: typeof columns[0] | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const headerMatch = trimmed.match(/^(?:#+\s*)?(TODO|DOING|DONE|BACKLOG|IN\s*PROGRESS|REVIEW)\s*:?\s*$/i);
    if (headerMatch) {
      current = {
        id: headerMatch[1].toLowerCase().replace(/\s+/g, '-'),
        title: headerMatch[1].toUpperCase(),
        items: [],
      };
      columns.push(current);
      continue;
    }

    const itemMatch = trimmed.match(/^[-*•]\s+(.+)$/) || trimmed.match(/^\[[\sx]?\]\s+(.+)$/);
    if (itemMatch && current) {
      current.items.push(itemMatch[1].trim());
    }
  }

  return columns.length > 0 ? columns : null;
}

// ── Combined detector ────────────────────────────────────
export function detectIntent(text: string): DetectedIntent {
  // Code blocks (highest priority)
  const codeResult = detectCodeBlock(text);
  if (codeResult) {
    return { type: 'code', ...codeResult };
  }

  // Kanban
  const kanbanResult = detectKanban(text);
  if (kanbanResult) {
    return { type: 'kanban', columns: kanbanResult };
  }

  // Chart data
  const chartData = detectChartData(text);
  if (chartData) {
    return {
      type: 'chart',
      chartType: inferChartType(text, chartData),
      data: chartData,
    };
  }

  return { type: 'text' };
}
