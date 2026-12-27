import { MonthlyRevenueDto } from '../../core/models';

/**
 * Segmento del gráfico circular de tipo rosca (Donut Chart).
 */
export interface DonutSlice {
  label: string;
  amount: number;
  percent: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

/**
 * Punto de coordenadas y elementos visuales para el gráfico de línea/área fintech.
 */
export interface ChartDataPoint {
  item: MonthlyRevenueDto;
  x: number;
  y: number;
  expectedY: number;
  stemY: number;
  diamondPoints: string;
  monthLabel: string;
  isSelected: boolean;
  efficiencyPercent: number;
}

/**
 * Marca de referencia para la escala del eje Y.
 */
export interface YAxisTick {
  value: number;
  y: number;
}
