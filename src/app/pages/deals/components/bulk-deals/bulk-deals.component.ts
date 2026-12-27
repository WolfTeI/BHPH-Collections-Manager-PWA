import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DealStoreService } from '../../../../core/services/deal-store.service';
import { I18nService } from '../../../../core/services/i18n.service';
import { BulkDealAssignment, BulkPackageSummary, EnrichedDeal } from '../../../../core/models';
import { AppCurrencyPipe, AppDatePipe } from '../../../../core/pipes';
import { GlassButtonComponent } from '../../../../components';

/**
 * Componente modular para la gestión de Cesión de Cartera en Lote (Bulk Placement).
 * Visualiza paquetes creados, autos cedidos a agencias de cobro externas,
 * métricas de flujo financiero anticipado y gestión de reversiones (Buy-Back).
 */
@Component({
  selector: 'app-bulk-deals',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppCurrencyPipe,
    AppDatePipe,
    GlassButtonComponent,
  ],
  templateUrl: './bulk-deals.component.html',
  styleUrls: ['./bulk-deals.component.css'],
})
export class BulkDealsComponent {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);

  // Control de paquetes colapsados (por defecto los paquetes inician expandidos)
  public collapsedPackageIds = signal<Set<number>>(new Set());

  // Modal para crear nuevo paquete
  public showCreatePackageModal = signal<boolean>(false);
  public newPackageName = signal<string>('');
  public newAgencyName = signal<string>('');
  public newPackageNotes = signal<string>('');

  // Modal de reversión (Buy-Back)
  public dealToRevert = signal<BulkDealAssignment | null>(null);
  public revertReason = signal<string>('Mora superior a 10 días. Solicitud de Buy-Back de la agencia.');
  public isReverting = signal<boolean>(false);

  // --- Métricas consolidadas de Bulk ---
  public totalActiveBulkDeals = computed(() => {
    return this.store.bulkPackages().reduce((acc, p) => acc + (p.active_deals || 0), 0);
  });

  public totalCollectedFromAgencies = computed(() => {
    return this.store.bulkPackages().reduce((acc, p) => {
      // Suma de los deals activos en bulk
      const activeDeals = p.deals.filter((d) => d.status === 'Active');
      return acc + activeDeals.reduce((sum, d) => sum + d.agreed_amount, 0);
    }, 0);
  });

  public totalCededDebt = computed(() => {
    return this.store.bulkPackages().reduce((acc, p) => acc + (p.total_debt || 0), 0);
  });

  public totalRevertedCount = computed(() => {
    return this.store.bulkPackages().reduce((acc, p) => acc + (p.reverted_deals || 0), 0);
  });

  public totalRefundedToAgencies = computed(() => {
    return this.store.bulkPackages().reduce((acc, p) => acc + (p.total_refunded_amount || 0), 0);
  });

  public toggleExpand(packageId: number): void {
    const next = new Set(this.collapsedPackageIds());
    if (next.has(packageId)) {
      next.delete(packageId); // Se expande
    } else {
      next.add(packageId); // Se colapsa
    }
    this.collapsedPackageIds.set(next);
  }

  public isExpanded(packageId: number): boolean {
    return !this.collapsedPackageIds().has(packageId);
  }

  // --- Filtro de cuentas dentro de cada paquete (por defecto: solo cuentas en agencia) ---
  public packageFilters = signal<Record<number, 'Active' | 'Reverted' | 'All'>>({});

  public getPackageFilter(pkgId: number): 'Active' | 'Reverted' | 'All' {
    return this.packageFilters()[pkgId] || 'Active';
  }

  public setPackageFilter(pkgId: number, filter: 'Active' | 'Reverted' | 'All'): void {
    const next = { ...this.packageFilters() };
    next[pkgId] = filter;
    this.packageFilters.set(next);
  }

  public getFilteredDeals(pkg: BulkPackageSummary): BulkDealAssignment[] {
    const filter = this.getPackageFilter(pkg.id);
    if (filter === 'Active') {
      return pkg.deals.filter((d) => d.status === 'Active');
    }
    if (filter === 'Reverted') {
      return pkg.deals.filter((d) => d.status === 'Reverted');
    }
    return pkg.deals;
  }

  public openCreatePackageModal(): void {
    this.newPackageName.set('');
    this.newAgencyName.set('');
    this.newPackageNotes.set('');
    this.showCreatePackageModal.set(true);
  }

  public closeCreatePackageModal(): void {
    this.showCreatePackageModal.set(false);
  }

  public async submitCreatePackage(): Promise<void> {
    const name = this.newPackageName().trim();
    const agency = this.newAgencyName().trim();
    if (!name || !agency) return;

    await this.store.createBulkPackage(name, agency, this.newPackageNotes().trim() || undefined);
    this.closeCreatePackageModal();
  }

  public onSelectDeal(dealId: string): void {
    const enriched = this.store.deals().find((d) => d.deal_id === dealId);
    if (enriched) {
      this.store.selectedDeal.set(enriched);
    }
  }

  public promptRevertDeal(assignment: BulkDealAssignment): void {
    this.dealToRevert.set(assignment);
    this.revertReason.set('Mora superior a 10 días. Solicitud de Buy-Back de la agencia.');
  }

  public cancelRevert(): void {
    this.dealToRevert.set(null);
  }

  public async confirmRevert(): Promise<void> {
    const item = this.dealToRevert();
    if (!item || this.isReverting()) return;

    this.isReverting.set(true);
    try {
      await this.store.revertBulkDeal(item.deal_id, this.revertReason().trim() || undefined);
      this.dealToRevert.set(null);
    } finally {
      this.isReverting.set(false);
    }
  }
}
