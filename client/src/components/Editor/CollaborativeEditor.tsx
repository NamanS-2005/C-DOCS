import React, { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import Underline from '@tiptap/extension-underline';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { useUser } from '../../context/UserContext';
import { EditorToolbarContext } from './Toolbar';
import { ChartBlockNode } from '../../blocks/ChartBlock/ChartBlockNode';
import { CodeBlockNode } from '../../blocks/CodeBlock/CodeBlockNode';
import { KanbanBlockNode } from '../../blocks/KanbanBlock/KanbanBlockNode';
import { detectIntent } from '../../utils/intentDetector';

interface Props {
  ydoc: Y.Doc;
  provider: HocuspocusProvider;
  onDocumentTextChange?: (text: string) => void;
}

export interface CollaborativeEditorRef {
  getPlainText: () => string;
  scrollToPosition: (from: number, to: number) => void;
  insertQuoteBlock: (text: string) => void;
}

export const CollaborativeEditor = forwardRef<CollaborativeEditorRef, Props>(
  function CollaborativeEditor({ ydoc, provider, onDocumentTextChange }, ref) {
    const { user } = useUser();
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          history: false,
          codeBlock: false, // We use our custom code runner block
        }),
        Collaboration.configure({
          document: ydoc,
        }),
        CollaborationCursor.configure({
          provider,
          user: {
            name: user.name,
            color: user.color,
          },
        }),
        Placeholder.configure({
          placeholder: 'Start typing... Your changes sync in real-time across all connected users.',
        }),
        Highlight.configure({ multicolor: true }),
        Underline,
        TextStyle,
        Color,
        ChartBlockNode,
        CodeBlockNode,
        KanbanBlockNode,
      ],
      editorProps: {
        attributes: {
          class: 'tiptap',
        },
      },
      onUpdate: ({ editor: e }) => {
        // Debounced text change notification for RAG ingestion
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
          onDocumentTextChange?.(e.getText());
        }, 2000);
      },
    });

    // Expose imperative methods
    useImperativeHandle(ref, () => ({
      getPlainText: () => editor?.getText() || '',
      scrollToPosition: (from: number, to: number) => {
        if (!editor) return;
        try {
          // Highlight the citation range
          editor
            .chain()
            .focus()
            .setTextSelection({ from, to })
            .scrollIntoView()
            .run();

          // Flash highlight effect
          const element = document.querySelector('.tiptap .is-active, .tiptap .ProseMirror-selectednode');
          if (element) {
            element.classList.add('citation-flash');
            setTimeout(() => element.classList.remove('citation-flash'), 2000);
          }
        } catch {
          // Position might be out of range — ignore
        }
      },
      insertQuoteBlock: (text: string) => {
        editor?.chain().focus().insertContent({
          type: 'blockquote',
          content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
        }).run();
      },
    }));

    return (
      <EditorToolbarContext.Provider value={editor}>
        <EditorContent editor={editor} />
      </EditorToolbarContext.Provider>
    );
  }
);
