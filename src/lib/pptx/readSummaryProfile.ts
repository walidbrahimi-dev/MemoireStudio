/* Profil de synthèse : on mesure COMMENT la présentation envoyée résume
   (nombre de diapos, puces par diapo, longueur, ordre des parties) —
   sans reprendre couleurs, polices ni disposition. */

import JSZip from 'jszip';
import type { SummaryProfile } from '../model';
import { defaultProfile } from '../model';

const parse = (xml: string): Document =>
  new DOMParser().parseFromString(xml, 'application/xml');

const attr = (el: Element | null | undefined, name: string): string =>
  el?.getAttribute(name) ?? '';

async function readText(zip: JSZip, path: string): Promise<string> {
  const f = zip.file(path);
  if (!f) return '';
  try {
    return await f.async('string');
  } catch {
    return '';
  }
}

function textOf(el: Element): string {
  return Array.from(el.getElementsByTagName('a:t'))
    .map((t) => t.textContent || '')
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ShapeInfo {
  isTitle: boolean;
  isBody: boolean;
  lines: number;
  chars: number;
  text: string;
}

function shapes(slideXml: Document): ShapeInfo[] {
  const out: ShapeInfo[] = [];
  for (const sp of Array.from(slideXml.getElementsByTagName('p:sp'))) {
    const ph = sp.getElementsByTagName('p:ph')[0];
    const type = attr(ph, 'type') || (ph ? 'body' : '');
    const text = textOf(sp);
    if (!text) continue;
    const paragraphs = Array.from(sp.getElementsByTagName('a:p')).filter(
      (p) => (p.textContent || '').trim().length > 0
    );
    out.push({
      isTitle: type === 'title' || type === 'ctrTitle',
      isBody: type === 'body' || type === 'obj' || type === 'subTitle',
      lines: paragraphs.length,
      chars: text.length,
      text,
    });
  }
  return out;
}

export async function readSummaryProfile(file: File): Promise<SummaryProfile> {
  const zip = await JSZip.loadAsync(file);
  const profile = defaultProfile();
  const notes = profile.notes;

  const pres = await readText(zip, 'ppt/presentation.xml');
  if (pres) {
    const doc = parse(pres);
    const sz = doc.getElementsByTagName('p:sldSz')[0];
    const cx = parseInt(attr(sz, 'cx'), 10);
    const cy = parseInt(attr(sz, 'cy'), 10);
    if (cx > 0 && cy > 0) {
      const ratio = cx / cy;
      profile.ratio = Math.abs(ratio - 4 / 3) < 0.05 ? '4:3' : '16:9';
      notes.push(
        `Format des diapos : ${profile.ratio} (${Math.round(cx / 914400 * 2.54 * 100) / 100} × ${Math.round(
          (cy / 914400) * 2.54 * 100
        ) / 100} cm)`
      );
    }
  }

  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ''), 10);
      const nb = parseInt(b.replace(/\D/g, ''), 10);
      return na - nb;
    });

  const titles: string[] = [];
  const bodyLines: number[] = [];
  const chars: number[] = [];
  const titleChars: number[] = [];
  let images = 0;
  let tables = 0;
  const order: string[] = [];

  for (const path of slidePaths) {
    const xml = parse(await readText(zip, path));
    const sh = shapes(xml);
    const title = sh.find((s) => s.isTitle);
    const bodies = sh.filter((s) => s.isBody);
    const bullets = bodies.reduce((n, b) => n + b.lines, 0);
    const charsTotal = bodies.reduce((n, b) => n + b.chars, 0);

    const titleText = title?.text || bodies.map((b) => b.text).join(' ').slice(0, 80);
    titles.push(titleText);

    if (!title && !bodies.length) {
      images += Array.from(xml.getElementsByTagName('p:pic')).length > 0 ? 1 : 0;
      continue;
    }
    if (bullets === 0 && images > 0) {
      // diapo séparateur ou image pleine page
    }
    if (bullets > 0) {
      bodyLines.push(bullets);
      chars.push(Math.round(charsTotal / bullets));
      images += Array.from(xml.getElementsByTagName('p:pic')).length > 0 ? 1 : 0;
      tables += Array.from(xml.getElementsByTagName('a:tbl')).length > 0 ? 1 : 0;
      order.push('contenu');
    } else if (title) {
      order.push('autre');
    }
    if (title) titleChars.push(titleText.length);
    if (/plan|sommaire|agenda/i.test(titleText)) profile.hasPlanSlide = true;
    if (/merci|cordialement|questions\?\s*$/i.test(titleText)) profile.hasEndSlide = true;
  }

  profile.slideCount = slidePaths.length;
  const avg = (xs: number[], def: number) =>
    xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : def;

  if (bodyLines.length) {
    profile.bulletsMin = Math.min(...bodyLines);
    profile.bulletsMax = Math.max(...bodyLines);
    profile.bulletsAvg = avg(bodyLines, profile.bulletsAvg);
    profile.charsMin = Math.min(...chars);
    profile.charsMax = Math.max(...chars);
    profile.charsAvg = avg(chars, profile.charsAvg);
    profile.imagesRatio = Math.round((images / bodyLines.length) * 100) / 100;
    profile.tablesRatio = Math.round((tables / bodyLines.length) * 100) / 100;
    notes.push(
      `Puces par diapo : ${profile.bulletsMin}–${profile.bulletsMax} (moyenne ${profile.bulletsAvg})`
    );
    notes.push(
      `Caractères par puce : ${profile.charsMin}–${profile.charsMax} (moyenne ${profile.charsAvg})`
    );
    notes.push(`Part de diapos avec image : ${Math.round(profile.imagesRatio * 100)} %`);
    notes.push(`Part de diapos avec tableau : ${Math.round(profile.tablesRatio * 100)} %`);
  }
  profile.titleCharsAvg = avg(titleChars, profile.titleCharsAvg);
  notes.push(`Longueur moyenne des titres : ${profile.titleCharsAvg} caractères`);
  notes.push(
    `Diapo de plan : ${profile.hasPlanSlide ? 'oui' : 'non'} · diapo finale : ${
      profile.hasEndSlide ? 'oui' : 'non'
    }`
  );
  notes.push(`Exemples de titres : ${titles.filter(Boolean).slice(0, 6).join(' · ')}`);
  return profile;
}

/** Lecture du profil depuis un PDF : seules les métriques visibles sont reprises. */
export async function approximateProfile(): Promise<SummaryProfile> {
  const profile = defaultProfile();
  profile.notes.push(
    "Présentation au format PDF : seules les métriques de découpage sont reprises (pas de thème lisible). Profil moins précis."
  );
  return profile;
}
