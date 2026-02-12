import React, { useRef } from 'react';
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

interface Props {
  ydoc: Y.Doc;
  provider: HocuspocusProvider;
}

export function CollaborativeEditor({ ydoc, provider }: Props) {
  const { user } = useUser();

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        history: false, // Yjs handles undo/redo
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
    ],
    editorProps: {
      attributes: {
        class: 'tiptap',
      },
    },
  });

  return (
    <EditorToolbarContext.Provider value={editor}>
      <EditorContent editor={editor} />
    </EditorToolbarContext.Provider>
  );
}
