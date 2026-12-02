/* Export DOCX : respecte LayoutSpec (format, marges, police, interligne, justif.),
   page de garde non numérotée, numérotation démarrée après. */

import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { Block, CoverModel, LayoutSpec } from '../model';
import { coverLines } from '../cover/models';
import { b64ToBytes, dataUrlParts, download, mimeToType, mmToPx, mmToTwip } from '../utils';

const alignment = (layout: LayoutSpec) =>
  layout.justify ? AlignmentType.JUSTIFIED : AlignmentType.LEFT;

const headingLevels = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3];

function coverParagraphs(cover: CoverModel, layout: LayoutSpec): Paragraph[] {
  const lines = coverLines(cover);
  const out: Paragraph[] = [];
  for (const line of lines) {
    out.push(
      new Paragraph({
        alignment: line.align === 'justify' ? AlignmentType.JUSTIFIED : AlignmentType.CENTER,
        spacing: { after: Math.round(line.spaceAfterPt * 20) },
        children: [
          new TextRun({
            text: line.uppercase ? line.text.toUpperCase() : line.text,
            bold: line.bold,
            italics: line.italic,
            size: Math.round((line.sizePt * 8) / (layout.fontSizePt / 12)),
            font: layout.fontFamily,
          }),
        ],
      })
    );
  }
  if (cover.logoDataUrl) {
    const { mime, b64 } = dataUrlParts(cover.logoDataUrl);
    if (b64) {
      out.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 320 },
          children: [
            new ImageRun({
              type: mimeToType(mime),
              data: b64ToBytes(b64),
              transformation: { width: 200, height: 200 },
            } as any),
          ],
        })
      );
    }
  }
  return out;
}

function blocksToDocx(blocks: Block[], layout: LayoutSpec): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  const runSize = Math.round(layout.fontSizePt * 2);

  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
        out.push(
          new Paragraph({
            heading: headingLevels[block.level - 1],
            spacing: { before: 280, after: 120 },
            children: [
              new TextRun({ text: block.text, font: layout.headingFamily, color: '1F3A5F' }),
            ],
          })
        );
        break;

      case 'paragraph':
        out.push(
          new Paragraph({
            alignment:
              block.align === 'center'
                ? AlignmentType.CENTER
                : block.align === 'right'
                  ? AlignmentType.RIGHT
                  : alignment(layout),
            spacing: { after: runSize * 3, line: Math.round(layout.lineSpacing * 240) },
            children: [new TextRun({ text: block.text, size: runSize })],
          })
        );
        break;

      case 'list':
        block.items.forEach((item, i) => {
          out.push(
            new Paragraph({
              alignment: alignment(layout),
              spacing: { after: 60, line: Math.round(layout.lineSpacing * 240) },
              bullet: block.ordered ? undefined : { level: 0 },
              numbering: block.ordered ? { reference: 'ordered', level: 0, instance: 0 } : undefined,
              children: [
                new TextRun({
                  text: block.ordered ? `${i + 1}. ${item}` : item,
                  size: runSize,
                }),
              ],
            })
          );
        });
        break;

      case 'image': {
        const { mime, b64 } = dataUrlParts(block.dataUrl);
        if (!b64) break;
        out.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 160, after: 60 },
            children: [
              new ImageRun({
                type: mimeToType(mime),
                data: b64ToBytes(b64),
                transformation: {
                  width: Math.round(mmToPx(block.widthMm)),
                  height: Math.round(mmToPx(block.heightMm)),
                },
              } as any),
            ],
          })
        );
        if (block.caption) {
          out.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
              children: [
                new TextRun({ text: block.caption, italics: true, size: Math.round(runSize * 0.85) }),
              ],
            })
          );
        }
        break;
      }

      case 'table': {
        const rows = block.rows.map(
          (cells, r) =>
            new TableRow({
              children: cells.map(
                (cell) =>
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: cell, bold: r === 0, size: Math.round(runSize * 0.95) }),
                        ],
                      }),
                    ],
                  })
              ),
            })
        );
        if (rows.length) {
          out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
        }
        break;
      }

      case 'pagebreak':
        out.push(new Paragraph({ children: [new PageBreak()] }));
        break;

      case 'references':
        out.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 320, after: 160 },
            children: [new TextRun({ text: 'Références bibliographiques', font: layout.headingFamily })],
          })
        );
        block.entries.forEach((entry) => {
          out.push(
            new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { after: 80, line: Math.round(layout.lineSpacing * 240) },
              indent: { left: 567, hanging: 567 },
              children: [new TextRun({ text: entry, size: runSize })],
            })
          );
        });
        break;
    }
  }
  return out;
}

export async function exportDocx(
  layout: LayoutSpec,
  blocks: Block[],
  cover: CoverModel,
  fileName: string
): Promise<void> {
  const pageSize = { width: mmToTwip(layout.pageWidthMm), height: mmToTwip(layout.pageHeightMm) };
  const margin = {
    top: mmToTwip(layout.margins.top),
    right: mmToTwip(layout.margins.right),
    bottom: mmToTwip(layout.margins.bottom),
    left: mmToTwip(layout.margins.left),
  };

  const headers = layout.headerText
    ? {
        default: new Header({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: layout.headerText,
                  size: Math.round(layout.fontSizePt * 1.6),
                  color: '666666',
                }),
              ],
            }),
          ],
        }),
      }
    : undefined;

  const footerChildren: Paragraph[] = [];
  if (layout.footerText) {
    footerChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: layout.footerText,
            size: Math.round(layout.fontSizePt * 1.6),
            color: '666666',
          }),
        ],
      })
    );
  }
  if (layout.showPageNumbers) {
    footerChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ children: [PageNumber.CURRENT], size: Math.round(layout.fontSizePt * 1.6) }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: 'Mémoire Studio',
    title: cover.theme,
    styles: {
      default: {
        document: {
          run: { font: layout.fontFamily, size: Math.round(layout.fontSizePt * 2) },
          paragraph: {
            spacing: { line: Math.round(layout.lineSpacing * 240) },
            alignment: alignment(layout),
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: { size: pageSize, margin },
          titlePage: true,
        },
        children: coverParagraphs(cover, layout),
      },
      {
        properties: {
          page: { size: pageSize, margin, pageNumbers: { start: 1 } },
          titlePage: true,
        },
        headers,
        footers: footerChildren.length ? { default: new Footer({ children: footerChildren }) } : undefined,
        children: blocksToDocx(blocks, layout),
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  download(blob, fileName);
}
