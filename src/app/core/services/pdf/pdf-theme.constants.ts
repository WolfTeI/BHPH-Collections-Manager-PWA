import jsPDF from 'jspdf';

export interface GeneratedPdfDocument {
  doc: jsPDF;
  filename: string;
  getBytes: () => Uint8Array;
}

export const PDF_PRIMARY_COLOR: [number, number, number] = [30, 41, 59]; // Slate 800 (#1E293B)
export const PDF_ACCENT_COLOR: [number, number, number] = [37, 99, 235]; // Royal Blue (#2563EB)
export const PDF_TEXT_DARK: [number, number, number] = [15, 23, 42]; // Slate 900
export const PDF_TEXT_MUTED: [number, number, number] = [100, 116, 139]; // Slate 500
export const PDF_BG_LIGHT: [number, number, number] = [248, 250, 252]; // Slate 50
