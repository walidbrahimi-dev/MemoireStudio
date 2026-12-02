/* Correction orthographique hors ligne : nspell + dictionnaire Hunspell FR
   copié dans /public/dict. Rien ne quitte la machine. */

import type { Block } from '../model';
import { replaceWord } from '../utils';

export interface SpellIssue {
  word: string;
  count: number;
  suggestions: string[];
  contexts: { blockId: string; before: string; after: string }[];
}

interface Checker {
  correct(word: string): boolean;
  suggest(word: string): string[];
}

let checkerPromise: Promise<Checker | null> | null = null;

async function loadChecker(): Promise<Checker | null> {
  if (!checkerPromise) {
    checkerPromise = (async () => {
      try {
        // @ts-ignore — pas de types pour nspell (import dynamique)
        const mod: any = await import('nspell');
        const nspell = mod.default ?? mod;
        const [aff, dic] = await Promise.all([
          fetch('/dict/fr.aff').then((r) => r.text()),
          fetch('/dict/fr.dic').then((r) => r.text()),
        ]);
        if (!aff || !dic) return null;
        return nspell(aff, dic) as Checker;
      } catch {
        return null;
      }
    })();
  }
  return checkerPromise;
}

const WORD_RE = /[\p{L}]+(?:['’-][\p{L}]+)*/gu;
const isAcronym = (w: string) => w.length >= 2 && w === w.toUpperCase() && /[A-ZÀ-Ý]/.test(w);

export function isIgnorable(word: string, ignored: Set<string>): boolean {
  if (word.length < 3) return true;
  if (/\d/.test(word)) return true;
  if (isAcronym(word)) return true;
  if (ignored.has(word.toLowerCase())) return true;
  return false;
}

/** Vérifie tous les blocs et regroupe par mot (pour « Ignorer partout »). */
export async function checkBlocks(
  blocks: Block[],
  ignored: Set<string>
): Promise<SpellIssue[]> {
  const checker = await loadChecker();
  if (!checker) return [];
  const byWord = new Map<string, SpellIssue>();

  for (const block of blocks) {
    let text = '';
    if (block.type === 'paragraph' || block.type === 'heading') text = block.text;
    else if (block.type === 'list') text = block.items.join('\n');
    else if (block.type === 'table') text = block.rows.map((r) => r.join(' | ')).join('\n');
    if (!text) continue;

    const matches = Array.from(text.matchAll(WORD_RE));
    for (const m of matches) {
      const raw = m[0];
      if (isIgnorable(raw, ignored)) continue;
      if (checker.correct(raw)) continue;
      const lower = raw.toLowerCase();
      const start = m.index ?? 0;
      const before = text.slice(Math.max(0, start - 30), start).replace(/\n/g, ' ').trim();
      const after = text.slice(start + raw.length, start + raw.length + 26).replace(/\n/g, ' ').trim();

      const existing = byWord.get(lower);
      if (existing) {
        existing.count += 1;
        if (existing.contexts.length < 2) existing.contexts.push({ blockId: block.id, before, after });
      } else {
        byWord.set(lower, {
          word: lower,
          count: 1,
          suggestions: checker.suggest(raw).slice(0, 5),
          contexts: [{ blockId: block.id, before, after }],
        });
      }
    }
  }
  return Array.from(byWord.values()).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

/** Applique les remplacements acceptés à tous les blocs. */
export function applySpellFixes(blocks: Block[], fixes: Record<string, string>): Block[] {
  const entries = Object.entries(fixes).filter(([k, v]) => k && v);
  if (!entries.length) return blocks;
  const fixText = (text: string) => entries.reduce((acc, [wrong, right]) => replaceWord(acc, wrong, right), text);

  return blocks.map((b) => {
    if (b.type === 'paragraph' || b.type === 'heading') return { ...b, text: fixText(b.text) };
    if (b.type === 'list') return { ...b, items: b.items.map(fixText) };
    if (b.type === 'table') return { ...b, rows: b.rows.map((r) => r.map(fixText)) };
    return b;
  });
}
