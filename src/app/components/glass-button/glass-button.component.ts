import { Component, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

export type ButtonColor =
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'slate'
  | 'indigo'
  | 'sky'
  | 'purple'
  | 'blue'
  | 'teal';

export type ButtonVariant = 'glass' | 'solid' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Componente universal de botón de alta fidelidad estética (Glassmorphism & Fintech Design).
 * Proporciona un resplandor translúcido con desenfoque de fondo (backdrop-filter: blur(8px)),
 * micro-interacción suave al hover con elevación y sombras de brillo coloreadas,
 * y soporte total para signals de Angular v22+.
 */
@Component({
  selector: 'app-button',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './glass-button.component.html',
  styleUrls: ['./glass-button.component.css'],
})
export class GlassButtonComponent {
  /** Variante visual del botón (por defecto 'glass' para el efecto frosted glass) */
  public variant = input<ButtonVariant>('glass');

  /** Paleta de color del botón con sus transparencias, bordes y glows coordinados */
  public color = input<ButtonColor>('indigo');

  /** Tamaño predeterminado del botón */
  public size = input<ButtonSize>('md');

  /** Ancho personalizado ('100%', 'auto', '140px', etc.) */
  public width = input<string>('auto');

  /** Altura personalizada (anula la del tamaño si se especifica) */
  public height = input<string | null>(null);

  /** Icono o emoji que acompaña al botón (ej: '✅', '🚨', '📥') */
  public icon = input<string | null>(null);

  /** Posición del icono respecto al texto */
  public iconPosition = input<'left' | 'right'>('left');

  /** Estado deshabilitado del botón */
  public disabled = input<boolean>(false);

  /** Estado de carga asíncrona (muestra un spinner SVG fluido) */
  public loading = input<boolean>(false);

  /** Tipo de botón HTML nativo para formularios accesibles */
  public type = input<'button' | 'submit' | 'reset'>('button');

  /** Forzar 100% de ancho en la celda o grilla contenedora */
  public fullWidth = input<boolean>(false);

  /** Texto descriptivo o tooltip para accesibilidad */
  public title = input<string | null>(null);

  /** Clases CSS adicionales proporcionadas por el consumidor */
  public customClass = input<string>('');

  /** Emisor seguro del evento click (no emite si está deshabilitado o cargando) */
  public clicked = output<MouseEvent>();

  /** Clases calculadas reactivamente mediante signals */
  public buttonClasses = computed(() => {
    const list: string[] = ['btn-glass'];
    list.push(`btn-glass--${this.variant()}`);
    list.push(`btn-glass--${this.color()}`);
    list.push(`btn-glass--${this.size()}`);

    if (this.fullWidth()) {
      list.push('btn-glass--full');
    }
    if (this.disabled() || this.loading()) {
      list.push('btn-glass--disabled');
    }
    if (this.loading()) {
      list.push('btn-glass--loading');
    }
    if (this.customClass()) {
      list.push(this.customClass());
    }

    return list.join(' ');
  });

  /** Estilos dinámicos calculados (width, height) */
  public buttonStyles = computed(() => {
    const styles: Record<string, string> = {};

    if (this.fullWidth()) {
      styles['width'] = '100%';
    } else if (this.width() && this.width() !== 'auto') {
      styles['width'] = this.width();
    }

    if (this.height()) {
      styles['height'] = this.height()!;
      styles['min-height'] = this.height()!;
    }

    return styles;
  });

  public onClick(event: MouseEvent): void {
    if (this.disabled() || this.loading()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.clicked.emit(event);
  }
}
