import { useCallback, useEffect, useMemo, useState } from 'react';
import CoverEditor from './components/CoverEditor';
import DeckPanel from './components/DeckPanel';
import DropZone from './components/DropZone';
import ExportBar from './components/ExportBar';
import LayoutPanel from './components/LayoutPanel';
import PreviewPane from './components/PreviewPane';
import SpellPanel from './components/SpellPanel';
import { defaultCover } from './lib/cover/models';
import { buildDeck } from './lib/deck/buildOutline';
import { deckToPdf } from './lib/deck/toPdf';
import { deckToPptx } from './lib/deck/toPptx';
import { extractBlocks, extractLayout, readDocx, stripOriginalCover } from './lib/docx/readDocx';
import { exportDocx } from './lib/export/docx';
import { docToPdf } from './lib/export/pdf';
import type {
  Block,
  CitationStyle,
  CoverModel,
  LayoutSpec,
  Reference,
  SummaryProfile,
} from './lib/model';
import { DECK_THEMES, STYLE_LABELS, defaultProfile } from './lib/model';
import { approximateProfile, readSummaryProfile } from './lib/pptx/readSummaryProfile';
import { formatReferenceList, parseReferences } from './lib/refs/parseRefs';
import type { SpellIssue } from './lib/spell/checker';
import { applySpellFixes, checkBlocks } from './lib/spell/checker';
import type { GrammarIssue } from './lib/spell/languagetool';
import { applyGrammarFix, checkBlocksGrammar } from './lib/spell/languagetool';
import { baseName } from './lib/utils';

interface MemoirState {
  name: string;
  allBlocks: Block[];
  layout: LayoutSpec;
}

const blocksToText = (blocks: Block[]): string =>
  blocks
    .map((b) => {
      if (b.type === 'paragraph' || b.type === 'heading') return b.text;
      if (b.type === 'list') return b.items.join('\n');
      if (b.type === 'table') return b.rows.map((r) => r.join(' ')).join('\n');
      return '';
    })
    .filter(Boolean)
    .join('\n');

export default function App() {
  const [memoir, setMemoir] = useState<MemoirState | null>(null);
  const [refsFile, setRefsFile] = useState<{ name: string; refs: Reference[] } | null>(null);
  const [deckFile, setDeckFile] = useState<{ name: string; profile: SummaryProfile } | null>(null);
  const [cover, setCover] = useState<CoverModel>(defaultCover);
  const [style, setStyle] = useState<CitationStyle>('iso690');
  const [themeKey, setThemeKey] = useState('navy');
  const [tab, setTab] = useState<'doc' | 'deck'>('doc');
  const [stripCover, setStripCover] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [fixes, setFixes] = useState<Record<string, string>>({});
  const [ignored, setIgnored] = useState<string[]>([]);
  const [issues, setIssues] = useState<SpellIssue[]>([]);
  const [checked, setChecked] = useState(false);
  const [spellLoading, setSpellLoading] = useState(false);

  const [grammarEnabled, setGrammarEnabled] = useState(false);
  const [grammarIssues, setGrammarIssues] = useState<GrammarIssue[]>([]);
  const [grammarLoading, setGrammarLoading] = useState(false);
  const [grammarError, setGrammarError] = useState<string | null>(null);

  const [selectedSlide, setSelectedSlide] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, { title?: string; bullets?: string[] }>>({});
  const [order, setOrder] = useState<string[]>([]);

  /* navigation mobile */
  const [menuOpen, setMenuOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);

  useEffect(() => {
    document.body.classList.toggle('no-scroll', sideOpen || menuOpen);
    return () => document.body.classList.remove('no-scroll');
  }, [sideOpen, menuOpen]);

  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSideOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  /* ----------------------------- Chargements ---------------------------- */

  const onMemoir = useCallback(async (file: File) => {
    setError(null);
    setBusy('Lecture du mémoire…');
    try {
      const bundle = await readDocx(file);
      const allBlocks = extractBlocks(bundle);
      const layout = extractLayout(bundle);
      if (!allBlocks.length) throw new Error('aucun contenu lisible (document vide ou protégé)');
      setMemoir({ name: file.name, allBlocks, layout });
      setFixes({});
      setIgnored([]);
      setIssues([]);
      setChecked(false);
      setEdits({});
      setSelectedSlide(null);
    } catch (e) {
      setError(`Mémoire illisible : ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }, []);

  const onRefs = useCallback(async (file: File) => {
    setError(null);
    setBusy('Lecture des références…');
    try {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      let text = '';
      if (ext === 'docx') {
        const bundle = await readDocx(file);
        text = blocksToText(extractBlocks(bundle));
      } else {
        text = await file.text();
      }
      const refs = parseReferences(text, file.name);
      if (!refs.length) {
        setError(
          'Aucune référence reconnue. Formats conseillés : .bib ou .ris (fiables) ; .docx/.txt doivent contenir une liste, une référence par ligne.'
        );
        setRefsFile(null);
        return;
      }
      setRefsFile({ name: file.name, refs });
    } catch (e) {
      setError(`Références illisibles : ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }, []);

  const onDeck = useCallback(async (file: File) => {
    setError(null);
    setBusy('Analyse de la présentation…');
    try {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const profile = ext === 'pdf' ? await approximateProfile() : await readSummaryProfile(file);
      setDeckFile({ name: file.name, profile });
      setOrder([]);
      setEdits({});
      setSelectedSlide(null);
    } catch (e) {
      setError(`Présentation illisible : ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }, []);

  /* ------------------------------ Contenu ------------------------------- */

  const memoirBlocks = useMemo(() => {
    if (!memoir) return [];
    if (!stripCover) return memoir.allBlocks;
    return stripOriginalCover(memoir.allBlocks).blocks;
  }, [memoir, stripCover]);

  const correctedBlocks = useMemo(() => applySpellFixes(memoirBlocks, fixes), [memoirBlocks, fixes]);

  const refEntries = useMemo(
    () => (refsFile ? formatReferenceList(style, refsFile.refs) : []),
    [refsFile, style]
  );

  const docBlocks = useMemo<Block[]>(() => {
    const list = correctedBlocks.slice();
    if (refEntries.length) {
      list.push({ id: 'refs_block', type: 'references', entries: refEntries });
    }
    return list;
  }, [correctedBlocks, refEntries]);

  /* ---------------------------- Orthographe ----------------------------- */

  useEffect(() => {
    if (!memoir) return;
    let alive = true;
    setSpellLoading(true);
    setChecked(false);
    checkBlocks(memoirBlocks, new Set(ignored))
      .then((result) => {
        if (!alive) return;
        setIssues(result);
        setChecked(true);
      })
      .catch(() => {
        if (alive) setChecked(true);
      })
      .finally(() => {
        if (alive) setSpellLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [memoir, stripCover, ignored]);

  const acceptFix = (word: string, suggestion: string) => {
    setFixes((f) => ({ ...f, [word]: suggestion }));
    setIssues((list) => list.filter((i) => i.word !== word));
  };

  const ignoreWord = (word: string) => {
    setIgnored((list) => (list.includes(word) ? list : [...list, word]));
    setIssues((list) => list.filter((i) => i.word !== word));
  };

  const resetFixes = () => {
    setFixes({});
    setChecked(false);
    if (memoir) {
      setSpellLoading(true);
      checkBlocks(memoirBlocks, new Set(ignored))
        .then((r) => {
          setIssues(r);
          setChecked(true);
        })
        .finally(() => setSpellLoading(false));
    }
  };

  const runGrammar = async () => {
    if (!memoir || !grammarEnabled) return;
    setGrammarError(null);
    setGrammarLoading(true);
    try {
      const found = await checkBlocksGrammar(correctedBlocks);
      setGrammarIssues(found);
      if (!found.length) setGrammarError('Aucune remarque grammaticale.');
    } catch (e) {
      setGrammarError(`LanguageTool indisponible : ${(e as Error).message}`);
    } finally {
      setGrammarLoading(false);
    }
  };

  const applyGrammar = (issue: GrammarIssue, replacement: string) => {
    setMemoir((m) => (m ? { ...m, allBlocks: applyGrammarFix(m.allBlocks, issue, replacement) } : m));
    setGrammarIssues((list) => list.filter((g) => g.id !== issue.id));
  };

  /* ------------------------------ Diaporama ----------------------------- */

  const profile = deckFile?.profile ?? defaultProfile();

  const deck = useMemo(() => {
    if (!memoirBlocks.length) return null;
    return buildDeck(
      correctedBlocks,
      profile,
      cover,
      refsFile?.refs ?? [],
      style,
      themeKey,
      cover.theme,
      cover.presentedBy,
      cover.headerLines[2] || '',
      cover.year
    );
  }, [correctedBlocks, profile, cover, refsFile, style, themeKey, memoirBlocks.length]);

  const signature = deck ? deck.slides.map((s) => s.id).join('|') : '';

  useEffect(() => {
    if (deck) setOrder(deck.slides.map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const finalDeck = useMemo(() => {
    if (!deck) return null;
    const map = new Map(deck.slides.map((s) => [s.id, s]));
    const slides = order
      .map((id) => map.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((s) => {
        const e = edits[s.id];
        if (!e) return s;
        return {
          ...s,
          ...(e.title != null ? { title: e.title } : {}),
          ...(e.bullets ? { bullets: e.bullets.filter((b) => b.trim()) } : {}),
        };
      });
    return { ...deck, slides };
  }, [deck, order, edits]);

  const editSlide = (id: string, patch: { title?: string; bullets?: string[] }) =>
    setEdits((all) => ({ ...all, [id]: { ...all[id], ...patch } }));

  const moveSlide = (id: string, delta: number) => {
    setOrder((list) => {
      const i = list.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = list.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  /* ------------------------------- Exports ------------------------------ */

  const exportDocument = async (kind: 'pdf' | 'docx') => {
    if (!memoir) return;
    const name = `${baseName(memoir.name)}-document.${kind}`;
    setError(null);
    setBusy(kind === 'docx' ? 'Génération du DOCX…' : 'Génération du PDF…');
    try {
      if (kind === 'docx') await exportDocx(memoir.layout, docBlocks, cover, name);
      else docToPdf(memoir.layout, docBlocks, cover, name);
    } catch (e) {
      setError(`Export ${kind.toUpperCase()} impossible : ${(e as Error).message}`);
    } finally {
      setTimeout(() => setBusy(null), 400);
    }
  };

  const exportDeck = async (kind: 'pdf' | 'pptx') => {
    if (!finalDeck || !memoir) return;
    const name = `${baseName(memoir.name)}-soutenance.${kind}`;
    setError(null);
    setBusy(kind === 'pptx' ? 'Génération du PPTX…' : 'Génération du PDF…');
    try {
      if (kind === 'pptx') await deckToPptx(finalDeck, name);
      else deckToPdf(finalDeck, name);
    } catch (e) {
      setError(`Export ${kind.toUpperCase()} impossible : ${(e as Error).message}`);
    } finally {
      setTimeout(() => setBusy(null), 400);
    }
  };

  /* -------------------------------- Rendu ------------------------------- */

  const hasMemoir = Boolean(memoir);

  const goTab = (next: 'doc' | 'deck') => {
    setTab(next);
    setMenuOpen(false);
  };

  return (
    <>
      <div className="bg-decor" aria-hidden="true">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
      </div>

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img src="/logo.png" alt="" width={40} height={40} />
            <div className="brand-text">
              <span className="brand-name">
                Mémoire<span>Studio</span>
              </span>
              <span className="brand-tag">Document · références · soutenance</span>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Navigation principale">
            <button
              className={`nav-tab ${tab === 'doc' ? 'active' : ''}`}
              onClick={() => goTab('doc')}
              aria-current={tab === 'doc' ? 'page' : undefined}
            >
              Document
            </button>
            <button
              className={`nav-tab ${tab === 'deck' ? 'active' : ''}`}
              onClick={() => goTab('deck')}
              disabled={!hasMemoir}
              title={hasMemoir ? '' : 'Déposez d’abord un mémoire'}
            >
              <span className="dot" aria-hidden="true" />
              Diaporama
            </button>
          </nav>

          <div className="topbar-right">
            <span className={`status ${busy ? 'busy' : ''}`} role="status">
              {busy ? busy : 'Tout est traité dans le navigateur'}
            </span>
            <button
              className="icon-btn menu-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Ouvrir le menu"
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>

          {menuOpen && (
            <div className="mobile-menu">
              <button
                className={tab === 'doc' ? 'active' : ''}
                onClick={() => goTab('doc')}
              >
                Document <span className="badge">mise en page</span>
              </button>
              <button
                className={tab === 'deck' ? 'active' : ''}
                onClick={() => goTab('deck')}
                disabled={!hasMemoir}
              >
                Diaporama <span className="badge">soutenance</span>
              </button>
              <div className="menu-sep" />
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setSideOpen(true);
                }}
              >
                Réglages du document <SettingsIcon />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="app">
        <section className="hero">
          <p className="eyebrow">Atelier de mémoire</p>
          <h1>
            Votre mémoire, <em>mis en page</em> et prêt à soutenir.
          </h1>
          <p className="hero-sub">
            Déposez votre mémoire Word, votre bibliographie et la présentation que vous avez déjà envoyée :
            la mise en page est reprise, les références formatées, l’orthographe corrigée, et la soutenance
            construite dans le même geste. Aucun fichier ne quitte votre ordinateur.
          </p>
        </section>

        <div className="zones">
          <DropZone
            step={1}
            icon="doc"
            title="Mémoire de fin d’études"
            hint=".docx — le contenu et la mise en page sont repris de ce fichier."
            accept=".docx"
            fileName={memoir?.name || ''}
            onFile={onMemoir}
            onClear={() => setMemoir(null)}
            onError={setError}
          />
          <DropZone
            step={2}
            icon="refs"
            title="Références bibliographiques"
            hint=".bib, .ris (fiables) · .docx, .txt — ajoutées en fin de document."
            accept=".bib,.ris,.docx,.txt"
            fileName={refsFile?.name || ''}
            onFile={onRefs}
            onClear={() => setRefsFile(null)}
            onError={setError}
          />
          <DropZone
            step={3}
            icon="deck"
            title="Présentation déjà envoyée"
            hint=".pptx (repli .pdf) — sert de modèle de synthèse : densité, découpage, ordre. Le design n’est pas copié."
            accept=".pptx,.pdf"
            fileName={deckFile?.name || ''}
            onFile={onDeck}
            onClear={() => setDeckFile(null)}
            onError={setError}
          />
        </div>

        {error && (
          <div className="alert" role="alert">
            <p>{error}</p>
            <button className="btn small ghost" onClick={() => setError(null)}>
              Fermer
            </button>
          </div>
        )}

        <div className="mobile-tools">
          <span className="mobile-tools-label">
            {tab === 'doc' ? 'Document' : 'Diaporama'}
          </span>
          <button className="btn small" onClick={() => setSideOpen(true)}>
            <SettingsIcon /> Réglages
          </button>
        </div>

        {sideOpen && <div className="scrim" onClick={() => setSideOpen(false)} aria-hidden="true" />}

        <div className="workspace">
          <aside className={`side ${sideOpen ? 'open' : ''}`} aria-label="Réglages">
            <div className="side-head">
              <h2>Réglages</h2>
              <button
                className="icon-btn"
                onClick={() => setSideOpen(false)}
                aria-label="Fermer les réglages"
              >
                <CloseIcon />
              </button>
            </div>

            {tab === 'doc' ? (
              <>
                <section className="panel">
                  <h3>Contenu du mémoire</h3>
                  <p className="notice">
                    {hasMemoir
                      ? `${memoirBlocks.length} blocs · ${
                          memoirBlocks.filter((b) => b.type === 'image').length
                        } image(s) · ${memoirBlocks.filter((b) => b.type === 'table').length} tableau(x)`
                      : 'Aucun fichier chargé.'}
                  </p>
                  <label className="check" style={{ marginTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={stripCover}
                      onChange={(e) => setStripCover(e.target.checked)}
                    />
                    <span>Ignorer la page de titre d’origine (remplacée par la page de garde)</span>
                  </label>
                </section>

                <section className="panel">
                  <h3>Références bibliographiques</h3>
                  <div className="pill-list">
                    {(Object.keys(STYLE_LABELS) as CitationStyle[]).map((s) => (
                      <button
                        key={s}
                        className={`pill ${style === s ? 'on' : ''}`}
                        onClick={() => setStyle(s)}
                      >
                        {STYLE_LABELS[s]}
                      </button>
                    ))}
                  </div>
                  <p className="notice">
                    {refsFile
                      ? `${refsFile.refs.length} référence(s) détectée(s), ${refEntries.length} après tri et dédoublonnage.`
                      : 'Aucune liste chargée : le document sera exporté sans section bibliographique.'}
                  </p>
                </section>

                <LayoutPanel
                  layout={memoir?.layout ?? defaultLayoutSafe()}
                  disabled={!memoir}
                  onChange={(next) => setMemoir((m) => (m ? { ...m, layout: next } : m))}
                />

                <CoverEditor cover={cover} onChange={setCover} disabled={false} />

                <SpellPanel
                  issues={issues}
                  checked={checked}
                  loading={spellLoading}
                  fixes={fixes}
                  ignored={ignored}
                  onAccept={acceptFix}
                  onIgnore={ignoreWord}
                  onReset={resetFixes}
                  grammarEnabled={grammarEnabled}
                  grammarLoading={grammarLoading}
                  grammarError={grammarError}
                  grammarIssues={grammarIssues}
                  onToggleGrammar={setGrammarEnabled}
                  onCheckGrammar={runGrammar}
                  onApplyGrammar={applyGrammar}
                />

                <ExportBar
                  title="Exporter le document"
                  actions={[
                    {
                      label: 'Exporter en PDF',
                      primary: true,
                      onClick: () => exportDocument('pdf'),
                      disabled: !hasMemoir,
                    },
                    { label: 'Exporter en DOCX', onClick: () => exportDocument('docx'), disabled: !hasMemoir },
                  ]}
                  note="Le PDF est généré directement dans le navigateur (aucune conversion par LibreOffice)."
                />
              </>
            ) : (
              <>
                <section className="panel">
                  <h3>Profil de synthèse détecté</h3>
                  <p className="notice">
                    {deckFile
                      ? `Appris sur « ${deckFile.name} » : ${profile.slideCount} diapos, ${profile.bulletsAvg} puces par diapo (~${profile.charsAvg} car.), format ${profile.ratio}.`
                      : 'Aucune présentation chargée : profil par défaut (12 diapos, 5 puces, 120 caractères). Déposez votre présentation pour caler la densité sur la vôtre.'}
                  </p>
                  <div className="pill-list" style={{ marginTop: 10 }}>
                    <span className="badge">{profile.ratio}</span>
                    <span className="badge">
                      {profile.bulletsMin}–{profile.bulletsMax} puces
                    </span>
                    <span className="badge">
                      {profile.charsMin}–{profile.charsMax} car.
                    </span>
                    {profile.hasPlanSlide && <span className="badge">plan</span>}
                    {profile.hasSectionDividers && <span className="badge">séparateurs</span>}
                  </div>
                  {profile.notes.length > 0 && (
                    <>
                      <div className="sep" />
                      <p className="notice">{profile.notes.join(' · ')}</p>
                    </>
                  )}
                </section>

                <section className="panel">
                  <h3>Habillage (non copié sur la présentation)</h3>
                  <div className="pill-list">
                    {Object.entries(DECK_THEMES).map(([key, t]) => (
                      <button
                        key={key}
                        className={`pill ${themeKey === key ? 'on' : ''}`}
                        onClick={() => setThemeKey(key)}
                        title={t.name}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                  <p className="notice">
                    Palette sobre avec les polices déjà présentes sur votre machine. Les couleurs et polices
                    de la présentation envoyée ne sont pas reprises.
                  </p>
                </section>

                <ExportBar
                  title="Exporter le diaporama"
                  actions={[
                    {
                      label: 'Exporter en PPTX',
                      primary: true,
                      onClick: () => exportDeck('pptx'),
                      disabled: !finalDeck,
                    },
                    { label: 'Exporter en PDF', onClick: () => exportDeck('pdf'), disabled: !finalDeck },
                  ]}
                  note={
                    finalDeck
                      ? `${finalDeck.slides.length} diapositives, format ${finalDeck.ratio}.`
                      : 'Chargez un mémoire pour générer le diaporama.'
                  }
                />
              </>
            )}
          </aside>

          <section className="canvas" aria-label={tab === 'doc' ? 'Aperçu du document' : 'Diaporama'}>
            {tab === 'doc' ? (
              <PreviewPane
                layout={memoir?.layout ?? defaultLayoutSafe()}
                blocks={docBlocks}
                cover={cover}
              />
            ) : finalDeck ? (
              <DeckPanel
                deck={finalDeck}
                selected={selectedSlide}
                onSelect={setSelectedSlide}
                onEdit={editSlide}
                onMove={moveSlide}
              />
            ) : (
              <div className="preview-empty">
                <img src="/logo.png" alt="" />
                <strong>Le diaporama apparaîtra ici</strong>
                <span>Déposez un mémoire pour générer la soutenance.</span>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h10M18 18h2" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="16" cy="18" r="2" />
    </svg>
  );
}

/* Évite d'importer le modèle dans deux composants : repli neutre quand rien n'est chargé. */
function defaultLayoutSafe(): LayoutSpec {
  return {
    pageWidthMm: 210,
    pageHeightMm: 297,
    margins: { top: 25, right: 25, bottom: 25, left: 25 },
    fontFamily: 'Times New Roman',
    fontSizePt: 12,
    lineSpacing: 1.5,
    justify: true,
    headingFamily: 'Times New Roman',
    headerText: '',
    footerText: '',
    showPageNumbers: true,
    notes: [],
  };
}
