import { Component, computed, inject, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { DealStoreService } from "../../core/services/deal-store.service";
import { I18nService } from "../../core/services/i18n.service";
import {
  MonthlyRevenueDto,
  MonthlyFinancialReportDto,
} from "../../core/models";
import { AppNumberPipe, AppDatePipe, AppMonthPipe } from "../../core/pipes";
import { FitValueDirective } from "../../core/directives";
import { ChartDataPoint, DonutSlice, YAxisTick } from "./analytics.types";
import {
  generateAvailableMonths,
  generate12MonthsWindow,
  calculateYAxisTicks,
  calculateChartPoints,
  calculateExpectedLinePath,
  calculateDonutSlices,
} from "./analytics-chart.utils";

export * from "./analytics.types";

import { GlassButtonComponent } from "../../components";

/**
 * Vista de Finanzas y Ganancias Cobradas (Analytics & Revenue).
 * Proporciona desglose mensual de recaudación, gráfico fintech de 12 meses finalizando
 * en el mes seleccionado, selector histórico cronológico y exportación oficial a PDF.
 */
@Component({
  selector: "app-analytics",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppNumberPipe,
    AppDatePipe,
    AppMonthPipe,
    FitValueDirective,
    GlassButtonComponent,
  ],
  templateUrl: "./analytics.component.html",
  styleUrls: ["./analytics.component.css"],
})
export class AnalyticsComponent {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);

  // Tooltip reactivo para el gráfico vectorial
  public hoveredBar = signal<MonthlyRevenueDto | null>(null);

  /**
   * Historial de recaudación mes a mes obtenido del backend SQLite.
   */
  public history = computed(() => this.store.monthlyRevenueHistory());

  /**
   * Reporte financiero detallado del mes seleccionado.
   */
  public report = computed<MonthlyFinancialReportDto | null>(() =>
    this.store.activeMonthlyReport(),
  );

  /**
   * Mes actualmente observado/seleccionado (formato YYYY-MM).
   */
  public selectedMonth = computed(() => this.store.selectedReportMonth());

  /**
   * Lista de meses disponibles para el selector histórico:
   * Comienza en el mes del pago más antiguo registrado en la base de datos
   * y avanza de forma continua mes a mes hasta el mes actual.
   */
  public availableMonths = computed<string[]>(() => {
    const currentMonth = DealStoreService.getCurrentYearMonth();
    return generateAvailableMonths(
      this.history(),
      currentMonth,
      this.selectedMonth(),
    );
  });

  /**
   * Ventana móvil de exactamente 12 meses finalizando en el mes observado/seleccionado.
   * Si para un mes no existen cobros registrados, se genera con recaudación $0 para mantener
   * la escala visual continua de 12 puntos de referencia.
   */
  public twelveMonthsData = computed<MonthlyRevenueDto[]>(() => {
    const target =
      this.selectedMonth() || DealStoreService.getCurrentYearMonth();
    return generate12MonthsWindow(target, this.history());
  });

  /**
   * Recaudación máxima entre lo cobrado y lo exigible en los 12 meses observados.
   */
  public maxRevenue = computed(() => {
    const list = this.twelveMonthsData();
    if (list.length === 0) return 1000;
    const maxCollected = Math.max(...list.map((m) => m.total_collected || 0));
    const maxExpected = Math.max(...list.map((m) => m.expected_amount || 0));
    const overallMax = Math.max(maxCollected, maxExpected);
    return overallMax > 0 ? overallMax * 1.18 : 1000;
  });

  /**
   * Escala y ticks para el eje Y del gráfico de ingresos.
   */
  public yAxisTicks = computed<YAxisTick[]>(() => {
    return calculateYAxisTicks(this.maxRevenue(), 5, 235, 30);
  });

  /**
   * Coordenadas de los 12 puntos, líneas de caída vertical (stems) y rombos del gráfico de ingresos.
   */
  public chartPoints = computed<ChartDataPoint[]>(() => {
    const formatFn = (month: string) => this.i18n.formatMonthName(month, false);
    return calculateChartPoints(
      this.twelveMonthsData(),
      this.maxRevenue(),
      this.selectedMonth(),
      formatFn,
      90,
      680,
      235,
      30,
    );
  });

  /**
   * Comando SVG 'd' para trazar la línea continua de cobros reales conectando los 12 meses.
   */
  public linePath = computed(() => {
    const points = this.chartPoints();
    if (points.length === 0) return "";
    return points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x},${p.y}` : `${acc} L ${p.x},${p.y}`;
    }, "");
  });

  /**
   * Comando SVG 'd' para trazar la línea punteada de cuotas exigibles (Expected Revenue).
   */
  public expectedLinePath = computed(() => {
    return calculateExpectedLinePath(this.chartPoints());
  });

  /**
   * Comando SVG 'd' para el área sombreada fintech debajo de la curva.
   */
  public areaPath = computed(() => {
    const points = this.chartPoints();
    if (points.length === 0) return "";
    const baseY = 235;
    const first = points[0];
    const last = points[points.length - 1];
    const line = points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x},${p.y}` : `${acc} L ${p.x},${p.y}`;
    }, "");
    return `${line} L ${last.x},${baseY} L ${first.x},${baseY} Z`;
  });

  /**
   * Eficacia de cobranza del mes seleccionado (% Cobrado vs % Exigible).
   */
  public currentMonthEfficiency = computed(() => {
    const points = this.chartPoints();
    const sel = points.find((p) => p.isSelected);
    return sel ? sel.efficiencyPercent : 100;
  });

  /**
   * Monto total exigible del mes seleccionado.
   */
  public currentMonthExpected = computed(() => {
    const points = this.chartPoints();
    const sel = points.find((p) => p.isSelected);
    return sel ? sel.item.expected_amount : 0;
  });

  /**
   * Variación porcentual de cobros respecto al mes inmediatamente anterior en la ventana móvil.
   */
  public deltaVsPreviousMonth = computed(() => {
    const list = this.twelveMonthsData();
    const current = this.selectedMonth();
    const currIdx = list.findIndex((m) => m.month === current);
    if (currIdx <= 0) return null;

    const prevRevenue = list[currIdx - 1].total_collected;
    const currRevenue = list[currIdx].total_collected;

    if (prevRevenue === 0) {
      return currRevenue > 0 ? 100 : 0;
    }
    return ((currRevenue - prevRevenue) / prevRevenue) * 100;
  });

  /**
   * Ticket promedio cobrado por transacción en el mes seleccionado.
   */
  public averageTicket = computed(() => {
    const rep = this.report();
    if (!rep || rep.payments_count === 0) return 0;
    return rep.total_collected / rep.payments_count;
  });

  /**
   * Segmentos para el gráfico de rosca (Donut Chart) en SVG.
   */
  public donutSlices = computed<DonutSlice[]>(() => {
    return calculateDonutSlices(this.report());
  });

  /**
   * Cambia el mes de análisis y carga el reporte auditado correspondiente.
   */
  public onMonthChange(month: string): void {
    if (month) {
      this.store.loadMonthlyReport(month);
    }
  }

  /**
   * Abre el menú desplegable nativo al hacer click en cualquier parte del selector o etiqueta.
   */
  public onMonthSelectorClick(
    event: MouseEvent,
    selectEl: HTMLSelectElement,
  ): void {
    if (event.target !== selectEl) {
      if (typeof selectEl.showPicker === "function") {
        try {
          selectEl.showPicker();
        } catch {
          selectEl.focus();
        }
      } else {
        selectEl.focus();
      }
    }
  }

  /**
   * Genera y descarga el reporte financiero mensual estructurado en PDF vectorial basado en datos reales.
   */
  public async printReport(): Promise<void> {
    await this.store.downloadMonthlyFinancialReportPdf();
  }

  /**
   * Muestra tooltip interactivo sobre una barra del gráfico.
   */
  public setHoveredBar(item: MonthlyRevenueDto | null): void {
    this.hoveredBar.set(item);
  }

  /**
   * Formatea valores monetarios según la convención de puntos y comas del idioma activo.
   */
  public formatMoney(val: number | undefined | null): string {
    return this.i18n.formatCurrency(val);
  }
}
