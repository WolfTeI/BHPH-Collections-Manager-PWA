import { Injectable, inject, signal, computed } from '@angular/core';
import { TauriBridgeService } from '../tauri-bridge.service';
import { ToastService } from '../toast.service';
import { I18nService } from '../i18n.service';
import { BankTransaction, SplitPaymentItem, OfficialReceipt } from '../../models';

export type ReconciliationFilter = 'ALL' | 'AutoMatch' | 'ProbableMatch' | 'Unmatched' | 'Applied' | 'Ignored';

/**
 * Store de Dominio para la Conciliación Bancaria y Extractos de Chase.
 * Centraliza la ingesta de extractos CSV, el motor de auto-matching,
 * desgloses (splits), reversión de depósitos y transacciones huérfanas.
 */
@Injectable({
  providedIn: 'root',
})
export class ReconciliationStoreService {
  private readonly tauri = inject(TauriBridgeService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  // Estados reactivos con Signals
  public readonly bankTransactions = signal<BankTransaction[]>([]);
  public readonly reconciliationFilter = signal<ReconciliationFilter>('ALL');
  public readonly reconciliationSearchTerm = signal<string>('');
  public readonly reconciliationChannelFilter = signal<string>('ALL');
  public readonly reconciliationDateFrom = signal<string>('');
  public readonly reconciliationDateTo = signal<string>('');
  public readonly reconciliationMinAmount = signal<number | null>(null);
  public readonly reconciliationMaxAmount = signal<number | null>(null);
  public readonly activeSplitTx = signal<BankTransaction | null>(null);
  public readonly activeReceipt = signal<OfficialReceipt | null>(null);
  public readonly isLoading = signal<boolean>(false);

  // Canales presentes en los movimientos importados
  public readonly availableChannels = computed<string[]>(() => {
    const set = new Set<string>();
    this.bankTransactions().forEach((t) => {
      if (t.channel && t.channel.trim()) {
        set.add(t.channel.trim());
      }
    });
    return Array.from(set).sort();
  });

  // Filtros computados de transacciones bancarias
  public readonly filteredTransactions = computed(() => {
    const filter = this.reconciliationFilter();
    const search = this.reconciliationSearchTerm().trim().toLowerCase();
    const channel = this.reconciliationChannelFilter();
    const dateFrom = this.reconciliationDateFrom().trim();
    const dateTo = this.reconciliationDateTo().trim();
    const minAmt = this.reconciliationMinAmount();
    const maxAmt = this.reconciliationMaxAmount();

    let txs = this.bankTransactions();

    if (filter === 'ALL') {
      txs = txs.filter((t) => t.status !== 'Ignored');
    } else {
      txs = txs.filter((t) => t.status === filter);
    }

    if (channel !== 'ALL') {
      txs = txs.filter((t) => (t.channel || '').toUpperCase() === channel.toUpperCase());
    }

    if (dateFrom) {
      txs = txs.filter((t) => {
        const d = (t.posting_date || '').substring(0, 10);
        return d >= dateFrom;
      });
    }

    if (dateTo) {
      txs = txs.filter((t) => {
        const d = (t.posting_date || '').substring(0, 10);
        return d <= dateTo;
      });
    }

    if (minAmt !== null && !isNaN(minAmt)) {
      txs = txs.filter((t) => (t.amount || 0) >= minAmt);
    }

    if (maxAmt !== null && !isNaN(maxAmt)) {
      txs = txs.filter((t) => (t.amount || 0) <= maxAmt);
    }

    if (search) {
      txs = txs.filter((t) => {
        const desc = (t.raw_description || '').toLowerCase();
        const payer = (t.extracted_payer_name || '').toLowerCase();
        const deal = (t.matched_deal_id || '').toLowerCase();
        const client = (t.matched_buyer_name || '').toLowerCase();
        const amt = String(t.amount || '');
        return (
          desc.includes(search) ||
          payer.includes(search) ||
          deal.includes(search) ||
          client.includes(search) ||
          amt.includes(search)
        );
      });
    }

    return txs;
  });


  public readonly autoMatchCount = computed(
    () => this.bankTransactions().filter((t) => t.status === 'AutoMatch').length
  );
  public readonly probableMatchCount = computed(
    () => this.bankTransactions().filter((t) => t.status === 'ProbableMatch').length
  );
  public readonly unmatchedCount = computed(
    () => this.bankTransactions().filter((t) => t.status === 'Unmatched').length
  );
  public readonly appliedCount = computed(
    () => this.bankTransactions().filter((t) => t.status === 'Applied').length
  );
  public readonly ignoredCount = computed(
    () => this.bankTransactions().filter((t) => t.status === 'Ignored').length
  );

  /**
   * Restablece todos los filtros de búsqueda, fechas, montos y canales a su valor inicial.
   */
  public resetAllFilters(): void {
    this.reconciliationSearchTerm.set('');
    this.reconciliationChannelFilter.set('ALL');
    this.reconciliationDateFrom.set('');
    this.reconciliationDateTo.set('');
    this.reconciliationMinAmount.set(null);
    this.reconciliationMaxAmount.set(null);
  }



  /**
   * Carga las transacciones bancarias desde el backend de SQLite.
   */
  public async loadTransactions(): Promise<BankTransaction[]> {
    try {
      const data = await this.tauri.getBankTransactions();
      const normalized = (data || []).map((t) => ({
        ...t,
        amount: Number(t.amount) || 0,
      }));
      this.bankTransactions.set(normalized);
      return normalized;
    } catch (err) {
      console.error('[ReconciliationStore] Error al cargar transacciones bancarias:', err);
      return [];
    }
  }

  /**
   * Importa un extracto CSV de Chase.
   */
  public async importChaseCsv(csvContent: string, onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      const updatedTxs = await this.tauri.importChaseCsv(csvContent);
      const normalized = (updatedTxs || []).map((t) => ({
        ...t,
        amount: Number(t.amount) || 0,
      }));
      this.bankTransactions.set(normalized);
      this.reconciliationFilter.set('AutoMatch');
      if (onRefreshed) await onRefreshed();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Extracto bancario de Chase importado correctamente.'
          : 'Chase bank statement imported successfully.'
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.chaseCsvError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Importa un extracto PDF de Chase.
   */
  public async importChasePdf(fileBytes: Uint8Array | number[], onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      const updatedTxs = await this.tauri.importChasePdf(fileBytes);
      const normalized = (updatedTxs || []).map((t) => ({
        ...t,
        amount: Number(t.amount) || 0,
      }));
      this.bankTransactions.set(normalized);
      this.reconciliationFilter.set('AutoMatch');
      if (onRefreshed) await onRefreshed();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Extracto bancario PDF de Chase importado correctamente.'
          : 'Chase PDF bank statement imported successfully.'
      );
    } catch (err) {
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? `Error al importar PDF de Chase: ${err}`
          : `Error importing Chase PDF: ${err}`
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Importa un extracto de Chase (CSV o PDF) desde una ruta local arrastrada a la ventana (Drag & Drop nativo de Tauri).
   */
  public async importChaseFilePath(filePath: string, onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      const updatedTxs = await this.tauri.importChaseFilePath(filePath);
      const normalized = (updatedTxs || []).map((t) => ({
        ...t,
        amount: Number(t.amount) || 0,
      }));
      this.bankTransactions.set(normalized);
      this.reconciliationFilter.set('AutoMatch');
      if (onRefreshed) await onRefreshed();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Extracto bancario de Chase importado correctamente.'
          : 'Chase bank statement imported successfully.'
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.chaseCsvError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Concilia una transacción individual contra un Deal.
   */
  public async applySingleReconciliation(
    tx: BankTransaction,
    dealId: string,
    saveAsAlias: boolean = false,
    onRefreshed?: () => Promise<void>
  ): Promise<void> {
    if (!tx.id || !dealId) return;
    this.isLoading.set(true);
    try {
      const paymentId = await this.tauri.confirmReconciliation({
        transactionId: tx.id,
        dealId,
        saveAsAlias,
        aliasName: tx.extracted_payer_name,
      });
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      const receipt = await this.tauri.generatePaymentReceipt(paymentId);
      this.activeReceipt.set(receipt);
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Depósito conciliado y comprobante generado con éxito.'
          : 'Deposit reconciled and receipt generated successfully.'
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.singleReconcileError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Concilia en lote todos los depósitos identificados con AutoMatch.
   */
  public async applyAllAutoMatches(onRefreshed?: () => Promise<void>): Promise<void> {
    const autoMatches = this.bankTransactions().filter(
      (t) => t.status === 'AutoMatch' && t.matched_deal_id && t.id
    );

    if (autoMatches.length === 0) return;

    this.isLoading.set(true);
    try {
      for (const tx of autoMatches) {
        if (tx.id && tx.matched_deal_id) {
          await this.tauri.confirmReconciliation({
            transactionId: tx.id,
            dealId: tx.matched_deal_id,
            saveAsAlias: false,
          });
        }
      }
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Se conciliaron ${autoMatches.length} depósitos automáticamente.`
          : `Reconciled ${autoMatches.length} deposits automatically.`
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.batchReconcileError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  public openSplitModal(tx: BankTransaction): void {
    this.activeSplitTx.set(tx);
  }

  public closeSplitModal(): void {
    this.activeSplitTx.set(null);
  }

  public async handleSplitSubmit(
    payload: { transactionId: number; items: SplitPaymentItem[] },
    onRefreshed?: () => Promise<void>
  ): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.applySplitPayment(payload.transactionId, payload.items);
      this.activeSplitTx.set(null);
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Desglose de depósito (Split) aplicado correctamente.'
          : 'Split deposit applied successfully.'
      );
    } catch (err) {
      this.toast.error(this.i18n.t().dialogs.splitError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  public async revertReconciliation(txId: number, onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.revertReconciledPayment(txId);
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Pago revertido y saldo restaurado correctamente.'
          : 'Payment reverted and balance restored successfully.'
      );
    } catch (err) {
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? `Error al revertir pago: ${err}`
          : `Error reverting payment: ${err}`
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  public async ignoreBankTransaction(txId: number, onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.ignoreBankTransaction(txId);
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      this.toast.info(
        this.i18n.currentLang() === 'es'
          ? 'Transacción archivada como ignorada.'
          : 'Transaction marked as ignored.'
      );
    } catch (err) {
      this.toast.error(`Error: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  public async unignoreBankTransaction(txId: number, onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.unignoreBankTransaction(txId);
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Transacción restaurada a pendiente.'
          : 'Transaction restored to pending.'
      );
    } catch (err) {
      this.toast.error(`Error: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }

  public async deleteBankTransaction(txId: number, onRefreshed?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.deleteBankTransaction(txId);
      if (onRefreshed) await onRefreshed();
      await this.loadTransactions();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Transacción eliminada de la lista.'
          : 'Transaction deleted successfully.'
      );
    } catch (err) {
      this.toast.error(`Error: ${err}`);
    } finally {
      this.isLoading.set(false);
    }
  }
}
