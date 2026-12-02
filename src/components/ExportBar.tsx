interface Action {
  label: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}

interface Props {
  title: string;
  actions: Action[];
  note?: string;
}

export default function ExportBar({ title, actions, note }: Props) {
  return (
    <section className="panel">
      <h3>{title}</h3>
      <div className="actions">
        {actions.map((a) => (
          <button
            key={a.label}
            className={`btn ${a.primary ? 'primary' : ''}`}
            disabled={a.disabled}
            onClick={a.onClick}
          >
            {a.label}
          </button>
        ))}
      </div>
      {note && <p className="notice">{note}</p>}
    </section>
  );
}
