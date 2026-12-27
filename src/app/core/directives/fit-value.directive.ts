import { Directive, ElementRef, AfterViewInit, AfterViewChecked, inject } from '@angular/core';

/**
 * Directiva reactiva para el escalamiento adaptativo de valores numéricos en tarjetas KPI.
 * Cuando el número supera una longitud determinada (ej: millones como $1.307.294,52),
 * asigna clases semánticas para reducir gradualmente la tipografía y el letter-spacing,
 * garantizando que el contenido nunca desborde la tarjeta ni altere la simetría visual.
 */
@Directive({
  selector: '[appFitValue]',
  standalone: true,
})
export class FitValueDirective implements AfterViewInit, AfterViewChecked {
  private readonly el = inject(ElementRef<HTMLElement>);
  private lastText = '';

  ngAfterViewInit(): void {
    this.update();
  }

  ngAfterViewChecked(): void {
    this.update();
  }

  private update(): void {
    const text = (this.el.nativeElement.textContent || '').trim();
    if (text === this.lastText) return;
    this.lastText = text;

    const elem = this.el.nativeElement;
    elem.classList.remove('val--sm', 'val--xs', 'val--xxs');

    // Asignar atributo title si no tiene uno para accesibilidad en hover
    if (!elem.getAttribute('title')) {
      elem.setAttribute('title', text);
    }

    const len = text.length;
    if (len >= 14) {
      elem.classList.add('val--xxs');
    } else if (len >= 11) {
      elem.classList.add('val--xs');
    } else if (len >= 8) {
      elem.classList.add('val--sm');
    }
  }
}
