import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';

/**
 * Pipe reactivo para números formateados según la región activa:
 * - Español (es-AR): puntos para unidades de mil y millón, coma para decimales (1.250.000,50)
 * - Inglés (en-US): comas para unidades de mil y millón, punto para decimales (1,250,000.50)
 */
@Pipe({
  name: 'appNumber',
  standalone: true,
  pure: false,
})
export class AppNumberPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: number | undefined | null, minDecimals: number = 2, maxDecimals: number = 2): string {
    return this.i18n.formatNumber(value, minDecimals, maxDecimals);
  }
}

/**
 * Pipe reactivo para montos monetarios en dólares ($) con formato regional automático:
 * - Español: $1.250.000,50
 * - Inglés: $1,250,000.50
 */
@Pipe({
  name: 'appCurrency',
  standalone: true,
  pure: false,
})
export class AppCurrencyPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: number | undefined | null): string {
    return this.i18n.formatCurrency(value);
  }
}
