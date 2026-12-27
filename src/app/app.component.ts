import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { HeaderComponent } from './components/header/header.component';
import { ReceiptModalComponent } from './components/receipt-modal/receipt-modal.component';
import { SplitModalComponent } from './components/split-modal/split-modal.component';
import { ContractModalComponent } from './components/contract-modal/contract-modal.component';
import { CalibrateModalComponent } from './components/calibrate-modal/calibrate-modal.component';
import { PtpModalComponent } from './components/ptp-modal/ptp-modal.component';
import { EditDealModalComponent } from './components/edit-deal-modal/edit-deal-modal.component';
import { InsuranceModalComponent } from './components/insurance-modal/insurance-modal.component';
import { CreateDealModalComponent } from './components/create-deal-modal/create-deal-modal.component';
import { BulkAssignModalComponent } from './components/bulk-assign-modal/bulk-assign-modal.component';
import { ToastContainerComponent } from './components/toast-container/toast-container.component';
import { DealStoreService } from './core/services/deal-store.service';
import { AuthService } from './core/services/auth.service';
import { I18nService } from './core/services/i18n.service';

/**
 * Componente Raíz de la Aplicación BHPH Dealership Management.
 * Orquesta la navegación semántica con Angular Router y los modales globales.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    HeaderComponent,
    ReceiptModalComponent,
    SplitModalComponent,
    ContractModalComponent,
    CalibrateModalComponent,
    PtpModalComponent,
    EditDealModalComponent,
    InsuranceModalComponent,
    CreateDealModalComponent,
    BulkAssignModalComponent,
    ToastContainerComponent,
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements OnInit {
  public store = inject(DealStoreService);
  public auth = inject(AuthService);
  public i18n = inject(I18nService);

  public async ngOnInit(): Promise<void> {
    await this.store.refreshData();
  }
}
