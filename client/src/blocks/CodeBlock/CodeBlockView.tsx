import React, { useState, useCallback } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { SandpackProvider, SandpackCodeEditor, SandpackPreview } from '@codesandbox/sandpack-react';

const API_URL = import.meta.env.VITE_API_URL || '';

export function CodeBlockView({ node, updateAttributes, selected }: NodeViewProps) {
  const { language, code } = node.attrs as { language: string; code: string };
  const [explanation, setExplanation] = useState<string | null>(null);
  const [fixedCode, setFixedCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [localCode, setLocalCode] = useState(code);

  const handleExplain = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/explain-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language }),
      });
      const data = await res.json();
      setExplanation(data.explanation || 'No explanation available.');
    } catch {
      setExplanation('Failed to explain code.');
    } finally {
      setLoading(false);
    }
  }, [code, language]);

  const handleFix = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/ai/fix-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language }),
      });
      const data = await res.json();
      if (data.fixedCode) {
        setFixedCode(data.fixedCode);
      }
    } catch {
      setFixedCode(null);
    } finally {
      setLoading(false);
    }
  }, [code, language]);

  const handleApplyFix = () => {
    if (fixedCode) {
      updateAttributes({ code: fixedCode });
      setLocalCode(fixedCode);
      setFixedCode(null);
    }
  };

  const handleSaveCode = () => {
    updateAttributes({ code: localCode });
    setEditMode(false);
  };

  const isSandpackSupported = ['javascript', 'typescript', 'html', 'css', 'jsx', 'tsx'].includes(language);

  const getSandpackTemplate = () => {
    if (['jsx', 'tsx', 'javascript', 'typescript'].includes(language)) return 'react';
    if (language === 'html') return 'vanilla';
    return 'vanilla';
  };

  return (
    <NodeViewWrapper
      className={`code-runner-block my-4 rounded-xl border ${
        selected
          ? 'border-editor-accent shadow-lg shadow-editor-accent/20'
          : 'border-editor-border'
      } bg-editor-surface overflow-hidden`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-editor-bg/50 border-b border-editor-border">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-green-400 uppercase tracking-wider">Code</span>
          <span className="text-xs text-editor-muted bg-editor-bg px-2 py-0.5 rounded">{language}</span>
        </div>
        <div className="flex items-center gap-1">
          {isSandpackSupported && (
            <button
              onClick={() => setShowPreview(!showPreview)}
              className="px-2 py-0.5 text-xs rounded bg-editor-bg text-editor-muted hover:text-editor-text"
            >
              {showPreview ? 'Hide Preview' : 'Preview'}
            </button>
          )}
          <button
            onClick={handleExplain}
            disabled={loading}
            className="px-2 py-0.5 text-xs rounded bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 disabled:opacity-50"
          >
            {loading ? '...' : 'Explain'}
          </button>
          <button
            onClick={handleFix}
            disabled={loading}
            className="px-2 py-0.5 text-xs rounded bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 disabled:opacity-50"
          >
            Fix
          </button>
          <button
            onClick={editMode ? handleSaveCode : () => { setLocalCode(code); setEditMode(true); }}
            className="px-2 py-0.5 text-xs rounded bg-editor-bg text-editor-muted hover:text-editor-text"
          >
            {editMode ? 'Save' : 'Edit'}
          </button>
        </div>
      </div>

      {/* Code Display / Editor */}
      {editMode ? (
        <textarea
          value={localCode}
          onChange={(e) => setLocalCode(e.target.value)}
          className="w-full h-48 bg-[#0d1117] text-green-300 font-mono text-sm p-4 resize-none focus:outline-none border-none"
          spellCheck={false}
        />
      ) : (
        <pre className="bg-[#0d1117] p-4 overflow-x-auto max-h-80">
          <code className="text-sm font-mono text-green-300 whitespace-pre">{code}</code>
        </pre>
      )}

      {/* Sandpack Preview */}
      {showPreview && isSandpackSupported && (
        <div className="border-t border-editor-border">
          <SandpackProvider
            template={getSandpackTemplate() as any}
            files={{
              '/App.js': { code, active: true },
            }}
            theme="dark"
          >
            <div className="grid grid-cols-2 gap-0">
              <SandpackCodeEditor style={{ height: 200 }} readOnly />
              <SandpackPreview style={{ height: 200 }} />
            </div>
          </SandpackProvider>
        </div>
      )}

      {/* Explanation */}
      {explanation && (
        <div className="border-t border-editor-border p-4 bg-blue-500/5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-blue-400 uppercase">Explanation</span>
            <button
              onClick={() => setExplanation(null)}
              className="text-xs text-editor-muted hover:text-editor-text"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-editor-text whitespace-pre-wrap">{explanation}</p>
        </div>
      )}

      {/* Fixed Code Suggestion */}
      {fixedCode && (
        <div className="border-t border-editor-border p-4 bg-yellow-500/5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-yellow-400 uppercase">Suggested Fix</span>
            <div className="flex gap-1">
              <button
                onClick={handleApplyFix}
                className="px-2 py-0.5 text-xs rounded bg-green-500/20 text-green-400 hover:bg-green-500/30"
              >
                Apply
              </button>
              <button
                onClick={() => setFixedCode(null)}
                className="text-xs text-editor-muted hover:text-editor-text"
              >
                Dismiss
              </button>
            </div>
          </div>
          <pre className="bg-[#0d1117] p-3 rounded overflow-x-auto">
            <code className="text-sm font-mono text-yellow-300">{fixedCode}</code>
          </pre>
        </div>
      )}
    </NodeViewWrapper>
  );
}
