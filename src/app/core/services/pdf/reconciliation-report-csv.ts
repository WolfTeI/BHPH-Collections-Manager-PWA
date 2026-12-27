import { BankTransaction } from '../../models';
import {
  ReconciliationColumnKey,
  AVAILABLE_RECONCILIATION_COLUMNS,
} from './reconciliation-report-pdf';

export interface ReconciliationReportCsvOptions {
  transactions: BankTransaction[];
  selectedColumns: ReconciliationColumnKey[];
  lang?: 'es' | 'en';
}

function sanitizeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) {
    return '""';
  }
  let str = String(value).trim();

  // Prevención de inyección de fórmulas CSV (OWASP A03)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Genera una planilla CSV con codificación UTF-8 BOM
 * para exportación y cruces contables de movimientos de Chase.
 */
export function buildReconciliationReportCsv(
  options: ReconciliationReportCsvOptions
): {
  filename: string;
  getBytes: () => Uint8Array;
} {
  const { transactions, selectedColumns, lang = 'es' } = options;
  const isEs = lang === 'es';

  const activeCols = AVAILABLE_RECONCILIATION_COLUMNS.filter((c) =>
    selectedColumns.includes(c.key)
  );

  const headerLine = activeCols
    .map((c) => sanitizeCsvCell(isEs ? c.headerEs : c.headerEn))
    .join(',');

  const rows = transactions.map((t) => {
    return activeCols
      .map((col) => {
        switch (col.key) {
          case 'date':
            return sanitizeCsvCell(t.posting_date ? t.posting_date.substring(0, 10) : '');
          case 'channel':
            return sanitizeCsvCell(t.channel || '');
          case 'amount':
            return sanitizeCsvCell(t.amount || 0);
          case 'description':
            return sanitizeCsvCell(t.raw_description || '');
          case 'extracted_payer':
            return sanitizeCsvCell(t.extracted_payer_name || '');
          case 'matched_deal':
            return sanitizeCsvCell(t.matched_deal_id ? `#${t.matched_deal_id}` : '');
          case 'matched_client':
            return sanitizeCsvCell(t.matched_buyer_name || '');
          case 'score':
            return sanitizeCsvCell(t.match_score ? `${t.match_score}%` : '0%');
          case 'status':
            return sanitizeCsvCell(t.status || '');
          default:
            return '""';
        }
      })
      .join(',');
  });

  const csvContent = '\uFEFF' + [headerLine, ...rows].join('\r\n');
  const encoder = new TextEncoder();
  const bytes = encoder.encode(csvContent);
  const dateStamp = new Date().toISOString().substring(0, 10);
  const filename = `Reporte_Conciliacion_Chase_${dateStamp}.csv`;

  return {
    filename,
    getBytes: () => bytes,
  };
}
