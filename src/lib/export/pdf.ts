/* Export PDF du document : mêmes styles que l'aperçu et le DOCX via LayoutSpec.
   PDF généré directement dans le navigateur (pas de conversion LibreOffice). */

import type { Block, CoverModel, LayoutSpec } from '../model';
import { coverLines } from '../cover/models';
import { mmToPt } from '../utils';
import { setupPdfMake } from './pdfSetup';

/* pdfmake n'a pas de retrait suspendu : on approche par une marge gauche. */

export function docToPdf(
  layout: LayoutSpec,
  blocks: Block[],
  cover: CoverModel,
  fileName: string
): void {
  const pdfMake = setupPdfMake();
  const l = layout;
  const content: any[] = [];

  for (const line of coverLines(cover)) {
    content.push({
      text: line.uppercase ? line.text.toUpperCase() : line.text,
      bold: line.bold,
      italics: line.italic,
      fontSize: line.sizePt * (l.fontSizePt / 12),
      margin: [0, 0, 0, line.spaceAfterPt],
      alignment: line.align,
      color: '#111111',
    });
  }
  if (cover.logoDataUrl) {
    content.push({ image: cover.logoDataUrl, width: 120, margin: [0, 18, 0, 0], alignment: 'center' });
  }
  content.push({ text: '', pageBreak: 'after' });

  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
        content.push({
          text: block.text,
          fontSize: l.fontSizePt * (block.level === 1 ? 1.5 : block.level === 2 ? 1.28 : 1.12),
          bold: true,
          color: '#1F3A5F',
          margin: [0, block.level === 1 ? 16 : 11, 0, 6],
        });
        break;

      case 'paragraph':
        content.push({
          text: block.text,
          margin: [0, 0, 0, 6],
          alignment:
            block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : l.justify ? 'justify' : 'left',
        });
        break;

      case 'list':
        content.push({
          [block.ordered ? 'ol' : 'ul']: block.items,
          margin: [10, 0, 0, 8],
        });
        break;

      case 'image': {
        const img: any = { image: block.dataUrl, width: mmToPt(block.widthMm), margin: [0, 8, 0, 4] };
        content.push(img);
        if (block.caption) {
          content.push({
            text: block.caption,
            italics: true,
            alignment: 'center',
            fontSize: l.fontSizePt * 0.85,
            margin: [0, 0, 0, 10],
          });
        }
        break;
      }

      case 'table': {
        if (!block.rows.length) break;
        content.push({
          table: {
            widths: block.rows[0].map(() => '*'),
            body: block.rows.map((r, i) => r.map((c) => ({ text: c, bold: i === 0 }))),
            headerRows: 1,
          },
          layout: 'lightHorizontalLines',
          margin: [0, 6, 0, 10],
        });
        content.push({ text: '' });
        break;
      }

      case 'pagebreak':
        content.push({ text: '', pageBreak: 'after' });
        break;

      case 'references':
        content.push({
          text: 'Références bibliographiques',
          fontSize: l.fontSizePt * 1.5,
          bold: true,
          color: '#1F3A5F',
          margin: [0, 16, 0, 10],
        });
        block.entries.forEach((entry) => {
          content.push({ text: entry, margin: [18, 0, 0, 4], alignment: 'left' });
        });
        break;
    }
  }

  const footer = (currentPage: number) => {
    if (currentPage === 1) return undefined;
    const stack: any[] = [];
    if (l.footerText) {
      stack.push({ text: l.footerText, fontSize: l.fontSizePt - 2, color: '#555555', alignment: 'center' });
    }
    if (l.showPageNumbers) {
      stack.push({ text: String(currentPage - 1), fontSize: l.fontSizePt - 2, color: '#555555', alignment: 'center' });
    }
    return stack.length ? { stack, margin: [mmToPt(l.margins.left), 0, mmToPt(l.margins.right), 0] } : undefined;
  };

  const header = (currentPage: number) => {
    if (currentPage === 1 || !l.headerText) return undefined;
    return {
      text: l.headerText,
      fontSize: l.fontSizePt - 2,
      color: '#555555',
      alignment: 'center',
      margin: [mmToPt(l.margins.left), 0, mmToPt(l.margins.right), 0],
    };
  };

  const dd = {
    pageSize: { width: mmToPt(l.pageWidthMm), height: mmToPt(l.pageHeightMm) },
    pageMargins: [
      mmToPt(l.margins.left),
      mmToPt(l.margins.top),
      mmToPt(l.margins.right),
      mmToPt(l.margins.bottom),
    ],
    defaultStyle: {
      font: 'Roboto',
      fontSize: l.fontSizePt,
      lineHeight: l.lineSpacing,
      color: '#111111',
    },
    header,
    footer,
    content,
  };

  pdfMake.createPdf(dd).download(fileName);
}
