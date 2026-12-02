import type { GrammarIssue } from '../lib/spell/languagetool';
import type { SpellIssue } from '../lib/spell/checker';

interface Props {
  issues: SpellIssue[];
  checked: boolean;
  loading: boolean;
  fixes: Record<string, string>;
  ignored: string[];
  onAccept: (word: string, suggestion: string) => void;
  onIgnore: (word: string) => void;
  onReset: () => void;
  grammarEnabled: boolean;
  grammarLoading: boolean;
  grammarError: string | null;
  grammarIssues: GrammarIssue[];
  onToggleGrammar: (value: boolean) => void;
  onCheckGrammar: () => void;
  onApplyGrammar: (issue: GrammarIssue, replacement: string) => void;
}

export default function SpellPanel({
  issues,
  checked,
  loading,
  fixes,
  ignored,
  onAccept,
  onIgnore,
  onReset,
  grammarEnabled,
  grammarLoading,
  grammarError,
  grammarIssues,
  onToggleGrammar,
  onCheckGrammar,
  onApplyGrammar,
}: Props) {
  const fixedCount = Object.keys(fixes).length;

  return (
    <section className="panel">
      <h3>
        Orthographe &amp; grammaire
        {fixedCount > 0 && <small className="badge" style={{ marginLeft: 8 }}>{fixedCount} corrigé(s)</small>}
      </h3>

      <p className="notice">
        Vérification <b>hors ligne</b> (dictionnaire français embarqué) : le texte ne quitte pas votre machine.
      </p>

      {loading && (
        <p className="muted">
          <span className="spin" />
          Analyse du texte…
        </p>
      )}

      {!loading && checked && issues.length === 0 && (
        <p className="notice" style={{ color: 'var(--ok)' }}>
          Aucune faute détectée dans les blocs vérifiables.
        </p>
      )}

      {issues.slice(0, 60).map((issue) => (
        <div className="issue" key={issue.word}>
          <div className="issue-word">
            <code>{issue.word}</code>
            <span>{issue.count} occurrence{issue.count > 1 ? 's' : ''}</span>
          </div>
          {issue.contexts[0] && (
            <div className="issue-ctx">
              …{issue.contexts[0].before} <b>{issue.word}</b> {issue.contexts[0].after}…
            </div>
          )}
          <div className="issue-sugg">
            {issue.suggestions.length ? (
              issue.suggestions.map((s) => (
                <button key={s} className="btn small" onClick={() => onAccept(issue.word, s)}>
                  {s}
                </button>
              ))
            ) : (
              <span className="muted">aucune suggestion</span>
            )}
          </div>
          <div className="issue-actions">
            <button className="btn small ghost" onClick={() => onIgnore(issue.word)}>
              Ignorer partout
            </button>
          </div>
        </div>
      ))}

      {(fixedCount > 0 || ignored.length > 0) && (
        <>
          <div className="sep" />
          <div className="actions">
            {fixedCount > 0 && (
              <button className="btn small" onClick={onReset}>
                Annuler les corrections
              </button>
            )}
          </div>
          {ignored.length > 0 && (
            <p className="notice">Mots ignorés : {ignored.join(', ')}</p>
          )}
        </>
      )}

      <div className="sep" />

      <h3>Grammaire (en ligne, facultatif)</h3>
      <label className="muted" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', lineHeight: 1.5 }}>
        <input
          type="checkbox"
          checked={grammarEnabled}
          onChange={(e) => onToggleGrammar(e.target.checked)}
          style={{ width: 'auto', marginTop: 3 }}
        />
        <span>
          Autoriser l’envoi de <b>tranches de 18 Ko</b> du texte à <code>api.languagetool.org</code> pour la
          vérification grammaticale. Désactivé par défaut : aucun envoi sans cette case.
        </span>
      </label>

      <div className="actions" style={{ marginTop: 10 }}>
        <button className="btn small" disabled={!grammarEnabled || grammarLoading} onClick={onCheckGrammar}>
          {grammarLoading ? 'Vérification…' : 'Vérifier la grammaire'}
        </button>
      </div>

      {grammarError && <p className="notice warn">{grammarError}</p>}

      {grammarIssues.map((g) => (
        <div className="issue" key={g.id}>
          <div className="issue-ctx">{g.context}</div>
          <div style={{ fontSize: 12.5, marginTop: 4 }}>{g.message}</div>
          <div className="issue-sugg">
            {g.replacements.map((r) => (
              <button key={r} className="btn small" onClick={() => onApplyGrammar(g, r)}>
                {r || '(supprimer)'}
              </button>
            ))}
            {!g.replacements.length && <span className="muted">pas de correction proposée</span>}
          </div>
        </div>
      ))}
    </section>
  );
}
