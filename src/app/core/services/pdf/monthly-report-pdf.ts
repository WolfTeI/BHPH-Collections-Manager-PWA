import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MonthlyFinancialReportDto, MonthlyRevenueDto } from '../../models';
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
} from './pdf-theme.constants';

/**
 * Genera y descarga el Reporte Financiero Mensual y Auditoría de Recaudación (Analytics).
 */
export function buildMonthlyFinancialReportPdf(
  report: MonthlyFinancialReportDto | null,
  history: MonthlyRevenueDto[],
  selectedMonth: string,
  lang: 'es' | 'en' = 'es'
): GeneratedPdfDocument {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isEs = lang === 'es';
  const pageWidth = doc.internal.pageSize.getWidth();
  let currentY = 15;

  // 1. Encabezado corporativo oficial
  doc.setFillColor(...PDF_PRIMARY_COLOR);
  doc.rect(0, 0, pageWidth, 24, 'F');

  try {
    doc.addImage(COMPANY_LOGO_DATA_URL, 'JPEG', 14, 3.5, 42, 14.5);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(COMPANY_SHORT_NAME, 60, 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text('BUY HERE PAY HERE - FINANCIAL MANAGEMENT & PORTFOLIO AUDIT', 60, 16);
  } catch {
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(COMPANY_NAME, 14, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text('BUY HERE PAY HERE - FINANCIAL MANAGEMENT & PORTFOLIO AUDIT', 14, 17);
  }

  const nowFormatted = new Date().toLocaleString(isEs ? 'es-AR' : 'en-US');
  doc.setFontSize(8);
  doc.text(`${isEs ? 'Emisión' : 'Issued'}: ${nowFormatted}`, pageWidth - 14, 14, { align: 'right' });

  currentY = 32;

  // 2. Título del Reporte y Período
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const title = isEs ? 'REPORTE FINANCIERO MENSUAL' : 'MONTHLY FINANCIAL REPORT';
  doc.text(title, 14, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...PDF_TEXT_MUTED);
  const subtitle = isEs
    ? `Período Auditado: ${selectedMonth} | Auditoría integral de cobranzas y cartera activa`
    : `Audit Period: ${selectedMonth} | Full collections audit and active portfolio breakdown`;
  doc.text(subtitle, 14, currentY + 6);

  currentY += 14;

  // 3. Tarjetas de Resumen Ejecutivo (KPIs)
  const totalCollected = report?.total_collected || 0;
  const expectedRevenue = history.find((h) => h.month === selectedMonth)?.expected_amount || 0;
  const efficiency = expectedRevenue > 0 ? (totalCollected / expectedRevenue) * 100 : 0;
  const paymentsCount = report?.payments_count || 0;
  const avgTicket = paymentsCount > 0 ? totalCollected / paymentsCount : 0;

  const cardWidth = (pageWidth - 28 - 9) / 4;
  const cardHeight = 20;

  const kpiCards = [
    {
      label: isEs ? 'TOTAL COBRADO' : 'TOTAL COLLECTED',
      value: `$${totalCollected.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: PDF_ACCENT_COLOR,
    },
    {
      label: isEs ? 'META EXIGIBLE' : 'EXPECTED DUE',
      value: `$${expectedRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      color: PDF_PRIMARY_COLOR,
    },
    {
      label: isEs ? 'EFICIENCIA COBRO' : 'COLLECTION RATIO',
      value: `${efficiency.toFixed(1)}%`,
      color: (efficiency >= 75 ? [22, 163, 74] : [217, 119, 6]) as [number, number, number],
    },
    {
      label: isEs ? 'PAGOS AUDITADOS' : 'PAYMENTS COUNT',
      value: `${paymentsCount} ($${avgTicket.toFixed(0)} avg)`,
      color: PDF_PRIMARY_COLOR,
    },
  ];

  kpiCards.forEach((kpi, idx) => {
    const cardX = 14 + idx * (cardWidth + 3);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(cardX, currentY, cardWidth, cardHeight, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cardX, currentY, cardWidth, cardHeight, 2, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...PDF_TEXT_MUTED);
    doc.text(kpi.label, cardX + 4, currentY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.value, cardX + 4, currentY + 14);
  });

  currentY += cardHeight + 8;

  // 4. Tabla Detallada de Cobranzas del Mes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.text(isEs ? 'Detalle de Cobranzas y Transacciones Auditadas' : 'Audited Payment Transactions', 14, currentY);
  currentY += 4;

  const payments = report?.payments || [];
  const tableHeaders = isEs
    ? [['Fecha', 'Cuenta #', 'Cliente', 'Canal / Método', 'Referencia', 'Monto ($)']]
    : [['Date', 'Deal #', 'Customer', 'Channel / Method', 'Reference', 'Amount ($)']];

  const tableData = payments.map((p) => [
    p.payment_date || '-',
    p.deal_id,
    p.payer_name || '-',
    p.payment_method || '-',
    p.reference || '-',
    `$${p.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  ]);

  if (tableData.length === 0) {
    tableData.push([
      isEs ? 'Sin movimientos' : 'No records',
      '-',
      '-',
      '-',
      '-',
      '$0.00',
    ]);
  }

  autoTable(doc, {
    startY: currentY,
    head: tableHeaders,
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: PDF_PRIMARY_COLOR,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 8,
      textColor: PDF_TEXT_DARK,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 24, halign: 'center' },
      1: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 50 },
      3: { cellWidth: 32 },
      4: { cellWidth: 34 },
      5: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
    didDrawPage: (data) => {
      const str = `${isEs ? 'Página' : 'Page'} ${data.pageNumber}`;
      doc.setFontSize(8);
      doc.setTextColor(...PDF_TEXT_MUTED);
      doc.text(str, pageWidth - 14, doc.internal.pageSize.getHeight() - 8, { align: 'right' });
      doc.text(
        "Gato's Garage & Ferni's Garage - Documento Confidencial de Control Interno",
        14,
        doc.internal.pageSize.getHeight() - 8
      );
    },
  });

  // 5. Histórico Anual Consolidado
  const finalY = (doc as any).lastAutoTable?.finalY || currentY + 50;
  let historyStartY = finalY + 10;
  if (historyStartY > 220) {
    doc.addPage();
    historyStartY = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.text(isEs ? 'Resumen Histórico de Recaudación (Últimos Meses)' : 'Historical Revenue Summary', 14, historyStartY);

  const historyHeaders = isEs
    ? [['Mes', 'Total Cobrado ($)', 'Meta Exigible ($)', 'Eficiencia (%)', 'Recibos']]
    : [['Month', 'Collected ($)', 'Target ($)', 'Efficiency (%)', 'Receipts']];

  const historyRows = (history || []).slice(-12).reverse().map((h) => {
    const col = h.total_collected || 0;
    const exp = h.expected_amount || 0;
    const eff = exp > 0 ? (col / exp) * 100 : 0;
    return [
      h.month,
      `$${col.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `$${exp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `${eff.toFixed(1)}%`,
      `${h.payments_count || 0}`,
    ];
  });

  if (historyRows.length > 0) {
    autoTable(doc, {
      startY: historyStartY + 4,
      head: historyHeaders,
      body: historyRows,
      theme: 'striped',
      headStyles: {
        fillColor: [51, 65, 85],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: PDF_TEXT_DARK,
      },
      columnStyles: {
        0: { cellWidth: 30, halign: 'center' },
        1: { cellWidth: 40, halign: 'right' },
        2: { cellWidth: 40, halign: 'right' },
        3: { cellWidth: 35, halign: 'center' },
        4: { cellWidth: 35, halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });
  }

  const safeFilename = `Reporte_Financiero_BHPH_${selectedMonth.replace('-', '_')}.pdf`;
  return {
    doc,
    filename: safeFilename,
    getBytes: () => new Uint8Array(doc.output('arraybuffer')),
  };
}
