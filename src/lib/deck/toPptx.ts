/* Export PPTX : DeckSpec (ratio, thème propre, diapos) via pptxgenjs. */

import PptxGenJS from 'pptxgenjs';
import type { DeckSpec, Slide } from '../model';

const hex = (color: string) => color.replace('#', '');

const PAGE = { '16:9': { w: 13.333, h: 7.5 }, '4:3': { w: 10, h: 7.5 } };

function bulletsRuns(bullets: string[], fontSize: number, color: string) {
  return bullets.map((b) => {
    const [head, tail] = b.split('||');
    if (tail) {
      return {
        text: head,
        options: { bullet: { code: '2022' }, fontSize, color, bold: true, breakLine: false },
      };
    }
    return { text: b, options: { bullet: { code: '2022' }, fontSize, color, breakLine: true } };
  });
}

export async function deckToPptx(deck: DeckSpec, fileName: string): Promise<void> {
  const t = deck.theme;
  const size = PAGE[deck.ratio];
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'DECK', width: size.w, height: size.h });
  pptx.layout = 'DECK';
  pptx.author = deck.author || 'Mémoire Studio';
  pptx.title = deck.title;

  const W = size.w;
  const H = size.h;
  const M = 0.85;
  const titleOpts = { fontFace: t.fontTitle, color: hex(t.text) };

  for (const slide of deck.slides) {
    const s = pptx.addSlide();
    const layout = slide.layout;

    if (layout === 'title' || layout === 'section' || layout === 'end') {
      s.background = { color: hex(t.primary) };
      if (layout === 'section') {
        s.addText(slide.kicker || '', {
          x: M,
          y: 1.9,
          w: W - M * 2,
          h: 0.5,
          fontFace: t.fontText,
          fontSize: 13,
          color: hex(t.accent),
          charSpacing: 2,
        });
        s.addText(slide.title, {
          x: M,
          y: H / 2 - 1.1,
          w: W - M * 2,
          h: 1.5,
          fontFace: t.fontTitle,
          fontSize: 34,
          bold: true,
          color: 'FFFFFF',
          align: 'left',
          valign: 'middle',
        });
        continue;
      }
      if (layout === 'title') {
        s.addText(slide.kicker || '', {
          x: M,
          y: 0.9,
          w: W - M * 2,
          h: 0.45,
          fontFace: t.fontText,
          fontSize: 12.5,
          color: hex(t.accent),
          charSpacing: 3,
        });
        s.addText(slide.title, {
          x: M,
          y: 1.6,
          w: W - M * 2,
          h: 2.6,
          fontFace: t.fontTitle,
          fontSize: 30,
          bold: true,
          color: 'FFFFFF',
          valign: 'top',
          fit: 'shrink',
        });
        if (slide.subtitle) {
          s.addText(slide.subtitle, {
            x: M,
            y: 4.5,
            w: W - M * 2,
            h: 2.2,
            fontFace: t.fontText,
            fontSize: 14,
            color: 'F2F2F2',
            lineSpacingMultiple: 1.35,
            valign: 'top',
            fit: 'shrink',
          });
        }
        if (slide.footNote) {
          s.addText(slide.footNote, {
            x: M,
            y: H - 0.8,
            w: W - M * 2,
            h: 0.4,
            fontFace: t.fontText,
            fontSize: 11,
            color: 'D8D8D8',
          });
        }
        continue;
      }
      // fin
      s.addText(slide.title, {
        x: M,
        y: H / 2 - 1.3,
        w: W - M * 2,
        h: 1.2,
        fontFace: t.fontTitle,
        fontSize: 36,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
        valign: 'middle',
      });
      if (slide.subtitle) {
        s.addText(slide.subtitle, {
          x: M,
          y: H / 2 + 0.1,
          w: W - M * 2,
          h: 0.6,
          fontFace: t.fontText,
          fontSize: 17,
          color: hex(t.accent),
          align: 'center',
        });
      }
      continue;
    }

    s.background = { color: hex(t.bg) };
    // filet d'accent
    s.addShape('rect', {
      x: M,
      y: 0.62,
      w: W - M * 2,
      h: 0.06,
      fill: { color: hex(t.accent) },
      line: { color: hex(t.accent), width: 0 },
    });

    if (layout === 'quote') {
      s.addText(slide.title || '', {
        x: M,
        y: 0.8,
        w: W - M * 2,
        h: 0.6,
        fontFace: t.fontTitle,
        fontSize: 22,
        bold: true,
        color: hex(t.primary),
      });
      s.addText(`« ${slide.quote || ''} »`, {
        x: M + 0.4,
        y: 1.9,
        w: W - M * 2 - 0.8,
        h: 3.4,
        fontFace: t.fontTitle,
        fontSize: 24,
        italic: true,
        color: hex(t.text),
        valign: 'middle',
      });
      if (slide.attribution) {
        s.addText(slide.attribution, {
          x: M + 0.4,
          y: H - 1.5,
          w: W - M * 2 - 0.8,
          h: 0.5,
          fontFace: t.fontText,
          fontSize: 14,
          color: hex(t.muted),
        });
      }
      continue;
    }

    // Titre des diapos de contenu
    s.addText(slide.title || '', {
      ...titleOpts,
      x: M,
      y: 0.95,
      w: W - M * 2,
      h: 1.15,
      fontFace: t.fontTitle,
      fontSize: 27,
      bold: true,
      color: hex(t.primary),
      valign: 'top',
      fit: 'shrink',
    });

    if (layout === 'image-full') {
      if (slide.image) {
        s.addImage({
          data: slide.image,
          x: M,
          y: 2.2,
          w: W - M * 2,
          h: H - 3.4,
          sizing: { type: 'contain', w: W - M * 2, h: H - 3.4 },
        });
      }
      if (slide.caption) {
        s.addText(slide.caption, {
          x: M,
          y: H - 1.05,
          w: W - M * 2,
          h: 0.4,
          fontFace: t.fontText,
          fontSize: 12,
          italic: true,
          color: hex(t.muted),
          align: 'center',
        });
      }
      continue;
    }

    if (layout === 'two-col' && slide.columns) {
      const [left, right] = slide.columns;
      const colW = (W - M * 2 - 0.5) / 2;
      if (slide.columnTitles) {
        s.addText(slide.columnTitles[0], {
          x: M,
          y: 2.15,
          w: colW,
          h: 0.4,
          fontFace: t.fontText,
          fontSize: 12,
          bold: true,
          color: hex(t.accent),
          charSpacing: 1,
        });
        s.addText(slide.columnTitles[1], {
          x: M + colW + 0.5,
          y: 2.15,
          w: colW,
          h: 0.4,
          fontFace: t.fontText,
          fontSize: 12,
          bold: true,
          color: hex(t.accent),
          charSpacing: 1,
        });
      }
      s.addText(left.map((text) => ({ text, options: { breakLine: true } })), {
        x: M,
        y: 2.65,
        w: colW,
        h: H - 3.4,
        fontFace: t.fontText,
        fontSize: 15,
        color: hex(t.text),
        lineSpacingMultiple: 1.3,
        valign: 'top',
        fit: 'shrink',
        bullet: { code: '2022' },
      });
      s.addText(right.map((text) => ({ text, options: { breakLine: true } })), {
        x: M + colW + 0.5,
        y: 2.65,
        w: colW,
        h: H - 3.4,
        fontFace: t.fontText,
        fontSize: 15,
        color: hex(t.text),
        lineSpacingMultiple: 1.3,
        valign: 'top',
        fit: 'shrink',
        bullet: { code: '2022' },
      });
      continue;
    }

    if (layout === 'bullets-image') {
      const textW = (W - M * 2) * 0.56;
      const imgW = (W - M * 2) * 0.4;
      s.addText(bulletsRuns(slide.bullets || [], 16, hex(t.text)) as any, {
        x: M,
        y: 2.25,
        w: textW,
        h: H - 3.3,
        fontFace: t.fontText,
        lineSpacingMultiple: 1.35,
        valign: 'top',
        fit: 'shrink',
      });
      if (slide.image) {
        s.addImage({
          data: slide.image,
          x: M + textW + 0.25,
          y: 2.25,
          w: imgW,
          h: H - 3.5,
          sizing: { type: 'contain', w: imgW, h: H - 3.5 },
        });
      }
      if (slide.caption) {
        s.addText(slide.caption, {
          x: M + textW + 0.25,
          y: H - 1.05,
          w: imgW,
          h: 0.4,
          fontFace: t.fontText,
          fontSize: 11,
          italic: true,
          color: hex(t.muted),
          align: 'center',
        });
      }
      continue;
    }

    if (layout === 'plan') {
      // Sommaire en deux colonnes
      const items = slide.bullets || [];
      const half = Math.ceil(items.length / 2);
      const colW = (W - M * 2 - 0.6) / 2;
      [items.slice(0, half), items.slice(half)].forEach((list, i) => {
        s.addText(
          list.map((text, n) => ({
            text: `${i * half + n + 1}.  ${text}`,
            options: { breakLine: true },
          })) as any,
          {
            x: M + i * (colW + 0.6),
            y: 2.4,
            w: colW,
            h: H - 3.6,
            fontFace: t.fontText,
            fontSize: 17,
            color: hex(t.text),
            lineSpacingMultiple: 1.6,
            valign: 'top',
          }
        );
      });
      continue;
    }

    // Diapo à puces standard
    s.addText(bulletsRuns(slide.bullets || [], 17, hex(t.text)) as any, {
      x: M,
      y: 2.3,
      w: W - M * 2,
      h: H - 3.4,
      fontFace: t.fontText,
      lineSpacingMultiple: 1.4,
      valign: 'top',
      fit: 'shrink',
    });
  }

  await pptx.writeFile({ fileName });
}
