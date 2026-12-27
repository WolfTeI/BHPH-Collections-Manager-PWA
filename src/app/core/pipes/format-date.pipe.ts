import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';

/**
 * Pipe reactivo para formatear fechas automáticamente según el idioma de la interfaz:
 * - Español (es): Formato tradicional argentino DD/MM/YYYY (ej. 26/09/2026)
 * - Inglés (en): Formato estadounidense MM/DD/YYYY (ej. 09/26/2026)
 */
@Pipe({
  name: 'appDate',
  standalone: true,
  pure: false,
})
export class AppDatePipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: string | null | undefined): string {
    return this.i18n.formatDate(value);
  }
}

/**
 * Pipe reactivo para nombres de mes según el idioma de la interfaz:
 * - Español: "septiembre 2026" / "septiembre"
 * - Inglés: "September 2026" / "September"
 */
@Pipe({
  name: 'appMonth',
  standalone: true,
  pure: false,
})
export class AppMonthPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: string | null | undefined, includeYear: boolean = true): string {
    return this.i18n.formatMonthName(value, includeYear);
  }
}
