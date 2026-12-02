/* Grammaire en ligne — mode opt-in explicite uniquement.
   LanguageTool public (/v2/check) : le texte est envoyé par tranches < 20 Ko. */

import type { Block } from '../model';

export interface GrammarIssue {
  id: string;
  blockId: string;
  start: number;
  length: number;
  message: string;
  replacements: string[];
  context: string;
  applied: boolean;
}

const LT_URL = 'https://api.languagetool.org/v2/check';
const CHUNK = 18000;

interface LtMatch {
  offset: number;
  length: number;
  message: string;
  replacements: { value: string }[];
}

export async function checkGrammar(text: string): Promise<LtMatch[]> {
  const body = new URLSearchParams();
  body.set('text', text);
  body.set('language', 'fr');
  body.set('enabledOnly', 'false');
  const res = await fetch(LT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: body.toString(),
  });
  if (!res.ok) throw new Error(`LanguageTool : erreur HTTP ${res.status}`);
  const json = (await res.json()) as { matches?: LtMatch[] };
  return json.matches || [];
}

export function blockText(block: Block): string | null {
  if (block.type === 'paragraph' || block.type === 'heading') return block.text;
  if (block.type === 'list') return block.items.join('\n');
  return null;
}

/** Découpe un texte en tranches de phrases, sans dépasser ~18 Ko. */
function chunks(text: string): string[] {
  if (text.length <= CHUNK) return [text];
  const out: string[] = [];
  const sentences = text.split(/(?<=[.!?…])\s+/);
  let current = '';
  for (const s of sentences) {
    if (current.length + s.length + 1 > CHUNK && current) {
      out.push(current);
      current = s;
    } else {
      current = current ? `${current} ${s}` : s;
    }
  }
  if (current) out.push(current);
  return out;
}

export async function checkBlocksGrammar(blocks: Block[]): Promise<GrammarIssue[]> {
  const issues: GrammarIssue[] = [];
  for (const block of blocks) {
    const text = blockText(block);
    if (!text || text.trim().length < 12) continue;
    const parts = chunks(text);
    let offsetBase = 0;
    for (const part of parts) {
      let matches: LtMatch[] = [];
      try {
        matches = await checkGrammar(part);
      } catch (err) {
        // remonte l'erreur au panneau via le message
        throw err;
      }
      for (const m of matches) {
        const start = offsetBase + m.offset;
        issues.push({
          id: `${block.id}:${start}:${m.length}`,
          blockId: block.id,
          start,
          length: m.length,
          message: m.message,
          replacements: (m.replacements || []).map((r) => r.value).slice(0, 4),
          context: part.slice(Math.max(0, m.offset - 32), m.offset + m.length + 32).replace(/\n/g, ' '),
          applied: false,
        });
      }
      offsetBase += part.length;
      // pause pour ne pas marteler l'API publique
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  return issues;
}

/** Applique une correction de grammaire (offset dans le texte du bloc). */
export function applyGrammarFix(blocks: Block[], issue: GrammarIssue, replacement: string): Block[] {
  return blocks.map((b) => {
    if (b.id !== issue.blockId) return b;
    const text = blockText(b);
    if (text == null) return b;
    const next = text.slice(0, issue.start) + replacement + text.slice(issue.start + issue.length);
    if (b.type === 'paragraph' || b.type === 'heading') return { ...b, text: next };
    if (b.type === 'list') return { ...b, items: next.split('\n') };
    return b;
  });
}
