import { GoogleGenerativeAI } from '@google/generative-ai';

// ── Types ────────────────────────────────────────────────
export interface ChartData {
  name: string;
  value: number;
}

export interface ParsedIntent {
  type: 'chart' | 'code' | 'kanban' | 'text';
  chartType?: 'bar' | 'line' | 'pie';
  data?: ChartData[];
  language?: string;
  code?: string;
  columns?: { id: string; title: string; items: string[] }[];
}

// ── Regex-based client-fast detection ────────────────────
const CHART_PATTERNS = [
  // "Jan 100, Feb 200, Mar 300"
  /(?:(\w+)\s+(\d+(?:\.\d+)?)[,;\n]\s*){2,}/i,
  // "Label: Value" repeated
  /(?:(\w[\w\s]*?):\s*(\d+(?:\.\d+)?)[,;\n]\s*){2,}/i,
  // Markdown-style list of numbers
  /(?:[-*]\s*(\w[\w\s]*?)[-:]\s*(\d+(?:\.\d+)?)[\n]?){2,}/i,
];

const CODE_PATTERN = /^```(\w+)?\n([\s\S]*?)```$/m;

const KANBAN_PATTERNS = [
  /(?:TODO|DOING|DONE|BACKLOG|IN\s*PROGRESS)/i,
  /(?:\[[\s]*\]|\[x\])\s+/i,
];

export function detectIntentRegex(text: string): ParsedIntent | null {
  // Check code blocks first
  const codeMatch = text.match(CODE_PATTERN);
  if (codeMatch) {
    return {
      type: 'code',
      language: codeMatch[1] || 'javascript',
      code: codeMatch[2].trim(),
    };
  }

  // Check kanban patterns
  if (KANBAN_PATTERNS.some((p) => p.test(text))) {
    const columns = parseKanbanText(text);
    if (columns.length > 0) {
      return { type: 'kanban', columns };
    }
  }

  // Check chart patterns — "Label Value" pairs
  const chartData = parseChartData(text);
  if (chartData && chartData.length >= 2) {
    const chartType = inferChartType(text, chartData);
    return { type: 'chart', chartType, data: chartData };
  }

  return null;
}

function parseChartData(text: string): ChartData[] | null {
  const results: ChartData[] = [];

  // Pattern: "Label Value" or "Label: Value"
  const lines = text.split(/[,;\n]+/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    // "Jan 100" or "Jan: 100" or "Jan - 100"
    const match = line.match(/^([A-Za-z][\w\s]*?)[\s:\-]+(\d+(?:\.\d+)?)$/);
    if (match) {
      results.push({ name: match[1].trim(), value: parseFloat(match[2]) });
    }
  }

  return results.length >= 2 ? results : null;
}

function inferChartType(text: string, data: ChartData[]): 'bar' | 'line' | 'pie' {
  const lower = text.toLowerCase();
  if (lower.includes('pie') || lower.includes('percentage') || lower.includes('share')) {
    return 'pie';
  }
  if (lower.includes('trend') || lower.includes('growth') || lower.includes('over time') || lower.includes('line')) {
    return 'line';
  }
  // If data values sum to ~100, might be pie
  const sum = data.reduce((s, d) => s + d.value, 0);
  if (Math.abs(sum - 100) < 5 && data.length <= 8) {
    return 'pie';
  }
  return 'bar';
}

function parseKanbanText(text: string): { id: string; title: string; items: string[] }[] {
  const columns: { id: string; title: string; items: string[] }[] = [];
  const lines = text.split('\n');

  let currentColumn: { id: string; title: string; items: string[] } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Column header detection
    const headerMatch = trimmed.match(/^(?:#+\s*)?(TODO|DOING|DONE|BACKLOG|IN\s*PROGRESS|REVIEW)\s*:?\s*$/i);
    if (headerMatch) {
      currentColumn = {
        id: headerMatch[1].toLowerCase().replace(/\s+/g, '-'),
        title: headerMatch[1].toUpperCase(),
        items: [],
      };
      columns.push(currentColumn);
      continue;
    }

    // Item detection
    const itemMatch = trimmed.match(/^[-*•]\s+(.+)$/) || trimmed.match(/^\[[\sx]?\]\s+(.+)$/);
    if (itemMatch && currentColumn) {
      currentColumn.items.push(itemMatch[1].trim());
    }
  }

  return columns;
}

// ── LLM-based fallback parser ────────────────────────────
function getGenAI(): GoogleGenerativeAI {
  return new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
}

function getChatModel(): string {
  return process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
}

const SYSTEM_PROMPT = `You are a document intent parser. Given user text, return STRICT JSON (no markdown, no explanation) with one of these structures:

For charts:
{"type":"chart","chartType":"bar|line|pie","data":[{"name":"Label","value":123}]}

For code:
{"type":"code","language":"python","code":"print('hello')"}

For kanban:
{"type":"kanban","columns":[{"id":"todo","title":"TODO","items":["Task 1"]}]}

For plain text that doesn't map to any component:
{"type":"text"}

ONLY return valid JSON. No markdown fences.`;

export async function parseIntentWithLLM(text: string): Promise<ParsedIntent> {
  try {
    const genAI = getGenAI();
    const modelName = getChatModel();
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: SYSTEM_PROMPT,
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 1024 },
    });

    const raw = result.response.text()?.trim() || '{"type":"text"}';

    // Strip markdown fences if present
    const cleaned = raw.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as ParsedIntent;

    // Validate structure
    if (!parsed.type || !['chart', 'code', 'kanban', 'text'].includes(parsed.type)) {
      return { type: 'text' };
    }

    if (parsed.type === 'chart') {
      if (!parsed.chartType || !['bar', 'line', 'pie'].includes(parsed.chartType)) {
        parsed.chartType = 'bar';
      }
      if (!Array.isArray(parsed.data) || parsed.data.length === 0) {
        return { type: 'text' };
      }
      // Validate each data point
      parsed.data = parsed.data
        .filter((d) => typeof d.name === 'string' && typeof d.value === 'number')
        .map((d) => ({ name: String(d.name), value: Number(d.value) }));
      if (parsed.data.length < 2) return { type: 'text' };
    }

    return parsed;
  } catch (err) {
    console.error('[IntentParser] LLM parse failed:', err);
    return { type: 'text' };
  }
}

// ── Combined: regex first, LLM fallback ──────────────────
export async function parseIntent(text: string): Promise<ParsedIntent> {
  const regexResult = detectIntentRegex(text);
  if (regexResult) return regexResult;
  return parseIntentWithLLM(text);
}
