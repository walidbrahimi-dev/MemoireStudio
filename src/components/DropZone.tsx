import { useRef, useState } from 'react';

type ZoneIcon = 'doc' | 'refs' | 'deck';

interface Props {
  step: number;
  icon: ZoneIcon;
  title: string;
  hint: string;
  accept: string;
  fileName: string;
  onFile: (file: File) => void;
  onClear: () => void;
  onError: (message: string) => void;
}

const ICONS: Record<ZoneIcon, JSX.Element> = {
  doc: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  ),
  refs: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <path d="M9 7h7M9 11h5" />
    </svg>
  ),
  deck: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4M7 8l4 2-4 2z" />
    </svg>
  ),
};

export default function DropZone({
  step,
  icon,
  title,
  hint,
  accept,
  fileName,
  onFile,
  onClear,
  onError,
}: Props) {
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const handle = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const accepted = accept.split(',').map((a) => a.trim().replace('.', ''));
    if (!accepted.includes(ext)) {
      onError(`Format non pris en charge : .${ext}. Formats acceptés : ${accept}.`);
      return;
    }
    onFile(file);
  };

  return (
    <div
      className={`zone ${drag ? 'drag' : ''} ${fileName ? 'filled' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files);
      }}
    >
      <input
        ref={input}
        type="file"
        accept={accept}
        aria-label={title}
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="zone-top">
        <span className="zone-icon">{ICONS[icon]}</span>
        <span className="zone-badge">Étape {step}</span>
      </div>

      <div className="zone-body">
        <div className="zone-title">{title}</div>
        <div className="zone-hint">{hint}</div>
      </div>

      {fileName ? (
        <div className="zone-file">
          <b title={fileName}>✓ {fileName}</b>
          <button
            type="button"
            title="Retirer ce fichier"
            aria-label={`Retirer ${fileName}`}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
              if (input.current) input.current.value = '';
            }}
          >
            ×
          </button>
        </div>
      ) : (
        <div className="zone-cta">Déposer ou choisir un fichier</div>
      )}
    </div>
  );
}
