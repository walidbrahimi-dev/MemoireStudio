import type { LayoutSpec } from '../lib/model';
import { pageName } from '../lib/model';

interface Props {
  layout: LayoutSpec;
  onChange: (next: LayoutSpec) => void;
  disabled: boolean;
}

export default function LayoutPanel({ layout, onChange, disabled }: Props) {
  const field = (label: string, value: number, key: 'top' | 'right' | 'bottom' | 'left', step = 0.5) => (
    <div className="field">
      <label>{label}</label>
      <input
        type="number"
        min={0}
        max={80}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) =>
          onChange({ ...layout, margins: { ...layout.margins, [key]: Number(e.target.value) } })
        }
      />
    </div>
  );

  return (
    <section className="panel">
      <h3>
        Mise en page détectée <small className="badge">{pageName(layout.pageWidthMm, layout.pageHeightMm)}</small>
      </h3>

      <div className="row3">
        <div className="field">
          <label>Largeur (mm)</label>
          <input
            type="number"
            disabled={disabled}
            value={layout.pageWidthMm}
            onChange={(e) => onChange({ ...layout, pageWidthMm: Number(e.target.value) })}
          />
        </div>
        <div className="field">
          <label>Hauteur (mm)</label>
          <input
            type="number"
            disabled={disabled}
            value={layout.pageHeightMm}
            onChange={(e) => onChange({ ...layout, pageHeightMm: Number(e.target.value) })}
          />
        </div>
        <div className="field">
          <label>Taille (pt)</label>
          <input
            type="number"
            min={8}
            max={20}
            step={0.5}
            disabled={disabled}
            value={layout.fontSizePt}
            onChange={(e) => onChange({ ...layout, fontSizePt: Number(e.target.value) })}
          />
        </div>
      </div>

      <div className="row">
        <div className="field">
          <label>Police</label>
          <input
            disabled={disabled}
            value={layout.fontFamily}
            onChange={(e) => onChange({ ...layout, fontFamily: e.target.value, headingFamily: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Interligne</label>
          <input
            type="number"
            min={1}
            max={3}
            step={0.1}
            disabled={disabled}
            value={layout.lineSpacing}
            onChange={(e) => onChange({ ...layout, lineSpacing: Number(e.target.value) })}
          />
        </div>
      </div>

      <div className="row3">
        {field('Haut', layout.margins.top, 'top')}
        {field('Bas', layout.margins.bottom, 'bottom')}
        {field('Gauche', layout.margins.left, 'left')}
      </div>
      {field('Droite', layout.margins.right, 'right')}

      <div className="row">
        <div className="field">
          <label>En-tête</label>
          <input
            disabled={disabled}
            value={layout.headerText}
            placeholder="(aucun)"
            onChange={(e) => onChange({ ...layout, headerText: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Pied de page</label>
          <input
            disabled={disabled}
            value={layout.footerText}
            placeholder="(aucun)"
            onChange={(e) => onChange({ ...layout, footerText: e.target.value })}
          />
        </div>
      </div>

      <div className="row">
        <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            type="checkbox"
            disabled={disabled}
            checked={layout.justify}
            onChange={(e) => onChange({ ...layout, justify: e.target.checked })}
            style={{ width: 'auto' }}
          />
          Texte justifié
        </label>
        <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            type="checkbox"
            disabled={disabled}
            checked={layout.showPageNumbers}
            onChange={(e) => onChange({ ...layout, showPageNumbers: e.target.checked })}
            style={{ width: 'auto' }}
          />
          Numéros de page
        </label>
      </div>

      {layout.notes.length > 0 && (
        <>
          <div className="sep" />
          <p className="notice">{layout.notes.join(' · ')}</p>
        </>
      )}
    </section>
  );
}
