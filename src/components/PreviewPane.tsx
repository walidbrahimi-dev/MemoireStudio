import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Block, CoverModel, LayoutSpec } from '../lib/model';
import { coverLines } from '../lib/cover/models';
import { mmToPx } from '../lib/utils';

interface Props {
  layout: LayoutSpec;
  blocks: Block[];
  cover: CoverModel;
}

function BlockView({ block, layout }: { block: Block; layout: LayoutSpec }) {
  const base: CSSProperties = {
    fontFamily: layout.fontFamily,
    fontSize: `${layout.fontSizePt}pt`,
    lineHeight: layout.lineSpacing,
    textAlign: layout.justify ? 'justify' : 'left',
  };

  switch (block.type) {
    case 'heading': {
      const scale = block.level === 1 ? 1.45 : block.level === 2 ? 1.25 : 1.12;
      return (
        <h2
          className="doc-heading"
          style={{
            ...base,
            textAlign: 'left',
            fontSize: `${layout.fontSizePt * scale}pt`,
            fontWeight: 700,
            color: '#1f3a5f',
            margin: block.level === 1 ? '16pt 0 7pt' : '11pt 0 5pt',
            lineHeight: 1.25,
          }}
        >
          {block.text}
        </h2>
      );
    }

    case 'paragraph':
      return (
        <p
          className={`doc-p ${block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : ''}`}
          style={base}
        >
          {block.text}
        </p>
      );

    case 'list':
      return block.ordered ? (
        <ol className="doc-list" style={base}>
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ol>
      ) : (
        <ul className="doc-list" style={base}>
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      );

    case 'image':
      return (
        <figure className="doc-figure" style={{ ...base, textAlign: 'center' }}>
          <img src={block.dataUrl} alt={block.caption || ''} style={{ width: `${block.widthMm}mm` }} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );

    case 'table':
      return (
        <table className="doc-table" style={base}>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} style={{ fontWeight: i === 0 ? 700 : 400, background: i === 0 ? '#f3f6f9' : undefined }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );

    case 'pagebreak':
      return <div style={{ height: 1 }} />;

    case 'references':
      return (
        <div>
          <h2
            style={{
              ...base,
              textAlign: 'left',
              fontSize: `${layout.fontSizePt * 1.45}pt`,
              fontWeight: 700,
              color: '#1f3a5f',
              margin: '16pt 0 8pt',
            }}
          >
            Références bibliographiques
          </h2>
          {block.entries.map((entry, i) => (
            <p className="doc-ref" style={{ ...base, textAlign: 'left' }} key={i}>
              {entry}
            </p>
          ))}
        </div>
      );

    default:
      return null;
  }
}

export default function PreviewPane({ layout, blocks, cover }: Props) {
  const [pages, setPages] = useState<Block[][]>([]);
  const measureRef = useRef<HTMLDivElement | null>(null);

  const contentWidthPx = mmToPx(layout.pageWidthMm - layout.margins.left - layout.margins.right);
  const contentHeightPx = mmToPx(layout.pageHeightMm - layout.margins.top - layout.margins.bottom);

  useLayoutEffect(() => {
    const host = measureRef.current;
    if (!host) return;
    const kids = Array.from(host.children) as HTMLElement[];
    const out: Block[][] = [];
    let current: Block[] = [];
    let acc = 0;
    kids.forEach((kid, i) => {
      const h = kid.getBoundingClientRect().height;
      const isBreak = blocks[i]?.type === 'pagebreak';
      if (isBreak) {
        out.push(current);
        current = [];
        acc = 0;
        return;
      }
      if (current.length && acc + h > contentHeightPx) {
        out.push(current);
        current = [];
        acc = 0;
      }
      current.push(blocks[i]);
      acc += h;
    });
    if (current.length) out.push(current);
    setPages(out.length ? out : [[]]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, layout, contentHeightPx, contentWidthPx]);

  const pageStyle: CSSProperties = {
    width: `${layout.pageWidthMm}mm`,
    height: `${layout.pageHeightMm}mm`,
    paddingTop: `${layout.margins.top}mm`,
    paddingBottom: `${layout.margins.bottom}mm`,
    paddingLeft: `${layout.margins.left}mm`,
    paddingRight: `${layout.margins.right}mm`,
    fontFamily: layout.fontFamily,
    fontSize: `${layout.fontSizePt}pt`,
    color: '#111',
  };

  const coverStyle: CSSProperties = {
    ...pageStyle,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  };

  return (
    <div className="preview-wrap">
      {/* Page de garde */}
      <div className="sheet" style={coverStyle}>
        {cover.logoDataUrl && (
          <img src={cover.logoDataUrl} alt="logo" style={{ maxHeight: '24mm', marginBottom: '6mm' }} />
        )}
        {coverLines(cover).map((line, i) => (
          <div
            key={i}
            style={{
              width: '100%',
              textAlign: line.align,
              fontWeight: line.bold ? 700 : 400,
              fontStyle: line.italic ? 'italic' : 'normal',
              fontSize: `${line.sizePt}pt`,
              marginBottom: `${line.spaceAfterPt}pt`,
              textTransform: line.uppercase ? 'uppercase' : 'none',
              letterSpacing: line.uppercase ? '0.02em' : 0,
              lineHeight: 1.35,
            }}
          >
            {line.text || '\u00a0'}
          </div>
        ))}
        <div className="page-label">page de garde (non numérotée)</div>
      </div>

      {/* Mesure hors écran */}
      <div
        className="sheet measure"
        ref={measureRef}
        style={{
          ...pageStyle,
          width: `${contentWidthPx}px`,
          height: 'auto',
          padding: 0,
          boxShadow: 'none',
        }}
        aria-hidden="true"
      >
        {blocks.map((block) => (
          <BlockView key={block.id} block={block} layout={layout} />
        ))}
      </div>

      {/* Pages */}
      {pages.map((pageBlocks, i) => (
        <div className="sheet" style={pageStyle} key={i}>
          {pageBlocks.map((block) => (
            <BlockView key={block.id} block={block} layout={layout} />
          ))}
          {layout.showPageNumbers && <div className="page-label">{i + 1}</div>}
        </div>
      ))}

      {blocks.length === 0 && <p className="empty">Déposez un mémoire (.docx) pour voir l’aperçu.</p>}
    </div>
  );
}
