import type { CoverModel } from '../lib/model';
import { COVER_TEMPLATES } from '../lib/cover/models';

interface Props {
  cover: CoverModel;
  onChange: (next: CoverModel) => void;
  disabled: boolean;
}

export default function CoverEditor({ cover, onChange, disabled }: Props) {
  const set = (patch: Partial<CoverModel>) => onChange({ ...cover, ...patch });
  const text = (label: string, value: string, key: keyof CoverModel, placeholder = '') => (
    <div className="field">
      <label>{label}</label>
      <input
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onChange={(e) => set({ [key]: e.target.value } as Partial<CoverModel>)}
      />
    </div>
  );

  const onLogo = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set({ logoDataUrl: String(reader.result || '') });
    reader.readAsDataURL(file);
  };

  return (
    <section className="panel">
      <h3>Page de garde</h3>
      <div className="field">
        <label>Université / modèle</label>
        <select
          disabled={disabled}
          value={cover.templateId}
          onChange={(e) => {
            const tpl = COVER_TEMPLATES.find((t) => t.id === e.target.value);
            if (!tpl) return;
            const base = tpl.make();
            // On conserve les champs personnels déjà saisis.
            onChange({
              ...cover,
              ...base,
              field: cover.field,
              theme: cover.theme,
              presentedBy: cover.presentedBy,
              supervisor: cover.supervisor,
              coSupervisor: cover.coSupervisor,
              year: cover.year,
              logoDataUrl: cover.logoDataUrl,
            });
          }}
        >
          {COVER_TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>Lignes institutionnelles (une par ligne)</label>
        <textarea
          disabled={disabled}
          value={cover.headerLines.join('\n')}
          onChange={(e) => set({ headerLines: e.target.value.split('\n').filter((l) => l.trim()) })}
        />
      </div>

      <div className="row">
        {text('Faculté', cover.faculty, 'faculty')}
        {text('Département', cover.department, 'department')}
      </div>

      {text('Intitulé du diplôme', cover.diplomaLine, 'diplomaLine')}
      {text('Filière / spécialité', cover.field, 'field')}

      <div className="field">
        <label>Thème du mémoire</label>
        <textarea
          disabled={disabled}
          value={cover.theme}
          onChange={(e) => set({ theme: e.target.value })}
        />
      </div>

      <div className="row">
        {text('Présenté par', cover.presentedBy, 'presentedBy', 'M. / Mme Prénom NOM')}
        {text('Sous la direction de', cover.supervisor, 'supervisor')}
      </div>
      <div className="row">
        {text('Encadrant (optionnel)', cover.coSupervisor, 'coSupervisor')}
        {text('Année universitaire', cover.year, 'year', '2025 / 2026')}
      </div>

      <div className="field">
        <label>Logo (facultatif)</label>
        <div className="actions">
          <label className="btn small">
            Choisir une image
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              disabled={disabled}
              onChange={(e) => onLogo(e.target.files?.[0])}
            />
          </label>
          {cover.logoDataUrl && (
            <>
              <img src={cover.logoDataUrl} alt="logo" style={{ height: 28 }} />
              <button className="btn small ghost" onClick={() => set({ logoDataUrl: '' })}>
                Retirer
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
