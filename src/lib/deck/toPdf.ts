/* Export PDF du diaporama : pages paysage aux dimensions du ratio (texte vectoriel). */

import type { DeckSpec, Slide } from '../model';
import { setupPdfMake } from '../export/pdfSetup';

const W = 960;
const H = 540;
const M = 64;

const hex = (c: string) => c.replace('#', '');

function slideContent(slide: Slide, deck: DeckSpec): any {
  const t = deck.theme;
  const title = {
    text: slide.title || '',
    fontSize: slide.layout === 'title' ? 40 : 27,
    bold: true,
    color: slide.layout === 'title' || slide.layout === 'section' || slide.layout === 'end' ? 'FFFFFF' : hex(t.primary),
    margin: [0, 0, 0, 14],
  };

  switch (slide.layout) {
    case 'title':
      return {
        stack: [
          { text: (slide.kicker || '').toUpperCase(), color: hex(t.accent), fontSize: 13, margin: [0, 90, 0, 22] },
          title,
          { text: slide.subtitle || '', fontSize: 15, color: 'F0F0F0', lineHeight: 1.35, margin: [0, 10, 0, 0] },
          { text: slide.footNote || '', fontSize: 11, color: 'DDDDDD', margin: [0, 26, 0, 0] },
        ],
      };

    case 'section':
      return {
        stack: [
          { text: (slide.kicker || '').toUpperCase(), color: hex(t.accent), fontSize: 13, margin: [0, 150, 0, 18] },
          { ...title, fontSize: 34 },
        ],
      };

    case 'end':
      return {
        stack: [
          { ...title, fontSize: 38, alignment: 'center', margin: [0, 155, 0, 16] },
          { text: slide.subtitle || '', fontSize: 17, color: hex(t.accent), alignment: 'center' },
        ],
      };

    case 'quote':
      return {
        stack: [
          title,
          {
            text: `« ${slide.quote || ''} »`,
            fontSize: 24,
            italics: true,
            lineHeight: 1.35,
            margin: [0, 30, 0, 0],
          },
          { text: slide.attribution || '', fontSize: 14, color: hex(t.muted), margin: [0, 22, 0, 0] },
        ],
      };

    case 'image-full':
      return {
        stack: [
          title,
          slide.image ? { image: slide.image, fit: [W - M * 2, H - M * 2 - 150], alignment: 'center' } : { text: '' },
          { text: slide.caption || '', fontSize: 12, italics: true, color: hex(t.muted), alignment: 'center', margin: [0, 8, 0, 0] },
        ],
      };

    case 'two-col': {
      const [left, right] = slide.columns || [[], []];
      return {
        stack: [
          title,
          {
            columns: [
              {
                width: '50%',
                stack: [
                  { text: slide.columnTitles?.[0] || '', fontSize: 12, bold: true, color: hex(t.accent), margin: [0, 0, 0, 8] },
                  { ul: left, fontSize: 15, lineHeight: 1.3 },
                ],
              },
              {
                width: '50%',
                stack: [
                  { text: slide.columnTitles?.[1] || '', fontSize: 12, bold: true, color: hex(t.accent), margin: [0, 0, 0, 8] },
                  { ul: right, fontSize: 15, lineHeight: 1.3 },
                ],
              },
            ],
            columnGap: 26,
          },
        ],
      };
    }

    case 'bullets-image':
      return {
        stack: [
          title,
          {
            columns: [
              {
                width: '58%',
                stack: [
                  {
                    ul: (slide.bullets || []).map((b) => ({
                      text: b.replace('||', ' : '),
                      bold: false,
                    })),
                    fontSize: 15,
                    lineHeight: 1.32,
                  },
                ],
              },
              {
                width: '42%',
                stack: [
                  slide.image
                    ? { image: slide.image, fit: [300, H - M * 2 - 190], alignment: 'center' }
                    : { text: '' },
                  { text: slide.caption || '', fontSize: 11, italics: true, color: hex(t.muted), alignment: 'center', margin: [0, 6, 0, 0] },
                ],
              },
            ],
            columnGap: 22,
          },
        ],
      };

    case 'plan': {
      const items = slide.bullets || [];
      const half = Math.ceil(items.length / 2);
      return {
        stack: [
          title,
          {
            columns: [
              { width: '50%', ul: items.slice(0, half), fontSize: 17, lineHeight: 1.7 },
              { width: '50%', ul: items.slice(half), fontSize: 17, lineHeight: 1.7 },
            ],
            columnGap: 26,
          },
        ],
      };
    }

    default:
      return {
        stack: [
          title,
          { ul: slide.bullets || [], fontSize: 16, lineHeight: 1.42 },
        ],
      };
  }
}

export function deckToPdf(deck: DeckSpec, fileName: string): void {
  const pdfMake = setupPdfMake();
  const t = deck.theme;

  const content = deck.slides.map((slide, i) => ({
    ...slideContent(slide, deck),
    margin: [M, M, M, M],
    pageBreak: i === 0 ? undefined : 'before',
  }));

  const dark = (s: Slide) => s.layout === 'title' || s.layout === 'section' || s.layout === 'end';

  const dd = {
    pageSize: { width: W, height: H },
    pageMargins: [0, 0, 0, 0],
    defaultStyle: { font: 'Roboto', fontSize: 16, color: hex(t.text), lineHeight: 1.35 },
    background: (currentPage: number) => {
      const s = deck.slides[currentPage - 1];
      if (s && dark(s)) {
        return {
          canvas: [{ type: 'rect', x: 0, y: 0, w: W, h: H, color: hex(t.primary) }],
        };
      }
      return undefined;
    },
    content,
  };

  pdfMake.createPdf(dd).download(fileName);
}
