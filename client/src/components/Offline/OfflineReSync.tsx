import React, { useState, useEffect } from 'react';
import * as Y from 'yjs';
import { WifiOff, Check, X, RefreshCw } from 'lucide-react';

interface DiffResult {
  before: Uint8Array;
  after: Uint8Array;
}

interface Props {
  ydoc: Y.Doc;
  getOfflineDiff: () => DiffResult | null;
  onDismiss: () => void;
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged';
  text: string;
}

export function OfflineReSync({ ydoc, getOfflineDiff, onDismiss }: Props) {
  const [diffLines, setDiffLines] = useState<DiffLine[]>([]);
  const [beforeText, setBeforeText] = useState('');
  const [afterText, setAfterText] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    computeDiff();
  }, []);

  function computeDiff() {
    setLoading(true);

    const diff = getOfflineDiff();
    if (!diff) {
      onDismiss();
      return;
    }

    try {
      // Reconstruct "before" document
      const beforeDoc = new Y.Doc();
      Y.applyUpdate(beforeDoc, diff.before);
      const beforeXml = beforeDoc.getXmlFragment('default');
      const bText = extractText(beforeXml);
      setBeforeText(bText);

      // Current state = "after"
      const afterDoc = new Y.Doc();
      Y.applyUpdate(afterDoc, diff.after);
      const afterXml = afterDoc.getXmlFragment('default');
      const aText = extractText(afterXml);
      setAfterText(aText);

      // Simple line-by-line diff
      const bLines = bText.split('\n');
      const aLines = aText.split('\n');

      const lines: DiffLine[] = [];
      const maxLen = Math.max(bLines.length, aLines.length);

      for (let i = 0; i < maxLen; i++) {
        const bLine = bLines[i];
        const aLine = aLines[i];

        if (bLine === undefined) {
          lines.push({ type: 'added', text: aLine || '' });
        } else if (aLine === undefined) {
          lines.push({ type: 'removed', text: bLine });
        } else if (bLine !== aLine) {
          lines.push({ type: 'removed', text: bLine });
          lines.push({ type: 'added', text: aLine });
        } else {
          lines.push({ type: 'unchanged', text: bLine });
        }
      }

      setDiffLines(lines);
      // Temp docs will be GC'd
    } catch (err) {
      console.error('Diff computation failed:', err);
    }

    setLoading(false);
  }

  if (loading) {
    return (
      <DiffModal onDismiss={onDismiss}>
        <div className="flex items-center justify-center py-8">
          <RefreshCw className="w-6 h-6 text-editor-accent animate-spin mr-3" />
          <span className="text-editor-muted">Computing changes...</span>
        </div>
      </DiffModal>
    );
  }

  const hasChanges = diffLines.some((l) => l.type !== 'unchanged');

  return (
    <DiffModal onDismiss={onDismiss}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <WifiOff className="w-5 h-5 text-editor-accent" />
          <h2 className="text-lg font-bold text-white">Offline Changes Detected</h2>
        </div>
        <button onClick={onDismiss} className="p-1 hover:bg-editor-bg rounded transition-colors">
          <X className="w-5 h-5 text-editor-muted" />
        </button>
      </div>

      <p className="text-sm text-editor-muted mb-4">
        You made changes while offline. The CRDT has automatically merged structural conflicts.
        Review the logical diff below:
      </p>

      {/* Diff View */}
      {hasChanges ? (
        <div className="max-h-80 overflow-y-auto border border-editor-border rounded-lg bg-editor-bg p-4 font-mono text-sm">
          {diffLines.map((line, idx) => (
            <div
              key={idx}
              className={`px-2 py-0.5 ${
                line.type === 'added'
                  ? 'diff-added'
                  : line.type === 'removed'
                  ? 'diff-removed'
                  : 'text-editor-text/60'
              }`}
            >
              <span className="inline-block w-5 text-right mr-3 text-editor-muted/50">
                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
              </span>
              {line.text || '\u00A0'}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-editor-muted">
          <Check className="w-8 h-8 mx-auto mb-2 text-green-400" />
          <p>No logical conflicts detected. All changes merged cleanly!</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3 mt-4">
        <button
          onClick={onDismiss}
          className="px-4 py-2 bg-editor-accent hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Check className="w-4 h-4 inline mr-1" />
          Accept & Close
        </button>
      </div>
    </DiffModal>
  );
}

function DiffModal({ children, onDismiss }: { children: React.ReactNode; onDismiss: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-editor-surface border border-editor-border rounded-xl w-full max-w-2xl mx-4 p-6 shadow-2xl">
        {children}
      </div>
    </div>
  );
}

function extractText(fragment: Y.XmlFragment): string {
  let text = '';
  fragment.forEach((item) => {
    if (item instanceof Y.XmlText) {
      text += item.toString();
    } else if (item instanceof Y.XmlElement) {
      text += extractText(item) + '\n';
    }
  });
  return text.trim();
}
