/* Construit le diaporama : le mémoire fournit le contenu, le profil de synthèse
   (mesuré sur la présentation envoyée) dicte la densité, le découpage et l'ordre. */

import type {
  Block,
  CoverModel,
  DeckSpec,
  Reference,
  Slide,
  SummaryProfile,
} from '../model';
import { DECK_THEMES } from '../model';
import { formatReference } from '../refs/parseRefs';
import { clamp, splitSentences, truncateWords, uid } from '../utils';

interface Section {
  title: string;
  bullets: string[];
  images: Extract<Block, { type: 'image' }>[];
  tables: Extract<Block, { type: 'table' }>[];
}

const isHeading = (b: Block): b is Extract<Block, { type: 'heading' }> =>
  b.type === 'heading';

function sectionsOf(blocks: Block[]): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;
  const empty = (): Section => ({ title: '', bullets: [], images: [], tables: [] });

  for (const block of blocks) {
    if (isHeading(block) && block.level === 1) {
      current = empty();
      current.title = block.text;
      sections.push(current);
      continue;
    }
    if (!current) {
      current = empty();
      sections.push(current);
    }
    if (block.type === 'paragraph') {
      for (const s of splitSentences(block.text)) {
        if (s.length >= 25) current.bullets.push(s);
      }
    } else if (block.type === 'list') {
      for (const item of block.items) {
        if (item.trim().length >= 12) current.bullets.push(item.trim());
      }
    } else if (isHeading(block) && block.level === 2 && block.text.length <= 70) {
      current.bullets.push(block.text);
    } else if (block.type === 'image') {
      current.images.push(block);
    } else if (block.type === 'table') {
      current.tables.push(block);
    }
  }

  return sections.filter((s) => s.title || s.bullets.length || s.images.length || s.tables.length);
}

const isConclusion = (t: string) => /conclusion|perspective|résultat|bilan|recommandation/i.test(t);

/** Met en gras les premiers mots de la puce (mots-clés). */
function withKeywords(text: string): string {
  const words = text.split(' ');
  if (words.length < 7) return text;
  const n = Math.min(4, Math.max(2, Math.round(words.length * 0.22)));
  const head = words.slice(0, n).join(' ');
  const tail = words.slice(n).join(' ');
  return `${head.replace(/[,;:]$/, '')}||${tail}`;
}

export function buildDeck(
  blocks: Block[],
  profile: SummaryProfile,
  cover: CoverModel,
  refs: Reference[],
  style: 'iso690' | 'apa7' | 'ieee',
  themeKey: string,
  title: string,
  author: string,
  institution: string,
  year: string
): DeckSpec {
  const theme = DECK_THEMES[themeKey] || DECK_THEMES.navy;
  const sections = sectionsOf(blocks);
  const slides: Slide[] = [];
  const target = clamp(Math.round(profile.slideCount), 6, 40);

  slides.push({
    id: uid('s'),
    layout: 'title',
    title: cover.theme || title,
    subtitle: [
      cover.diplomaLine,
      cover.field,
      cover.presentedBy && `Présenté par : ${cover.presentedBy}`,
      cover.supervisor && `Sous la direction de : ${cover.supervisor}`,
      [cover.headerLines[cover.headerLines.length - 1], cover.year].filter(Boolean).join(' · '),
    ]
      .filter(Boolean)
      .join('\n'),
    kicker: 'Soutenance de mémoire',
    footNote: cover.place,
  });

  const hasDividers = profile.hasSectionDividers && sections.length > 1;
  const contentBudget = Math.max(
    sections.length,
    target - 2 - (profile.hasPlanSlide ? 1 : 0) - (hasDividers ? sections.length : 0) - 1
  );

  if (profile.hasPlanSlide && profile.slideCount >= 8) {
    slides.push({
      id: uid('s'),
      layout: 'plan',
      title: 'Plan de la soutenance',
      bullets: sections
        .filter((s) => s.title)
        .slice(0, 10)
        .map((s) => s.title),
      footNote: 'Présentation du plan de la soutenance',
    });
  }

  const perSlide = clamp(Math.round(profile.bulletsAvg), 3, 7);
  const maxChars = clamp(Math.round(profile.charsAvg), 70, 200);

  const prepared = sections.map((s) => {
    const bullets = dedupe(s.bullets)
      .slice(0, 60)
      .map((b) => withKeywords(truncateWords(b, maxChars)));
    return { ...s, bullets };
  });

  // Répartition proportionnelle des diapos de contenu.
  const weights = prepared.map((s) => Math.max(1, s.bullets.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const quotas = weights.map((w) => Math.max(1, Math.round((w / totalWeight) * contentBudget)));
  let used = 0;
  quotas.forEach((q, i) => {
    const max = Math.max(1, Math.ceil(prepared[i].bullets.length / perSlide) || 1);
    quotas[i] = Math.min(q, max);
    used += quotas[i];
  });
  // Ajuste à la cible.
  let idx = 0;
  while (used > contentBudget && idx < quotas.length * 4) {
    const j = idx % quotas.length;
    if (quotas[j] > 1) {
      quotas[j] -= 1;
      used -= 1;
    }
    idx += 1;
  }
  idx = 0;
  while (used < contentBudget && idx < quotas.length * 4) {
    const j = idx % quotas.length;
    const max = Math.max(1, Math.ceil(prepared[j].bullets.length / perSlide) || 1);
    if (quotas[j] < max) {
      quotas[j] += 1;
      used += 1;
    }
    idx += 1;
  }

  prepared.forEach((section, i) => {
    const quota = quotas[i];
    if (hasDividers && section.title) {
      slides.push({
        id: uid('s'),
        layout: 'section',
        title: section.title,
        kicker: `${i + 1} / ${prepared.length}`,
      });
    }

    if (!section.bullets.length && section.images.length) {
      const img = section.images[0];
      slides.push({
        id: uid('s'),
        layout: 'image-full',
        title: section.title || 'Illustration',
        image: img.dataUrl,
        caption: img.caption,
      });
      return;
    }

    const chunkSize = Math.max(1, Math.ceil(section.bullets.length / quota) || 1);
    for (let k = 0; k < quota; k++) {
      const chunk = section.bullets.slice(k * chunkSize, (k + 1) * chunkSize);
      if (!chunk.length) break;
      const img = section.images[k];
      if (img) {
        slides.push({
          id: uid('s'),
          layout: 'bullets-image',
          title: section.title,
          bullets: chunk,
          image: img.dataUrl,
          caption: img.caption,
        });
      } else {
        slides.push({
          id: uid('s'),
          layout: 'bullets',
          title: section.title,
          bullets: chunk,
        });
      }
    }

    if (!section.bullets.length && section.tables.length) {
      const t = section.tables[0];
      const [head, ...rows] = t.rows;
      slides.push({
        id: uid('s'),
        layout: 'two-col',
        title: section.title || 'Tableau',
        columnTitles: [head?.[0] || 'Élément', head?.[1] || 'Valeur'],
        columns: [
          rows.map((r) => r[0] || '').slice(0, 7),
          rows.map((r) => r[1] || '').slice(0, 7),
        ],
      });
    }
  });

  // Conclusion / perspectives : dernière section concluante.
  const conclusion = prepared.find((s) => isConclusion(s.title));
  if (conclusion && conclusion.bullets.length) {
    slides.push({
      id: uid('s'),
      layout: 'quote',
      title: conclusion.title,
      quote: truncateWords(conclusion.bullets[0].replace(/\|\|/g, ' '), 180),
      attribution: 'Conclusion & perspectives',
    });
  }

  if (refs.length) {
    const lines = refs
      .slice(0, 5)
      .map((r) => formatReference(style, r))
      .map((t) => truncateWords(t, 130));
    slides.push({
      id: uid('s'),
      layout: 'bullets',
      title: 'Références principales',
      bullets: lines,
      footNote: 'Bibliographie complète dans le document',
    });
  }

  slides.push({
    id: uid('s'),
    layout: 'end',
    title: 'Merci pour votre attention',
    subtitle: 'Questions & échanges',
    kicker: cover.theme,
  });

  return {
    ratio: profile.ratio,
    theme,
    profile,
    title: cover.theme || title,
    author,
    institution,
    year,
    slides,
  };
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase().replace(/[«»"']/g, '').slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
