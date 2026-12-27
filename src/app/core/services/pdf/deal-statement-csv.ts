import { EnrichedDeal, Payment, PupInstallment } from '../../models';

export interface DealStatementReportOptions {
  deal: EnrichedDeal;
  payments: Payment[];
  schedule: PupInstallment[];
  includeCreditScore?: boolean;
  includeFinancialSummary?: boolean;
  includePaymentHistory?: boolean;
  includePupSchedule?: boolean;
  includeInsurance?: boolean;
  includePayoffQuote?: boolean;
  customTitle?: string;
  customNotes?: string;
  lang?: 'es' | 'en';
}

/**
 * Sanitiza una celda CSV contra inyección de fórmulas (OWASP A03)
 */
function sanitizeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) {
    return '""';
  }
  let str = String(value).trim();

  // Prevención de inyección de fórmulas CSV (=, +, -, @, tab, retorno)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Construye una planilla CSV con codificación UTF-8 BOM que exporta
 * el estado integral de la cuenta, perfil crediticio, pagos y cuotas PUP.
 */
export function buildDealStatementCsv(options: DealStatementReportOptions): {
  filename: string;
  getBytes: () => Uint8Array;
} {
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

  const isEs = lang === 'es';
  const lines: string[] = [];

  // 1. Título y Metadatos Generales
  const title = customTitle || (isEs ? 'ESTADO DE CUENTA INTEGRAL' : 'CUSTOMER ACCOUNT STATEMENT');
  lines.push(`${sanitizeCsvCell(title)},${sanitizeCsvCell(`Deal #${deal.deal_id}`)}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Fecha de Emisión' : 'Date of Issue')},${sanitizeCsvCell(new Date().toLocaleDateString(isEs ? 'es-AR' : 'en-US'))}`);
  lines.push('');

  // 2. Ficha del Cliente y Vehículo
  lines.push(`${sanitizeCsvCell(isEs ? '--- DATOS DEL CLIENTE Y VEHÍCULO ---' : '--- CUSTOMER & VEHICLE DETAILS ---')}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Cliente' : 'Customer')},${sanitizeCsvCell(deal.buyer_name)}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Teléfono' : 'Phone')},${sanitizeCsvCell(deal.phone || 'N/A')}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Correo Electrónico' : 'Email')},${sanitizeCsvCell(deal.email || 'N/A')}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Vehículo' : 'Vehicle')},${sanitizeCsvCell(deal.vehicle_desc)}`);
  lines.push(`${sanitizeCsvCell('VIN')},${sanitizeCsvCell(deal.vin || 'N/A')}`);
  lines.push(`${sanitizeCsvCell('Stock #')},${sanitizeCsvCell(deal.stock_no || 'N/A')}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Fecha Contrato' : 'Deal Date')},${sanitizeCsvCell(deal.deal_date || 'N/A')}`);
  lines.push(`${sanitizeCsvCell(isEs ? 'Frecuencia de Pago' : 'Payment Cadence')},${sanitizeCsvCell(deal.payment_frequency || 'Mensual')}`);
  lines.push('');

  // 3. Perfil de Score Crediticio y Días de Gracia
  if (includeCreditScore) {
    const tierName =
      deal.reputation_tier === 'TierA'
        ? (isEs ? 'Tier A (Excelente / Confianza Alta)' : 'Tier A (Excellent / Low Risk)')
        : deal.reputation_tier === 'TierB'
        ? (isEs ? 'Tier B (Estándar / Cumplimiento Regular)' : 'Tier B (Standard / Moderate Risk)')
        : (isEs ? 'Tier C (Crítico / Cobranza Rigurosa)' : 'Tier C (Critical / High Risk)');

    lines.push(`${sanitizeCsvCell(isEs ? '--- PERFIL CREDITICIO & COMPORTAMIENTO DE PAGO ---' : '--- CREDIT SCORE & PAYMENT PROFILE ---')}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Score de Reputación' : 'Credit / Reputation Score')},${sanitizeCsvCell(`${deal.reputation_score || 0}/100`)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Nivel de Riesgo (Tier)' : 'Risk Tier')},${sanitizeCsvCell(tierName)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Días de Gracia Asignados' : 'Grace Days')},${sanitizeCsvCell(`${deal.grace_days || 0} ${isEs ? 'días' : 'days'}`)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Días de Mora Acumulada' : 'Days Past Due')},${sanitizeCsvCell(`${deal.days_past_due || 0} ${isEs ? 'días' : 'days'}`)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Estado Actual del Contrato' : 'Current Deal Status')},${sanitizeCsvCell(deal.status)}`);
    lines.push('');
  }

  // 4. Resumen Financiero y Saldos
  if (includeFinancialSummary) {
    lines.push(`${sanitizeCsvCell(isEs ? '--- RESUMEN FINANCIERO Y BALANCES ---' : '--- FINANCIAL SUMMARY & BALANCES ---')}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Saldo Total Restante' : 'Total Remaining Balance')},${sanitizeCsvCell(deal.total_balance || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Cuota Pactada' : 'Contracted Payment')},${sanitizeCsvCell(deal.contracted_payment || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Monto Exigible (Due)' : 'Amount Due')},${sanitizeCsvCell(deal.due_amount || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Próximo Vencimiento' : 'Next Due Date')},${sanitizeCsvCell(deal.next_due_date || 'N/A')}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Cuotas Restantes' : 'Remaining Payments')},${sanitizeCsvCell(deal.remaining_payments || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Saldo de Capital' : 'Principal Balance')},${sanitizeCsvCell(deal.principal_balance || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Saldo de Interés' : 'Interest Balance')},${sanitizeCsvCell(deal.interest_balance || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Saldo PUP (Enganche diferido)' : 'PUP Balance')},${sanitizeCsvCell(deal.down_payment_balance || 0)}`);
    lines.push('');
  }

  // 5. Proyección de Liquidación Total (Pay-Off)
  if (includePayoffQuote) {
    const payoffEstimated = (deal.principal_balance || 0) + (deal.down_payment_balance || 0);
    lines.push(`${sanitizeCsvCell(isEs ? '--- PROYECCIÓN DE LIQUIDACIÓN TOTAL (PAY-OFF) ---' : '--- EARLY PAYOFF ESTIMATE ---')}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Capital Insoluto' : 'Principal Balance')},${sanitizeCsvCell(deal.principal_balance || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Saldo PUP Pendiente' : 'Pending PUP Balance')},${sanitizeCsvCell(deal.down_payment_balance || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Interés Futuro a Descontar' : 'Unearned Interest Discount')},${sanitizeCsvCell(deal.interest_balance || 0)}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Monto Estimado de Cancelación al 100%' : 'Total Estimated Payoff')},${sanitizeCsvCell(payoffEstimated)}`);
    lines.push('');
  }

  // 6. Póliza y Cobertura de Seguro
  if (includeInsurance) {
    lines.push(`${sanitizeCsvCell(isEs ? '--- SEGURO AUTOMOTRIZ & PÓLIZA DE LA UNIDAD ---' : '--- AUTO INSURANCE & POLICY COVERAGE ---')}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Aseguradora' : 'Insurance Company')},${sanitizeCsvCell(deal.insurance_company || (isEs ? 'Sin registrar' : 'Not registered'))}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Póliza N°' : 'Policy #')},${sanitizeCsvCell(deal.insurance_policy_no || (isEs ? 'Sin registrar' : 'Not registered'))}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Vencimiento' : 'Due Date')},${sanitizeCsvCell(deal.insurance_due_date || (isEs ? 'Pendiente' : 'Pending'))}`);
    lines.push(`${sanitizeCsvCell(isEs ? 'Estado Póliza' : 'Policy Status')},${sanitizeCsvCell(deal.insurance_status || 'Active')}`);
    lines.push('');
  }

  // 7. Observaciones del Cobrador / Auditor
  if (customNotes && customNotes.trim()) {
    lines.push(`${sanitizeCsvCell(isEs ? '--- OBSERVACIONES Y NOTAS OFICIALES ---' : '--- OFFICIAL NOTES & OBSERVATIONS ---')}`);
    lines.push(`${sanitizeCsvCell(customNotes.trim())}`);
    lines.push('');
  }

  // 8. Historial de Pagos Aplicados
  if (includePaymentHistory) {
    lines.push(`${sanitizeCsvCell(isEs ? '--- HISTORIAL OFICIAL DE PAGOS APLICADOS ---' : '--- APPLIED PAYMENT HISTORY ---')}`);
    lines.push([
      sanitizeCsvCell(isEs ? 'Fecha de Pago' : 'Payment Date'),
      sanitizeCsvCell(isEs ? 'Monto ($)' : 'Amount ($)'),
      sanitizeCsvCell(isEs ? 'Método' : 'Method'),
      sanitizeCsvCell(isEs ? 'Referencia' : 'Reference'),
      sanitizeCsvCell(isEs ? 'Pagador / Titular' : 'Payer Name'),
      sanitizeCsvCell(isEs ? 'Recibo ID' : 'Receipt ID'),
    ].join(','));

    let totalPaid = 0;
    if (payments && payments.length > 0) {
      for (const p of payments) {
        totalPaid += Number(p.amount) || 0;
        lines.push([
          sanitizeCsvCell(p.payment_date || ''),
          sanitizeCsvCell(p.amount || 0),
          sanitizeCsvCell(p.payment_method || ''),
          sanitizeCsvCell(p.reference || ''),
          sanitizeCsvCell(p.payer_name || ''),
          sanitizeCsvCell(p.id ? `#${p.id}` : ''),
        ].join(','));
      }
    } else {
      lines.push(`${sanitizeCsvCell(isEs ? 'Sin pagos registrados a la fecha' : 'No payments recorded')},0,"-","-","-","-"`);
    }

    lines.push([
      sanitizeCsvCell(isEs ? 'TOTAL HISTÓRICO RECAUDADO' : 'TOTAL HISTORICAL COLLECTED'),
      sanitizeCsvCell(totalPaid),
      '""',
      '""',
      '""',
      '""',
    ].join(','));
    lines.push('');
  }

  // 9. Cronograma de Cuotas de Enganche Diferido (PUP)
  if (includePupSchedule && schedule && schedule.length > 0) {
    lines.push(`${sanitizeCsvCell(isEs ? '--- CRONOGRAMA DE ENGANCHE DIFERIDO (PUP) ---' : '--- DEFERRED DOWN PAYMENT (PUP) SCHEDULE ---')}`);
    lines.push([
      sanitizeCsvCell(isEs ? 'Cuota #' : 'Installment #'),
      sanitizeCsvCell(isEs ? 'Fecha Vencimiento' : 'Due Date'),
      sanitizeCsvCell(isEs ? 'Monto Cuota ($)' : 'Installment Amt ($)'),
      sanitizeCsvCell(isEs ? 'Monto Placa/Tag ($)' : 'Tag Amt ($)'),
      sanitizeCsvCell(isEs ? 'Total Exigible ($)' : 'Total Due ($)'),
      sanitizeCsvCell(isEs ? 'Estado' : 'Status'),
    ].join(','));

    for (const pup of schedule) {
      const isPaid = Boolean(pup.is_paid);
      const pupTotal = (Number(pup.amount) || 0) + (Number(pup.tag_amount) || 0);
      lines.push([
        sanitizeCsvCell(`Cuota ${pup.sequence_num}`),
        sanitizeCsvCell(pup.due_date || ''),
        sanitizeCsvCell(pup.amount || 0),
        sanitizeCsvCell(pup.tag_amount || 0),
        sanitizeCsvCell(pupTotal),
        sanitizeCsvCell(isPaid ? (isEs ? 'PAGADA' : 'PAID') : (isEs ? 'PENDIENTE' : 'PENDING')),
      ].join(','));
    }
    lines.push('');
  }

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const encoder = new TextEncoder();
  const bytes = encoder.encode(csvContent);
  const cleanBuyer = (deal.buyer_name || 'Deal').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Estado_Cuenta_Deal_${deal.deal_id}_${cleanBuyer}.csv`;

  return {
    filename,
    getBytes: () => bytes,
  };
}
