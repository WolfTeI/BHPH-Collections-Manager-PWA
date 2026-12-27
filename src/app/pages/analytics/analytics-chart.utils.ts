import { MonthlyRevenueDto, MonthlyFinancialReportDto } from '../../core/models';
import { ChartDataPoint, DonutSlice, YAxisTick } from './analytics.types';

/**
 * Genera la lista continua de meses para el selector histórico:
 * Empieza en el mes del pago más antiguo registrado y finaliza en el mes actual
 * (o el último mes con pagos si fuera posterior).
 */
export function generateAvailableMonths(
  history: MonthlyRevenueDto[],
  currentMonth: string,
  selectedMonth?: string
): string[] {
  let endMonth = currentMonth;

  // Garantizar al menos los 12 meses observados de la ventana continua
  const [currY, currM] = currentMonth.split('-').map(Number);
  let defaultStartY = currY;
  let defaultStartM = currM - 11;
  while (defaultStartM <= 0) {
    defaultStartM += 12;
    defaultStartY -= 1;
  }
  let startMonth = `${defaultStartY}-${String(defaultStartM).padStart(2, '0')}`;

  if (history.length > 0) {
    const oldestHistory = history[0].month;
    const latestHistory = history[history.length - 1].month;
    if (oldestHistory < startMonth) {
      startMonth = oldestHistory;
    }
    if (latestHistory > endMonth) {
      endMonth = latestHistory;
    }
  }

  if (selectedMonth) {
    if (selectedMonth < startMonth) {
      startMonth = selectedMonth;
    }
    if (selectedMonth > endMonth) {
      endMonth = selectedMonth;
    }
  }

  const [startYear, startM] = startMonth.split('-').map(Number);
  const [endYear, endM] = endMonth.split('-').map(Number);

  const months: string[] = [];
  let curYear = endYear;
  let curMonth = endM;

  while (curYear > startYear || (curYear === startYear && curMonth >= startM)) {
    const monthStr = `${curYear}-${String(curMonth).padStart(2, '0')}`;
    months.push(monthStr);
    curMonth--;
    if (curMonth < 1) {
      curMonth = 12;
      curYear--;
    }
  }

  return months;
}

/**
 * Genera una ventana estricta de 12 meses consecutivos donde el último mes (índice 11)
 * es el mes observado/seleccionado por el usuario.
 */
export function generate12MonthsWindow(
  targetMonth: string,
  history: MonthlyRevenueDto[]
): MonthlyRevenueDto[] {
  const [yStr, mStr] = targetMonth.split('-');
  const targetYear = parseInt(yStr, 10);
  const targetM = parseInt(mStr, 10);

  const historyMap = new Map<string, MonthlyRevenueDto>();
  for (const h of history) {
    historyMap.set(h.month, h);
  }

  const list: MonthlyRevenueDto[] = [];
  // 11 meses hacia atrás hasta el mes observado (exactamente 12 meses)
  for (let offset = 11; offset >= 0; offset--) {
    let m = targetM - offset;
    let y = targetYear;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const monthKey = `${y}-${String(m).padStart(2, '0')}`;
    const existing = historyMap.get(monthKey);
    if (existing) {
      list.push(existing);
    } else {
      list.push({
        month: monthKey,
        total_collected: 0,
        expected_amount: 0,
        payments_count: 0,
        zelle_amount: 0,
        cash_amount: 0,
        card_amount: 0,
        other_amount: 0,
      });
    }
  }

  return list;
}

/**
 * Calcula las divisiones del eje Y (ticks horizontales) proporcionales al máximo recaudado.
 */
export function calculateYAxisTicks(
  maxRevenue: number,
  count: number = 5,
  baseY: number = 235,
  topY: number = 30
): YAxisTick[] {
  const ticks: YAxisTick[] = [];
  const height = baseY - topY;

  for (let i = 0; i <= count; i++) {
    const fraction = i / count;
    const value = maxRevenue * fraction;
    const y = baseY - fraction * height;
    ticks.push({ value, y });
  }

  return ticks;
}

/**
 * Calcula las coordenadas de los 12 puntos y rombos en el gráfico vectorial SVG,
 * incluyendo la curva de cobro real y la curva de cuotas exigibles.
 */
export function calculateChartPoints(
  items: MonthlyRevenueDto[],
  maxRevenue: number,
  selectedMonth: string,
  formatMonthFn: (month: string) => string,
  startX: number = 90,
  endX: number = 680,
  baseY: number = 235,
  topY: number = 30
): ChartDataPoint[] {
  if (items.length === 0) return [];

  const plotHeight = baseY - topY;
  const n = items.length;
  const step = n > 1 ? (endX - startX) / (n - 1) : 0;

  return items.map((item, idx) => {
    const x = startX + idx * step;
    const y = baseY - ((item.total_collected || 0) / maxRevenue) * plotHeight;
    const expectedY = baseY - ((item.expected_amount || 0) / maxRevenue) * plotHeight;
    const isSelected = item.month === selectedMonth;
    const d = 6;
    const diamondPoints = `${x},${y - d} ${x + d},${y} ${x},${y + d} ${x - d},${y}`;
    const monthLabel = formatMonthFn(item.month);
    const efficiencyPercent = (item.expected_amount && item.expected_amount > 0)
      ? (item.total_collected / item.expected_amount) * 100
      : (item.total_collected > 0 ? 100 : 0);

    return {
      item,
      x,
      y,
      expectedY,
      stemY: baseY,
      diamondPoints,
      monthLabel,
      isSelected,
      efficiencyPercent,
    };
  });
}

/**
 * Comando SVG 'd' para trazar la línea punteada de cuotas exigibles (Expected Revenue).
 */
export function calculateExpectedLinePath(points: ChartDataPoint[]): string {
  if (points.length === 0) return '';
  return points.reduce((acc, p, idx) => {
    return idx === 0 ? `M ${p.x},${p.expectedY}` : `${acc} L ${p.x},${p.expectedY}`;
  }, '');
}

/**
 * Calcula los segmentos y desfases de arco para el gráfico de rosca (Donut Chart).
 */
export function calculateDonutSlices(
  report: MonthlyFinancialReportDto | null,
  circumference: number = 251.327
): DonutSlice[] {
  if (!report || report.total_collected <= 0) return [];

  const channels = [
    { label: 'Zelle', amount: report.zelle_total, color: '#6366f1' },
    { label: 'Efectivo', amount: report.cash_total, color: '#10b981' },
    { label: 'Tarjeta', amount: report.card_total, color: '#f59e0b' },
    { label: 'Otros / Cheque', amount: report.other_total, color: '#8b5cf6' },
  ];

  let accumulatedOffset = 0;
  return channels
    .filter((c) => c.amount > 0)
    .map((c) => {
      const percent = (c.amount / report.total_collected) * 100;
      const sliceLength = (c.amount / report.total_collected) * circumference;
      const dashArray = `${sliceLength.toFixed(1)} ${circumference.toFixed(1)}`;
      const dashOffset = -accumulatedOffset;
      accumulatedOffset += sliceLength;

      return {
        label: c.label,
        amount: c.amount,
        percent,
        color: c.color,
        dashArray,
        dashOffset,
      };
    });
}
