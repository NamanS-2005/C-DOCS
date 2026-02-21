/**
 * RAG Pipeline Tests
 * Run with: npx vitest run src/__tests__/ragPipeline.test.ts
 */
import { describe, it, expect } from 'vitest';
import { chunkDocument } from '../services/ragPipeline.js';

describe('RAG Pipeline', () => {
  describe('Document Chunking', () => {
    it('chunks a simple document into paragraphs', () => {
      const text = 'First paragraph about React.\n\nSecond paragraph about Vue.\n\nThird paragraph about Angular.';
      const chunks = chunkDocument(text);

      expect(chunks).toHaveLength(3);
      expect(chunks[0].text).toBe('First paragraph about React.');
      expect(chunks[1].text).toBe('Second paragraph about Vue.');
      expect(chunks[2].text).toBe('Third paragraph about Angular.');
    });

    it('assigns correct positions', () => {
      const text = 'Hello world.\n\nSecond paragraph.';
      const chunks = chunkDocument(text);

      expect(chunks[0].position.from).toBe(0);
      expect(chunks[0].position.paragraphIndex).toBe(0);
      expect(chunks[1].position.paragraphIndex).toBe(1);
    });

    it('handles empty paragraphs', () => {
      const text = 'Paragraph one.\n\n\n\nParagraph two.';
      const chunks = chunkDocument(text);

      expect(chunks.length).toBeGreaterThanOrEqual(2);
      expect(chunks[0].text).toBe('Paragraph one.');
    });

    it('splits long paragraphs', () => {
      const longParagraph = 'word '.repeat(200); // ~1000 chars
      const chunks = chunkDocument(longParagraph, 100, 20);

      expect(chunks.length).toBeGreaterThan(1);
    });

    it('returns empty array for empty text', () => {
      expect(chunkDocument('')).toHaveLength(0);
      expect(chunkDocument('   ')).toHaveLength(0);
    });
  });
});
