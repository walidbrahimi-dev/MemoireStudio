/* Références bibliographiques : lecture (BibTeX, RIS, DOCX/TXT heuristique) et mise en forme. */

import type { Reference, RefType } from '../model';
import { uid } from '../utils';

const clean = (s: string) =>
  s
    .replace(/^[{"]+|[}"]+$/g, '')
    .replace(/\\&/g, '&')
    .replace(/\\[a-z]+/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const splitAuthors = (raw: string): string[] =>
  raw
    .split(/\s+and\s+|;|(?<=[a-zà-ÿ])\.\s*,\s*(?=[A-ZÀ-Ý])/u)
    .map(clean)
    .filter((a) => a.length > 1);

const base = (): Omit<Reference, 'id' | 'type' | 'authors' | 'title' | 'year'> => ({});

/* ------------------------------- BibTeX -------------------------------- */

function parseBibtex(text: string): Reference[] {
  const refs: Reference[] = [];
  const entries = text.split(/@(?=[a-zA-Z]+\s*[{(])/).filter(Boolean);
  for (const entry of entries) {
    const head = /^([a-zA-Z]+)\s*[{(]\s*([^,]*),/.exec(entry);
    if (!head) continue;
    const kind = head[1].toLowerCase();
    const fields = new Map<string, string>();
    const re = /(\w+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|[^,\n]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(entry))) fields.set(m[1].toLowerCase(), clean(m[2]));

    const type: RefType =
      kind === 'book' ? 'book'
      : kind === 'inproceedings' || kind === 'incollection' ? 'chapter'
      : kind === 'phdthesis' || kind === 'mastersthesis' ? 'thesis'
      : kind === 'misc' || kind === 'online' ? 'web'
      : kind === 'article' ? 'article'
      : 'other';

    refs.push({
      id: uid('ref'),
      type,
      authors: fields.has('author') ? splitAuthors(fields.get('author')!) : [],
      title: fields.get('title') || fields.get('booktitle') || '',
      year: (fields.get('year') || '').replace(/[^\d]/g, '').slice(0, 4),
      journal: fields.get('journal') || fields.get('journaltitle'),
      volume: fields.get('volume'),
      issue: fields.get('number'),
      pages: fields.get('pages')?.replace(/--/g, '–'),
      publisher: fields.get('publisher'),
      place: fields.get('address') || fields.get('location'),
      edition: fields.get('edition'),
      url: fields.get('url'),
      doi: fields.get('doi'),
      school: fields.get('school'),
      booktitle: fields.get('booktitle'),
    });
  }
  return refs;
}

/* --------------------------------- RIS -------------------------------- */

function parseRis(text: string): Reference[] {
  const refs: Reference[] = [];
  const records = text.split(/^\s*ER\s{0,2}-\s*$/m);
  for (const rec of records) {
    const lines = rec.split(/\r?\n/).filter(Boolean);
    if (!lines.length) continue;
    const f = new Map<string, string[]>();
    for (const line of lines) {
      const m = /^([A-Z][A-Z0-9])\s{2}-\s?(.*)$/.exec(line);
      if (!m) continue;
      const list = f.get(m[1]) || [];
      list.push(m[2].trim());
      f.set(m[1], list);
    }
    if (!f.size) continue;
    const first = (k: string) => f.get(k)?.[0];
    const ty = (first('TY') || 'GEN').toUpperCase();
    const type: RefType =
      ty === 'JOUR' ? 'article'
      : ty === 'BOOK' ? 'book'
      : ty === 'CHAP' ? 'chapter'
      : ty === 'THES' ? 'thesis'
      : ty === 'ELEC' || ty === 'WEB' ? 'web'
      : 'other';
    const authors = [...(f.get('AU') || []), ...(f.get('A1') || [])].map(clean).filter(Boolean);
    refs.push({
      id: uid('ref'),
      type,
      authors,
      title: clean(first('TI') || first('T1') || ''),
      year: (first('PY') || first('Y1') || '').slice(0, 4),
      journal: clean(first('JO') || first('JA') || first('T2') || ''),
      volume: first('VL'),
      issue: first('IS'),
      pages: first('SP') ? `${first('SP')}-${first('EP') || ''}`.replace(/-$/, '') : undefined,
      publisher: clean(first('PB') || ''),
      place: clean(first('CY') || ''),
      url: first('UR'),
      doi: first('DO'),
    });
  }
  return refs;
}

/* --------------------------- DOCX / TXT -------------------------------- */

const YEAR_RE = /\b(1[5-9]\d{2}|20\d{2})\b/;

function guessType(line: string): RefType {
  if (/https?:\/\//i.test(line)) return 'web';
  if (/\b(?:thèse|mémoire|doctoral|ph\.?\s?d)/i.test(line)) return 'thesis';
  if (/\b(?:in|dans)\s*:/i.test(line)) return 'chapter';
  return 'article';
}

function parseHeuristic(text: string): Reference[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 25);
  const refs: Reference[] = [];
  for (const line of lines) {
    const year = YEAR_RE.exec(line)?.[1] || '';
    const type = guessType(line);
    const body = line.replace(/^\[?\d+\]?\s*[.)]?\s*/, '');
    // Auteur : segment avant le premier point (s'il ressemble à un nom).
    const segments = body.split(/\.\s+/);
    const firstSeg = segments[0] || '';
    const looksAuthor = /^[A-ZÀ-Ý][^.]{2,80}$/.test(firstSeg) && firstSeg.split(/\s+/).length <= 8;
    const authors = looksAuthor
      ? firstSeg.split(/\s*,\s*|,\s*(?=[A-ZÀ-Ý])/).map(clean).filter((a) => a && a.length > 1)
      : [];
    const rest = (looksAuthor ? segments.slice(1) : segments).join('. ');
    const sentences = rest.split(/(?<=\.)\s+/);
    const title = clean(sentences[0] || rest).slice(0, 240);
    refs.push({
      id: uid('ref'),
      type,
      authors,
      title,
      year,
      journal: undefined,
      url: /https?:\/\/\S+/.exec(line)?.[0],
      raw: line,
    });
  }
  return refs;
}

export function parseReferences(text: string, filename: string): Reference[] {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  if (ext === 'bib' || /@\w+\s*[{(]/.test(text)) return parseBibtex(text);
  if (ext === 'ris' || /^\s*TY\s{2}-/m.test(text)) return parseRis(text);
  return parseHeuristic(text);
}

/* ------------------------------ Formatage ------------------------------ */

const ACCENTS = /[À-ÖØ-öø-ÿ]/;

function splitName(style: 'natural' | 'apa' | 'ieee', author: string): string {
  const parts = author.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return author;
  const last = parts[parts.length - 1];
  const initials = parts.slice(0, -1).map((p) => (p[0] || '').toUpperCase() + '.');
  if (style === 'apa') return `${last}, ${initials.join(' ')}`;
  if (style === 'ieee') {
    const given = parts.slice(0, -1).map((p) => (p[0] || '').toUpperCase() + '.');
    return `${given.join(' ')} ${last}`;
  }
  return `${last.toUpperCase()}, ${parts.slice(0, -1).join(' ')}`;
}

function authorsString(style: 'natural' | 'apa' | 'ieee', authors: string[]): string {
  if (!authors.length) return '';
  const formatted = authors.map((a) => splitName(style, a));
  if (style === 'apa') {
    if (formatted.length === 1) return formatted[0];
    if (formatted.length <= 20) return formatted.slice(0, -1).join(', ') + ', & ' + formatted[formatted.length - 1];
    return formatted.slice(0, 19).join(', ') + ', … ' + formatted[formatted.length - 1];
  }
  if (style === 'ieee') {
    if (formatted.length === 1) return formatted[0];
    return formatted.slice(0, -1).join(', ') + ' and ' + formatted[formatted.length - 1];
  }
  if (formatted.length === 1) return formatted[0];
  return formatted.slice(0, -1).join(' ; ') + ' ; ' + formatted[formatted.length - 1];
}

const dash = (pages: string) => pages.replace(/-/g, '–');
const firstN = (year: string) => year.slice(0, 4);
const pagesLabel = (style: 'iso' | 'apa' | 'ieee', pages?: string) => {
  if (!pages) return '';
  return style === 'iso' ? `p. ${dash(pages)}` : `pp. ${dash(pages)}`;
};

function formatIso(r: Reference): string {
  if (r.raw && !r.title) return r.raw;
  const a = authorsString('natural', r.authors);
  const head = a ? `${a}. ` : '';
  const year = firstN(r.year);
  if (r.type === 'article') {
    return `${head}${r.title}. In : ${r.journal || ''}${r.volume ? `, vol. ${r.volume}` : ''}${
      r.issue ? `, n° ${r.issue}` : ''
    }${r.pages ? `, ${pagesLabel('iso', r.pages)}` : ''}${year ? `, ${year}` : ''}.${
      r.doi ? ` DOI : ${r.doi}.` : ''
    }`;
  }
  if (r.type === 'book' || r.type === 'chapter') {
    const place = r.place ? ` ${r.place}` : '';
    return `${head}${r.title}${r.edition ? `, ${r.edition} éd.` : ''}.${place} : ${r.publisher || ''}${
      year ? `, ${year}` : ''
    }.${r.pages ? ` ${pagesLabel('iso', r.pages)}.` : ''}`;
  }
  if (r.type === 'thesis') {
    return `${head}${r.title}${r.school ? `. Thèse, ${r.school}` : ''}${r.place ? `, ${r.place}` : ''}${
      year ? `, ${year}` : ''
    }.`;
  }
  if (r.type === 'web') {
    return `${head}${r.title}. [en ligne]${year ? ` ${year}` : ''}. ${r.url ? `Disponible : ${r.url}.` : ''}${
      r.doi ? ` DOI : ${r.doi}.` : ''
    }`;
  }
  return `${head}${r.title}${year ? `. ${year}` : ''}.`;
}

function formatApa(r: Reference): string {
  if (r.raw && !r.title) return r.raw;
  const a = authorsString('apa', r.authors);
  const year = firstN(r.year) || 's. d.';
  const head = a ? (a.endsWith('.') ? `${a} ` : `${a}. `) : '';
  const tail = r.doi
    ? ` https://doi.org/${r.doi.replace(/^https?:\/\/doi\.org\//, '')}`
    : r.url
      ? ` ${r.url}`
      : '';
  if (r.type === 'article') {
    return `${head}(${year}). ${r.title}. ${r.journal || ''}${r.volume ? `, ${r.volume}` : ''}${
      r.issue ? `(${r.issue})` : ''
    }${r.pages ? `, ${pagesLabel('apa', r.pages)}` : ''}.${tail}`;
  }
  if (r.type === 'book' || r.type === 'chapter') {
    return `${head}(${year}). ${r.title}${r.edition ? ` (${r.edition} éd.)` : ''}. ${r.publisher || ''}.${
      r.pages ? ` ${pagesLabel('apa', r.pages)}.` : ''
    }${tail}`;
  }
  if (r.type === 'thesis') {
    return `${head}(${year}). ${r.title} [thèse]. ${r.school || ''}.${tail}`;
  }
  if (r.type === 'web') {
    return `${head}(${year}). ${r.title}.${r.publisher ? ` ${r.publisher}.` : ''}${tail}`;
  }
  return `${head}(${year}). ${r.title}.${tail}`;
}

function formatIeee(r: Reference): string {
  if (r.raw && !r.title) return r.raw;
  const a = authorsString('ieee', r.authors);
  const head = a ? `${a}, ` : '';
  const year = firstN(r.year);
  if (r.type === 'article') {
    return `${head}« ${r.title}, » ${r.journal || ''}${r.volume ? `, vol. ${r.volume}` : ''}${
      r.issue ? `, n° ${r.issue}` : ''
    }${r.pages ? `, pp. ${dash(r.pages)}` : ''}${year ? `, ${year}` : ''}.`;
  }
  if (r.type === 'book' || r.type === 'chapter') {
    return `${head}${r.title}${r.publisher ? `. ${r.place || ''}: ${r.publisher}` : ''}${year ? `, ${year}` : ''}${
      r.pages ? `, pp. ${dash(r.pages)}` : ''
    }.`;
  }
  if (r.type === 'thesis') {
    return `${head}« ${r.title}, » ${r.school || ''}, ${r.place || ''}${year ? `, ${year}` : ''}.`;
  }
  if (r.type === 'web') {
    return `${head}« ${r.title}. » ${r.url || ''} (consulté le ${year || '—'}).`;
  }
  return `${head}« ${r.title}, » ${year}.`;
}

export function formatReference(style: 'iso690' | 'apa7' | 'ieee', r: Reference): string {
  if (style === 'apa7') return formatApa(r);
  if (style === 'ieee') return formatIeee(r);
  return formatIso(r);
}

/** Tri (alphabétique sauf IEEE), dédoublonnage, retrait suspendu à l'export. */
export function formatReferenceList(style: 'iso690' | 'apa7' | 'ieee', refs: Reference[]): string[] {
  const seen = new Set<string>();
  const list = refs.filter((r) => {
    const key = `${(r.authors[0] || '').toLowerCase()}|${r.title.toLowerCase()}|${r.year}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (style === 'ieee') {
    return list.map((r, i) => `[${i + 1}] ${formatIeee(r)}`);
  }

  const collator = new Intl.Collator('fr', { sensitivity: 'base' });
  const sorted = list.slice().sort((a, b) => {
    const an = (a.authors[0] || a.title).replace(ACCENTS, (c) => c);
    const bn = (b.authors[0] || b.title).replace(ACCENTS, (c) => c);
    return collator.compare(an, bn) || collator.compare(a.year, b.year);
  });
  return sorted.map((r) => formatReference(style, r));
}
