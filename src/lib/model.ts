/* Modèles partagés : document (LayoutSpec + Block[]) et diaporama (DeckSpec + Slide[]).
   Un seul modèle par sortie, consommé par l'aperçu HTML puis par chaque exporteur. */

export type Align = 'left' | 'center' | 'right' | 'justify';

export type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3; text: string }
  | { id: string; type: 'paragraph'; text: string; align?: Align }
  | { id: string; type: 'list'; items: string[]; ordered: boolean }
  | {
      id: string;
      type: 'image';
      dataUrl: string;
      mime: string;
      caption?: string;
      widthMm: number;
      heightMm: number;
    }
  | { id: string; type: 'table'; rows: string[][] }
  | { id: string; type: 'pagebreak' }
  | { id: string; type: 'references'; entries: string[] };

export const paragraphText = (b: Block): string =>
  b.type === 'paragraph' || b.type === 'heading' ? b.text : '';

export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface LayoutSpec {
  pageWidthMm: number;
  pageHeightMm: number;
  margins: Margins;
  fontFamily: string;
  fontSizePt: number;
  lineSpacing: number;
  justify: boolean;
  headingFamily: string;
  headerText: string;
  footerText: string;
  showPageNumbers: boolean;
  /** Ce qui a été lu dans le fichier, affiché dans le panneau. */
  notes: string[];
}

export function defaultLayout(): LayoutSpec {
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

/** Nom affiché pour une taille de page. */
export function pageName(w: number, h: number): string {
  const near = (a: number, b: number) => Math.abs(a - b) < 3;
  if (near(w, 210) && near(h, 297)) return 'A4';
  if (near(w, 216) && near(h, 279)) return 'US Letter';
  if (near(w, 148) && near(h, 210)) return 'A5';
  if (near(w, 297) && near(h, 420)) return 'A3';
  return `${Math.round(w)} × ${Math.round(h)} mm`;
}

/* ------------------------------ Références ------------------------------ */

export type RefType = 'article' | 'book' | 'chapter' | 'thesis' | 'web' | 'other';
export type CitationStyle = 'iso690' | 'apa7' | 'ieee';

export interface Reference {
  id: string;
  type: RefType;
  authors: string[];
  title: string;
  year: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  place?: string;
  edition?: string;
  url?: string;
  doi?: string;
  school?: string;
  booktitle?: string;
  raw?: string;
}

export const STYLE_LABELS: Record<CitationStyle, string> = {
  iso690: 'ISO 690:2010 (FR)',
  apa7: 'APA 7',
  ieee: 'IEEE',
};

/* ------------------------------ Page de garde --------------------------- */

export interface CoverModel {
  templateId: string;
  headerLines: string[];
  faculty: string;
  department: string;
  diplomaLine: string;
  field: string;
  theme: string;
  presentedBy: string;
  supervisor: string;
  coSupervisor: string;
  year: string;
  place: string;
  logoDataUrl: string;
}

export interface CoverLine {
  text: string;
  bold: boolean;
  italic: boolean;
  sizePt: number;
  spaceAfterPt: number;
  align: 'center' | 'justify';
  uppercase: boolean;
}

/* ------------------------------ Diaporama ------------------------------ */

export interface SummaryProfile {
  slideCount: number;
  bulletsMin: number;
  bulletsMax: number;
  bulletsAvg: number;
  charsMin: number;
  charsMax: number;
  charsAvg: number;
  titleCharsAvg: number;
  hasPlanSlide: boolean;
  hasSectionDividers: boolean;
  hasEndSlide: boolean;
  hasThanksSlide: boolean;
  imagesRatio: number;
  tablesRatio: number;
  quotesRatio: number;
  ratio: '16:9' | '4:3';
  orderGuess: string[];
  notes: string[];
}

export function defaultProfile(): SummaryProfile {
  return {
    slideCount: 12,
    bulletsMin: 3,
    bulletsMax: 7,
    bulletsAvg: 5,
    charsMin: 60,
    charsMax: 170,
    charsAvg: 120,
    titleCharsAvg: 48,
    hasPlanSlide: true,
    hasSectionDividers: true,
    hasEndSlide: true,
    hasThanksSlide: false,
    imagesRatio: 0.2,
    tablesRatio: 0.08,
    quotesRatio: 0.03,
    ratio: '16:9',
    orderGuess: ['titre', 'contenu', 'fin'],
    notes: [],
  };
}

export type SlideLayout =
  | 'title'
  | 'plan'
  | 'section'
  | 'bullets'
  | 'bullets-image'
  | 'two-col'
  | 'quote'
  | 'image-full'
  | 'end';

export interface Slide {
  id: string;
  layout: SlideLayout;
  title: string;
  kicker?: string;
  subtitle?: string;
  bullets?: string[];
  columns?: [string[], string[]];
  columnTitles?: [string, string];
  image?: string;
  caption?: string;
  quote?: string;
  attribution?: string;
  footNote?: string;
}

export interface DeckTheme {
  name: string;
  primary: string;
  accent: string;
  bg: string;
  text: string;
  muted: string;
  fontTitle: string;
  fontText: string;
}

export const DECK_THEMES: Record<string, DeckTheme> = {
  navy: {
    name: 'Bleu nuit',
    primary: '#1f3a5f',
    accent: '#b58b3c',
    bg: '#ffffff',
    text: '#1e2a35',
    muted: '#68788a',
    fontTitle: 'Georgia',
    fontText: 'Calibri',
  },
  bordeaux: {
    name: 'Bordeaux',
    primary: '#5b1f2a',
    accent: '#c09a5b',
    bg: '#ffffff',
    text: '#2a1e20',
    muted: '#7b6a6c',
    fontTitle: 'Georgia',
    fontText: 'Calibri',
  },
  forest: {
    name: 'Vert forêt',
    primary: '#1e4034',
    accent: '#c2a464',
    bg: '#ffffff',
    text: '#1d2b26',
    muted: '#6b7d76',
    fontTitle: 'Georgia',
    fontText: 'Calibri',
  },
  slate: {
    name: 'Ardoise',
    primary: '#2f3a44',
    accent: '#a88c5f',
    bg: '#ffffff',
    text: '#1c232a',
    muted: '#6c7781',
    fontTitle: 'Helvetica',
    fontText: 'Helvetica',
  },
};

export interface DeckSpec {
  ratio: '16:9' | '4:3';
  theme: DeckTheme;
  profile: SummaryProfile;
  title: string;
  author: string;
  institution: string;
  year: string;
  slides: Slide[];
}
