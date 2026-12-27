import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DealStoreService } from '../../core/services/deal-store.service';
import { I18nService } from '../../core/services/i18n.service';
import { MatTabsModule } from '@angular/material/tabs';
import { DealDiscrepancy, EnrichedDeal, MissingDealDiscrepancy } from '../../core/models';
import { AppCurrencyPipe, AppDatePipe } from '../../core/pipes';
import { DealDetailComponent } from './deal-detail/deal-detail.component';
import { BulkDealsComponent } from './components/bulk-deals/bulk-deals.component';
import { GlassButtonComponent, ReportModalComponent } from '../../components';

export type DealsTab = 'active' | 'repo' | 'audit' | 'bulk' | 'paidoff';

/**
 * Vista de Gestión de Cuentas y Contratos BHPH (Deals).
 * Organizada con mat-tabs de Angular Material:
 * 1. Cuentas Activas: Cobro y mora del día a día (Active, Delinquent).
 * 2. Recupero Vehicular (Repo): Unidades en búsqueda o patio (InRepo, Repossessed).
 * 3. Auditoría & Conciliación: Contratos excluidos en cortes de DealerCenter y conciliación de saldos.
 * 4. Cartera Cedida (Bulk): Cuentas cedidas en lote a agencias de cobro con recurso (Buy-Back).
 * 5. Historial Liquidadas (Paid Off): Contratos saldados al 100%.
 */
@Component({
  selector: 'app-deals',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTabsModule,
    AppCurrencyPipe,
    AppDatePipe,
    DealDetailComponent,
    BulkDealsComponent,
    GlassButtonComponent,
    ReportModalComponent,
  ],
  templateUrl: './deals.component.html',
  styleUrls: ['./deals.component.css'],
})

export class DealsComponent {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);

  public activeTab = signal<DealsTab>('active');
  public repoSubFilter = signal<'ALL' | 'InRepo' | 'Repossessed' | 'ChargedOff'>('ALL');
  public inactiveSubFilter = signal<'ALL' | 'PaidOff' | 'Cancelled'>('ALL');

  // --- Selección individual y múltiple para reportes y exportación ---
  public selectedDealIds = signal<Set<string>>(new Set());
  public isReportModalOpen = signal<boolean>(false);
  public reportTargetTab = signal<DealsTab>('active');

  public selectedDealsList = computed<EnrichedDeal[]>(() => {
    const ids = this.selectedDealIds();
    return this.store.deals().filter((d) => ids.has(d.deal_id));
  });

  public selectedCount = computed(() => this.selectedDealIds().size);

  public isAllActiveSelected = computed(() => {
    const list = this.filteredActiveDeals();
    return list.length > 0 && list.every((d) => this.selectedDealIds().has(d.deal_id));
  });

  public isAllRepoSelected = computed(() => {
    const list = this.filteredRepoDeals();
    return list.length > 0 && list.every((d) => this.selectedDealIds().has(d.deal_id));
  });

  public isAllPaidOffSelected = computed(() => {
    const list = this.filteredPaidOffDeals();
    return list.length > 0 && list.every((d) => this.selectedDealIds().has(d.deal_id));
  });


  public selectedTabIndex = computed<number>(() => {
    switch (this.activeTab()) {
      case 'active': return 0;
      case 'repo': return 1;
      case 'audit': return 2;
      case 'bulk': return 3;
      case 'paidoff': return 4;
      default: return 0;
    }
  });

  public onTabChange(index: number): void {
    const tabs: DealsTab[] = ['active', 'repo', 'audit', 'bulk', 'paidoff'];
    this.setTab(tabs[index] || 'active');
  }

  // --- Contadores reactivos para badges de navegación ---
  public activeDealsCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'Active' || d.status === 'Delinquent').length
  );

  public repoDealsCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'InRepo' || d.status === 'Repossessed' || d.status === 'ChargedOff').length
  );

  public inRepoCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'InRepo').length
  );

  public repossessedCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'Repossessed').length
  );

  public chargedOffCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'ChargedOff').length
  );

  public auditMissingCount = computed(() => this.store.dcMissingDeals().length);
  public auditDiscrepanciesCount = computed(() => this.store.dcDiscrepancies().length);
  public auditTotalCount = computed(() => this.auditMissingCount() + this.auditDiscrepanciesCount());

  public paidOffDealsCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'PaidOff' || d.status === 'Cancelled').length
  );

  public paidOffCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'PaidOff').length
  );

  public cancelledCount = computed(() =>
    this.store.deals().filter((d) => d.status === 'Cancelled').length
  );

  /** Cuentas asignadas a paquetes de cesión en lote (Bulk) */
  public filteredBulkDeals = computed(() => {
    const term = this.store.searchTerm().toLowerCase().trim();
    return this.store.deals().filter((d) => {
      if (d.status !== 'Bulk') return false;
      return (
        !term ||
        d.buyer_name.toLowerCase().includes(term) ||
        d.deal_id.includes(term) ||
        (d.vin && d.vin.toLowerCase().includes(term)) ||
        d.vehicle_desc.toLowerCase().includes(term)
      );
    });
  });

  // --- Listas filtradas por pestaña y término de búsqueda ---

  /** Cuentas activas en gestión de cobro */
  public filteredActiveDeals = computed(() => {
    const term = this.store.searchTerm().toLowerCase().trim();
    const statusFilter = this.store.filterStatus();

    return this.store.deals().filter((d) => {
      if (d.status !== 'Active' && d.status !== 'Delinquent') {
        return false;
      }

      const matchesSearch =
        !term ||
        d.buyer_name.toLowerCase().includes(term) ||
        d.deal_id.includes(term) ||
        (d.vin && d.vin.toLowerCase().includes(term)) ||
        d.vehicle_desc.toLowerCase().includes(term);

      let matchesStatus = true;
      if (statusFilter === 'ALL') {
        matchesStatus = true;
      } else if (statusFilter === 'TIER_A') {
        matchesStatus = d.reputation_tier === 'TierA';
      } else if (statusFilter === 'TIER_B') {
        matchesStatus = d.reputation_tier === 'TierB';
      } else if (statusFilter === 'TIER_C') {
        matchesStatus = d.reputation_tier === 'TierC';
      } else if (statusFilter === 'Active' || statusFilter === 'Delinquent') {
        matchesStatus = d.status === statusFilter;
      }

      return matchesSearch && matchesStatus;
    });
  });

  /** Cuentas en etapa de reposición vehicular (Repo) y castigo terminal */
  public filteredRepoDeals = computed(() => {
    const term = this.store.searchTerm().toLowerCase().trim();
    const sub = this.repoSubFilter();

    return this.store.deals().filter((d) => {
      if (d.status !== 'InRepo' && d.status !== 'Repossessed' && d.status !== 'ChargedOff') {
        return false;
      }

      if (sub === 'InRepo' && d.status !== 'InRepo') return false;
      if (sub === 'Repossessed' && d.status !== 'Repossessed') return false;
      if (sub === 'ChargedOff' && d.status !== 'ChargedOff') return false;

      return (
        !term ||
        d.buyer_name.toLowerCase().includes(term) ||
        d.deal_id.includes(term) ||
        (d.vin && d.vin.toLowerCase().includes(term)) ||
        d.vehicle_desc.toLowerCase().includes(term)
      );
    });
  });

  /** Contratos liquidados o cancelados (Inactivas) */
  public filteredPaidOffDeals = computed(() => {
    const term = this.store.searchTerm().toLowerCase().trim();
    const sub = this.inactiveSubFilter();

    return this.store.deals().filter((d) => {
      if (d.status !== 'PaidOff' && d.status !== 'Cancelled') return false;

      if (sub === 'PaidOff' && d.status !== 'PaidOff') return false;
      if (sub === 'Cancelled' && d.status !== 'Cancelled') return false;

      return (
        !term ||
        d.buyer_name.toLowerCase().includes(term) ||
        d.deal_id.includes(term) ||
        (d.vin && d.vin.toLowerCase().includes(term)) ||
        d.vehicle_desc.toLowerCase().includes(term)
      );
    });
  });

  // --- Navegación ---
  public setTab(tab: DealsTab): void {
    this.activeTab.set(tab);
  }

  public onSelectDeal(deal: EnrichedDeal): void {
    this.store.selectDeal(deal);
  }

  public onBackToList(): void {
    this.store.selectedDeal.set(null);
  }

  // --- Ingesta de Datos ---
  public onDealerCenterUpload(event: Event): void {
    this.store.handleDealerCenterUpload(event);
  }

  public onInsuranceExcelUpload(event: Event): void {
    this.store.handleInsuranceExcelUpload(event);
  }

  public onOpenManualPayment(dealId?: string): void {
    this.store.openManualPayModal(dealId || '');
  }

  public onOpenContractModal(deal: EnrichedDeal): void {
    this.store.openContractModal(deal);
  }

  public onCopyCustomerMessage(deal: EnrichedDeal): void {
    this.store.copyCustomerMessage(deal);
  }

  public onOpenReceipt(paymentId?: number): void {
    this.store.openReceipt(paymentId);
  }

  // --- Acciones de Ciclo de Vida: Embargo / Repo ---

  /** Inicia orden de embargo vehicular trasladando el deal a la pestaña de Repo */
  public async onStartRepo(deal: EnrichedDeal): Promise<void> {
    const note = prompt(
      `Iniciar orden de embargo vehicular para #${deal.deal_id} (${deal.buyer_name}).\nIngresá el motivo o detalle de grúa/localizador:`,
      `Mora acumulada de ${deal.days_past_due}d sin respuesta`
    );
    if (note !== null) {
      await this.store.startRepossession(deal.deal_id, note || undefined);
    }
  }

  /** Aborta el embargo y restituye la cuenta a cartera activa por acuerdo de pago */
  public async onAbortRepo(deal: EnrichedDeal): Promise<void> {
    const note = prompt(
      `Restaurar #${deal.deal_id} (${deal.buyer_name}) a Cartera Activa.\nIngresá el detalle del acuerdo alcanzado:`,
      'Acuerdo de pago alcanzado / cuota regularizada'
    );
    if (note !== null) {
      await this.store.abortRepossession(deal.deal_id, note || undefined);
    }
  }

  /** Asienta la reposición física efectiva del auto en el depósito */
  public async onConfirmRepo(deal: EnrichedDeal): Promise<void> {
    const note = prompt(
      `Confirmar que el vehículo de #${deal.deal_id} (${deal.buyer_name}) ingresó al lote/depósito:\nIngresá observaciones de recepción (lote, llaves, inventario):`,
      'Unidad ingresada al depósito / llaves retenidas'
    );
    if (note !== null) {
      await this.store.confirmUnitRepossessed(deal.deal_id, note || undefined);
    }
  }

  /** Liquidación total de cuenta (Pay-Off) */
  public async onMarkPaidOff(deal: EnrichedDeal): Promise<void> {
    const d = this.i18n.t().dialogs;
    const confirmPayoff = confirm(d.confirmPayoff(deal.buyer_name, deal.deal_id));
    if (!confirmPayoff) return;
    const note = prompt(d.payoffPrompt, d.payoffPromptDefault);
    await this.store.markDealPaidOff(deal.deal_id, note || undefined);
  }

  /** Castigo contable / pérdida de la cuenta (Charge-Off) */
  public async onMarkChargedOff(deal: EnrichedDeal): Promise<void> {
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Confirmás el CASTIGO CONTABLE (Charge-Off) para ${deal.buyer_name} (Cuenta #${deal.deal_id})?\n\n• La cuenta pasará a la pestaña de Recupero Vehicular (Repo - Estado Final de embargo).`
      : `Confirm CHARGE-OFF for ${deal.buyer_name} (Deal #${deal.deal_id})?\n\n• Account will be moved to Vehicle Repossession (Repo - Final recovery stage).`;

    if (!confirm(msg)) return;
    const note = prompt(
      isEs ? 'Detalle u observaciones del Charge-Off (opcional):' : 'Charge-Off notes (optional):',
      isEs ? 'Incobrabilidad confirmada / Castigo de cartera (Charge-Off)' : 'Confirmed uncollectible / Charged-Off'
    );
    if (note === null) return;
    await this.store.markDealChargedOff(deal.deal_id, note || undefined);
  }

  /** Anulación o cancelación del contrato (Cancelled) */
  public async onMarkCancelled(deal: EnrichedDeal): Promise<void> {
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Confirmás la ANULACIÓN / CANCELACIÓN del contrato #${deal.deal_id} (${deal.buyer_name})?\n\n• Se anularán cuotas y deuda pendiente pasando a Inactivas.`
      : `Confirm CANCELLATION for Deal #${deal.deal_id} (${deal.buyer_name})?\n\n• Due debt and installments will be voided and moved to Inactive.`;

    if (!confirm(msg)) return;
    const note = prompt(
      isEs ? 'Motivo de la cancelación:' : 'Cancellation reason:',
      isEs ? 'Contrato anulado / rescisión de operación' : 'Deal cancelled / contract voided'
    );
    if (note === null) return;
    await this.store.markDealCancelled(deal.deal_id, note || undefined);
  }

  /** Reversión de Pay-Off / Reactivación de cuenta inactiva */
  public async onReactivateDeal(deal: EnrichedDeal, event?: Event): Promise<void> {
    if (event) {
      event.stopPropagation();
    }
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Estás seguro de reactivar el contrato #${deal.deal_id} (${deal.buyer_name})?\n\nLa cuenta volverá al estado Activo/En Mora y quedará disponible para seguir cobrándose y conciliando pagos.`
      : `Are you sure you want to reactivate deal #${deal.deal_id} (${deal.buyer_name})?\n\nAccount will return to Active/Delinquent status and will be available for collections and reconciliation.`;

    if (!confirm(msg)) return;
    const note = prompt(
      isEs ? 'Motivo de la reactivación (opcional):' : 'Reactivation note (optional):',
      isEs ? 'Reactivación de contrato / Reversión de estado inactivo.' : 'Deal reactivation / Reverted inactive status.'
    );
    await this.store.reactivateDeal(deal.deal_id, note || undefined);
  }

  // --- Acciones de Auditoría & Huérfanas ---

  public async onCalibrateDiscrepancy(item: DealDiscrepancy): Promise<void> {
    await this.store.applyDcDiscrepancyCalibration(item);
  }

  public onDismissDiscrepancy(item: DealDiscrepancy): void {
    this.store.dismissDcDiscrepancy(item);
  }

  public async onMarkMissingPaidOff(item: MissingDealDiscrepancy): Promise<void> {
    await this.store.markMissingDealPaidOff(item);
  }

  public async onMarkMissingRepo(item: MissingDealDiscrepancy): Promise<void> {
    await this.store.markMissingDealRepossessed(item);
  }

  public onDismissMissing(item: MissingDealDiscrepancy): void {
    this.store.dismissMissingDeal(item);
  }

  /** Modificación rápida de frecuencia de cobro (cadencia) directamente desde la lista o auditoría */
  public async onChangeCadence(dealId: string, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    if (!select || !select.value) return;
    const newCadence = select.value;
    await this.store.updateDealCadence(dealId, newCadence);
    this.store.dcDiscrepancies.update((list) =>
      list.map((d) => (d.deal_id === dealId ? { ...d, payment_frequency: newCadence } : d))
    );
  }

  // --- Operaciones de Selección y Generación de Reportes ---

  /** Alterna la selección individual de una cuenta */
  public toggleSelectDeal(dealId: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.selectedDealIds.update((set) => {
      const next = new Set(set);
      if (next.has(dealId)) {
        next.delete(dealId);
      } else {
        next.add(dealId);
      }
      return next;
    });
  }

  /** Alterna la selección de todas las cuentas visibles en la pestaña activa */
  public toggleSelectAll(tab: DealsTab): void {
    let list: EnrichedDeal[] = [];
    switch (tab) {
      case 'active':
        list = this.filteredActiveDeals();
        break;
      case 'repo':
        list = this.filteredRepoDeals();
        break;
      case 'paidoff':
        list = this.filteredPaidOffDeals();
        break;
      default:
        list = this.filteredActiveDeals();
    }

    const allSelected = list.length > 0 && list.every((d) => this.selectedDealIds().has(d.deal_id));

    this.selectedDealIds.update((set) => {
      const next = new Set(set);
      if (allSelected) {
        // Deseleccionar todas las de la pestaña
        list.forEach((d) => next.delete(d.deal_id));
      } else {
        // Seleccionar todas las de la pestaña
        list.forEach((d) => next.add(d.deal_id));
      }
      return next;
    });
  }

  /** Limpia todas las selecciones */
  public clearSelection(): void {
    this.selectedDealIds.set(new Set());
  }

  /** Abre el modal de configuración de reportes para la pestaña indicada */
  public openReportModal(tab: DealsTab): void {
    this.reportTargetTab.set(tab);
    this.isReportModalOpen.set(true);
  }

  /** Cierra el modal de reportes */
  public closeReportModal(): void {
    this.isReportModalOpen.set(false);
  }
}

