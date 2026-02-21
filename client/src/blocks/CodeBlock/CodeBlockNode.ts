import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { CodeBlockView } from './CodeBlockView';

export interface CodeBlockAttrs {
  language: string;
  code: string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    codeRunnerBlock: {
      insertCodeRunnerBlock: (attrs: CodeBlockAttrs) => ReturnType;
    };
  }
}

export const CodeBlockNode = Node.create({
  name: 'codeRunnerBlock',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      language: {
        default: 'javascript',
        parseHTML: (el) => el.getAttribute('data-language') || 'javascript',
        renderHTML: (attrs) => ({ 'data-language': attrs.language }),
      },
      code: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-code') || '',
        renderHTML: (attrs) => ({ 'data-code': attrs.code }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="code-runner-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'code-runner-block' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },

  addCommands() {
    return {
      insertCodeRunnerBlock:
        (attrs: CodeBlockAttrs) =>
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
