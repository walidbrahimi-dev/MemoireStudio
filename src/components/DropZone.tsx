import { useRef, useState } from 'react';

interface Props {
  icon: string;
  title: string;
  hint: string;
  accept: string;
  fileName: string;
  onFile: (file: File) => void;
  onClear: () => void;
  onError: (message: string) => void;
}

export default function DropZone({ icon, title, hint, accept, fileName, onFile, onClear, onError }: Props) {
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
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="zone-body">
        <div className="zone-icon">{icon}</div>
        <div className="zone-title">{title}</div>
        <div className="zone-hint">{hint}</div>
        {fileName && (
          <div className="zone-file">
            <b title={fileName}>✓ {fileName}</b>
            <button
              title="Retirer ce fichier"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
                if (input.current) input.current.value = '';
              }}
            >
              ×
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
