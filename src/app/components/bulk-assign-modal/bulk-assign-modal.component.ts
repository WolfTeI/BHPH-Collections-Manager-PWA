import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal } from '../../core/models';
import { DealStoreService } from '../../core/services/deal-store.service';
import { I18nService } from '../../core/services/i18n.service';
import { GlassButtonComponent } from '../glass-button/glass-button.component';
import { AppCurrencyPipe } from '../../core/pipes';

/**
 * Modal para asignar un Deal a un paquete de cesión de cartera en lote (Bulk Placement).
 * Permite seleccionar un paquete existente o crear uno nuevo en el acto,
 * ajustando de forma bidireccional el porcentaje o monto pactado por el vehículo.
 */
@Component({
  selector: 'app-bulk-assign-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassButtonComponent, AppCurrencyPipe],
  templateUrl: './bulk-assign-modal.component.html',
  styleUrls: ['./bulk-assign-modal.component.css'],
})
export class BulkAssignModalComponent implements OnInit {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Output() close = new EventEmitter<void>();

  // Estado de selección de paquete
  public selectedPackageId = signal<number | null>(null);
  public isCreatingNew = signal<boolean>(false);

  // Formulario de nuevo paquete
  public newPackageName = signal<string>('');
  public newAgencyName = signal<string>('');
  public newPackageNotes = signal<string>('');

  // Formulario de asignación financiera
  public agreedPercentage = signal<number>(65);
  public agreedAmount = signal<number>(0);
  public assignmentNotes = signal<string>('');

  public isSubmitting = signal<boolean>(false);

  ngOnInit(): void {
    if (this.deal) {
      const debt = this.deal.total_balance || 0;
      const initialPct = 65;
      this.agreedPercentage.set(initialPct);
      this.agreedAmount.set(Number((debt * (initialPct / 100)).toFixed(2)));
    }

    const pkgs = this.store.bulkPackages();
    if (pkgs.length > 0) {
      this.selectedPackageId.set(pkgs[0].id);
    } else {
      this.isCreatingNew.set(true);
    }
  }

  public onPercentageChange(val: number): void {
    this.agreedPercentage.set(val);
    if (this.deal && this.deal.total_balance > 0) {
      const calculated = (this.deal.total_balance * val) / 100;
      this.agreedAmount.set(Number(calculated.toFixed(2)));
    }
  }

  public onAmountChange(val: number): void {
    this.agreedAmount.set(val);
    if (this.deal && this.deal.total_balance > 0) {
      const pct = (val / this.deal.total_balance) * 100;
      this.agreedPercentage.set(Number(pct.toFixed(2)));
    }
  }

  public async onSubmit(): Promise<void> {
    if (this.isSubmitting() || !this.deal) return;

    this.isSubmitting.set(true);
    try {
      let targetPkgId = this.selectedPackageId();

      // Si eligió crear un paquete nuevo
      if (this.isCreatingNew() || !targetPkgId) {
        if (!this.newPackageName().trim() || !this.newAgencyName().trim()) {
          return;
        }
        const createdPkg = await this.store.createBulkPackage(
          this.newPackageName().trim(),
          this.newAgencyName().trim(),
          this.newPackageNotes().trim() || undefined
        );
        if (!createdPkg) return;
        targetPkgId = createdPkg.id;
      }

      await this.store.assignDealToBulk(
        targetPkgId,
        this.deal.deal_id,
        this.agreedAmount(),
        this.agreedPercentage(),
        this.assignmentNotes().trim() || undefined
      );

      this.close.emit();
    } catch (err) {
      console.error('Error en assign deal to bulk:', err);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
