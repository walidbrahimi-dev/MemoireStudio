/* Page de garde : modèles institutionnels intégrés et lignes d'affichage. */

import type { CoverLine, CoverModel } from '../model';

interface CoverTemplate {
  id: string;
  label: string;
  country: string;
  make: () => Omit<CoverModel, 'theme' | 'field' | 'presentedBy' | 'supervisor' | 'coSupervisor' | 'year' | 'logoDataUrl'>;
}

export const COVER_TEMPLATES: CoverTemplate[] = [
  {
    id: 'dz',
    label: 'Algérie (USTHB / université algérienne)',
    country: 'Algérie',
    make: () => ({
      templateId: 'dz',
      headerLines: [
        'République Algérienne Démocratique et Populaire',
        "Ministère de l'Enseignement Supérieur et de la Recherche Scientifique",
        'Université des Sciences et de la Technologie Houari Boumediene',
      ],
      faculty: 'Faculté des Sciences',
      department: 'Département d’Informatique',
      diplomaLine: "Mémoire de fin d'études pour l'obtention du diplôme de Master",
      place: 'Bab Ezzouar, Alger',
    }),
  },
  {
    id: 'fr',
    label: 'France (université / UFR)',
    country: 'France',
    make: () => ({
      templateId: 'fr',
      headerLines: [
        'République Française',
        "Ministère de l'Enseignement Supérieur et de la Recherche",
        'Université de Paris',
      ],
      faculty: 'UFR de Sciences Humaines et Sociales',
      department: 'Département de Sociologie',
      diplomaLine: "Mémoire de fin d'études pour l'obtention du diplôme de Master",
      place: 'Paris',
    }),
  },
  {
    id: 'maghreb',
    label: 'Maghreb (Maroc / Tunisie / Sénégal…)',
    country: 'Maghreb',
    make: () => ({
      templateId: 'maghreb',
      headerLines: [
        'Royaume du Maroc',
        "Ministère de l'Enseignement Supérieur, de la Recherche Scientifique et de l'Innovation",
        'Université Mohammed V de Rabat',
      ],
      faculty: 'Faculté des Lettres et des Sciences Humaines',
      department: 'Département de Langue et Littérature Françaises',
      diplomaLine: "Mémoire de fin d'études pour l'obtention du diplôme de Master",
      place: 'Rabat',
    }),
  },
  {
    id: 'afrique-ouest',
    label: 'Afrique de l’Ouest francophone',
    country: 'Afrique de l’Ouest',
    make: () => ({
      templateId: 'afrique-ouest',
      headerLines: [
        'République du Sénégal',
        "Ministère de l'Enseignement Supérieur, de la Recherche et de l'Innovation",
        'Université Cheikh Anta Diop de Dakar',
      ],
      faculty: 'Faculté des Lettres et Sciences Humaines',
      department: 'Département de Lettres Modernes',
      diplomaLine: "Mémoire de fin d'études pour l'obtention du diplôme de Master",
      place: 'Dakar',
    }),
  },
  {
    id: 'generic',
    label: 'Générique (tous champs modifiables)',
    country: '—',
    make: () => ({
      templateId: 'generic',
      headerLines: [
        'République',
        "Ministère de l'Enseignement Supérieur et de la Recherche Scientifique",
        'Université',
      ],
      faculty: 'Faculté',
      department: 'Département',
      diplomaLine: "Mémoire de fin d'études pour l'obtention du diplôme de Master",
      place: '',
    }),
  },
];

export function defaultCover(): CoverModel {
  const t = COVER_TEMPLATES[0].make();
  return {
    ...t,
    field: 'Filière / Spécialité',
    theme: 'Intitulé du thème du mémoire',
    presentedBy: 'M. / Mme Prénom NOM',
    supervisor: 'M. / Mme Prénom NOM (Directeur de mémoire)',
    coSupervisor: '',
    year: '2025 / 2026',
    logoDataUrl: '',
  };
}

/** Lignes à afficher (HTML, PDF, DOCX, PPTX) avec leur style. */
export function coverLines(model: CoverModel): CoverLine[] {
  const lines: CoverLine[] = [];
  const push = (text: string, opts: Partial<CoverLine> = {}) => {
    if (!text.trim()) return;
    lines.push({
      text,
      bold: false,
      italic: false,
      sizePt: 12,
      spaceAfterPt: 2,
      align: 'center',
      uppercase: false,
      ...opts,
    });
  };

  for (const h of model.headerLines) push(h, { uppercase: true, sizePt: 8.5, spaceAfterPt: 1 });
  push('');
  push(model.faculty, { bold: true, sizePt: 12, spaceAfterPt: 1 });
  if (model.department) push(model.department, { bold: true, sizePt: 12, spaceAfterPt: 14 });
  push('');
  push(model.diplomaLine, { bold: true, sizePt: 13, spaceAfterPt: 6 });
  if (model.field) push(model.field, { italic: true, sizePt: 12.5, spaceAfterPt: 18 });
  push('');
  push('Thème :', { sizePt: 11, spaceAfterPt: 3 });
  push(`« ${model.theme} »`, { bold: true, sizePt: 18, spaceAfterPt: 26 });
  push('Présenté par :', { sizePt: 11, spaceAfterPt: 2, align: 'justify' });
  push(model.presentedBy, { bold: true, sizePt: 12.5, spaceAfterPt: 10, align: 'justify' });
  if (model.supervisor) {
    push('Sous la direction de :', { sizePt: 11, spaceAfterPt: 2, align: 'justify' });
    push(model.supervisor, { sizePt: 12, spaceAfterPt: 6, align: 'justify' });
  }
  if (model.coSupervisor) {
    push('Encadrant / co-directeur :', { sizePt: 11, spaceAfterPt: 2, align: 'justify' });
    push(model.coSupervisor, { sizePt: 12, spaceAfterPt: 6, align: 'justify' });
  }
  push('');
  push(model.year, { bold: true, sizePt: 12, spaceAfterPt: 0 });
  return lines;
}

/** Reprend la page de titre d'une présentation comme base de page de garde. */
export function coverFromDeckTitle(title: string, subtitle: string): Pick<CoverModel, 'theme' | 'presentedBy'> {
  return {
    theme: title || 'Intitulé du thème',
    presentedBy: subtitle || 'M. / Mme Prénom NOM',
  };
}
