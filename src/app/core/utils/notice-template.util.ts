import { NoticePlaceholder } from '../models/notice-config.model';

/**
 * Marcadores disponibles para los textos de Notices.
 * Única fuente de verdad: la usan el generador de mensajes, la vista previa y el panel de ayuda.
 */
export const NOTICE_PLACEHOLDERS: readonly NoticePlaceholder[] = [
  { key: 'customer_name', description: 'Nombre completo del cliente', sample: 'John Smith' },
  { key: 'first_name', description: 'Primer nombre del cliente', sample: 'John' },
  { key: 'amount', description: 'Monto exigible (o cuota contratada)', sample: '$500.00' },
  { key: 'total_balance', description: 'Saldo total de la cuenta', sample: '$12,350.00' },
  { key: 'due_date', description: 'Fecha de vencimiento (MM/DD/YYYY)', sample: '12/01/2026' },
  { key: 'frequency', description: 'Frecuencia de pago (monthly, bi-weekly, weekly)', sample: 'bi-weekly' },
  { key: 'deal_id', description: 'Número de cuenta', sample: '575' },
  { key: 'vehicle', description: 'Descripción del vehículo', sample: '2018 Toyota Corolla' },
  { key: 'account_desc', description: 'Cuenta y vehículo: "Account #575 (2018 Toyota Corolla)"', sample: 'Account #575 (2018 Toyota Corolla)' },
  { key: 'days_past_due', description: 'Días de mora', sample: '5' },
  { key: 'phone', description: 'Teléfono del cliente', sample: '3055551234' },
] as const;

/**
 * Reemplaza los marcadores `{{clave}}` de una plantilla por los valores indicados.
 *
 * - Los marcadores desconocidos se dejan intactos para que el usuario los note en la vista previa.
 * - Es una sustitución de texto plano: nunca evalúa código ni interpreta HTML (previene inyección/XSS).
 *
 * @param template Texto con marcadores.
 * @param values Mapa clave → valor ya formateado.
 * @returns Texto final con los datos de la cuenta.
 */
export function renderNoticeTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (match, key: string) => {
    const normalized = key.toLowerCase();
    return Object.prototype.hasOwnProperty.call(values, normalized) ? values[normalized] : match;
  });
}

/** Devuelve los valores de ejemplo de todos los marcadores (para la vista previa). */
export function sampleNoticeValues(): Record<string, string> {
  return Object.fromEntries(NOTICE_PLACEHOLDERS.map((p) => [p.key, p.sample]));
}

/** Lista los marcadores que aparecen en un texto pero no existen (para avisar al usuario). */
export function findUnknownPlaceholders(template: string): string[] {
  const known = new Set(NOTICE_PLACEHOLDERS.map((p) => p.key));
  const found = new Set<string>();
  for (const m of template.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/gi)) {
    const key = m[1].toLowerCase();
    if (!known.has(key)) found.add(key);
  }
  return [...found];
}
