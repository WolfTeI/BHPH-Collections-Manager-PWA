import { EnrichedDeal } from '../../models';
import {
  ReportColumnKey,
  AVAILABLE_REPORT_COLUMNS,
} from './accounts-report-pdf';

export interface AccountsReportCsvOptions {
  categoryName: string;
  deals: EnrichedDeal[];
  selectedColumns: ReportColumnKey[];
  lang?: 'es' | 'en';
}

/**
 * Sanitiza una celda para evitar CSV / Formula Injection (OWASP A03)
 * y escapa comillas dobles.
 */
function sanitizeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) {
    return '""';
  }
  let str = String(value).trim();

  // Prevención de inyección de fórmulas: si comienza con =, +, -, @, tabular o retorno de carro
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Escapar comillas dobles
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Genera el contenido de una planilla CSV estructurada con BOM UTF-8
 * para compatibilidad total con Excel y sistemas de auditoría contable.
 */
export function buildAccountsReportCsv(options: AccountsReportCsvOptions): {
  filename: string;
  getBytes: () => Uint8Array;
} {
  const { categoryName, deals, selectedColumns, lang = 'es' } = options;
  const isEs = lang === 'es';

  const activeCols = AVAILABLE_REPORT_COLUMNS.filter((c) =>
    selectedColumns.includes(c.key)
  );

  const headerLine = activeCols
    .map((c) => sanitizeCsvCell(isEs ? c.headerEs : c.headerEn))
    .join(',');

  const rows = deals.map((d) => {
    return activeCols
      .map((col) => {
        switch (col.key) {
          case 'deal_id':
            return sanitizeCsvCell(d.deal_id);
          case 'buyer_name':
            return sanitizeCsvCell(d.buyer_name);
          case 'phone':
            return sanitizeCsvCell(d.phone || '');
          case 'vehicle':
            return sanitizeCsvCell(d.vehicle_desc || '');
          case 'vin':
            return sanitizeCsvCell(d.vin || '');
          case 'cadence':
            return sanitizeCsvCell(d.payment_frequency || 'MONTHLY');
          case 'contracted_payment':
            return sanitizeCsvCell(d.contracted_payment || 0);
          case 'next_due_date':
            return sanitizeCsvCell(d.next_due_date ? d.next_due_date.substring(0, 10) : '');
          case 'days_past_due':
            return sanitizeCsvCell(d.days_past_due || 0);
          case 'due_amount':
            return sanitizeCsvCell(d.due_amount || 0);
          case 'principal_balance':
            return sanitizeCsvCell(d.principal_balance || 0);
          case 'interest_balance':
            return sanitizeCsvCell(d.interest_balance || 0);
          case 'down_payment_balance':
            return sanitizeCsvCell(d.down_payment_balance || 0);
          case 'remaining_payments':
            return sanitizeCsvCell(d.remaining_payments || 0);
          case 'total_balance':
            return sanitizeCsvCell(d.total_balance || 0);
          case 'deal_date':
            return sanitizeCsvCell(d.deal_date ? d.deal_date.substring(0, 10) : '');
          case 'insurance':
            return sanitizeCsvCell(
              d.insurance_company
                ? `${d.insurance_company} - Pol: ${d.insurance_policy_no || 'S/P'}`
                : isEs ? 'Sin Seguro' : 'No Insurance'
            );
          case 'status':
            return sanitizeCsvCell(d.status || '');
          case 'notes':
            return sanitizeCsvCell(d.active_arrangement?.note || '');
          default:
            return '""';
        }
      })
      .join(',');
  });

  // Prefijo BOM UTF-8 (\uFEFF) para forzar a Excel a leerlo en UTF-8 sin corromper tildes
  const csvContent = '\uFEFF' + [headerLine, ...rows].join('\r\n');
  const encoder = new TextEncoder();
  const bytes = encoder.encode(csvContent);

  const cleanCategory = categoryName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const dateStamp = new Date().toISOString().substring(0, 10);
  const filename = `Reporte_${cleanCategory}_${dateStamp}.csv`;

  return {
    filename,
    getBytes: () => bytes,
  };
}
