import { Injectable, inject } from '@angular/core';
import {
  MonthlyFinancialReportDto,
  MonthlyRevenueDto,
  EnrichedDeal,
  Payment,
  PupInstallment,
  OfficialReceipt,
} from '../models';
import {
  buildMonthlyFinancialReportPdf,
  buildDealStatementPdf,
  buildDealStatementCsv,
  buildOfficialReceiptPdf,
  buildAccountsReportPdf,
  buildAccountsReportCsv,
  buildReconciliationReportPdf,
  buildReconciliationReportCsv,
  AccountsReportPdfOptions,
  AccountsReportCsvOptions,
  ReconciliationReportPdfOptions,
  ReconciliationReportCsvOptions,
  DealStatementReportOptions,
  GeneratedPdfDocument,
} from './pdf';

import { TauriBridgeService } from './tauri-bridge.service';
import { ToastService } from './toast.service';
import { I18nService } from './i18n.service';


/**
 * Servicio Especializado en Generación de Documentos y Reportes PDF Vectoriales.
 * Diseñado bajo estándares de diseño editorial ejecutivo para Gato's Garage / Ferni's Garage.
 * Actúa como fachada desacoplada delegando la construcción en submódulos especializados.
 */
@Injectable({
  providedIn: 'root',
})
export class PdfGeneratorService {
  private tauri = inject(TauriBridgeService);
  private toast = inject(ToastService);
  private i18n = inject(I18nService);

  /**
   * Abre el cuadro de diálogo nativo de "Guardar como..." para que el usuario elija carpeta y guarde el PDF.
   */
  public async savePdf(pdfDoc: GeneratedPdfDocument): Promise<string | null> {
    const bytes = pdfDoc.getBytes();
    const savedPath = await this.tauri.saveFileDialog(
      pdfDoc.filename,
      'Documento PDF (*.pdf)',
      'pdf',
      bytes
    );
    if (savedPath) {
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Archivo guardado exitosamente en: ${savedPath}`
          : `File saved successfully at: ${savedPath}`
      );
    }
    return savedPath;
  }

  /**
   * Genera y descarga el Reporte Financiero Mensual y Auditoría de Recaudación (Analytics).
   */
  public async generateMonthlyFinancialReport(
    report: MonthlyFinancialReportDto | null,
    history: MonthlyRevenueDto[],
    selectedMonth: string,
    lang: 'es' | 'en' = 'es'
  ): Promise<string | null> {
    const pdfDoc = buildMonthlyFinancialReportPdf(report, history, selectedMonth, lang);
    return this.savePdf(pdfDoc);
  }

  /**
   * Genera el Estado de Cuenta Integral de un Cliente / Deal con información de vehículo,
   * score crediticio, póliza de seguro, pagos y cronograma PUP.
   */
  public async generateDealStatement(
    optionsOrDeal: DealStatementReportOptions | EnrichedDeal,
    payments?: Payment[],
    schedule?: PupInstallment[],
    lang: 'es' | 'en' = 'es'
  ): Promise<string | null> {
    const pdfDoc = buildDealStatementPdf(optionsOrDeal, payments, schedule, lang);
    return this.savePdf(pdfDoc);
  }

  /**
   * Genera y descarga una planilla CSV estructurada con codificación UTF-8 BOM
   * para el estado integral de la cuenta, perfil crediticio, pagos y cuotas PUP.
   */
  public async generateDealStatementCsv(
    options: DealStatementReportOptions
  ): Promise<string | null> {
    const csvResult = buildDealStatementCsv(options);
    const savedPath = await this.tauri.saveFileDialog(
      csvResult.filename,
      'Planilla de Cálculo (*.csv)',
      'csv',
      csvResult.getBytes()
    );
    if (savedPath) {
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Planilla CSV de cuenta guardada exitosamente en: ${savedPath}`
          : `Account CSV spreadsheet saved successfully at: ${savedPath}`
      );
    }
    return savedPath;
  }

  /**
   * Genera el Recibo Oficial de Pago Vectorial con validez corporativa.
   */
  public async generateOfficialReceiptPdf(receipt: OfficialReceipt): Promise<string | null> {
    const pdfDoc = buildOfficialReceiptPdf(receipt);
    return this.savePdf(pdfDoc);
  }

  /**
   * Genera y descarga el Reporte PDF de Cuentas y Contratos (Activas, Repo, Auditoría o Liquidadas)
   * con las columnas, filtros y cuentas seleccionadas por el usuario.
   */
  public async generateAccountsReportPdf(
    options: AccountsReportPdfOptions
  ): Promise<string | null> {
    const pdfDoc = buildAccountsReportPdf(options);
    return this.savePdf(pdfDoc);
  }

  /**
   * Genera y descarga una planilla CSV estructurada con codificación UTF-8 BOM
   * para exportar las cuentas y columnas seleccionadas.
   */
  public async generateAccountsReportCsv(
    options: AccountsReportCsvOptions
  ): Promise<string | null> {
    const csvResult = buildAccountsReportCsv(options);
    const savedPath = await this.tauri.saveFileDialog(
      csvResult.filename,
      'Planilla de Cálculo (*.csv)',
      'csv',
      csvResult.getBytes()
    );
    if (savedPath) {
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Planilla CSV guardada exitosamente en: ${savedPath}`
          : `CSV spreadsheet saved successfully at: ${savedPath}`
      );
    }
    return savedPath;
  }

  /**
   * Genera y descarga el Reporte Oficial en PDF de Conciliación Bancaria Chase
   * con KPIs ejecutivos y desglose por canal de recaudación.
   */
  public async generateReconciliationReportPdf(
    options: ReconciliationReportPdfOptions
  ): Promise<string | null> {
    const pdfDoc = buildReconciliationReportPdf(options);
    return this.savePdf(pdfDoc);
  }

  /**
   * Genera y descarga la Planilla CSV estructurada con codificación UTF-8 BOM
   * de movimientos y depósitos de Chase seleccionados.
   */
  public async generateReconciliationReportCsv(
    options: ReconciliationReportCsvOptions
  ): Promise<string | null> {
    const csvResult = buildReconciliationReportCsv(options);
    const savedPath = await this.tauri.saveFileDialog(
      csvResult.filename,
      'Planilla de Cálculo (*.csv)',
      'csv',
      csvResult.getBytes()
    );
    if (savedPath) {
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? `Planilla CSV de conciliación guardada exitosamente en: ${savedPath}`
          : `Reconciliation CSV spreadsheet saved successfully at: ${savedPath}`
      );
    }
    return savedPath;
  }
}


