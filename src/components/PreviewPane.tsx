import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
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

/** Une feuille A4 réduite pour tenir dans la largeur disponible. */
function Sheet({
  widthPx,
  heightPx,
  scale,
  children,
}: {
  widthPx: number;
  heightPx: number;
  scale: number;
  children: ReactNode;
}) {
  return (
    <div className="sheet-frame" style={{ width: widthPx * scale, height: heightPx * scale }}>
      <div className="sheet" style={{ transform: `scale(${scale})`, width: widthPx, height: heightPx }}>
        {children}
      </div>
    </div>
  );
}

export default function PreviewPane({ layout, blocks, cover }: Props) {
  const [pages, setPages] = useState<Block[][]>([]);
  const [fit, setFit] = useState(1);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);

  const pageWidthPx = mmToPx(layout.pageWidthMm);
  const pageHeightPx = mmToPx(layout.pageHeightMm);
  const contentWidthPx = mmToPx(layout.pageWidthMm - layout.margins.left - layout.margins.right);
  const contentHeightPx = mmToPx(layout.pageHeightMm - layout.margins.top - layout.margins.bottom);

  /* Largeur utile → échelle : la feuille reste lisible sans scroll horizontal. */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const update = () => {
      const w = host.clientWidth;
      if (!w) return;
      setFit(Math.min(1, (w - 2) / pageWidthPx));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(host);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [pageWidthPx]);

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
  }, [blocks, layout, contentHeightPx, contentWidthPx, fit]);

  const pageStyle: CSSProperties = {
    paddingTop: `${layout.margins.top}mm`,
    paddingBottom: `${layout.margins.bottom}mm`,
    paddingLeft: `${layout.margins.left}mm`,
    paddingRight: `${layout.margins.right}mm`,
    fontFamily: layout.fontFamily,
    fontSize: `${layout.fontSizePt}pt`,
  };

  if (!blocks.length) {
    return (
      <div className="preview-empty" ref={hostRef}>
        <img src="/logo.png" alt="" />
        <strong>Votre document apparaîtra ici</strong>
        <span>Déposez un mémoire (.docx) à l’étape 1 pour voir la mise en page et la page de garde.</span>
      </div>
    );
  }

  return (
    <div className="preview-wrap" ref={hostRef}>
      {/* Mesure hors écran */}
      <div
        className="sheet measure"
        ref={measureRef}
        style={{ ...pageStyle, width: `${contentWidthPx}px`, height: 'auto', padding: 0 }}
        aria-hidden="true"
      >
        {blocks.map((block) => (
          <BlockView key={block.id} block={block} layout={layout} />
        ))}
      </div>

      <div className="preview-stack">
        {/* Page de garde */}
        <Sheet widthPx={pageWidthPx} heightPx={pageHeightPx} scale={fit}>
          <div style={{ ...pageStyle, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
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
        </Sheet>

        {/* Pages */}
        {pages.map((pageBlocks, i) => (
          <Sheet key={i} widthPx={pageWidthPx} heightPx={pageHeightPx} scale={fit}>
            <div style={{ ...pageStyle, height: '100%' }}>
              {pageBlocks.map((block) => (
                <BlockView key={block.id} block={block} layout={layout} />
              ))}
              {layout.showPageNumbers && <div className="page-label">{i + 1}</div>}
            </div>
          </Sheet>
        ))}
      </div>
    </div>
  );
}
