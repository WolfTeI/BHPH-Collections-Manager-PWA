import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EnrichedDeal, Payment, PupInstallment } from '../../models';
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
import { DealStatementReportOptions } from './deal-statement-csv';

export type { DealStatementReportOptions } from './deal-statement-csv';

/**
 * Normaliza las opciones para soportar tanto la nueva interfaz como la firma histórica de argumentos.
 */
function normalizeOptions(
  optionsOrDeal: DealStatementReportOptions | EnrichedDeal,
  payments?: Payment[],
  schedule?: PupInstallment[],
  lang: 'es' | 'en' = 'es'
): DealStatementReportOptions {
  if ('deal' in optionsOrDeal) {
    return optionsOrDeal;
  }
  return {
    deal: optionsOrDeal,
    payments: payments || [],
    schedule: schedule || [],
    lang,
    includeCreditScore: true,
    includeFinancialSummary: true,
    includePaymentHistory: true,
    includePupSchedule: true,
    includeInsurance: true,
    includePayoffQuote: true,
  };
}

/**
 * Genera el Estado de Cuenta Integral de un Cliente / Deal en PDF vectorial
 * con perfil crediticio (Score & Gracia), desglose financiero, seguro, pagos y PUP.
 */
export function buildDealStatementPdf(
  optionsOrDeal: DealStatementReportOptions | EnrichedDeal,
  legacyPayments?: Payment[],
  legacySchedule?: PupInstallment[],
  legacyLang: 'es' | 'en' = 'es'
): GeneratedPdfDocument {
  const options = normalizeOptions(optionsOrDeal, legacyPayments, legacySchedule, legacyLang);
  const {
    deal,
    payments = [],
    schedule = [],
    includeCreditScore = true,
    includeFinancialSummary = true,
    includePaymentHistory = true,
    includePupSchedule = true,
    includeInsurance = true,
    includePayoffQuote = true,
    customTitle,
    customNotes,
    lang = 'es',
  } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isEs = lang === 'es';
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let currentY = 15;

  // 1. Encabezado Corporativo
  doc.setFillColor(...PDF_PRIMARY_COLOR);
  doc.rect(0, 0, pageWidth, 25, 'F');

  try {
    doc.addImage(COMPANY_LOGO_DATA_URL, 'JPEG', 14, 3.5, 42, 16);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(COMPANY_SHORT_NAME, 60, 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const docTitle = customTitle || (isEs ? 'ESTADO DE CUENTA Y RESUMEN CONTRACTUAL OFICIAL' : 'OFFICIAL CUSTOMER STATEMENT & CONTRACT AUDIT');
    doc.text(docTitle, 60, 16);
  } catch {
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(COMPANY_NAME, 14, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const docTitle = customTitle || (isEs ? 'ESTADO DE CUENTA Y RESUMEN CONTRACTUAL OFICIAL' : 'OFFICIAL CUSTOMER STATEMENT & CONTRACT AUDIT');
    doc.text(docTitle, 14, 17);
  }

  const nowFormatted = new Date().toLocaleDateString(isEs ? 'es-AR' : 'en-US');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(`${isEs ? 'Fecha de Emisión' : 'Issued'}: ${nowFormatted}`, pageWidth - 14, 11, { align: 'right' });
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Deal ID: #${deal.deal_id}`, pageWidth - 14, 17, { align: 'right' });

  currentY = 32;

  // 2. Ficha del Cliente y Vehículo
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.text(`${deal.buyer_name} (Cuenta #${deal.deal_id})`, 14, currentY);

  currentY += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_TEXT_MUTED);
  doc.text(
    `Vehículo: ${deal.vehicle_desc}  |  VIN: ${deal.vin || 'N/A'}  |  Stock: ${deal.stock_no || 'N/A'}`,
    14,
    currentY
  );

  currentY += 5;
  doc.text(
    `Teléfono: ${deal.phone || 'N/A'}  |  Email: ${deal.email || 'N/A'}  |  Frecuencia: ${deal.payment_frequency || 'Mensual'}`,
    14,
    currentY
  );

  currentY += 8;

  // 3. Perfil de Score Crediticio y Días de Gracia
  if (includeCreditScore) {
    const scoreBoxHeight = 16;
    doc.setFillColor(...PDF_BG_LIGHT);
    doc.roundedRect(14, currentY, pageWidth - 28, scoreBoxHeight, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, currentY, pageWidth - 28, scoreBoxHeight, 2, 2, 'S');

    // Score Icon & Text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...PDF_PRIMARY_COLOR);
    doc.text(isEs ? 'PERFIL CREDITICIO Y COMPORTAMIENTO:' : 'CREDIT & PAYMENT PROFILE:', 18, currentY + 6);

    const tierLabel =
      deal.reputation_tier === 'TierA'
        ? 'Tier A (Excelente)'
        : deal.reputation_tier === 'TierB'
        ? 'Tier B (Estándar)'
        : 'Tier C (Riesgo)';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...PDF_TEXT_DARK);
    doc.text(
      `Score de Pagos: `,
      18,
      currentY + 12
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(deal.reputation_score >= 80 ? 16 : 220, deal.reputation_score >= 80 ? 149 : 38, deal.reputation_score >= 80 ? 193 : 38);
    doc.text(`${deal.reputation_score || 0}/100`, 45, currentY + 12);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...PDF_TEXT_DARK);
    doc.text(`|  Nivel: ${tierLabel}  |  Días de Gracia: ${deal.grace_days || 0}d  |  Mora Actual: ${deal.days_past_due || 0}d`, 62, currentY + 12);

    currentY += scoreBoxHeight + 6;
  }

  // 4. Resumen Financiero y Saldos
  if (includeFinancialSummary) {
    const cardWidth = (pageWidth - 28 - 9) / 4;
    const cardHeight = 18;

    const cards = [
      {
        title: isEs ? 'SALDO TOTAL RESTANTE' : 'TOTAL BALANCE',
        value: `$${(deal.total_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        color: PDF_ACCENT_COLOR,
      },
      {
        title: isEs ? 'MONTO EXIGIBLE (DUE)' : 'AMOUNT DUE',
        value: `$${(deal.due_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        color: (deal.due_amount || 0) > 0 ? [220, 38, 38] as [number, number, number] : PDF_PRIMARY_COLOR,
      },
      {
        title: isEs ? 'CUOTA PACTADA' : 'REGULAR PAYMENT',
        value: `$${(deal.contracted_payment || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        color: PDF_PRIMARY_COLOR,
      },
      {
        title: isEs ? 'PRÓXIMO VENCIMIENTO' : 'NEXT DUE DATE',
        value: deal.next_due_date || (isEs ? 'Sin vencimiento' : 'None'),
        color: PDF_PRIMARY_COLOR,
      },
    ];

    cards.forEach((c, idx) => {
      const x = 14 + idx * (cardWidth + 3);
      doc.setFillColor(...PDF_BG_LIGHT);
      doc.roundedRect(x, currentY, cardWidth, cardHeight, 2, 2, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, currentY, cardWidth, cardHeight, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...PDF_TEXT_MUTED);
      doc.text(c.title, x + 4, currentY + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...c.color);
      doc.text(c.value, x + 4, currentY + 13.5);
    });

    currentY += cardHeight + 4;

    // Fila secundaria de saldos detallados
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(14, currentY, pageWidth - 28, 8, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_TEXT_DARK);

    const pBal = `$${(deal.principal_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    const iBal = `$${(deal.interest_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    const pupBal = `$${(deal.down_payment_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    const remPay = `${deal.remaining_payments || 0}`;

    doc.text(
      `Desglose:  Saldo Capital: ${pBal}   |   Saldo Interés: ${iBal}   |   Saldo PUP/Enganche: ${pupBal}   |   Cuotas Restantes: ${remPay}`,
      18,
      currentY + 5.5
    );

    currentY += 13;
  }

  // 5. Proyección de Liquidación Total (Pay-Off)
  if (includePayoffQuote) {
    const payoffEstimated = (deal.principal_balance || 0) + (deal.down_payment_balance || 0);
    const boxH = 11;

    doc.setFillColor(240, 253, 244); // Verde sutil
    doc.roundedRect(14, currentY, pageWidth - 28, boxH, 2, 2, 'F');
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(14, currentY, pageWidth - 28, boxH, 2, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(22, 101, 52); // Verde esmeralda oscuro
    doc.text(isEs ? 'PROYECCIÓN DE LIQUIDACIÓN TOTAL ANTICIPADA (PAY-OFF AL DÍA):' : 'EARLY PAY-OFF LIQUIDATION ESTIMATE:', 18, currentY + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_TEXT_DARK);
    doc.text(
      isEs
        ? `Cancelación al 100%: $${payoffEstimated.toLocaleString('en-US', { minimumFractionDigits: 2 })}  (Capital $${deal.principal_balance.toLocaleString('en-US')} + PUP $${deal.down_payment_balance.toLocaleString('en-US')}, con bonificación de $${deal.interest_balance.toLocaleString('en-US')} de intereses no devengados)`
        : `100% Payoff: $${payoffEstimated.toLocaleString('en-US', { minimumFractionDigits: 2 })} (Principal + PUP, with $${deal.interest_balance.toLocaleString('en-US')} unearned interest discount)`,
      18,
      currentY + 8.5
    );

    currentY += boxH + 5;
  }

  // 6. Póliza y Cobertura de Seguro
  if (includeInsurance) {
    const insuranceBoxHeight = 15;
    doc.setFillColor(...PDF_BG_LIGHT);
    doc.roundedRect(14, currentY, pageWidth - 28, insuranceBoxHeight, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, currentY, pageWidth - 28, insuranceBoxHeight, 2, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...PDF_PRIMARY_COLOR);
    doc.text(isEs ? 'COBERTURA Y PÓLIZA DE SEGURO AUTOMOTRIZ' : 'AUTO INSURANCE COVERAGE & POLICY', 18, currentY + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_TEXT_DARK);
    const company = deal.insurance_company || (isEs ? 'Sin registrar' : 'Not registered');
    const policy = deal.insurance_policy_no || (isEs ? 'Sin registrar' : 'Not registered');
    const dueDate = deal.insurance_due_date || (isEs ? 'Pendiente' : 'Pending');
    const status = (deal.insurance_status || 'Active').toUpperCase();

    doc.text(`Aseguradora: ${company}   |   Póliza N°: ${policy}   |   Vencimiento: ${dueDate}   |   Estado: ${status}`, 18, currentY + 11.5);

    currentY += insuranceBoxHeight + 6;
  }

  // 7. Observaciones y Notas Oficiales
  if (customNotes && customNotes.trim()) {
    const notesBoxH = 15;
    doc.setFillColor(254, 252, 232); // Amarillo suave
    doc.roundedRect(14, currentY, pageWidth - 28, notesBoxH, 2, 2, 'F');
    doc.setDrawColor(254, 240, 138);
    doc.roundedRect(14, currentY, pageWidth - 28, notesBoxH, 2, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(161, 98, 7);
    doc.text(isEs ? 'OBSERVACIONES OFICIALES Y NOTAS DE AUDITORÍA:' : 'OFFICIAL NOTES & AUDIT OBSERVATIONS:', 18, currentY + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_TEXT_DARK);
    doc.text(customNotes.trim().substring(0, 150), 18, currentY + 10.5);

    currentY += notesBoxH + 6;
  }

  // 8. Cronograma de Cuotas de Enganche Diferido (PUP)
  if (includePupSchedule && schedule && schedule.length > 0) {
    if (currentY > pageHeight - 50) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF_TEXT_DARK);
    doc.text(isEs ? 'Cronograma de Cuotas de Enganche Diferido (PUP)' : 'Deferred Down Payment (PUP) Schedule', 14, currentY);
    currentY += 4;

    const pupRows = schedule.map((s) => {
      const isPaid = Boolean(s.is_paid);
      const pupTotal = (Number(s.amount) || 0) + (Number(s.tag_amount) || 0);
      return [
        `Cuota ${s.sequence_num}`,
        s.due_date,
        `$${(Number(s.amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        `$${(Number(s.tag_amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        `$${pupTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        isPaid ? (isEs ? 'PAGADA' : 'PAID') : (isEs ? 'PENDIENTE' : 'PENDING'),
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: isEs
        ? [['N° Cuota', 'Vencimiento', 'Monto Cuota ($)', 'Placa/Tag ($)', 'Total Exigible ($)', 'Estado']]
        : [['Installment #', 'Due Date', 'Installment ($)', 'Tag Amount ($)', 'Total Due ($)', 'Status']],
      body: pupRows,
      theme: 'grid',
      headStyles: {
        fillColor: [71, 85, 105], // Slate 600
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: PDF_TEXT_DARK,
      },
      columnStyles: {
        0: { cellWidth: 26, halign: 'center' },
        1: { cellWidth: 30, halign: 'center' },
        2: { cellWidth: 32, halign: 'right' },
        3: { cellWidth: 30, halign: 'right' },
        4: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
        5: { cellWidth: 30, halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    currentY = (doc as any).lastAutoTable.finalY + 8;
  }

  // 9. Historial de Pagos Aplicados
  if (includePaymentHistory) {
    if (currentY > pageHeight - 50) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF_TEXT_DARK);
    doc.text(isEs ? 'Historial Oficial de Pagos Aplicados' : 'Applied Payment History', 14, currentY);
    currentY += 4;

    let totalHistoryAmount = 0;
    const paymentRows = (payments || []).map((p) => {
      const amt = Number(p.amount) || 0;
      totalHistoryAmount += amt;
      return [
        p.payment_date,
        `$${amt.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        p.payment_method || '-',
        p.reference || '-',
        p.payer_name || '-',
        p.id ? `#${p.id}` : '-',
      ];
    });

    if (paymentRows.length === 0) {
      paymentRows.push([isEs ? 'Sin pagos registrados' : 'No payments found', '$0.00', '-', '-', '-', '-']);
    } else {
      paymentRows.push([
        isEs ? 'TOTAL HISTÓRICO' : 'TOTAL COLLECTED',
        `$${totalHistoryAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
        '',
        '',
        '',
        '',
      ]);
    }

    autoTable(doc, {
      startY: currentY,
      head: isEs
        ? [['Fecha', 'Monto ($)', 'Método', 'Referencia', 'Pagador', 'Recibo']]
        : [['Date', 'Amount ($)', 'Method', 'Reference', 'Payer', 'Receipt']],
      body: paymentRows,
      theme: 'grid',
      headStyles: {
        fillColor: PDF_PRIMARY_COLOR,
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: PDF_TEXT_DARK,
      },
      columnStyles: {
        0: { cellWidth: 26, halign: 'center' },
        1: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
        2: { cellWidth: 28 },
        3: { cellWidth: 36 },
        4: { cellWidth: 44 },
        5: { cellWidth: 20, halign: 'center' },
      },
      margin: { left: 14, right: 14 },
      didParseCell: (data) => {
        // Estilo destacado para la última fila de total histórico
        if (data.row.index === paymentRows.length - 1 && paymentRows.length > 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      },
    });
  }

  // 10. Numeración y Pie de Página en todas las hojas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_TEXT_MUTED);
    doc.text(
      `Gato's Garage & Ferni's Garage  |  ${isEs ? 'Estado de Cuenta Oficial' : 'Official Customer Statement'}  |  Deal #${deal.deal_id}`,
      14,
      pageHeight - 8
    );
    doc.text(
      `${isEs ? 'Página' : 'Page'} ${i} ${isEs ? 'de' : 'of'} ${totalPages}`,
      pageWidth - 14,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  const cleanBuyer = (deal.buyer_name || 'Deal').replace(/\s+/g, '_');
  const safeFilename = `Estado_Cuenta_Deal_${deal.deal_id}_${cleanBuyer}.pdf`;

  return {
    doc,
    filename: safeFilename,
    getBytes: () => new Uint8Array(doc.output('arraybuffer')),
  };
}
