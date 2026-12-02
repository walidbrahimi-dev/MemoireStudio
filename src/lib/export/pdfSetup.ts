/* pdfmake : polices embarquées (Roboto fourni avec pdfmake), 100 % hors ligne. */

import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

let initialized = false;

export function setupPdfMake(): any {
  const anyFonts: any = pdfFonts;
  const vfs = anyFonts?.pdfMake?.vfs ?? anyFonts?.vfs ?? anyFonts;
  if (!initialized && vfs && !(pdfMake as any).vfs) {
    (pdfMake as any).vfs = vfs;
    initialized = true;
  }
  return pdfMake;
}
