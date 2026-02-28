import React, { createContext, useContext } from 'react';
import { Editor } from '@tiptap/react';
import {
  Bold, Italic, Underline, Strikethrough, Code,
  Heading1, Heading2, Heading3,
  List, ListOrdered, Quote, Minus,
  Undo2, Redo2, Highlighter,
} from 'lucide-react';

export const EditorToolbarContext = createContext<Editor | null>(null);

export function Toolbar() {
  const editor = useContext(EditorToolbarContext);
  if (!editor) return null;

  return (
    <div className="flex items-center gap-0.5 px-4 py-2 border-t border-editor-border bg-editor-bg/30 flex-wrap">
      <ToolbarGroup>
        <ToolBtn
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive('bold')}
          icon={<Bold className="w-4 h-4" />}
          title="Bold"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive('italic')}
          icon={<Italic className="w-4 h-4" />}
          title="Italic"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          active={editor.isActive('underline')}
          icon={<Underline className="w-4 h-4" />}
          title="Underline"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleStrike().run()}
          active={editor.isActive('strike')}
          icon={<Strikethrough className="w-4 h-4" />}
          title="Strikethrough"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          active={editor.isActive('highlight')}
          icon={<Highlighter className="w-4 h-4" />}
          title="Highlight"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleCode().run()}
          active={editor.isActive('code')}
          icon={<Code className="w-4 h-4" />}
          title="Inline Code"
        />
      </ToolbarGroup>

      <Divider />

      <ToolbarGroup>
        <ToolBtn
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          active={editor.isActive('heading', { level: 1 })}
          icon={<Heading1 className="w-4 h-4" />}
          title="Heading 1"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          active={editor.isActive('heading', { level: 2 })}
          icon={<Heading2 className="w-4 h-4" />}
          title="Heading 2"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          active={editor.isActive('heading', { level: 3 })}
          icon={<Heading3 className="w-4 h-4" />}
          title="Heading 3"
        />
      </ToolbarGroup>

      <Divider />

      <ToolbarGroup>
        <ToolBtn
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive('bulletList')}
          icon={<List className="w-4 h-4" />}
          title="Bullet List"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive('orderedList')}
          icon={<ListOrdered className="w-4 h-4" />}
          title="Ordered List"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          active={editor.isActive('blockquote')}
          icon={<Quote className="w-4 h-4" />}
          title="Blockquote"
        />
        <ToolBtn
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          active={false}
          icon={<Minus className="w-4 h-4" />}
          title="Horizontal Rule"
        />
      </ToolbarGroup>

      <Divider />

      <ToolbarGroup>
        <ToolBtn
          onClick={() => editor.chain().focus().undo().run()}
          active={false}
          icon={<Undo2 className="w-4 h-4" />}
          title="Undo"
          disabled={!editor.can().undo()}
        />
        <ToolBtn
          onClick={() => editor.chain().focus().redo().run()}
          active={false}
          icon={<Redo2 className="w-4 h-4" />}
          title="Redo"
          disabled={!editor.can().redo()}
        />
      </ToolbarGroup>
    </div>
  );
}

function ToolBtn({
  onClick,
  active,
  icon,
  title,
  disabled,
}: {
  onClick: () => void;
  active: boolean;
  icon: React.ReactNode;
  title: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded transition-all ${active
          ? 'bg-editor-accent/20 text-editor-accent'
          : disabled
            ? 'text-editor-muted/30 cursor-not-allowed'
            : 'text-editor-muted hover:text-editor-text hover:bg-editor-bg/50'
        }`}
    >
      {icon}
    </button>
  );
}

function ToolbarGroup({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-0.5">{children}</div>;
}

function Divider() {
  return <div className="w-px h-5 bg-editor-border mx-1.5" />;
}
