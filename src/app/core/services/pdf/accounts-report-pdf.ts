import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EnrichedDeal } from '../../models';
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
 * Identificadores de columnas configurables para el reporte de cuentas.
 */
export type ReportColumnKey =
  | 'deal_id'
  | 'buyer_name'
  | 'phone'
  | 'vehicle'
  | 'vin'
  | 'cadence'
  | 'contracted_payment'
  | 'next_due_date'
  | 'days_past_due'
  | 'due_amount'
  | 'principal_balance'
  | 'interest_balance'
  | 'down_payment_balance'
  | 'remaining_payments'
  | 'total_balance'
  | 'deal_date'
  | 'insurance'
  | 'status'
  | 'notes';

/**
 * Metadatos de configuración de columnas para impresión tabular.
 */
export interface ColumnDefinition {
  key: ReportColumnKey;
  headerEs: string;
  headerEn: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
}

export const AVAILABLE_REPORT_COLUMNS: ColumnDefinition[] = [
  { key: 'deal_id', headerEs: 'Deal #', headerEn: 'Deal #', width: 20, align: 'center' },
  { key: 'buyer_name', headerEs: 'Cliente', headerEn: 'Customer', width: 42, align: 'left' },
  { key: 'phone', headerEs: 'Teléfono', headerEn: 'Phone', width: 26, align: 'center' },
  { key: 'vehicle', headerEs: 'Vehículo', headerEn: 'Vehicle', width: 38, align: 'left' },
  { key: 'vin', headerEs: 'VIN', headerEn: 'VIN', width: 34, align: 'left' },
  { key: 'cadence', headerEs: 'Frecuencia', headerEn: 'Cadence', width: 22, align: 'center' },
  { key: 'contracted_payment', headerEs: 'Cuota', headerEn: 'Payment', width: 22, align: 'right' },
  { key: 'next_due_date', headerEs: 'Vencimiento', headerEn: 'Due Date', width: 22, align: 'center' },
  { key: 'days_past_due', headerEs: 'Mora', headerEn: 'Days Past', width: 16, align: 'center' },
  { key: 'due_amount', headerEs: 'Monto Exigible', headerEn: 'Past Due', width: 26, align: 'right' },
  { key: 'principal_balance', headerEs: 'Saldo Capital (Real)', headerEn: 'Principal Balance', width: 28, align: 'right' },
  { key: 'interest_balance', headerEs: 'Interés Restante', headerEn: 'Interest Balance', width: 24, align: 'right' },
  { key: 'down_payment_balance', headerEs: 'Enganche PUP', headerEn: 'Down Payment (PUP)', width: 24, align: 'right' },
  { key: 'remaining_payments', headerEs: 'Cuotas Rest.', headerEn: 'Rem. Pmts', width: 20, align: 'center' },
  { key: 'total_balance', headerEs: 'Deuda Total Restante', headerEn: 'Total Balance', width: 28, align: 'right' },
  { key: 'deal_date', headerEs: 'Fecha Venta', headerEn: 'Deal Date', width: 22, align: 'center' },
  { key: 'insurance', headerEs: 'Seguro / Póliza', headerEn: 'Insurance', width: 32, align: 'left' },
  { key: 'status', headerEs: 'Estado', headerEn: 'Status', width: 22, align: 'center' },
  { key: 'notes', headerEs: 'Observaciones', headerEn: 'Notes', width: 40, align: 'left' },
];

/**
 * Opciones para compilar el reporte PDF de Cuentas y Contratos.
 */
export interface AccountsReportPdfOptions {
  title: string;
  subtitle?: string;
  categoryName: string;
  deals: EnrichedDeal[];
  selectedColumns: ReportColumnKey[];
  lang?: 'es' | 'en';
  filterSummary?: string;
  customNotes?: string;
}

/**
 * Genera un Reporte Ejecutivo Vectorial en PDF con diseño apaisado (landscape)
 * de Cuentas BHPH (Activas, Repo, Auditoría o Liquidadas) con selección de columnas y KPIs.
 */
export function buildAccountsReportPdf(options: AccountsReportPdfOptions): GeneratedPdfDocument {
  const {
    title,
    subtitle,
    categoryName,
    deals,
    selectedColumns,
    lang = 'es',
    filterSummary,
    customNotes,
  } = options;

  const isEs = lang === 'es';

  // Orientación horizontal (Landscape) en tamaño A4 para acomodar múltiples columnas
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let currentY = 14;

  // 1. Franja Superior Corporativa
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
      'BUY HERE PAY HERE - CARTERA DE CRÉDITO Y GESTIÓN DE COBRANZAS',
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
      'BUY HERE PAY HERE - CARTERA DE CRÉDITO Y GESTIÓN DE COBRANZAS',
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

  const subLine = subtitle || `${categoryName} | ${isEs ? 'Total cuentas auditadas' : 'Audited accounts'}: ${deals.length}`;
  doc.text(subLine, 12, currentY + 5);

  if (filterSummary) {
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${isEs ? 'Filtros aplicados' : 'Applied filters'}: ${filterSummary}`, 12, currentY + 9.5);
    currentY += 4.5;
  }

  currentY += 12;

  // 3. Tarjetas Ejecutivas de KPIs (Resumen del lote seleccionado)
  const totalCount = deals.length;
  const totalDue = deals.reduce((acc, d) => acc + (Number(d.due_amount) || 0), 0);
  const totalBalance = deals.reduce((acc, d) => acc + (Number(d.total_balance) || 0), 0);
  const totalPrincipal = deals.reduce((acc, d) => acc + (Number(d.principal_balance) || 0), 0);
  const avgMora = totalCount > 0
    ? Math.round(deals.reduce((acc, d) => acc + (d.days_past_due || 0), 0) / totalCount)
    : 0;

  const cardMargin = 12;
  const cardGap = 3;
  const cardWidth = (pageWidth - cardMargin * 2 - cardGap * 4) / 5;
  const cardHeight = 15;

  const kpis = [
    {
      label: isEs ? 'CUENTAS SELECCIONADAS' : 'SELECTED ACCOUNTS',
      value: `${totalCount} ${isEs ? 'unidades' : 'units'}`,
      color: PDF_PRIMARY_COLOR,
    },
    {
      label: isEs ? 'MONTO EXIGIBLE (MORA)' : 'TOTAL PAST DUE',
      value: `$${totalDue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: [220, 38, 38] as [number, number, number], // Rojo
    },
    {
      label: isEs ? 'SALDO CAPITAL (REAL)' : 'PRINCIPAL BALANCE',
      value: `$${totalPrincipal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: [30, 41, 59] as [number, number, number],
    },
    {
      label: isEs ? 'TOTAL CARTERA (CON INT)' : 'PORTFOLIO BALANCE',
      value: `$${totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: PDF_ACCENT_COLOR,
    },
    {
      label: isEs ? 'PROMEDIO DE MORA' : 'AVG. DAYS PAST DUE',
      value: `${avgMora} ${isEs ? 'días' : 'days'}`,
      color: avgMora > 15 ? ([217, 119, 6] as [number, number, number]) : ([16, 185, 129] as [number, number, number]),
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = cardMargin + idx * (cardWidth + cardGap);
    // Fondo de tarjeta
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, currentY, cardWidth, cardHeight, 1.5, 1.5, 'FD');

    // Barra lateral de color
    doc.setFillColor(...kpi.color);
    doc.rect(x, currentY, 2, cardHeight, 'F');

    // Texto de etiqueta
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...PDF_TEXT_MUTED);
    doc.text(kpi.label, x + 4, currentY + 4.5);

    // Valor del KPI
    doc.setFontSize(9.5);
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value, x + 4, currentY + 11.5);
  });

  currentY += cardHeight + 6;

  // 4. Preparación de Encabezados y Filas para autoTable según columnas seleccionadas
  const activeColDefs = AVAILABLE_REPORT_COLUMNS.filter((col) =>
    selectedColumns.includes(col.key)
  );

  const tableHeaders = activeColDefs.map((col) => (isEs ? col.headerEs : col.headerEn));

  const tableRows = deals.map((d) => {
    return activeColDefs.map((col) => {
      switch (col.key) {
        case 'deal_id':
          return `#${d.deal_id}`;
        case 'buyer_name':
          return d.buyer_name || '-';
        case 'phone':
          return d.phone || '-';
        case 'vehicle':
          return d.vehicle_desc || '-';
        case 'vin':
          return d.vin || '-';
        case 'cadence':
          return d.payment_frequency || 'MONTHLY';
        case 'contracted_payment':
          return `$${(d.contracted_payment || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'next_due_date':
          return d.next_due_date ? d.next_due_date.substring(0, 10) : '-';
        case 'days_past_due':
          return `${d.days_past_due || 0}d`;
        case 'due_amount':
          return `$${(d.due_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'principal_balance':
          return `$${(d.principal_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'interest_balance':
          return `$${(d.interest_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'down_payment_balance':
          return `$${(d.down_payment_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'remaining_payments':
          return `${d.remaining_payments || 0}`;
        case 'total_balance':
          return `$${(d.total_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        case 'deal_date':
          return d.deal_date ? d.deal_date.substring(0, 10) : '-';
        case 'insurance':
          return d.insurance_company
            ? `${d.insurance_company} (${d.insurance_policy_no || 'S/P'})`
            : isEs ? 'Sin Seguro' : 'No Insurance';
        case 'status':
          return d.status || '-';
        case 'notes':
          return d.active_arrangement?.note || '-';
        default:
          return '-';
      }
    });
  });

  // Mapeo de estilos de columnas individuales
  const columnStylesMap: { [key: number]: { halign: 'left' | 'center' | 'right' } } = {};
  activeColDefs.forEach((col, idx) => {
    columnStylesMap[idx] = { halign: col.align || 'left' };
  });

  // 5. Inserción de la Tabla con jsPDF autoTable
  autoTable(doc, {
    head: [tableHeaders],
    body: tableRows,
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
      // Pie de página oficial
      const str = `${isEs ? 'Página' : 'Page'} ${data.pageNumber}`;
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_TEXT_MUTED);
      doc.text(str, pageWidth - 12, pageHeight - 6, { align: 'right' });
      doc.text(
        `${COMPANY_NAME} | ${isEs ? 'Documento Confidencial de Uso Interno' : 'Internal Confidential Report'}`,
        12,
        pageHeight - 6
      );
    },
  });

  // Si hay notas personalizadas, agregarlas al pie si queda espacio
  if (customNotes) {
    const finalY = (doc as any).lastAutoTable?.finalY || currentY;
    if (finalY + 14 < pageHeight - 15) {
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...PDF_TEXT_MUTED);
      doc.text(`${isEs ? 'Notas' : 'Notes'}: ${customNotes}`, 12, finalY + 7);
    }
  }

  const cleanCategory = categoryName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const dateStamp = new Date().toISOString().substring(0, 10);
  const filename = `Reporte_${cleanCategory}_${dateStamp}.pdf`;

  return {
    doc,
    filename,
    getBytes: () => new Uint8Array(doc.output('arraybuffer')),
  };
}
