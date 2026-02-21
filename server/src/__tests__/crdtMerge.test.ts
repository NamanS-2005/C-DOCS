/**
 * CRDT Merge Conflict Simulation Test
 * Run with: npx vitest run src/__tests__/crdtMerge.test.ts
 */
import { describe, it, expect } from 'vitest';
import * as Y from 'yjs';

describe('CRDT Merge Conflict Simulation', () => {
  it('merges concurrent edits from two users without conflict', () => {
    // User A creates a doc
    const docA = new Y.Doc();
    const textA = docA.getText('content');

    // User B creates a doc
    const docB = new Y.Doc();
    const textB = docB.getText('content');

    // Both start with the same content
    textA.insert(0, 'Hello World');
    const stateA1 = Y.encodeStateAsUpdate(docA);
    Y.applyUpdate(docB, stateA1);

    expect(textA.toString()).toBe('Hello World');
    expect(textB.toString()).toBe('Hello World');

    // User A types at the beginning
    textA.insert(0, 'Dear ');

    // User B types at the end (concurrently)
    textB.insert(textB.length, '!');

    // Sync: A -> B
    const updateA = Y.encodeStateAsUpdate(docA, Y.encodeStateVector(docB));
    Y.applyUpdate(docB, updateA);

    // Sync: B -> A
    const updateB = Y.encodeStateAsUpdate(docB, Y.encodeStateVector(docA));
    Y.applyUpdate(docA, updateB);

    // Both should converge to the same state
    expect(textA.toString()).toBe(textB.toString());
    expect(textA.toString()).toContain('Dear');
    expect(textA.toString()).toContain('Hello World');
    expect(textA.toString()).toContain('!');
  });

  it('handles concurrent deletions gracefully', () => {
    const docA = new Y.Doc();
    const textA = docA.getText('content');

    const docB = new Y.Doc();
    const textB = docB.getText('content');

    // Start with shared content
    textA.insert(0, 'ABCDEFG');
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    // A deletes "BCD" (positions 1-4)
    textA.delete(1, 3);

    // B deletes "EFG" (positions 4-7)
    textB.delete(4, 3);

    // Sync both ways
    const updateA = Y.encodeStateAsUpdate(docA, Y.encodeStateVector(docB));
    Y.applyUpdate(docB, updateA);
    const updateB = Y.encodeStateAsUpdate(docB, Y.encodeStateVector(docA));
    Y.applyUpdate(docA, updateB);

    // Both converge
    expect(textA.toString()).toBe(textB.toString());
    expect(textA.toString()).toBe('A');
  });

  it('preserves custom block data through sync', () => {
    const docA = new Y.Doc();
    const blocksA = docA.getArray<Y.Map<any>>('blocks');

    const docB = new Y.Doc();
    const blocksB = docB.getArray<Y.Map<any>>('blocks');

    // A creates a chart block
    const chartBlock = new Y.Map<any>();
    chartBlock.set('type', 'chartBlock');
    chartBlock.set('chartType', 'bar');
    chartBlock.set('data', [
      { name: 'Jan', value: 100 },
      { name: 'Feb', value: 200 },
    ]);
    blocksA.push([chartBlock]);

    // Sync A -> B
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    // B should have the block
    expect(blocksB.length).toBe(1);
    const receivedBlock = blocksB.get(0) as Y.Map<any>;
    expect(receivedBlock.get('type')).toBe('chartBlock');
    expect(receivedBlock.get('chartType')).toBe('bar');
  });

  it('handles concurrent edits to the same Y.Map', () => {
    const docA = new Y.Doc();
    const mapA = docA.getMap('shared');

    const docB = new Y.Doc();
    const mapB = docB.getMap('shared');

    // Both start with same map
    mapA.set('title', 'Original');
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    // A changes title
    mapA.set('title', 'Title by A');

    // B changes a different field
    mapB.set('description', 'Desc by B');

    // Sync
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA, Y.encodeStateVector(docB)));
    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB, Y.encodeStateVector(docA)));

    // Both converge — last-write-wins for 'title', 'description' is from B
    expect(mapA.get('description')).toBe('Desc by B');
    expect(mapB.get('description')).toBe('Desc by B');
    // Both have the same title (CRDT resolved)
    expect(mapA.get('title')).toBe(mapB.get('title'));
  });
});
