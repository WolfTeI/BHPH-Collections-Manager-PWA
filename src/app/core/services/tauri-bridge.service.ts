import { Injectable } from '@angular/core';
import {
  BankTransaction,
  DashboardMetrics,
  Deal,
  EnrichedDeal,
  OfficialReceipt,
  PayerAlias,
  Payment,
  PaymentArrangement,
  PupContract,
  PupInstallment,
  SplitPaymentItem,
  MonthlyRevenueDto,
  MonthlyFinancialReportDto,
  ImportDealsResult,
  InsuranceImportResult,
  DealDiscrepancy,
} from '../models';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

@Injectable({
  providedIn: 'root',
})
export class TauriBridgeService {
  private isTauriApp(): boolean {
    return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  private async callCommand<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
    if (this.isTauriApp()) {
      try {
        throw new Error('PWA Web: comando redirigido a HttpClient Cloud v2.0: ' + cmd);
      } catch (err) {
        console.error(`Error invoking Tauri command [${cmd}]:`, err);
        throw err;
      }
    } else {
      console.warn(`[TauriBridge] Not in Tauri environment. Emulating command: ${cmd}`);
      throw new Error(`Tauri environment not detected for command: ${cmd}`);
    }
  }

  // Comandos de Deals y Dashboard
  public async getDashboardMetrics(): Promise<DashboardMetrics> {
    return this.callCommand<DashboardMetrics>('get_dashboard_metrics');
  }

  public async getAllDeals(): Promise<EnrichedDeal[]> {
    return this.callCommand<EnrichedDeal[]>('get_all_deals');
  }

  public async getDealById(dealId: string): Promise<Deal | null> {
    return this.callCommand<Deal | null>('get_deal_by_id', { dealId });
  }

  public async saveDeal(deal: Deal): Promise<void> {
    return this.callCommand<void>('save_deal', { deal });
  }

  public async importDealerCenterDeals(deals: Deal[]): Promise<ImportDealsResult> {
    return this.callCommand<ImportDealsResult>('import_dealer_center_deals', { deals });
  }

  public async importDealerCenterPdf(fileBytes: Uint8Array | number[]): Promise<ImportDealsResult> {
    const bytesArray = Array.from(fileBytes);
    return this.callCommand<ImportDealsResult>('import_dealer_center_pdf', { fileBytes: bytesArray });
  }

  public async importDealerCenterText(content: string): Promise<ImportDealsResult> {
    return this.callCommand<ImportDealsResult>('import_dealer_center_text', { content });
  }

  public async auditDealDiscrepancies(discrepancies: DealDiscrepancy[]): Promise<DealDiscrepancy[]> {
    return this.callCommand<DealDiscrepancy[]>('audit_deal_discrepancies', { discrepancies });
  }

  public async getPupSchedule(dealId: string): Promise<PupInstallment[]> {
    return this.callCommand<PupInstallment[]>('get_pup_schedule', { dealId });
  }

  public async savePupContract(contract: PupContract): Promise<void> {
    return this.callCommand<void>('save_pup_contract', { contract });
  }

  public async saveArrangement(arrangement: PaymentArrangement): Promise<void> {
    return this.callCommand<void>('save_arrangement', { arrangement });
  }

  public async updateDealInsurance(payload: {
    dealId: string;
    insuranceCompany?: string | null;
    insurancePolicyNo?: string | null;
    insuranceDueDate?: string | null;
    insuranceStatus?: string | null;
  }): Promise<void> {
    return this.callCommand<void>('update_deal_insurance', payload);
  }

  public async importInsuranceExcel(fileBytes: Uint8Array | number[]): Promise<InsuranceImportResult> {
    const bytesArray = Array.from(fileBytes);
    return this.callCommand<InsuranceImportResult>('import_insurance_excel', { fileBytes: bytesArray });
  }

  // Comandos de Conciliación Chase
  public async importChaseCsv(csvContent: string): Promise<BankTransaction[]> {
    return this.callCommand<BankTransaction[]>('import_chase_csv', { csvContent });
  }

  public async importChasePdf(fileBytes: Uint8Array | number[]): Promise<BankTransaction[]> {
    const bytesArray = Array.from(fileBytes);
    return this.callCommand<BankTransaction[]>('import_chase_pdf', { fileBytes: bytesArray });
  }

  public async importChaseFilePath(filePath: string): Promise<BankTransaction[]> {
    return this.callCommand<BankTransaction[]>('import_chase_file_path', { filePath });
  }

  public async getBankTransactions(): Promise<BankTransaction[]> {
    return this.callCommand<BankTransaction[]>('get_bank_transactions');
  }

  public async confirmReconciliation(payload: {
    transactionId: number;
    dealId: string;
    customAmount?: number;
    saveAsAlias: boolean;
    aliasName?: string;
  }): Promise<number> {
    return this.callCommand<number>('confirm_reconciliation', {
      payload: {
        transaction_id: payload.transactionId,
        deal_id: payload.dealId,
        custom_amount: payload.customAmount,
        save_as_alias: payload.saveAsAlias,
        alias_name: payload.aliasName,
      },
    });
  }

  public async applySplitPayment(transactionId: number, items: SplitPaymentItem[]): Promise<number[]> {
    return this.callCommand<number[]>('apply_split_payment', {
      payload: {
        transaction_id: transactionId,
        items,
      },
    });
  }

  public async addPayerAlias(alias: PayerAlias): Promise<void> {
    return this.callCommand<void>('add_payer_alias', { alias });
  }

  public async getPayerAliases(): Promise<PayerAlias[]> {
    return this.callCommand<PayerAlias[]>('get_payer_aliases');
  }

  public async revertReconciledPayment(transactionId: number): Promise<void> {
    return this.callCommand<void>('revert_reconciled_payment', { transactionId });
  }

  public async ignoreBankTransaction(transactionId: number): Promise<void> {
    return this.callCommand<void>('ignore_bank_transaction', { transactionId });
  }

  public async unignoreBankTransaction(transactionId: number): Promise<void> {
    return this.callCommand<void>('unignore_bank_transaction', { transactionId });
  }

  public async deleteBankTransaction(transactionId: number): Promise<void> {
    return this.callCommand<void>('delete_bank_transaction', { transactionId });
  }

  // Comandos de Pagos y Recibos
  public async generatePaymentReceipt(paymentId: number): Promise<OfficialReceipt> {
    return this.callCommand<OfficialReceipt>('generate_payment_receipt', { paymentId });
  }

  public async recordManualPayment(payment: Payment): Promise<number> {
    return this.callCommand<number>('record_manual_payment', { payment });
  }

  public async getPaymentsByDeal(dealId: string): Promise<Payment[]> {
    return this.callCommand<Payment[]>('get_payments_by_deal', { dealId });
  }

  public async revertDealPayment(paymentId: number, reason?: string): Promise<void> {
    return this.callCommand<void>('revert_deal_payment', { paymentId, reason });
  }

  // Comandos de Finanzas y Ganancias Mensuales
  public async getMonthlyRevenueHistory(): Promise<MonthlyRevenueDto[]> {
    return this.callCommand<MonthlyRevenueDto[]>('get_monthly_revenue_history');
  }

  public async getMonthlyFinancialReport(month: string): Promise<MonthlyFinancialReportDto> {
    return this.callCommand<MonthlyFinancialReportDto>('get_monthly_financial_report', { month });
  }

  // Comandos de Ciclo de Vida del Contrato (Embargos y Cancelaciones)
  public async startRepossession(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('start_repossession', { dealId, notes });
  }

  public async confirmUnitRepossessed(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('confirm_unit_repossessed', { dealId, notes });
  }

  public async abortRepossession(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('abort_repossession', { dealId, notes });
  }

  public async markDealRepossessed(dealId: string, notes?: string): Promise<void> {
    return this.confirmUnitRepossessed(dealId, notes);
  }

  public async markDealPaidOff(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('mark_deal_paid_off', { dealId, notes });
  }

  public async markDealChargedOff(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('mark_deal_charged_off', { dealId, notes });
  }

  public async markDealCancelled(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('mark_deal_cancelled', { dealId, notes });
  }

  public async reactivateDeal(dealId: string, notes?: string): Promise<void> {
    return this.callCommand<void>('reactivate_deal', { dealId, notes });
  }

  // Comandos de Avisos y Comprobantes de Pago Previos
  public async createPaymentNotice(notice: import('../models').PaymentNotice): Promise<number> {
    return this.callCommand<number>('create_payment_notice', { notice });
  }

  public async getPaymentNotices(): Promise<import('../models').PaymentNotice[]> {
    return this.callCommand<import('../models').PaymentNotice[]>('get_payment_notices');
  }

  public async dismissPaymentNotice(noticeId: number): Promise<void> {
    return this.callCommand<void>('dismiss_payment_notice', { noticeId });
  }

  // Comandos de Seguridad y Respaldo de Base de Datos
  public async createDatabaseBackup(destinationPath?: string): Promise<string> {
    return this.callCommand<string>('create_database_backup', { destinationPath });
  }

  public async restoreDatabaseBackup(backupPath: string): Promise<void> {
    return this.callCommand<void>('restore_database_backup', { backupPath });
  }

  /**
   * Abre el diálogo nativo "Guardar como..." y exporta un paquete .ZIP completo
   * con la base SQLite consolidada, las imágenes de comprobantes (receipts/) y manifest.json.
   * Retorna null si el usuario cancela el diálogo.
   */
  public async exportFullPackage(): Promise<ExportPackageResult | null> {
    return this.callCommand<ExportPackageResult | null>('export_full_package');
  }

  public async resetDatabase(): Promise<void> {
    return this.callCommand<void>('reset_database');
  }

  // Calibración de Cuentas Históricas
  public async calibrateHistoricalDeal(payload: {
    dealId: string;
    dueAmount: number;
    daysPastDue: number;
    nextDueDate: string;
    note: string;
  }): Promise<void> {
    return this.callCommand<void>('calibrate_historical_deal', payload);
  }

  // Actualización de Cadencia / Frecuencia de Cobro
  public async updateDealCadence(dealId: string, paymentFrequency: string): Promise<void> {
    return this.callCommand<void>('update_deal_cadence', { dealId, paymentFrequency });
  }

  // Capacidades del Sistema Operativo para Mensajería y Correo
  public async checkSystemMessagingCapabilities(): Promise<SystemMessagingCapabilities> {
    try {
      return await this.callCommand<SystemMessagingCapabilities>('check_system_messaging_capabilities');
    } catch {
      return {
        is_whatsapp_installed: false,
        has_default_mail_client: true,
        mail_client_name: null,
      };
    }
  }

  /**
   * Abre directamente la aplicación oficial de WhatsApp para Windows mediante el backend nativo.
   * No abre navegadores web bajo ninguna circunstancia.
   */
  public async openWhatsAppNative(phone: string, message: string): Promise<void> {
    if (this.isTauriApp()) {
      await this.callCommand<void>('open_whatsapp_native', { phone, message });
    } else {
      const cleanPhone = phone.replace(/\D/g, '');
      const encoded = encodeURIComponent(message);
      // En entorno de desarrollo web, lanza el protocolo nativo del SO sin abrir páginas web
      window.location.href = `whatsapp://send?phone=${cleanPhone}&text=${encoded}`;
    }
  }

  /**
   * Abre una URL en el navegador predeterminado o aplicación del sistema operativo mediante el backend nativo.
   */
  public async openUrl(url: string): Promise<void> {
    if (this.isTauriApp()) {
      try {
        await this.callCommand<void>('open_external_url', { url });
        return;
      } catch (err) {
        console.warn('[TauriBridge] Fallback a plugin-opener tras error:', err);
        try {
          window.open(url, '_blank');
          return;
        } catch (e) {
          console.error('[TauriBridge] Error abriendo URL con plugin-opener:', e);
        }
      }
    }
    // Fallback estándar web
    window.open(url, '_blank');
  }

  /**
   * Actualiza el enlace de invitación al grupo de WhatsApp de un contrato.
   */
  public async updateDealWhatsAppGroupUrl(dealId: string, whatsappGroupUrl?: string): Promise<void> {
    await this.callCommand<void>('update_deal_whatsapp_group_url', {
      dealId,
      whatsappGroupUrl: whatsappGroupUrl || null,
    });
  }

  /**
   * Abre el cuadro de diálogo nativo de "Guardar como..." de Windows para que el usuario elija la carpeta y guarde el archivo.
   */
  public async saveFileDialog(
    defaultName: string,
    filterName: string,
    filterExtension: string,
    fileBytes: Uint8Array | number[]
  ): Promise<string | null> {
    if (this.isTauriApp()) {
      const bytesArray = Array.from(fileBytes);
      return this.callCommand<string | null>('save_file_dialog', {
        defaultName,
        filterName,
        filterExtension,
        fileBytes: bytesArray,
      });
    } else {
      const blob = new Blob([new Uint8Array(fileBytes)], {
        type: filterExtension === 'pdf' ? 'application/pdf' : 'text/csv',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return defaultName;
    }
  }

  // Comandos de Seguridad, Autenticación y Cifrado
  public async getAuthStatus(): Promise<import('../models').AuthStatusDto> {
    return this.callCommand<import('../models').AuthStatusDto>('get_auth_status');
  }

  public async setupAuth(username: string, password: string): Promise<import('../models').AuthResultDto> {
    return this.callCommand<import('../models').AuthResultDto>('setup_auth', { username, password });
  }

  public async verifyLogin(username: string, password: string): Promise<import('../models').AuthResultDto> {
    return this.callCommand<import('../models').AuthResultDto>('verify_login', { username, password });
  }

  public async changeCredentials(
    currentPassword: string,
    newUsername: string,
    newPassword: string
  ): Promise<import('../models').AuthResultDto> {
    return this.callCommand<import('../models').AuthResultDto>('change_credentials', {
      currentPassword,
      newUsername,
      newPassword,
    });
  }

  public async disableAuth(currentPassword: string): Promise<import('../models').AuthResultDto> {
    return this.callCommand<import('../models').AuthResultDto>('disable_auth', { currentPassword });
  }

  public async syncDatabaseVault(): Promise<boolean> {
    return this.callCommand<boolean>('sync_database_vault');
  }

  // Comandos de Cesión de Cartera en Lote (Bulk)
  public async createBulkPackage(payload: import('../models').CreateBulkPackagePayload): Promise<import('../models').BulkPackage> {
    return this.callCommand<import('../models').BulkPackage>('create_bulk_package', { payload });
  }

  public async getBulkPackages(): Promise<import('../models').BulkPackageSummary[]> {
    return this.callCommand<import('../models').BulkPackageSummary[]>('get_bulk_packages');
  }

  public async assignDealToBulk(payload: import('../models').AssignDealToBulkPayload): Promise<import('../models').BulkDealAssignment> {
    return this.callCommand<import('../models').BulkDealAssignment>('assign_deal_to_bulk', { payload });
  }

  public async revertBulkDeal(dealId: string, notes?: string): Promise<import('../models').RevertBulkDealResult> {
    return this.callCommand<import('../models').RevertBulkDealResult>('revert_bulk_deal', { dealId, notes });
  }

  // Comandos de Configuración de Notices
  public async getNoticeConfig(): Promise<import('../models').NoticeConfig> {
    return this.callCommand<import('../models').NoticeConfig>('get_notice_config');
  }

  public async saveNoticeConfig(config: import('../models').NoticeConfig): Promise<import('../models').NoticeConfig> {
    return this.callCommand<import('../models').NoticeConfig>('save_notice_config', { config });
  }

  public async resetNoticeConfig(): Promise<import('../models').NoticeConfig> {
    return this.callCommand<import('../models').NoticeConfig>('reset_notice_config');
  }
}

export interface SystemMessagingCapabilities {
  is_whatsapp_installed: boolean;
  has_default_mail_client: boolean;
  mail_client_name: string | null;
}

export interface ExportPackageResult {
  saved_path: string;
  receipts_count: number;
  size_bytes: number;
}


