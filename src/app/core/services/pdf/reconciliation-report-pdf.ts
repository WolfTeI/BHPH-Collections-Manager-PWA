import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BankTransaction } from '../../models';
import {
  COMPANY_NAME,
  COMPANY_SHORT_NAME,
  COMPANY_LOGO_DATA_URL,
} from '../../constants/branding.constants';
import {
  GeneratedPdfDocument,
  PDF_PRIMARY_COLOR,
  PDF_ACCENT_COLOR,
  PDF_TEXT_DARK,
  PDF_TEXT_MUTED,
  PDF_BG_LIGHT,
} from './pdf-theme.constants';

/**
 * Columnas disponibles para el reporte de conciliación bancaria Chase.
 */
export type ReconciliationColumnKey =
  | 'date'
  | 'channel'
  | 'amount'
  | 'description'
  | 'extracted_payer'
  | 'matched_deal'
  | 'matched_client'
  | 'score'
  | 'status';

export interface ReconciliationColumnDef {
  key: ReconciliationColumnKey;
  headerEs: string;
  headerEn: string;
  align?: 'left' | 'center' | 'right';
}

export const AVAILABLE_RECONCILIATION_COLUMNS: ReconciliationColumnDef[] = [
  { key: 'date', headerEs: 'Fecha', headerEn: 'Date', align: 'center' },
  { key: 'channel', headerEs: 'Canal', headerEn: 'Channel', align: 'center' },
  { key: 'amount', headerEs: 'Monto ($)', headerEn: 'Amount ($)', align: 'right' },
  { key: 'description', headerEs: 'Descripción Banco Chase', headerEn: 'Chase Description', align: 'left' },
  { key: 'extracted_payer', headerEs: 'Pagador Detectado', headerEn: 'Payer Detected', align: 'left' },
  { key: 'matched_deal', headerEs: 'Deal #', headerEn: 'Deal #', align: 'center' },
  { key: 'matched_client', headerEs: 'Cliente Imputado', headerEn: 'Matched Client', align: 'left' },
  { key: 'score', headerEs: 'Score', headerEn: 'Score', align: 'center' },
  { key: 'status', headerEs: 'Estado Conciliación', headerEn: 'Status', align: 'center' },
];

export interface ReconciliationReportPdfOptions {
  title?: string;
  subtitle?: string;
  transactions: BankTransaction[];
  selectedColumns: ReconciliationColumnKey[];
  lang?: 'es' | 'en';
  filterSummary?: string;
  customNotes?: string;
}

/**
 * Genera el Reporte Ejecutivo Vectorial en PDF de la Conciliación Bancaria Chase
 * con KPIs de recaudación, desglose de canales y estado de conciliación.
 */
export function buildReconciliationReportPdf(
  options: ReconciliationReportPdfOptions
): GeneratedPdfDocument {
  const {
    title = 'REPORTE DE CONCILIACIÓN BANCARIA CHASE',
    subtitle,
    transactions,
    selectedColumns,
    lang = 'es',
    filterSummary,
    customNotes,
  } = options;

  const isEs = lang === 'es';

  // Orientación horizontal (Landscape) en tamaño A4
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let currentY = 14;

  // 1. Franja Superior Corporativa Oficial
  doc.setFillColor(...PDF_PRIMARY_COLOR);
  doc.rect(0, 0, pageWidth, 20, 'F');

  try {
    doc.addImage(COMPANY_LOGO_DATA_URL, 'JPEG', 12, 2.5, 38, 15);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(COMPANY_SHORT_NAME, 54, 8.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      'CONCILIACIÓN BANCARIA CHASE & GESTIÓN DE EXTRACTOS OPERATIVOS',
      54,
      14
    );
  } catch {
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(COMPANY_NAME, 12, 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text(
      'CONCILIACIÓN BANCARIA CHASE & GESTIÓN DE EXTRACTOS OPERATIVOS',
      12,
      15
    );
  }

  const nowFormatted = new Date().toLocaleString(isEs ? 'es-AR' : 'en-US');
  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `${isEs ? 'Emisión' : 'Issued'}: ${nowFormatted}`,
    pageWidth - 12,
    11.5,
    { align: 'right' }
  );

  currentY = 26;

  // 2. Título del Reporte y Subtítulo
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(title.toUpperCase(), 12, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_TEXT_MUTED);

  const subLine =
    subtitle ||
    `${isEs ? 'Auditoría de Movimientos Bancarios' : 'Bank Transactions Audit'} | ${isEs ? 'Total registros auditados' : 'Total records'}: ${transactions.length}`;
  doc.text(subLine, 12, currentY + 5);

  if (filterSummary) {
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${isEs ? 'Filtros aplicados' : 'Applied filters'}: ${filterSummary}`, 12, currentY + 9.5);
    currentY += 4.5;
  }

  currentY += 12;

  // 3. Tarjetas Ejecutivas de KPIs Financieros
  const totalCount = transactions.length;
  const totalAmount = transactions.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const appliedTxs = transactions.filter((t) => t.status === 'Applied');
  const totalAppliedAmount = appliedTxs.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const unassignedTxs = transactions.filter(
    (t) => t.status === 'Unmatched' || t.status === 'AutoMatch' || t.status === 'ProbableMatch'
  );
  const totalUnassignedAmount = unassignedTxs.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const efficiencyRate = totalAmount > 0 ? (totalAppliedAmount / totalAmount) * 100 : 0;

  const cardMargin = 12;
  const cardGap = 4;
  const cardWidth = (pageWidth - cardMargin * 2 - cardGap * 3) / 4;
  const cardHeight = 15;

  const kpis = [
    {
      label: isEs ? 'TOTAL DEPOSITADO (CHASE)' : 'TOTAL DEPOSITS (CHASE)',
      value: `$${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: PDF_PRIMARY_COLOR,
    },
    {
      label: isEs ? 'CONCILIADO A CONTRATOS' : 'RECONCILED TO DEALS',
      value: `$${totalAppliedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: [16, 185, 129] as [number, number, number], // Verde
    },
    {
      label: isEs ? 'PENDIENTE / SIN ASIGNAR' : 'UNASSIGNED / PENDING',
      value: `$${totalUnassignedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: totalUnassignedAmount > 0 ? ([217, 119, 6] as [number, number, number]) : ([100, 116, 139] as [number, number, number]),
    },
    {
      label: isEs ? 'TASA DE CONCILIACIÓN' : 'RECONCILIATION RATE',
      value: `${efficiencyRate.toFixed(1)}% (${appliedTxs.length}/${totalCount})`,
      color: PDF_ACCENT_COLOR,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = cardMargin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, currentY, cardWidth, cardHeight, 1.5, 1.5, 'FD');

    doc.setFillColor(...kpi.color);
    doc.rect(x, currentY, 2, cardHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...PDF_TEXT_MUTED);
    doc.text(kpi.label, x + 4, currentY + 4.5);

    doc.setFontSize(9.5);
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value, x + 4, currentY + 11.5);
  });

  currentY += cardHeight + 6;

  // 4. Preparación de Encabezados y Filas
  const activeCols = AVAILABLE_RECONCILIATION_COLUMNS.filter((c) =>
    selectedColumns.includes(c.key)
  );

  const headers = activeCols.map((c) => (isEs ? c.headerEs : c.headerEn));

  const rows = transactions.map((t) => {
    return activeCols.map((col) => {
      switch (col.key) {
        case 'date':
          return t.posting_date ? t.posting_date.substring(0, 10) : '-';
        case 'channel':
          return t.channel || '-';
        case 'amount':
          return `$${(t.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'description':
          return t.raw_description || '-';
        case 'extracted_payer':
          return t.extracted_payer_name || '-';
        case 'matched_deal':
          return t.matched_deal_id ? `#${t.matched_deal_id}` : '-';
        case 'matched_client':
          return t.matched_buyer_name || '-';
        case 'score':
          return t.match_score ? `${t.match_score}%` : '0%';
        case 'status':
          if (t.status === 'Applied') return isEs ? 'Conciliado' : 'Applied';
          if (t.status === 'AutoMatch') return isEs ? 'Auto Match' : 'Auto Match';
          if (t.status === 'ProbableMatch') return isEs ? 'Sugerido' : 'Probable';
          if (t.status === 'Unmatched') return isEs ? 'Sin Asignar' : 'Unmatched';
          if (t.status === 'Ignored') return isEs ? 'Ignorado' : 'Ignored';
          return t.status || '-';
        default:
          return '-';
      }
    });
  });

  const columnStylesMap: { [key: number]: { halign: 'left' | 'center' | 'right' } } = {};
  activeCols.forEach((col, idx) => {
    columnStylesMap[idx] = { halign: col.align || 'left' };
  });

  // 5. Inserción de Tabla autoTable
  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: currentY,
    margin: { left: 12, right: 12, bottom: 15 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: PDF_TEXT_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: PDF_PRIMARY_COLOR,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
    },
    alternateRowStyles: {
      fillColor: PDF_BG_LIGHT,
    },
    columnStyles: columnStylesMap,
    didDrawPage: (data) => {
      const str = `${isEs ? 'Página' : 'Page'} ${data.pageNumber}`;
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_TEXT_MUTED);
      doc.text(str, pageWidth - 12, pageHeight - 6, { align: 'right' });
      doc.text(
        `${COMPANY_NAME} | ${isEs ? 'Auditoría Oficial de Conciliación Bancaria' : 'Official Bank Reconciliation Audit'}`,
        12,
        pageHeight - 6
      );
    },
  });

  if (customNotes) {
    const finalY = (doc as any).lastAutoTable?.finalY || currentY;
    if (finalY + 14 < pageHeight - 15) {
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...PDF_TEXT_MUTED);
      doc.text(`${isEs ? 'Observaciones' : 'Notes'}: ${customNotes}`, 12, finalY + 7);
    }
  }

  const dateStamp = new Date().toISOString().substring(0, 10);
  const filename = `Reporte_Conciliacion_Chase_${dateStamp}.pdf`;

  return {
    doc,
    filename,
    getBytes: () => new Uint8Array(doc.output('arraybuffer')),
  };
}
