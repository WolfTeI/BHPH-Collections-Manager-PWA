import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { TauriBridgeService } from './tauri-bridge.service';
import { I18nService } from './i18n.service';
import { NoticeConfigService } from './notice-config.service';
import { ToastService } from './toast.service';
import { PdfGeneratorService } from './pdf-generator.service';
import { WhatsAppService, EmailService } from './communications';
import { PaymentNoticeStoreService, ReconciliationStoreService } from './stores';
import {
  BankTransaction,
  DashboardMetrics,
  Deal,
  EnrichedDeal,
  OfficialReceipt,
  Payment,
  PaymentNotice,
  PupContract,
  PupInstallment,
  SplitPaymentItem,
  MonthlyRevenueDto,
  MonthlyFinancialReportDto,
  DealDiscrepancy,
  ImportDealsResult,
  BulkPackage,
  BulkPackageSummary,
  BulkDealAssignment,
  RevertBulkDealResult,
} from '../models';

/**
 * Servicio Central de Estado Reactivo (Store) para BHPH.
 * Gestiona el ciclo de vida de los datos, sincronización nativa mediante IPC Tauri
 * y desacopla la lógica de negocio de las vistas de la interfaz.
 */
@Injectable({
  providedIn: 'root',
})
export class DealStoreService {
  private tauri = inject(TauriBridgeService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private noticeConfig = inject(NoticeConfigService);
  private pdf = inject(PdfGeneratorService);
  private router = inject(Router);
  public readonly whatsApp = inject(WhatsAppService);
  public readonly email = inject(EmailService);
  public readonly reconciliation = inject(ReconciliationStoreService);
  public readonly notices = inject(PaymentNoticeStoreService);
  private hasNotifiedMorning = false;

  // Estados reactivos con Angular Signals
  public activeTab = signal<number>(0); // 0: Dashboard, 1: Chase, 2: Deals, 3: Reminders
  public deals = signal<EnrichedDeal[]>([]);

  constructor() {
    this.loadDcAuditFromStorage();
  }
  public selectedDeal = signal<EnrichedDeal | null>(null);
  public dealPayments = signal<Payment[]>([]);
  public dealPupSchedule = signal<PupInstallment[]>([]);
  public searchTerm = signal<string>('');
  public filterStatus = signal<string>('ALL');
  public isLoading = signal<boolean>(false);
  public copiedId = this.whatsApp.copiedId;

  // Estados delegados a sub-stores de Dominio
  public readonly bankTransactions = this.reconciliation.bankTransactions;
  public readonly reconciliationFilter = this.reconciliation.reconciliationFilter;
  public readonly reconciliationSearchTerm = this.reconciliation.reconciliationSearchTerm;
  public readonly reconciliationChannelFilter = this.reconciliation.reconciliationChannelFilter;
  public readonly reconciliationDateFrom = this.reconciliation.reconciliationDateFrom;
  public readonly reconciliationDateTo = this.reconciliation.reconciliationDateTo;
  public readonly reconciliationMinAmount = this.reconciliation.reconciliationMinAmount;
  public readonly reconciliationMaxAmount = this.reconciliation.reconciliationMaxAmount;
  public readonly availableChannels = this.reconciliation.availableChannels;
  public readonly activeSplitTx = this.reconciliation.activeSplitTx;
  public readonly filteredTransactions = this.reconciliation.filteredTransactions;
  public readonly autoMatchCount = this.reconciliation.autoMatchCount;
  public readonly probableMatchCount = this.reconciliation.probableMatchCount;
  public readonly unmatchedCount = this.reconciliation.unmatchedCount;
  public readonly appliedCount = this.reconciliation.appliedCount;
  public readonly ignoredCount = this.reconciliation.ignoredCount;

  public resetAllFilters(): void {
    this.reconciliation.resetAllFilters();
  }


  public readonly paymentNotices = this.notices.paymentNotices;
  public readonly activeNoticeModal = this.notices.activeNoticeModal;
  public readonly previewNoticeImage = this.notices.previewNoticeImage;
  public readonly pendingNoticesCount = this.notices.pendingNoticesCount;

  // Modales y formularios emergentes
  public activeReceipt = signal<OfficialReceipt | null>(null);
  public activeContractDeal = signal<EnrichedDeal | null>(null);
  public activeInsuranceDeal = signal<EnrichedDeal | null>(null);
  public activeCreateDealModal = signal<boolean>(false);
  public manualPayForm = signal<{ deal_id: string; amount: number; reference: string; method: string } | null>(null);
  public dcDiscrepancies = signal<DealDiscrepancy[]>([]);
  public dcMissingDeals = signal<import('../models').MissingDealDiscrepancy[]>([]);
  public dcJustifiedDiscrepanciesCount = computed(() => this.dcDiscrepancies().filter((d) => d.is_justified_by_local_payment).length);

  // Módulo de Finanzas y Ganancias Mensuales
  public monthlyRevenueHistory = signal<MonthlyRevenueDto[]>([]);
  public selectedReportMonth = signal<string>(DealStoreService.getCurrentYearMonth());
  public activeMonthlyReport = signal<MonthlyFinancialReportDto | null>(null);

  // Módulo de Calibración de Cuentas Históricas
  public activeCalibrateDeal = signal<EnrichedDeal | null>(null);

  // Módulo de Promesas de Pago (PTP)
  public activePtpDeal = signal<EnrichedDeal | null>(null);

  // Módulo de Edición de Datos del Cliente
  public activeEditDeal = signal<EnrichedDeal | null>(null);

  // Módulo de Cesión de Cartera en Lote (Bulk Placement)
  public bulkPackages = signal<BulkPackageSummary[]>([]);
  public activeAssignBulkDeal = signal<EnrichedDeal | null>(null);
  public bulkDealsCount = computed(() => this.deals().filter((d) => d.status === 'Bulk').length);

  /**
   * Retorna el año y mes actual en formato ISO (YYYY-MM).
   */
  public static getCurrentYearMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  /**
   * Cuentas BHPH filtradas reactivamente por término de búsqueda y estado de mora.
   */
  public filteredDeals = computed(() => {
    const term = this.searchTerm().toLowerCase().trim();
    const status = this.filterStatus();
    return this.deals().filter((d) => {
      const matchesSearch =
        !term ||
        d.buyer_name.toLowerCase().includes(term) ||
        d.deal_id.includes(term) ||
        (d.vin && d.vin.toLowerCase().includes(term)) ||
        d.vehicle_desc.toLowerCase().includes(term);

      let matchesStatus = true;
      if (status === 'ALL') {
        matchesStatus = true;
      } else if (status === 'TIER_A') {
        matchesStatus = d.reputation_tier === 'TierA';
      } else if (status === 'TIER_B') {
        matchesStatus = d.reputation_tier === 'TierB';
      } else if (status === 'TIER_C') {
        matchesStatus = d.reputation_tier === 'TierC';
      } else {
        matchesStatus = d.status === status;
      }
      return matchesSearch && matchesStatus;
    });
  });

  /**
   * Cuentas agrupadas según el semáforo legal y operativo de cobros.
   */
  public dealsByNotice = computed(() => {
    const all = this.deals().filter(
      (d) =>
        d.status !== 'PaidOff' &&
        d.status !== 'Repossessed' &&
        d.status !== 'ChargedOff' &&
        d.status !== 'Cancelled' &&
        d.status !== 'Bulk'
    );
    return {
      first: all.filter((d) => d.notice_level === 'FirstNotice'),
      second: all.filter((d) => d.notice_level === 'SecondNotice'),
      third: all.filter((d) => d.notice_level === 'ThirdNotice'),
      postThird: all.filter((d) => d.notice_level === 'PostThirdNotice'),
      final: all.filter((d) => d.notice_level === 'FinalNotice'),
      urgent: all.filter((d) => d.notice_level === 'PostThirdNotice' || d.notice_level === 'FinalNotice'),
      dueSoon: all.filter((d) => d.is_due_soon),
    };
  });

  /**
   * Métricas consolidadas calculadas de forma 100% reactiva e idéntica a las listas operativas.
   */
  public metrics = computed<DashboardMetrics>(() => {
    const raw = this.deals();
    const groups = this.dealsByNotice();
    const active = raw.filter(
      (d) =>
        d.status !== 'PaidOff' &&
        d.status !== 'Repossessed' &&
        d.status !== 'ChargedOff' &&
        d.status !== 'Cancelled' &&
        d.status !== 'Bulk'
    );
    const paidOff = raw.filter((d) => d.status === 'PaidOff').length;
    const repossessed = raw.filter((d) => d.status === 'Repossessed' || d.status === 'ChargedOff').length;

    let totalPastDue = 0;
    let totalPortfolio = 0;
    let totalPrincipal = 0;
    let totalInterest = 0;
    let totalContracted = 0;
    let capitalAtRisk = 0;
    let totalPup = 0;

    let tierACount = 0;
    let tierBCount = 0;
    let tierCCount = 0;

    let agingCurrent = 0;
    let aging1_7 = 0;
    let aging8_15 = 0;
    let aging16_30 = 0;
    let aging31Plus = 0;

    for (const d of active) {
      totalPortfolio += d.total_balance || 0;
      totalPrincipal += d.principal_balance || 0;
      totalInterest += d.interest_balance || 0;
      totalContracted += d.contracted_payment || 0;
      totalPup += d.down_payment_balance || 0;

      if (d.reputation_tier === 'TierA') tierACount++;
      else if (d.reputation_tier === 'TierB') tierBCount++;
      else tierCCount++;

      if (d.due_amount <= 0.001 || d.days_past_due === 0) {
        agingCurrent++;
      } else if (d.days_past_due <= 7) {
        aging1_7++;
      } else if (d.days_past_due <= 15) {
        aging8_15++;
      } else if (d.days_past_due <= 30) {
        aging16_30++;
      } else {
        aging31Plus++;
      }

      if (d.due_amount > 0.001 && d.days_past_due > 0) {
        totalPastDue += d.due_amount;
        if (d.reputation_tier === 'TierC' || d.days_past_due >= 10) {
          capitalAtRisk += d.due_amount;
        }
      }
    }

    const efficiency = totalContracted > 0
      ? Math.round((Math.max(0, totalContracted - totalPastDue) / totalContracted) * 1000) / 10
      : 100;

    const resolved = paidOff + repossessed;
    const repoRate = resolved > 0
      ? Math.round((repossessed / resolved) * 1000) / 10
      : 0;

    return {
      total_accounts: active.length,
      count_first_notice: groups.first.length,
      count_second_notice: groups.second.length,
      count_third_notice: groups.third.length,
      count_post_third_notice: groups.postThird.length,
      count_final_notice: groups.final.length,
      count_urgent_repo: groups.urgent.length,
      total_past_due_amount: Math.round(totalPastDue * 100) / 100,
      count_due_soon: groups.dueSoon.length,
      total_portfolio_balance: Math.round(totalPortfolio * 100) / 100,
      total_principal_balance: Math.round(totalPrincipal * 100) / 100,
      total_interest_balance: Math.round(totalInterest * 100) / 100,
      total_contracted_monthly: Math.round(totalContracted * 100) / 100,
      collection_efficiency_rate: efficiency,
      capital_at_risk: Math.round(capitalAtRisk * 100) / 100,
      total_pup_balance: Math.round(totalPup * 100) / 100,
      count_paid_off: paidOff,
      count_repossessed: repossessed,
      repo_rate: repoRate,
      tier_a_count: tierACount,
      tier_b_count: tierBCount,
      tier_c_count: tierCCount,
      aging_current: agingCurrent,
      aging_1_7: aging1_7,
      aging_8_15: aging8_15,
      aging_16_30: aging16_30,
      aging_31_plus: aging31Plus,
    };
  });

  /**
   * Transacciones bancarias filtradas según el estado de conciliación, canal y búsqueda.
   */
  // Los computeds de conciliación ahora se resuelven en ReconciliationStoreService

  /**
   * Recarga todos los datos maestros desde la base SQLite mediante comandos de Rust.
   */
  public async refreshData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [dealsData, txsData, revHistory, noticesData] = await Promise.all([
        this.tauri.getAllDeals(),
        this.tauri.getBankTransactions(),
        this.tauri.getMonthlyRevenueHistory(),
        this.tauri.getPaymentNotices(),
        this.noticeConfig.load(),
      ]);
      this.deals.set(dealsData);
      const normalizedTxs = (txsData || []).map((t) => ({
        ...t,
        amount: Number(t.amount) || 0,
      }));
      this.bankTransactions.set(normalizedTxs);
      this.monthlyRevenueHistory.set(revHistory);
      this.paymentNotices.set(noticesData);

      // Cargar resumen de paquetes de cesión en lote (Bulk)
      await this.loadBulkPackages();

      // Si hay un deal seleccionado, actualizarlo con los datos frescos calculados
      if (this.selectedDeal()) {
        const curId = this.selectedDeal()!.deal_id;
        const updated = dealsData.find((d) => d.deal_id === curId);
        if (updated) {
          this.selectedDeal.set(updated);
        }
      }

      // Cargar reporte del mes actual por defecto o el que el usuario haya seleccionado
      const targetMonth = this.selectedReportMonth() || DealStoreService.getCurrentYearMonth();
      await this.loadMonthlyReport(targetMonth);

      // Notificación nativa matutina en Windows (solo una vez al inicio)
      if (!this.hasNotifiedMorning) {
        this.hasNotifiedMorning = true;
        const metrics = this.metrics();
        if (metrics.count_urgent_repo > 0 || metrics.count_due_soon > 0) {
          const title = this.i18n.currentLang() === 'es'
            ? 'BHPH Collections — Control Matutino'
            : 'BHPH Collections — Morning Status';
          const msg = this.i18n.currentLang() === 'es'
            ? `Tenés ${metrics.count_urgent_repo} cuenta(s) en alerta de embargo y ${metrics.count_due_soon} cuota(s) por vencer.`
            : `You have ${metrics.count_urgent_repo} critical repo alert(s) and ${metrics.count_due_soon} payment(s) due soon.`;
          this.toast.sendWindowsNotification(title, msg);
        }
      }
    } catch (err) {
      console.error('Error cargando datos de SQLite vía Tauri:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Cambia la pestaña activa de navegación.
   */
  public setTab(tabIndex: number): void {
    this.activeTab.set(tabIndex);
  }

  /**
   * Selecciona un Deal y consulta su historial de pagos y cuotas PUP asociadas.
   */
  public async selectDeal(deal: EnrichedDeal): Promise<void> {
    this.selectedDeal.set(deal);
    this.router.navigate(['/deals']);
    try {
      const [payments, pups] = await Promise.all([
        this.tauri.getPaymentsByDeal(deal.deal_id),
        this.tauri.getPupSchedule(deal.deal_id),
      ]);
      this.dealPayments.set(payments);
      this.dealPupSchedule.set(pups);
    } catch (err) {
      console.error('Error cargando detalles del deal:', err);
    }
  }

  /**
   * Copia al portapapeles el mensaje formal de cobranza en inglés para el cliente.
   */
  public copyCustomerMessage(deal: EnrichedDeal): void {
    const msg = this.i18n.generateCustomerMessage(deal);
    this.whatsApp.copyMessage(msg, deal.deal_id);
  }

  /**
   * Abre directamente la conversación de WhatsApp con el cliente utilizando el módulo centralizado.
   */
  public openWhatsApp(deal: EnrichedDeal): void {
    this.whatsApp.sendDealReminder(deal);
  }

  /**
   * Ingesta de Reporte DealerCenter (PDF o CSV).
   */
  /**
   * Ingesta de Reporte DealerCenter (PDF o CSV) directamente en Rust.
   */
  public async handleDealerCenterUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const ext = file.name.split('.').pop()?.toLowerCase();
    this.isLoading.set(true);

    try {
      let res: ImportDealsResult;

      if (ext === 'pdf') {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        res = await this.tauri.importDealerCenterPdf(bytes);
      } else {
        const text = await file.text();
        res = await this.tauri.importDealerCenterText(text);
      }

      await this.refreshData();

      const successMsg = `Lote procesado: ${res.new_inserted} cuentas nuevas dadas de alta, ${res.existing_preserved} existentes preservadas con su mora viva.`;
      this.toast.success(successMsg);

      const hasDiscrepancies = res.discrepancies && res.discrepancies.length > 0;
      const hasMissing = res.missing_deals && res.missing_deals.length > 0;

      if (hasDiscrepancies || hasMissing) {
        this.dcDiscrepancies.set(res.discrepancies || []);
        this.dcMissingDeals.set(res.missing_deals || []);
        this.saveDcAuditToStorage();
        this.toast.info(
          `Corte procesado: ${res.discrepancies?.length || 0} discrepancia(s) de deuda y ${res.missing_deals?.length || 0} cuenta(s) fuera de reporte disponibles en la pestaña Auditoría & Conciliación.`
        );
      } else {
        this.dcDiscrepancies.set([]);
        this.saveDcAuditToStorage();
        this.toast.success(
          'Cartera sincronizada al 100%: todas las cuentas se auto-ajustaron con los nuevos valores de DealerCenter.'
        );
      }
    } catch (err) {
      console.error('Error importando DealerCenter en Rust:', err);
      this.toast.error(this.i18n.t().dialogs.dealerCenterError(err));
    } finally {
      this.isLoading.set(false);
      input.value = '';
    }
  }

  /**
   * Vacía y reinicia limpiamente la base de datos para comenzar desde cero.
   */
  public async resetDatabase(skipConfirm = false): Promise<void> {
    if (!skipConfirm) {
      const confirmed = confirm(
        '¿Estás seguro de que querés vaciar la base de datos por completo? Esta acción eliminará todas las transacciones, contratos y movimientos para comenzar una ingesta 100% limpia.'
      );
      if (!confirmed) return;
    }

    this.isLoading.set(true);
    try {
      await this.tauri.resetDatabase();
      this.dcMissingDeals.set([]);
      this.dcDiscrepancies.set([]);
      localStorage.removeItem('bhph_dc_missing_deals');
      localStorage.removeItem('bhph_dc_discrepancies');
      await this.refreshData();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'La base de datos fue vaciada por completo. Quedó 100% limpia para iniciar desde cero.'
          : 'Database was completely wiped and is 100% ready to start from scratch.'
      );
    } catch (err) {
      console.error('Error al reiniciar base de datos:', err);
      this.toast.error('Ocurrió un error al intentar vaciar la base de datos.');
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Carga desde localStorage las discrepancias y cuentas ausentes previamente detectadas,
   * y las audita inmediatamente contra la base de datos de pagos.
   */
  public async loadDcAuditFromStorage(): Promise<void> {
    try {
      const missing = localStorage.getItem('bhph_dc_missing_deals');
      if (missing) {
        this.dcMissingDeals.set(JSON.parse(missing));
      }
      const disc = localStorage.getItem('bhph_dc_discrepancies');
      if (disc) {
        this.dcDiscrepancies.set(JSON.parse(disc));
        await this.recheckDiscrepanciesWithPayments();
      }
    } catch (e) {
      console.error('Error cargando auditoría de corte desde localStorage:', e);
    }
  }

  /**
   * Re-audita las discrepancias en vivo contra los recibos locales registrados en SQLite.
   */
  public async recheckDiscrepanciesWithPayments(): Promise<void> {
    const list = this.dcDiscrepancies();
    if (list.length === 0) {
      this.toast.info('No hay discrepancias cargadas para auditar.');
      return;
    }
    this.isLoading.set(true);
    try {
      const enriched = await this.tauri.auditDealDiscrepancies(list);
      this.dcDiscrepancies.set(enriched);
      this.saveDcAuditToStorage();
      const justifiedCount = enriched.filter((d) => d.is_justified_by_local_payment).length;
      if (justifiedCount > 0) {
        this.toast.success(`Auditoría completa: se justificaron ${justifiedCount} cuentas con recibos locales.`);
      } else {
        this.toast.info(`Auditoría completa: ${enriched.length} cuentas analizadas contra recibos locales.`);
      }
    } catch (e) {
      console.error('Error re-auditando discrepancias con recibos:', e);
      this.toast.error(`Error al auditar recibos: ${e}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Persiste en localStorage las discrepancias y cuentas ausentes.
   */
  public saveDcAuditToStorage(): void {
    try {
      localStorage.setItem('bhph_dc_missing_deals', JSON.stringify(this.dcMissingDeals()));
      localStorage.setItem('bhph_dc_discrepancies', JSON.stringify(this.dcDiscrepancies()));
    } catch (e) {
      console.error('Error guardando auditoría de corte en localStorage:', e);
    }
  }

  /**
   * Calibra una cuenta preexistente a partir de los datos específicos reportados por DealerCenter.
   */
  public async applyDcDiscrepancyCalibration(item: DealDiscrepancy): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.calibrateHistoricalDeal({
        dealId: item.deal_id,
        dueAmount: item.imported_due_amount,
        daysPastDue: item.imported_days_past_due,
        nextDueDate: item.imported_next_due_date,
        note: `Calibrado con corte DealerCenter (${item.imported_next_due_date})`,
      });
      this.dcDiscrepancies.update((list) => list.filter((d) => d.deal_id !== item.deal_id));
      this.saveDcAuditToStorage();
      await this.refreshData();
      this.toast.success(`Cuenta #${item.deal_id} (${item.buyer_name}) calibrada con datos de DealerCenter.`);
    } catch (err) {
      this.toast.error(`Error al calibrar cuenta #${item.deal_id}: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Descarta una discrepancia de corte conservando el cálculo y saldo actual del sistema local.
   */
  public dismissDcDiscrepancy(item: DealDiscrepancy): void {
    this.dcDiscrepancies.update((list) => list.filter((d) => d.deal_id !== item.deal_id));
    this.saveDcAuditToStorage();
    this.toast.info(`Discrepancia descartada para #${item.deal_id}. Se conserva el cálculo local.`);
  }

  /**
   * Depura la bandeja descartando casos donde la deuda ya coincide al centavo y solo difiere la fecha.
   */
  public filterOutIdenticalAmountDiscrepancies(): void {
    const list = this.dcDiscrepancies();
    const filtered = list.filter((d) => Math.abs(d.current_due_amount - d.imported_due_amount) > 5.0);
    this.dcDiscrepancies.set(filtered);
    this.saveDcAuditToStorage();
    this.toast.info(`Bandeja depurada: se conservaron ${filtered.length} cuentas con diferencias monetarias reales.`);
  }

  /**
   * Calibra masivamente todas las discrepancias restantes con los valores del reporte de DealerCenter.
   */
  public async calibrateAllDiscrepancies(): Promise<void> {
    const list = [...this.dcDiscrepancies()];
    if (list.length === 0) return;
    this.isLoading.set(true);
    try {
      for (const disc of list) {
        await this.tauri.calibrateHistoricalDeal({
          dealId: disc.deal_id,
          dueAmount: disc.imported_due_amount,
          daysPastDue: disc.imported_days_past_due,
          nextDueDate: disc.imported_next_due_date,
          note: `Calibración masiva con corte DealerCenter (${disc.imported_next_due_date})`,
        });
      }
      this.dcDiscrepancies.set([]);
      this.saveDcAuditToStorage();
      await this.refreshData();
      this.toast.success('Todas las cuentas fueron calibradas exitosamente con el reporte de DealerCenter.');
    } catch (e) {
      console.error(e);
      this.toast.error('Error al calibrar las cuentas masivamente');
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Auto-conserva el cálculo local de todas las discrepancias justificadas por recibos locales.
   */
  public dismissAllJustifiedDiscrepancies(): void {
    const list = this.dcDiscrepancies();
    const justified = list.filter((d) => d.is_justified_by_local_payment);
    if (justified.length === 0) return;
    const remaining = list.filter((d) => !d.is_justified_by_local_payment);
    this.dcDiscrepancies.set(remaining);
    this.saveDcAuditToStorage();
    this.toast.success(`Se conservó automáticamente el cálculo local de ${justified.length} cuentas con pagos justificados.`);
  }

  /**
   * Descarta todas las discrepancias de la lista conservando el cálculo local.
   */
  public dismissAllDiscrepancies(): void {
    this.dcDiscrepancies.set([]);
    this.saveDcAuditToStorage();
    this.toast.info('Se conservaron todos los cálculos locales y se limpió la bandeja de auditoría.');
  }

  /**
   * Marca una cuenta ausente en el reporte como cancelada (Paid Off).
   */
  public async markMissingDealPaidOff(item: import('../models').MissingDealDiscrepancy): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.markDealPaidOff(
        item.deal_id,
        'Contrato cancelado / liquidado (Paid-Off detectado al no figurar en Active Accounts).'
      );
      this.dcMissingDeals.update((list) => list.filter((d) => d.deal_id !== item.deal_id));
      this.saveDcAuditToStorage();
      await this.refreshData();
      this.toast.success(`Cuenta #${item.deal_id} (${item.buyer_name}) marcada como Paid Off.`);
    } catch (err) {
      this.toast.error(`Error al marcar Paid Off: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Marca una cuenta ausente en el reporte como recuperada/embargada (Repossessed).
   */
  public async markMissingDealRepossessed(item: import('../models').MissingDealDiscrepancy): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.markDealRepossessed(
        item.deal_id,
        'Unidad embargada/reposeída confirmada al no figurar en Active Accounts.'
      );
      this.dcMissingDeals.update((list) => list.filter((d) => d.deal_id !== item.deal_id));
      this.saveDcAuditToStorage();
      await this.refreshData();
      this.toast.success(`Cuenta #${item.deal_id} (${item.buyer_name}) marcada como Repossessed.`);
    } catch (err) {
      this.toast.error(`Error al registrar reposición: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Descarta la advertencia de cuenta ausente manteniéndola activa para revisión manual.
   */
  public dismissMissingDeal(item: import('../models').MissingDealDiscrepancy): void {
    this.dcMissingDeals.update((list) => list.filter((d) => d.deal_id !== item.deal_id));
    this.saveDcAuditToStorage();
    this.toast.info(`Cuenta #${item.deal_id} mantenida en estado actual.`);
  }

  /**
   * Actualiza la cadencia o frecuencia de pago pactada de un contrato.
   */
  public async updateDealCadence(dealId: string, paymentFrequency: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.updateDealCadence(dealId, paymentFrequency);
      await this.refreshData();
      if (this.selectedDeal()?.deal_id === dealId) {
        const refreshed = this.deals().find((d) => d.deal_id === dealId);
        if (refreshed) {
          this.selectedDeal.set(refreshed);
        }
      }
      this.toast.success(`Frecuencia de pago actualizada a ${paymentFrequency} para #${dealId}.`);
    } catch (err) {
      this.toast.error(`Error al actualizar frecuencia: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Ingesta de archivo Excel (.xlsx / .xls) de seguros y VINs oficiales.
   */
  public async handleInsuranceExcelUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    this.isLoading.set(true);

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const res = await this.tauri.importInsuranceExcel(bytes);

      await this.refreshData();

      this.toast.success(
        `Planilla de Seguros procesada: ${res.updated_deals} cuentas actualizadas, ${res.vins_updated} VINs enriquecidos.`
      );

      if (res.not_found_deals && res.not_found_deals.length > 0) {
        this.toast.info(
          `${res.not_found_deals.length} contratos del Excel no figuraban en el sistema.`
        );
      }
    } catch (err) {
      console.error('Error importando Excel de seguros:', err);
      this.toast.error(`Error al importar seguros: ${err}`);
    } finally {
      this.isLoading.set(false);
      input.value = '';
    }
  }

  /**
   * Ingesta de extracto bancario Chase (CSV o PDF) delegada en ReconciliationStore.
   */
  public async handleChaseUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    await this.handleChaseFile(input.files[0]);
    input.value = '';
  }

  public async handleChaseFile(file: File): Promise<void> {
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (ext === 'pdf') {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      await this.reconciliation.importChasePdf(bytes, () => this.refreshData());
    } else if (ext === 'csv') {
      const content = await file.text();
      if (content) {
        await this.reconciliation.importChaseCsv(content, () => this.refreshData());
      }
    } else {
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? 'Formato no soportado. Arrastrá un archivo .csv o .pdf de Chase.'
          : 'Unsupported format. Drop a Chase .csv or .pdf file.'
      );
    }
  }

  public async handleChaseFilePath(filePath: string): Promise<void> {
    await this.reconciliation.importChaseFilePath(filePath, () => this.refreshData());
  }

  public async handleCsvUpload(event: Event): Promise<void> {
    return this.handleChaseUpload(event);
  }

  public async applySingleReconciliation(
    tx: BankTransaction,
    dealId: string,
    saveAsAlias: boolean = false
  ): Promise<void> {
    await this.reconciliation.applySingleReconciliation(tx, dealId, saveAsAlias, () => this.refreshData());
    this.activeReceipt.set(this.reconciliation.activeReceipt());
  }

  public async applyAllAutoMatches(): Promise<void> {
    return this.reconciliation.applyAllAutoMatches(() => this.refreshData());
  }

  public openSplitModal(tx: BankTransaction): void {
    this.reconciliation.openSplitModal(tx);
  }

  public async handleSplitSubmit(payload: { transactionId: number; items: SplitPaymentItem[] }): Promise<void> {
    return this.reconciliation.handleSplitSubmit(payload, () => this.refreshData());
  }

  public async revertReconciliation(txId: number): Promise<void> {
    return this.reconciliation.revertReconciliation(txId, () => this.refreshData());
  }

  public async ignoreBankTransaction(txId: number): Promise<void> {
    return this.reconciliation.ignoreBankTransaction(txId, () => this.refreshData());
  }

  public async unignoreBankTransaction(txId: number): Promise<void> {
    return this.reconciliation.unignoreBankTransaction(txId, () => this.refreshData());
  }

  public async deleteBankTransaction(txId: number): Promise<void> {
    return this.reconciliation.deleteBankTransaction(txId, () => this.refreshData());
  }

  /**
   * Limpia la asignación de deal de una transacción y actualiza la señal reactiva.
   */
  public clearTransactionDealMatch(tx: BankTransaction): void {
    tx.matched_deal_id = undefined;
    tx.matched_buyer_name = undefined;
    tx.match_score = 0;
    tx.status = 'Unmatched';

    this.reconciliation.bankTransactions.update((list) =>
      list.map((t) =>
        t.id === tx.id
          ? {
              ...t,
              matched_deal_id: undefined,
              matched_buyer_name: undefined,
              match_score: 0,
              status: 'Unmatched',
            }
          : t
      )
    );
  }

  /**
   * Abre modal para estructuración o edición de contrato PUP (Pick-Up Payments).
   */
  public openContractModal(deal: EnrichedDeal): void {
    this.activeContractDeal.set(deal);
  }

  public async handleContractSubmit(contract: PupContract): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.savePupContract(contract);
      this.activeContractDeal.set(null);
      if (this.selectedDeal()) {
        const pups = await this.tauri.getPupSchedule(contract.deal_id);
        this.dealPupSchedule.set(pups);
      }
      await this.refreshData();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Cronograma de contrato y cuotas PUP guardado.'
          : 'Contract schedule and PUP installments saved.'
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.contractError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Abre recibo oficial para visualización o impresión en PDF.
   */
  public async openReceipt(paymentId?: number): Promise<void> {
    if (!paymentId) return;
    try {
      const receipt = await this.tauri.generatePaymentReceipt(paymentId);
      this.activeReceipt.set(receipt);
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.receiptError(err));
    }
  }

  /**
   * Abre formulario emergente para asentar un pago manual en efectivo o tarjeta física.
   */
  public openManualPayModal(dealId: string = ''): void {
    this.manualPayForm.set({
      deal_id: dealId,
      amount: 0,
      reference: 'MANUAL PMT',
      method: 'CASH',
    });
  }

  public async submitManualPayment(): Promise<void> {
    const form = this.manualPayForm();
    if (!form || !form.deal_id || form.amount <= 0) return;

    this.isLoading.set(true);
    try {
      const pid = await this.tauri.recordManualPayment({
        deal_id: form.deal_id,
        amount: Number(form.amount),
        payment_date: new Date().toISOString().slice(0, 10),
        payment_method: form.method,
        reference: form.reference,
        payer_name: 'PAGO DIRECTO EN OFICINA',
        receipt_issued: false,
      });
      this.manualPayForm.set(null);
      await this.refreshData();
      const receipt = await this.tauri.generatePaymentReceipt(pid);
      this.activeReceipt.set(receipt);
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Pago manual registrado y recibo emitido.'
          : 'Manual payment recorded and receipt issued.'
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.manualPaymentError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Carga el reporte financiero detallado para un mes específico.
   */
  public async loadMonthlyReport(month: string): Promise<void> {
    this.selectedReportMonth.set(month);
    if (!month) {
      this.activeMonthlyReport.set(null);
      return;
    }
    this.isLoading.set(true);
    try {
      const rep = await this.tauri.getMonthlyFinancialReport(month);
      this.activeMonthlyReport.set(rep);
    } catch (err) {
      console.error('Error cargando reporte financiero:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Inicia el proceso de embargo vehicular sin cerrar la cuenta ni cancelar la deuda pendiente.
   * La cuenta pasa a estado IN_REPO (En Proceso de Embargo).
   */
  public async startRepossession(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.startRepossession(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.warning(
        this.i18n.currentLang() === 'es'
          ? 'Orden de embargo iniciada. La unidad está en búsqueda y la cuenta sigue activa.'
          : 'Repossession order started. Vehicle is in recovery and account remains active.',
        'Embargo en Curso'
      );
    } catch (err) {
      console.error('Error iniciando proceso de embargo:', err);
      this.toast.error(this.i18n.t().dialogs.repoError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Asienta la reposición física efectiva del vehículo en el patio/depósito y finaliza el contrato.
   */
  public async confirmUnitRepossessed(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.confirmUnitRepossessed(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Reposición física de la unidad asentada con éxito. Contrato cerrado.'
          : 'Vehicle physical repossession recorded. Contract closed.',
        'Unidad Recuperada'
      );
    } catch (err) {
      console.error('Error asentando reposición vehicular:', err);
      this.toast.error(this.i18n.t().dialogs.repoError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Aborta la orden de embargo vehicular tras acuerdo o regularización con el cliente.
   */
  public async abortRepossession(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.abortRepossession(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Orden de embargo abortada exitosamente. La cuenta ha vuelto al estado regular.'
          : 'Repossession aborted. Account returned to regular status.',
        'Embargo Cancelado'
      );
    } catch (err) {
      console.error('Error abortando embargo:', err);
      this.toast.error('Error al abortar el embargo: ' + err);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Registra el embargo de la unidad vehicular (compatibilidad).
   */
  public async markDealRepossessed(dealId: string, notes?: string): Promise<void> {
    return this.confirmUnitRepossessed(dealId, notes);
  }

  /**
   * Da de alta o guarda un nuevo contrato Deal de forma totalmente manual.
   */
  public async saveNewDeal(deal: Deal): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.saveDeal(deal);
      await this.refreshData();
      this.activeCreateDealModal.set(false);
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Contrato #${deal.deal_id} creado y guardado exitosamente.`
          : `Deal #${deal.deal_id} created and saved successfully.`,
        'Contrato Guardado'
      );
    } catch (err) {
      console.error('Error guardando nuevo deal manual:', err);
      this.toast.error('No se pudo guardar el contrato: ' + err);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Registra la cancelación total anticipada o liquidación de la cuenta (Pay-Off).
   */
  public async markDealPaidOff(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.markDealPaidOff(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Cuenta cancelada y liquidada (Pay-Off) exitosamente.'
          : 'Account paid-off successfully.'
      );
    } catch (err) {
      console.error('Error registrando pay-off:', err);
      this.toast.error(this.i18n.t().dialogs.payoffError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Registra el castigo contable / pérdida de la cuenta (Charge-Off).
   */
  public async markDealChargedOff(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.markDealChargedOff(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.warning(
        this.i18n.currentLang() === 'es'
          ? 'Cuenta registrada como incobrable / castigada (Charge-Off).'
          : 'Account marked as Charge-Off / bad debt.',
        'Charge-Off'
      );
    } catch (err) {
      console.error('Error registrando charge-off:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? `Error al asentar Charge-Off: ${err}`
          : `Error marking Charge-Off: ${err}`
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Registra la anulación o cancelación del contrato (Cancelled).
   */
  public async markDealCancelled(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.markDealCancelled(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.info(
        this.i18n.currentLang() === 'es'
          ? 'Contrato anulado / cancelado (Cancelled) correctamente.'
          : 'Deal cancelled / voided successfully.',
        'Contrato Cancelado'
      );
    } catch (err) {
      console.error('Error cancelando contrato:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? `Error al cancelar contrato: ${err}`
          : `Error cancelling deal: ${err}`
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Revierte la liquidación (Pay-Off), cancelación o charge-off y reactiva el contrato.
   */
  public async reactivateDeal(dealId: string, notes?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.reactivateDeal(dealId, notes);
      await this.refreshData();
      const updated = await this.tauri.getDealById(dealId);
      if (updated) {
        this.selectedDeal.set(updated as any);
      }
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Contrato reactivado correctamente en el sistema.'
          : 'Contract reactivated successfully.'
      );
    } catch (err) {
      console.error('Error reactivando cuenta:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? `Error al reactivar cuenta: ${err}`
          : `Error reactivating deal: ${err}`
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Revierte un pago individual registrado en un Deal (por retorno ACH / rebote bancario o anulación).
   */
  public async revertDealPayment(dealId: string, paymentId: number, reason?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.revertDealPayment(paymentId, reason);
      await this.refreshData();
      const [payments, pups] = await Promise.all([
        this.tauri.getPaymentsByDeal(dealId),
        this.tauri.getPupSchedule(dealId),
      ]);
      this.dealPayments.set(payments);
      this.dealPupSchedule.set(pups);
      const isEs = this.i18n.currentLang() === 'es';
      this.toast.success(
        isEs
          ? 'Pago revertido correctamente. Se restableció el saldo y la mora del contrato.'
          : 'Payment successfully reverted. Balance and delinquency have been restored.'
      );
    } catch (err) {
      console.error('Error al revertir pago:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? `Error al revertir el pago: ${err}`
          : `Error reverting payment: ${err}`
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  // --- Acciones de Avisos de Pago Previos (Comprobantes) delegadas en PaymentNoticeStore ---

  public openNoticeModal(): void {
    this.notices.openNoticeModal();
  }

  public closeNoticeModal(): void {
    this.notices.closeNoticeModal();
  }

  public openPreviewNoticeImage(notice: PaymentNotice): void {
    this.notices.openPreview(notice);
  }

  public closePreviewNoticeImage(): void {
    this.notices.closePreview();
  }

  public async createPaymentNotice(notice: PaymentNotice): Promise<void> {
    return this.notices.createNotice(notice, () => this.refreshData());
  }

  public async dismissPaymentNotice(noticeId: number): Promise<void> {
    return this.notices.dismissNotice(noticeId, () => this.refreshData());
  }

  // --- Respaldo de Base de Datos ---

  public async createBackup(): Promise<void> {
    this.isLoading.set(true);
    try {
      const backupPath = await this.tauri.createDatabaseBackup();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Copia de seguridad generada con éxito:\n${backupPath}`
          : `Database backup created successfully:\n${backupPath}`,
        'Backup SQLite'
      );
    } catch (err) {
      this.toast.error(`Error creando copia de seguridad: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  // --- Calibración de Cuentas Históricas ---

  public openCalibrateModal(deal: EnrichedDeal): void {
    this.activeCalibrateDeal.set(deal);
  }

  public closeCalibrateModal(): void {
    this.activeCalibrateDeal.set(null);
  }

  public async handleCalibrateSubmit(payload: {
    dealId: string;
    dueAmount: number;
    daysPastDue: number;
    nextDueDate: string;
    note: string;
  }): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.calibrateHistoricalDeal(payload);
      this.closeCalibrateModal();
      await this.refreshData();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Cuenta histórica calibrada exitosamente.'
          : 'Historical account calibrated successfully.'
      );
    } catch (err) {
      console.error('Error calibrando cuenta histórica:', err);
      this.toast.error(`Error: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  // --- Gestión de Promesas de Pago (PTP) ---

  public openPtpModal(deal: EnrichedDeal): void {
    this.activePtpDeal.set(deal);
  }

  public closePtpModal(): void {
    this.activePtpDeal.set(null);
  }

  public async handlePtpSubmit(payload: {
    dealId: string;
    promiseDate: string;
    amount: number;
    note: string;
  }): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.saveArrangement({
        deal_id: payload.dealId,
        status: 'PaymentPromise',
        note: `PTP: $${payload.amount.toFixed(2)} — ${payload.note}`,
        promise_date: payload.promiseDate,
        created_at: new Date().toISOString(),
      });
      this.closePtpModal();
      await this.refreshData();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Promesa de pago acordada hasta el ${payload.promiseDate}.`
          : `Promise to pay arranged until ${payload.promiseDate}.`
      );
    } catch (err) {
      console.error('Error guardando promesa de pago:', err);
      this.toast.error(`Error al guardar promesa: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  // --- Módulo de Edición de Datos del Cliente ---

  public openEditDealModal(deal: EnrichedDeal): void {
    this.activeEditDeal.set(deal);
  }

  public closeEditDealModal(): void {
    this.activeEditDeal.set(null);
  }

  public async handleEditDealSubmit(payload: {
    dealId: string;
    buyerName: string;
    phone?: string;
    email?: string;
    vehicleDesc: string;
    stockNo?: string;
    vin?: string;
    paymentFrequency?: import('../models').PaymentFrequency;
    whatsappGroupUrl?: string;
  }): Promise<void> {
    this.isLoading.set(true);
    try {
      const currentDeal = this.deals().find((d) => d.deal_id === payload.dealId) || this.selectedDeal();
      if (!currentDeal) {
        throw new Error('No se encontró el contrato especificado.');
      }

      await this.tauri.saveDeal({
        deal_id: currentDeal.deal_id,
        buyer_name: payload.buyerName,
        phone: payload.phone,
        email: payload.email,
        vehicle_desc: payload.vehicleDesc,
        stock_no: payload.stockNo,
        vin: payload.vin,
        deal_date: currentDeal.deal_date,
        principal_balance: currentDeal.principal_balance,
        interest_balance: currentDeal.interest_balance,
        total_balance: currentDeal.total_balance,
        contracted_payment: currentDeal.contracted_payment,
        due_amount: currentDeal.due_amount,
        next_due_date: currentDeal.next_due_date,
        days_past_due: currentDeal.days_past_due,
        remaining_payments: currentDeal.remaining_payments,
        down_payment_balance: currentDeal.down_payment_balance,
        status: currentDeal.status,
        insurance_company: currentDeal.insurance_company,
        insurance_policy_no: currentDeal.insurance_policy_no,
        insurance_due_date: currentDeal.insurance_due_date,
        insurance_status: currentDeal.insurance_status,
        payment_frequency: payload.paymentFrequency || currentDeal.payment_frequency,
        whatsapp_group_url: payload.whatsappGroupUrl !== undefined ? payload.whatsappGroupUrl : currentDeal.whatsapp_group_url,
      });

      if (payload.paymentFrequency) {
        await this.tauri.updateDealCadence(payload.dealId, payload.paymentFrequency);
      }

      this.closeEditDealModal();
      await this.refreshData();

      // Refrescar el selectedDeal si está abierto en la vista
      if (this.selectedDeal()?.deal_id === payload.dealId) {
        const refreshed = this.deals().find((d) => d.deal_id === payload.dealId);
        if (refreshed) {
          this.selectedDeal.set(refreshed);
        }
      }

      this.toast.success(this.i18n.t().modals.editDealModal.successToast);
    } catch (err) {
      console.error('Error al actualizar datos del deal:', err);
      this.toast.error(`Error al actualizar datos: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Actualiza directamente el enlace de invitación al grupo de WhatsApp de un contrato.
   */
  public async updateDealWhatsAppGroup(dealId: string, url?: string): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.updateDealWhatsAppGroupUrl(dealId, url);
      await this.refreshData();
      if (this.selectedDeal()?.deal_id === dealId) {
        const refreshed = this.deals().find((d) => d.deal_id === dealId);
        if (refreshed) {
          this.selectedDeal.set(refreshed);
        }
      }
      this.toast.success(url ? 'Enlace del grupo de WhatsApp guardado correctamente.' : 'Enlace de WhatsApp eliminado.');
    } catch (err) {
      console.error('Error al actualizar enlace de WhatsApp:', err);
      this.toast.error(`Error al actualizar enlace: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Evalúa si una cuenta tiene una promesa de pago activa, incumplida o inexistente.
   */
  public getPtpStatus(deal: EnrichedDeal): { type: 'ACTIVE' | 'BROKEN' | 'NONE'; date?: string; amount?: number } {
    if (!deal.active_arrangement || deal.active_arrangement.status !== 'PaymentPromise' || !deal.active_arrangement.promise_date) {
      return { type: 'NONE' };
    }

    const todayStr = new Date().toISOString().substring(0, 10);
    const promiseDate = deal.active_arrangement.promise_date;

    // Extraer monto si está en la nota (ej: PTP: $525.00)
    let amount: number | undefined;
    const match = deal.active_arrangement.note.match(/\$([0-9,.]+)/);
    if (match) {
      amount = parseFloat(match[1]);
    }

    if (promiseDate >= todayStr) {
      return { type: 'ACTIVE', date: promiseDate, amount };
    } else if (deal.due_amount > 0.001) {
      return { type: 'BROKEN', date: promiseDate, amount };
    }

    return { type: 'NONE' };
  }

  // --- Exportación Contable a CSV/Excel ---

  /**
   * Exporta el libro de cobros del mes seleccionado a un archivo CSV estándar RFC 4180 con UTF-8 BOM.
   */
  public exportPaymentsCsv(): void {
    const report = this.activeMonthlyReport();
    const payments = report?.payments;

    if (!payments || payments.length === 0) {
      this.toast.warning(
        this.i18n.currentLang() === 'es'
          ? 'No hay registros de cobro para exportar en este período.'
          : 'No payment records to export for this period.'
      );
      return;
    }

    const headers = [
      'Fecha',
      'Deal ID',
      'Cliente / Titular',
      'Vehiculo',
      'VIN',
      'Monto ($)',
      'Metodo de Pago',
      'Referencia / Banco',
      'Pagador Registrado',
      'Recibo Oficial #',
    ];

    const escapeCsv = (val: unknown): string => {
      if (val === null || val === undefined) return '""';
      let str = String(val).replace(/"/g, '""');
      if (str.startsWith('=') || str.startsWith('+') || str.startsWith('-') || str.startsWith('@')) {
        str = "'" + str; // Anti-CSV Formula Injection
      }
      return `"${str}"`;
    };

    const dealsMap = new Map(this.deals().map((d) => [d.deal_id, d]));

    const rows = payments.map((p) => {
      const deal = dealsMap.get(p.deal_id);
      return [
        escapeCsv(p.payment_date),
        escapeCsv(p.deal_id),
        escapeCsv(p.buyer_name || deal?.buyer_name || ''),
        escapeCsv(p.vehicle_desc || deal?.vehicle_desc || ''),
        escapeCsv(deal?.vin || ''),
        escapeCsv(p.amount.toFixed(2)),
        escapeCsv(p.payment_method),
        escapeCsv(p.reference || ''),
        escapeCsv(p.payer_name || ''),
        escapeCsv(`REC-${String(p.payment_id).padStart(6, '0')}`),
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.map((h) => `"${h}"`).join(','), ...rows].join('\r\n');
    const targetMonth = this.selectedReportMonth() || DealStoreService.getCurrentYearMonth();
    const defaultName = `BHPH_Cobros_${targetMonth}.csv`;
    const bytes = new TextEncoder().encode(csvContent);

    this.tauri.saveFileDialog(defaultName, 'Archivo CSV (*.csv)', 'csv', bytes).then((savedPath) => {
      if (savedPath) {
        this.toast.success(
          this.i18n.currentLang() === 'es'
            ? `Archivo guardado exitosamente en: ${savedPath}`
            : `File saved successfully at: ${savedPath}`
        );
      }
    });
  }

  /**
   * Copia el mensaje oficial de intimación por seguro cancelado (24 horas)
   */
  public copyInsuranceCanceledMessage(deal: EnrichedDeal): void {
    const msg = this.i18n.generateInsuranceCanceledMessage(deal);
    this.whatsApp.copyMessage(msg, `ins_${deal.deal_id}`);
  }

  /**
   * Abre WhatsApp con el mensaje oficial de intimación de seguro cancelado (24 horas)
   */
  public openInsuranceCanceledWhatsApp(deal: EnrichedDeal): void {
    this.whatsApp.sendInsuranceCanceledNotice(deal);
  }

  /**
   * Guarda o actualiza los datos de la póliza de seguro de una cuenta
   */
  public async saveInsuranceData(
    dealId: string,
    company: string,
    policyNo: string,
    dueDate: string,
    status: string
  ): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.updateDealInsurance({
        dealId,
        insuranceCompany: company.trim() || null,
        insurancePolicyNo: policyNo.trim() || null,
        insuranceDueDate: dueDate.trim() || null,
        insuranceStatus: status || 'Active',
      });
      await this.refreshData();
      const current = this.selectedDeal();
      if (current?.deal_id === dealId) {
        const updated = this.deals().find((d) => d.deal_id === dealId);
        if (updated) {
          await this.selectDeal(updated);
        }
      }
      this.activeInsuranceDeal.set(null);
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Póliza de seguro actualizada correctamente.'
          : 'Insurance policy updated successfully.'
      );
    } catch (err) {
      console.error('Error al actualizar seguro:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? 'Error al actualizar los datos del seguro.'
          : 'Failed to update insurance details.'
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Genera y descarga el Reporte Financiero Mensual en PDF vectorial basado en datos reales
   */
  public async downloadMonthlyFinancialReportPdf(): Promise<void> {
    const report = this.activeMonthlyReport();
    const history = this.monthlyRevenueHistory();
    const month = this.selectedReportMonth() || DealStoreService.getCurrentYearMonth();
    await this.pdf.generateMonthlyFinancialReport(report, history, month, this.i18n.currentLang());
  }

  /**
   * Genera y descarga el Estado de Cuenta del cliente en PDF vectorial
   */
  public async downloadDealStatementPdf(deal: EnrichedDeal): Promise<void> {
    try {
      const [payments, schedule] = await Promise.all([
        this.tauri.getPaymentsByDeal(deal.deal_id),
        this.tauri.getPupSchedule(deal.deal_id),
      ]);
      await this.pdf.generateDealStatement(deal, payments, schedule, this.i18n.currentLang());
    } catch (err) {
      console.error('Error generando estado de cuenta PDF:', err);
      await this.pdf.generateDealStatement(deal, [], [], this.i18n.currentLang());
    }
  }

  /**
   * Genera y descarga el Recibo Oficial de Pago en PDF vectorial
   */
  public async downloadOfficialReceiptPdf(receipt: OfficialReceipt): Promise<void> {
    await this.pdf.generateOfficialReceiptPdf(receipt);
  }

  // =========================================================================
  // MÓDULO DE CESIÓN DE CARTERA EN LOTE (BULK PLACEMENT & BUY-BACK)
  // =========================================================================

  /**
   * Carga desde la base de datos la lista consolidada de paquetes de Bulk y sus cuentas.
   */
  public async loadBulkPackages(): Promise<void> {
    try {
      const pkgs = await this.tauri.getBulkPackages();
      this.bulkPackages.set(pkgs);
    } catch (err) {
      console.error('Error al cargar paquetes de Bulk:', err);
    }
  }

  /**
   * Abre el modal para ceder un contrato Deal a un paquete Bulk.
   */
  public openAssignBulkModal(deal: EnrichedDeal): void {
    this.activeAssignBulkDeal.set(deal);
  }

  /**
   * Cierra el modal de asignación de Bulk.
   */
  public closeAssignBulkModal(): void {
    this.activeAssignBulkDeal.set(null);
  }

  /**
   * Crea un nuevo paquete de cesión de cartera en lote.
   */
  public async createBulkPackage(
    name: string,
    agencyName: string,
    notes?: string
  ): Promise<BulkPackage | null> {
    this.isLoading.set(true);
    try {
      const created = await this.tauri.createBulkPackage({
        name,
        agency_name: agencyName,
        notes,
      });
      await this.loadBulkPackages();
      this.toast.success(`Paquete de cesión "${name}" creado exitosamente.`);
      return created;
    } catch (err) {
      console.error('Error creando paquete de Bulk:', err);
      this.toast.error(`Error al crear paquete: ${err}`);
      return null;
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Asigna un contrato a un paquete Bulk con el monto o porcentaje pactado.
   */
  public async assignDealToBulk(
    packageId: number,
    dealId: string,
    agreedAmount: number,
    agreedPercentage: number,
    notes?: string
  ): Promise<boolean> {
    this.isLoading.set(true);
    try {
      await this.tauri.assignDealToBulk({
        package_id: packageId,
        deal_id: dealId,
        agreed_amount: agreedAmount,
        agreed_percentage: agreedPercentage,
        notes,
      });
      await this.refreshData();
      if (this.selectedDeal()?.deal_id === dealId) {
        const updated = this.deals().find((d) => d.deal_id === dealId);
        if (updated) this.selectedDeal.set(updated);
      }
      this.toast.success(
        `Cuenta #${dealId} asignada al paquete de Bulk. Importe pactado: $${agreedAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`
      );
      return true;
    } catch (err) {
      console.error('Error asignando contrato a Bulk:', err);
      this.toast.error(`Error al asignar a Bulk: ${err}`);
      return false;
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Revierte la cesión de una cuenta (Buy-Back), devolviendo el dinero a la agencia externa.
   */
  public async revertBulkDeal(
    dealId: string,
    notes?: string
  ): Promise<RevertBulkDealResult | null> {
    this.isLoading.set(true);
    try {
      const res = await this.tauri.revertBulkDeal(dealId, notes);
      await this.refreshData();
      if (this.selectedDeal()?.deal_id === dealId) {
        const updated = this.deals().find((d) => d.deal_id === dealId);
        if (updated) this.selectedDeal.set(updated);
      }
      this.toast.warning(
        `Cuenta #${dealId} revertida (Buy-Back). Se debe reintegrar $${res.refund_amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a la agencia.`,
        'Buy-Back Asentado'
      );
      return res;
    } catch (err) {
      console.error('Error revirtiendo cuenta de Bulk:', err);
      this.toast.error(`Error al revertir de Bulk: ${err}`);
      return null;
    } finally {
      this.isLoading.set(false);
    }
  }
}
