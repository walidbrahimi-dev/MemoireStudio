import type { DeckSpec } from '../lib/model';
import SlidePreview from './SlidePreview';

interface Props {
  deck: DeckSpec;
  selected: string | null;
  onSelect: (id: string) => void;
  onEdit: (id: string, patch: { title?: string; bullets?: string[] }) => void;
  onMove: (id: string, delta: number) => void;
}

const LAYOUT_LABELS: Record<string, string> = {
  title: 'titre',
  plan: 'plan',
  section: 'séparateur',
  bullets: 'puces',
  'bullets-image': 'puces + image',
  'two-col': '2 colonnes',
  quote: 'citation',
  'image-full': 'image pleine page',
  end: 'fin',
};

export default function DeckPanel({ deck, selected, onSelect, onEdit, onMove }: Props) {
  const sel = deck.slides.find((s) => s.id === selected) || null;
  const index = sel ? deck.slides.findIndex((s) => s.id === sel.id) : -1;

  return (
    <div>
      <div className="slide-grid">
        {deck.slides.map((slide, i) => (
          <div
            key={slide.id}
            className={`slide-card ${selected === slide.id ? 'selected' : ''}`}
            onClick={() => onSelect(slide.id)}
          >
            <SlidePreview slide={slide} deck={deck} />
            <div className="slide-meta">
              <b>
                {i + 1}. {slide.title || '—'}
              </b>
              <span>{LAYOUT_LABELS[slide.layout] || slide.layout}</span>
            </div>
          </div>
        ))}
      </div>

      {sel && (
        <section className="panel" style={{ marginTop: 16 }}>
          <h3>
            Éditer la diapositive {index + 1} <small className="badge">{LAYOUT_LABELS[sel.layout]}</small>
          </h3>
          <div className="field">
            <label>Titre</label>
            <input value={sel.title} onChange={(e) => onEdit(sel.id, { title: e.target.value })} />
          </div>
          {(sel.bullets || sel.layout === 'plan') && (
            <div className="field">
              <label>Puces (une par ligne)</label>
              <textarea
                style={{ minHeight: 130 }}
                value={(sel.bullets || []).join('\n')}
                onChange={(e) => onEdit(sel.id, { bullets: e.target.value.split('\n') })}
              />
            </div>
          )}
          <div className="actions">
            <button className="btn small" disabled={index <= 0} onClick={() => onMove(sel.id, -1)}>
              ← Monter
            </button>
            <button
              className="btn small"
              disabled={index >= deck.slides.length - 1}
              onClick={() => onMove(sel.id, 1)}
            >
              Descendre →
            </button>
          </div>
          <p className="notice">
            Les premiers mots de chaque puce passent en gras à l’export. Chaque diapo est exportée en PPTX et en
            PDF.
          </p>
        </section>
      )}
    </div>
  );
}
