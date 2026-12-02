import type { CSSProperties } from 'react';
import type { DeckSpec, Slide } from '../lib/model';

/** Rendu d'une diapo à taille fixe 960 × 540 (mis à l'échelle par SlidePreview). */

function Bullets({ bullets, dark, color }: { bullets: string[]; dark: boolean; color?: string }) {
  return (
    <ul>
      {bullets.map((b, i) => {
        const [head, tail] = b.split('||');
        return (
          <li key={i} style={color ? { color } : undefined}>
            {tail ? (
              <>
                <b>{head}</b> {tail}
              </>
            ) : (
              b
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function SlideCanvas({ slide, deck }: { slide: Slide; deck: DeckSpec }) {
  const t = deck.theme;
  const dark = slide.layout === 'title' || slide.layout === 'section' || slide.layout === 'end';
  const shell: CSSProperties = {
    background: dark ? t.primary : t.bg,
    color: dark ? '#ffffff' : t.text,
    fontFamily: `${t.fontText}, Helvetica, Arial, sans-serif`,
  };
  const kicker = slide.kicker ? <div className="sd-kicker" style={{ color: dark ? t.accent : t.accent }}>{slide.kicker}</div> : null;
  const rule = <div className="sd-rule" style={{ background: t.accent, color: t.accent }} />;

  if (slide.layout === 'title') {
    return (
      <div className="sd" style={shell}>
        {kicker}
        <div className="sd-title big" style={{ fontFamily: t.fontTitle }}>
          {slide.title}
        </div>
        {rule}
        <div className="sd-sub" style={{ whiteSpace: 'pre-line' }}>
          {slide.subtitle}
        </div>
        {slide.footNote && <div className="sd-foot" style={{ position: 'absolute' }}>{slide.footNote}</div>}
      </div>
    );
  }

  if (slide.layout === 'section') {
    return (
      <div className="sd center" style={shell}>
        {kicker}
        <div className="sd-title" style={{ fontFamily: t.fontTitle }}>
          {slide.title}
        </div>
        {rule}
      </div>
    );
  }

  if (slide.layout === 'end') {
    return (
      <div className="sd center" style={shell}>
        <div className="sd-title big" style={{ fontFamily: t.fontTitle }}>
          {slide.title}
        </div>
        <div className="sd-sub" style={{ color: t.accent }}>
          {slide.subtitle}
        </div>
        {slide.kicker && <div className="sd-sub" style={{ fontSize: 15, opacity: 0.7 }}>{slide.kicker}</div>}
      </div>
    );
  }

  const header = (
    <>
      <div style={{ height: 3, background: t.accent, marginBottom: 26 }} />
      <div className="sd-title" style={{ fontFamily: t.fontTitle, fontSize: 40, color: t.primary }}>
        {slide.title}
      </div>
    </>
  );

  if (slide.layout === 'quote') {
    return (
      <div className="sd" style={shell}>
        {header}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="sd-quote" style={{ fontFamily: t.fontTitle }}>
            « {slide.quote} »
          </div>
          {slide.attribution && <div className="sd-attr">{slide.attribution}</div>}
        </div>
      </div>
    );
  }

  if (slide.layout === 'image-full') {
    return (
      <div className="sd" style={shell}>
        {header}
        <div className="sd-imgfull">
          {slide.image ? <img src={slide.image} alt={slide.caption || ''} /> : <span className="sd-caption">Aucune image</span>}
        </div>
        {slide.caption && <div className="sd-caption">{slide.caption}</div>}
      </div>
    );
  }

  if (slide.layout === 'two-col' && slide.columns) {
    return (
      <div className="sd" style={shell}>
        {header}
        <div className="sd-cols">
          {[0, 1].map((i) => (
            <div key={i}>
              <h4 style={{ color: t.accent }}>{slide.columnTitles?.[i] || ''}</h4>
              <Bullets bullets={slide.columns![i]} dark={false} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (slide.layout === 'bullets-image') {
    return (
      <div className="sd" style={shell}>
        {header}
        <div className="sd-media" style={{ marginTop: 26 }}>
          <Bullets bullets={slide.bullets || []} dark={false} />
          <div>
            {slide.image ? <img src={slide.image} alt={slide.caption || ''} /> : null}
            {slide.caption && <div className="sd-caption">{slide.caption}</div>}
          </div>
        </div>
      </div>
    );
  }

  if (slide.layout === 'plan') {
    const items = slide.bullets || [];
    const half = Math.ceil(items.length / 2);
    return (
      <div className="sd" style={shell}>
        {header}
        <div className="sd-cols" style={{ marginTop: 30 }}>
          {[items.slice(0, half), items.slice(half)].map((list, i) => (
            <ol key={i} style={{ paddingLeft: 28, margin: 0 }}>
              {list.map((it, j) => (
                <li key={j} style={{ fontSize: 23, marginBottom: 16, lineHeight: 1.3 }}>
                  {it}
                </li>
              ))}
            </ol>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="sd" style={shell}>
      {header}
      <div style={{ marginTop: 22 }}>
        <Bullets bullets={slide.bullets || []} dark={false} />
      </div>
      {slide.footNote && <div className="sd-foot">{slide.footNote}</div>}
    </div>
  );
}
