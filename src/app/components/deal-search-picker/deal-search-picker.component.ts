import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Deal, EnrichedDeal } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';

/**
 * Componente selector interactivo de contratos (Deals) con buscador predictivo en tiempo real.
 * Permite filtrar rápidamente entre decenas de cuentas por ID, nombre de cliente o vehículo.
 */
@Component({
  selector: 'app-deal-search-picker',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './deal-search-picker.component.html',
  styleUrls: ['./deal-search-picker.component.css'],
})
export class DealSearchPickerComponent {
  private elementRef = inject(ElementRef);
  public i18n = inject(I18nService);

  /** Lista completa de contratos disponibles para asociar */
  public deals = input<(Deal | EnrichedDeal)[]>([]);

  /** Texto guía cuando no se ha seleccionado ninguna opción */
  public placeholder = input<string>('-- Asignar Deal --');

  /** Evento emitido al seleccionar un contrato con su deal_id */
  public dealSelected = output<string>();

  /** Estado de apertura del menú flotante */
  public isOpen = signal<boolean>(false);

  /** Término de búsqueda ingresado por el usuario */
  public searchQuery = signal<string>('');

  /**
   * Lista reactiva de contratos coincidentes filtrados en tiempo real.
   * Limita a un máximo de 25 resultados para garantizar máxima fluidez gráfica.
   */
  public filteredDeals = computed(() => {
    const list = this.deals();
    const query = this.searchQuery().toLowerCase().trim();

    if (!query) {
      return list.slice(0, 20);
    }

    return list
      .filter((d) => {
        const idMatch = d.deal_id.toLowerCase().includes(query);
        const nameMatch = d.buyer_name.toLowerCase().includes(query);
        const vehicleMatch = d.vehicle_desc.toLowerCase().includes(query);
        const vinMatch = d.vin ? d.vin.toLowerCase().includes(query) : false;
        return idMatch || nameMatch || vehicleMatch || vinMatch;
      })
      .slice(0, 25);
  });

  /**
   * Alterna la visibilidad del menú desplegable y reinicia el buscador si se abre.
   */
  public toggleDropdown(): void {
    const nextState = !this.isOpen();
    this.isOpen.set(nextState);
    if (nextState) {
      this.searchQuery.set('');
    }
  }

  /**
   * Selecciona un contrato, emite el evento al contenedor padre y cierra el menú.
   * @param dealId Identificador único del contrato seleccionado
   */
  public selectDeal(dealId: string): void {
    this.dealSelected.emit(dealId);
    this.isOpen.set(false);
    this.searchQuery.set('');
  }

  /**
   * Cierra automáticamente el menú si el usuario hace clic fuera del componente.
   */
  @HostListener('document:click', ['$event'])
  public onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
    }
  }

  /**
   * Cierra el menú al presionar la tecla Escape.
   */
  @HostListener('keydown.escape')
  public onEscape(): void {
    this.isOpen.set(false);
  }
}
