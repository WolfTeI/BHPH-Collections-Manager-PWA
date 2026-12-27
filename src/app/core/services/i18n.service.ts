import { Injectable, signal, computed, inject } from '@angular/core';
import { EnrichedDeal, NoticeConfig } from '../models';
import { TRANSLATIONS, AppTranslations } from './i18n/translations';
import { NoticeConfigService } from './notice-config.service';
import { renderNoticeTemplate } from '../utils/notice-template.util';

export type Language = 'es' | 'en';
export type NoticeLevel = 'first' | 'second' | 'third' | 'post-third' | 'final' | 'arrangement' | 'final-exception' | 'courtesy';

/** Campo de plantilla configurable correspondiente a cada nivel de notice por mora. */
const NOTICE_TEMPLATE_KEYS: Partial<Record<NoticeLevel, keyof NoticeConfig>> = {
  first: 'first_template',
  second: 'second_template',
  third: 'third_template',
  'post-third': 'post_third_template',
  final: 'final_template',
};


/**
 * Servicio Central de Internacionalización (i18n).
 * Gestiona el idioma activo (es/en) y las convenciones regionales de fechas y monedas.
 */
@Injectable({
  providedIn: 'root',
})
export class I18nService {
  private readonly noticeConfig = inject(NoticeConfigService);
  private readonly LANG_KEY = 'bhph_app_lang';
  public currentLang = signal<Language>('es');

  public t = computed<AppTranslations>(() => TRANSLATIONS[this.currentLang()]);

  constructor() {
    const saved = localStorage.getItem(this.LANG_KEY) as Language | null;
    if (saved === 'es' || saved === 'en') {
      this.currentLang.set(saved);
    }
  }

  public setLanguage(lang: Language): void {
    this.currentLang.set(lang);
    localStorage.setItem(this.LANG_KEY, lang);
  }

  public toggleLanguage(): void {
    const next: Language = this.currentLang() === 'es' ? 'en' : 'es';
    this.setLanguage(next);
  }

  /**
   * Determina el nivel de intimación / aviso correspondiente según los días de mora y acuerdos activos vigentes.
   */
  public determineNoticeLevel(deal: EnrichedDeal): NoticeLevel {
    const today = new Date().toISOString().substring(0, 10);
    const hasActiveArrangement = !!(
      deal.active_arrangement &&
      deal.active_arrangement.promise_date &&
      deal.active_arrangement.promise_date >= today &&
      (deal.active_arrangement.status === 'PaymentPromise' || deal.active_arrangement.status === 'AgreementReached')
    );

    if (hasActiveArrangement) {
      const note = (deal.active_arrangement!.note || '').toLowerCase();
      if (note.includes('ultim') || note.includes('últim') || note.includes('final') || note.includes('last')) {
        return 'final-exception';
      }
      return 'arrangement';
    }

    // El nivel lo calcula el backend con la configuración vigente (fuente única de verdad).
    // Refactor: antes se recalculaba acá con umbrales propios y las pantallas no coincidían.
    switch (deal.notice_level) {
      case 'FirstNotice': return 'first';
      case 'SecondNotice': return 'second';
      case 'ThirdNotice': return 'third';
      case 'PostThirdNotice': return 'post-third';
      case 'FinalNotice': return 'final';
      default: return 'courtesy';
    }
  }

  /**
   * Retorna una etiqueta legible para el badge de la interfaz según el nivel de notice.
   */
  public getNoticeBadgeLabel(level: NoticeLevel): string {
    switch (level) {
      case 'first': return '‼️ 1st Notice';
      case 'second': return '‼️ 2nd Notice';
      case 'third': return '‼️ 3rd Notice';
      case 'post-third': return '🚨 Post-3rd Notice';
      case 'final': return '⛔ Final Notice';
      case 'arrangement': return '🤝 Arrangement';
      case 'final-exception': return '⚠️ Final Exception';
      case 'courtesy': return '📅 Upcoming Payment';
    }
  }

  /**
   * Retorna la clase CSS del badge según el nivel de notice.
   */
  public getNoticeBadgeClass(level: NoticeLevel): string {
    switch (level) {
      case 'first': return 'badge--notice-1';
      case 'second': return 'badge--notice-2';
      case 'third': return 'badge--notice-3';
      case 'post-third': return 'badge--post-third';
      case 'final': return 'badge--final-notice';
      case 'arrangement': return 'badge--ptp-active';
      case 'final-exception': return 'badge--urgent-repo';
      case 'courtesy': return 'badge--up-to-date';
    }
  }

  /**
   * Genera el mensaje oficial en inglés para WhatsApp/SMS utilizando las plantillas exactas
   * del concesionario (Notice formato.docx) con todos los datos interpolados de la cuenta.
   */
  public generateCustomerMessage(deal: EnrichedDeal, forceLevel?: NoticeLevel): string {
    const level = forceLevel || this.determineNoticeLevel(deal);
    const amountVal = deal.due_amount > 0 ? deal.due_amount : deal.contracted_payment || 0;
    const amountStr = `$${amountVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const isArrangementMsg = level === 'arrangement' || level === 'final-exception';
    const dateStr = this.formatDateUs(
      isArrangementMsg
        ? (deal.active_arrangement?.promise_date || deal.next_due_date)
        : deal.next_due_date
    );
    const desc = `Account #${deal.deal_id} (${deal.vehicle_desc})`;

    // Frecuencia de cobro para el mensaje
    let freq = 'monthly';
    const cadence = (deal.payment_frequency || '').toUpperCase();
    if (cadence === 'WEEKLY') {
      freq = 'weekly';
    } else if (cadence === 'BIWEEKLY') {
      freq = 'bi-weekly';
    }

    const templateKey = NOTICE_TEMPLATE_KEYS[level];
    if (templateKey) {
      // Notices por mora: texto configurable por el usuario con marcadores {{...}}
      const template = String(this.noticeConfig.config()?.[templateKey] ?? '');
      return renderNoticeTemplate(template, {
        customer_name: deal.buyer_name || '',
        first_name: (deal.buyer_name || '').split(' ')[0] || 'Customer',
        amount: amountStr,
        total_balance: this.formatUsCurrency(deal.total_balance),
        due_date: dateStr,
        frequency: freq,
        deal_id: String(deal.deal_id),
        vehicle: deal.vehicle_desc || '',
        account_desc: desc,
        days_past_due: String(deal.days_past_due || 0),
        phone: deal.phone || '',
      });
    }

    switch (level) {
      case 'arrangement':
        return `Good morning,\nWe spoke with the finance company and, as an exception, they have agreed to accept your payment on ${dateStr}.\nThe total amount due will be:\n•\t${amountStr} — ${desc}\nTotal: ${amountStr}\nPlease note that payments made via Payment Link are subject to a 3% processing fee, so keep this in mind when making your payment.\nPlease confirm that you agree to this arrangement so we can finalize it with the finance company.\nOnce your payment has been completed, please share your confirmation here.\nIf you have any questions, please don't hesitate to contact us. Thank you.`;

      case 'final-exception':
        return `Good morning,\nWe spoke with the finance company and, as a final exception, they have agreed to accept your payment on ${dateStr}.\nThe total amount due will be:\n•\t${amountStr} — ${desc}\nTotal: ${amountStr}\nPlease be advised that this is the final arrangement the finance company will grant. If payment is not received by the agreed date, we will be forced to take further action.\nPlease note that payments made via Payment Link are subject to a 3% processing fee, so keep this in mind when making your payment.\nPlease confirm that you agree to this arrangement so we can finalize it with the finance company.\nOnce your payment has been completed, please share your confirmation here.\nIf you have any questions, please don't hesitate to contact us. Thank you.`;

      case 'courtesy':
      default:
        return `Good morning,\nFriendly reminder: your upcoming ${freq} payment of ${amountStr} is due on ${dateStr} for ${desc}.\nPlease note that payments made via Payment Link are subject to a 3% processing fee, so keep this in mind when making your payment.\nOnce your payment has been processed, please share your confirmation here.\nIf you have any questions, please don't hesitate to contact us. Thank you.`;
    }
  }

  /**
   * Genera el mensaje oficial de la marca para intimación por seguro cancelado (24 horas).
   * Exactamente el texto requerido por el cliente para mantener la marca.
   */
  public generateInsuranceCanceledMessage(deal?: EnrichedDeal | null): string {
    return `We received a notice that your insurance has been canceled. This needs to be reinstated as soon as possible within 24 hours since it is in breach of one of the clauses of the contract. We await a copy of the policy. Thanks!`;
  }

  /**
   * Genera recordatorio preventivo de solicitud / renovación de póliza de seguro.
   */
  public generateInsuranceRenewalMessage(deal: EnrichedDeal): string {
    const firstName = deal.buyer_name.split(' ')[0] || 'Customer';
    const policyInfo = deal.insurance_policy_no ? ` (Policy: ${deal.insurance_policy_no})` : '';
    return `Hello ${firstName}, this is Gato's Garage / Ferni's Garage regarding your vehicle account #${deal.deal_id} (${deal.vehicle_desc}). Our records indicate that we need an updated copy of your auto insurance policy${policyInfo}. Please send us your renewal declaration page or active proof of coverage as soon as possible to keep your contract in compliance. Thanks!`;
  }

  private readonly MONTH_NAMES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  private readonly MONTH_NAMES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /**
   * Formato regional de fecha según el idioma activo de la interfaz (ES: DD/MM/YYYY, EN: MM/DD/YYYY).
   */
  public formatDate(dateStr: string | null | undefined): string {
    if (!dateStr) return '-';
    let y = '', m = '', d = '';
    const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      y = isoMatch[1]; m = isoMatch[2]; d = isoMatch[3];
    } else {
      const usMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (usMatch) {
        m = usMatch[1].padStart(2, '0'); d = usMatch[2].padStart(2, '0'); y = usMatch[3];
      } else {
        return dateStr;
      }
    }
    return this.currentLang() === 'es' ? `${d}/${m}/${y}` : `${m}/${d}/${y}`;
  }

  /**
   * Formato de Estados Unidos garantizado para recibos de clientes (MM/DD/YYYY).
   */
  public formatDateUs(dateStr: string | null | undefined): string {
    if (!dateStr) return '-';
    const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return isoMatch ? `${isoMatch[2]}/${isoMatch[3]}/${isoMatch[1]}` : dateStr;
  }

  /**
   * Retorna el nombre del mes según el idioma activo (ej. "septiembre 2026" / "September 2026").
   */
  public formatMonthName(monthStr: string | null | undefined, includeYear: boolean = true): string {
    if (!monthStr) return '-';
    const list = this.currentLang() === 'es' ? this.MONTH_NAMES_ES : this.MONTH_NAMES_EN;
    const parts = monthStr.split('-');
    if (parts.length >= 2) {
      const monthIdx = parseInt(parts[1], 10) - 1;
      const monthName = list[monthIdx] || parts[1];
      return includeYear ? `${monthName} ${parts[0]}` : monthName;
    }
    const idx = parseInt(monthStr, 10) - 1;
    return list[idx] || monthStr;
  }

  /**
   * Formatea un número según el idioma activo:
   * - En Español (es-AR): puntos para unidades de mil y millón, coma para decimales (ej. 1.250.000,50)
   * - En Inglés (en-US): comas para unidades de mil y millón, punto para decimales (ej. 1,250,000.50)
   */
  public formatNumber(val: number | undefined | null, minDecimals: number = 2, maxDecimals: number = 2): string {
    const num = Number(val) || 0;
    const locale = this.currentLang() === 'es' ? 'es-AR' : 'en-US';
    return num.toLocaleString(locale, {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: maxDecimals,
    });
  }

  /**
   * Formateador monetario reactivo ($) respetando la convención regional activa.
   */
  public formatCurrency(val: number | undefined | null): string {
    const num = Number(val) || 0;
    if (num < 0) {
      return '-$' + this.formatNumber(Math.abs(num), 2, 2);
    }
    return '$' + this.formatNumber(num, 2, 2);
  }

  /**
   * Formato garantizado de Estados Unidos para recibos oficiales de clientes (comas para miles, punto para decimales).
   */
  public formatUsCurrency(val: number | undefined | null): string {
    const num = Number(val) || 0;
    if (num < 0) {
      return '-$' + Math.abs(num).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    return '$' + num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
}
