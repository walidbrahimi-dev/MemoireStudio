/* Lecture d'un .docx dans le navigateur : JSZip + XML.
   Récupère la mise en page (sectPr, styles par défaut, en-tête/pied) et le contenu ordonné. */

import JSZip from 'jszip';
import type { Block, LayoutSpec } from '../model';
import { defaultLayout } from '../model';
import { bytesToB64, emuToMm, twipToMm, uid } from '../utils';

export interface Media {
  bytes: Uint8Array;
  mime: string;
}

export interface DocxBundle {
  documentXml: string;
  stylesXml: string;
  numberingXml: string;
  rels: Map<string, string>;
  media: Map<string, Media>;
  headerText: string;
  footerText: string;
}

const mimeOf = (path: string): string => {
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'bmp') return 'image/bmp';
  return 'image/png';
};

async function readText(zip: JSZip, path: string): Promise<string> {
  const f = zip.file(path);
  if (!f) return '';
  try {
    return await f.async('string');
  } catch {
    return '';
  }
}

const parse = (xml: string): Document =>
  new DOMParser().parseFromString(xml, 'application/xml');

const attr = (el: Element | null | undefined, name: string): string =>
  el?.getAttribute(name) ?? '';

const kids = (el: Element | null | undefined, tag: string): Element[] =>
  el ? Array.from(el.children).filter((c) => c.tagName === tag) : [];

/** Texte d'un paragraphe / d'une cellule (w:t, w:tab, w:br). */
export function nodeText(el: Element): string {
  let out = '';
  const walk = (n: Element) => {
    for (const c of Array.from(n.children)) {
      const t = c.tagName;
      if (t === 'w:t') out += c.textContent ?? '';
      else if (t === 'w:tab') out += '\t';
      else if (t === 'w:br') out += '\n';
      else if (t === 'w:p') out += '\n' + nodeText(c);
      else if (t === 'w:delText') continue;
      else walk(c);
    }
  };
  walk(el);
  return out;
}

function resolveRel(target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  return 'word/' + target.replace(/^\.\//, '');
}

export async function readDocx(file: File): Promise<DocxBundle> {
  const zip = await JSZip.loadAsync(file);

  const documentXml = await readText(zip, 'word/document.xml');
  const stylesXml = await readText(zip, 'word/styles.xml');
  const numberingXml = await readText(zip, 'word/numbering.xml');

  const rels = new Map<string, string>();
  const relsXml = await readText(zip, 'word/_rels/document.xml.rels');
  if (relsXml) {
    const doc = parse(relsXml);
    for (const rel of Array.from(doc.getElementsByTagName('Relationship'))) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      const mode = rel.getAttribute('TargetMode');
      if (!id || !target || mode === 'External') continue;
      rels.set(id, resolveRel(target));
    }
  }

  const media = new Map<string, Media>();
  for (const path of Object.keys(zip.files)) {
    if (!path.startsWith('word/media/')) continue;
    const entry = zip.file(path);
    if (!entry) continue;
    const bytes = await entry.async('uint8array');
    media.set(path, { bytes, mime: mimeOf(path) });
  }

  let headerText = '';
  let footerText = '';
  for (const target of rels.values()) {
    const base = target.split('/').pop() || '';
    if (/^header\d*\.xml$/i.test(base)) {
      headerText = nodeText(parse(await readText(zip, target)).documentElement)
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (/^footer\d*\.xml$/i.test(base)) {
      footerText = nodeText(parse(await readText(zip, target)).documentElement)
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  return { documentXml, stylesXml, numberingXml, rels, media, headerText, footerText };
}

/* ------------------------------ Mise en page --------------------------- */

export function extractLayout(b: DocxBundle): LayoutSpec {
  const layout = defaultLayout();
  const doc = parse(b.documentXml);
  const notes = layout.notes;

  const sects = doc.getElementsByTagName('w:sectPr');
  const sect = sects[sects.length - 1];
  if (sect) {
    const pgSz = sect.getElementsByTagName('w:pgSz')[0];
    if (pgSz) {
      const w = parseInt(attr(pgSz, 'w:w'), 10);
      const h = parseInt(attr(pgSz, 'w:h'), 10);
      if (w > 0 && h > 0) {
        layout.pageWidthMm = Math.round(twipToMm(w));
        layout.pageHeightMm = Math.round(twipToMm(h));
        notes.push(`Format du document : ${layout.pageWidthMm} × ${layout.pageHeightMm} mm (${w} × ${h} twips)`);
      }
    }
    const pgMar = sect.getElementsByTagName('w:pgMar')[0];
    if (pgMar) {
      const map: [keyof LayoutSpec['margins'], string][] = [
        ['top', 'w:top'],
        ['right', 'w:right'],
        ['bottom', 'w:bottom'],
        ['left', 'w:left'],
      ];
      for (const [key, name] of map) {
        const v = parseInt(attr(pgMar, name), 10);
        if (!isNaN(v)) layout.margins[key] = Math.round(twipToMm(v) * 10) / 10;
      }
      notes.push(
        `Marges : ${layout.margins.top} / ${layout.margins.right} / ${layout.margins.bottom} / ${layout.margins.left} mm`
      );
    }
  } else {
    notes.push('Aucune section (w:sectPr) : mise en page A4 par défaut.');
  }

  if (b.stylesXml) {
    const styles = parse(b.stylesXml);
    const rPrDefault = styles.getElementsByTagName('w:rPrDefault')[0];
    const rPr = rPrDefault?.getElementsByTagName('w:rPr')[0];
    if (rPr) {
      const fonts = rPr.getElementsByTagName('w:rFonts')[0];
      const font = attr(fonts, 'w:ascii') || attr(fonts, 'w:hAnsi');
      if (font) {
        layout.fontFamily = font;
        layout.headingFamily = font;
        notes.push(`Police par défaut : ${font}`);
      }
      const sz = rPr.getElementsByTagName('w:sz')[0];
      const half = parseInt(attr(sz, 'w:val'), 10);
      if (half > 0) {
        layout.fontSizePt = half / 2;
        notes.push(`Taille du texte : ${layout.fontSizePt} pt`);
      }
    }
    const pPrDefault = styles.getElementsByTagName('w:pPrDefault')[0];
    const spacing = pPrDefault?.getElementsByTagName('w:spacing')[0];
    if (spacing) {
      const line = parseInt(attr(spacing, 'w:line'), 10);
      if (line > 0) {
        layout.lineSpacing = Math.round((line / 240) * 100) / 100;
        notes.push(`Interligne : ${layout.lineSpacing}`);
      }
    }
    const jc = pPrDefault?.getElementsByTagName('w:jc')[0];
    const jcVal = attr(jc, 'w:val');
    if (jcVal) {
      layout.justify = jcVal === 'both';
      notes.push(`Alignement par défaut : ${jcVal === 'both' ? 'justifié' : jcVal}`);
    }
    // Style de titre : on cherche une police/size propre aux titres
    for (const st of Array.from(styles.getElementsByTagName('w:style'))) {
      const id = attr(st, 'w:styleId');
      if (!/^(Heading|Titre)1$/i.test(id)) continue;
      const f = st.getElementsByTagName('w:rFonts')[0];
      const font = attr(f, 'w:ascii') || attr(f, 'w:hAnsi');
      if (font) layout.headingFamily = font;
      break;
    }
  }

  if (b.headerText) {
    layout.headerText = /^[\d\s-]+$/.test(b.headerText) ? '' : b.headerText;
    if (layout.headerText) notes.push(`En-tête : « ${layout.headerText} »`);
  }
  if (b.footerText) {
    const onlyNumbers = /^[\d\s/-]+$/.test(b.footerText.replace(/Page|page/g, ''));
    layout.footerText = onlyNumbers ? '' : b.footerText;
    layout.showPageNumbers = true;
    if (layout.footerText) notes.push(`Pied de page : « ${layout.footerText} »`);
  }

  return layout;
}

/* ------------------------------ Contenu -------------------------------- */

const headingLevel = (styleId: string): 1 | 2 | 3 | 0 => {
  const id = styleId.toLowerCase();
  const direct = /^(heading|titre)\s*([1-9])$/.exec(id);
  if (direct) {
    const lvl = parseInt(direct[2], 10);
    return lvl === 1 ? 1 : lvl === 2 ? 2 : 3;
  }
  if (id === 'title' || id === 'titre') return 1;
  return 0;
};

function orderedMap(numberingXml: string): Map<string, boolean> {
  const map = new Map<string, boolean>();
  if (!numberingXml) return map;
  const doc = parse(numberingXml);
  const fmtByNum = new Map<string, string>();
  for (const abs of Array.from(doc.getElementsByTagName('w:abstractNum'))) {
    const absId = attr(abs, 'w:abstractNumId');
    const lvl = abs.getElementsByTagName('w:lvl')[0];
    const fmt = attr(lvl?.getElementsByTagName('w:numFmt')[0], 'w:val');
    if (absId) fmtByNum.set(absId, fmt);
  }
  for (const num of Array.from(doc.getElementsByTagName('w:num'))) {
    const numId = attr(num, 'w:numId');
    const absRef = attr(num.getElementsByTagName('w:abstractNumId')[0], 'w:val');
    const fmt = fmtByNum.get(absRef) || 'bullet';
    if (numId) map.set(numId, !['bullet', 'none'].includes(fmt));
  }
  return map;
}

interface ImageRef {
  dataUrl: string;
  mime: string;
  widthMm: number;
  heightMm: number;
}

function runImages(p: Element, b: DocxBundle): ImageRef[] {
  const out: ImageRef[] = [];
  for (const blip of Array.from(p.getElementsByTagName('a:blip'))) {
    const rid = blip.getAttribute('r:embed');
    if (!rid) continue;
    const path = b.rels.get(rid);
    const media = path ? b.media.get(path) : undefined;
    if (!media) continue;
    let widthMm = 120;
    let heightMm = 80;
    const extent = blip.parentElement?.getElementsByTagName('wp:extent')[0];
    if (extent) {
      const cx = parseInt(attr(extent, 'cx'), 10);
      const cy = parseInt(attr(extent, 'cy'), 10);
      if (cx > 0) widthMm = Math.round(emuToMm(cx));
      if (cy > 0) heightMm = Math.round(emuToMm(cy));
    }
    out.push({
      dataUrl: `data:${media.mime};base64,${bytesToB64(media.bytes)}`,
      mime: media.mime,
      widthMm,
      heightMm,
    });
  }
  return out;
}

export function extractBlocks(b: DocxBundle): Block[] {
  const doc = parse(b.documentXml);
  const body = doc.getElementsByTagName('w:body')[0];
  if (!body) return [];

  const ordered = orderedMap(b.numberingXml);
  const blocks: Block[] = [];

  type PendingList = { items: string[]; ordered: boolean };
  let list: PendingList | null = null;
  const flushList = () => {
    if (list && list.items.length) {
      blocks.push({ id: uid('list'), type: 'list', items: list.items.slice(), ordered: list.ordered });
    }
    list = null;
  };

  const isCaption = (p: Element) => {
    const styleId = attr(p.getElementsByTagName('w:pStyle')[0], 'w:val').toLowerCase();
    return styleId === 'caption' || styleId === 'légende' || styleId === 'legende';
  };

  for (const child of Array.from(body.children)) {
    if (child.tagName === 'w:tbl') {
      flushList();
      const rows: string[][] = [];
      for (const tr of kids(child, 'w:tr')) {
        const cells: string[] = [];
        for (const tc of kids(tr, 'w:tc')) {
          const parts = kids(tc, 'w:p').map((p) => nodeText(p).replace(/\s+/g, ' ').trim());
          cells.push(parts.filter(Boolean).join(' '));
        }
        rows.push(cells);
      }
      if (rows.length) blocks.push({ id: uid('table'), type: 'table', rows });
      continue;
    }

    if (child.tagName !== 'w:p') continue;

    const text = nodeText(child).replace(/[ \t]+/g, ' ').trim();
    const images = runImages(child, b);
    const styleId = attr(child.getElementsByTagName('w:pStyle')[0], 'w:val');
    const level = headingLevel(styleId);
    const numPr = child.getElementsByTagName('w:numPr')[0];
    const pageBreak = child.getElementsByTagName('w:br').length > 0 &&
      Array.from(child.getElementsByTagName('w:br')).some((br) => attr(br, 'w:type') === 'page');

    if (images.length) {
      flushList();
      images.forEach((img, i) => {
        let caption: string | undefined;
        const next = child.nextElementSibling;
        if (i === images.length - 1 && next && next.tagName === 'w:p' && isCaption(next)) {
          caption = nodeText(next).replace(/\s+/g, ' ').trim() || undefined;
        }
        blocks.push({
          id: uid('img'),
          type: 'image',
          dataUrl: img.dataUrl,
          mime: img.mime,
          widthMm: img.widthMm,
          heightMm: img.heightMm,
          caption,
        });
      });
      if (!text) continue;
    }

    if (text && level) {
      flushList();
      blocks.push({ id: uid('h'), type: 'heading', level: level as 1 | 2 | 3, text });
      continue;
    }

    if (text && numPr) {
      const numId = attr(numPr.getElementsByTagName('w:numId')[0], 'w:val');
      const isOrdered = ordered.get(numId) ?? false;
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { items: [], ordered: isOrdered };
      }
      list.items.push(text);
      continue;
    }

    if (pageBreak && !text) {
      flushList();
      blocks.push({ id: uid('pb'), type: 'pagebreak' });
      continue;
    }

    if (!text) continue;

    flushList();
    blocks.push({ id: uid('p'), type: 'paragraph', text });
  }

  flushList();
  return blocks;
}

/** Supprime la page de titre d'origine (tout ce qui précède le premier saut de page). */
export function stripOriginalCover(blocks: Block[]): { blocks: Block[]; dropped: number } {
  const firstBreak = blocks.findIndex((b) => b.type === 'pagebreak');
  if (firstBreak < 0) return { blocks, dropped: 0 };
  const before = blocks.slice(0, firstBreak);
  const words = before.reduce((n, b) => {
    if (b.type === 'paragraph' || b.type === 'heading') return n + b.text.split(/\s+/).length;
    if (b.type === 'list') return n + b.items.join(' ').split(/\s+/).length;
    return n;
  }, 0);
  if (words > 180) return { blocks, dropped: 0 };
  return { blocks: blocks.slice(firstBreak + 1), dropped: before.length };
}
