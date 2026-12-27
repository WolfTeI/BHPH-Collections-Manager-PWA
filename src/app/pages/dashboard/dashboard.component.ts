import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DealStoreService } from '../../core/services/deal-store.service';
import { I18nService } from '../../core/services/i18n.service';
import { NoticeConfigService } from '../../core/services/notice-config.service';
import { EnrichedDeal } from '../../core/models';

import { AppCurrencyPipe, AppDatePipe } from '../../core/pipes';
import { FitValueDirective } from '../../core/directives';
import { GlassButtonComponent } from '../../components';

/**
 * Vista de Métricas y Semáforo Legal de Cobranzas (Dashboard).
 * Monitorea el estado de morosidad, alertas de recupero de unidad (Repo)
 * y cuentas próximas a vencer según la normativa de DealerCenter.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, AppCurrencyPipe, AppDatePipe, FitValueDirective, GlassButtonComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);
  public noticeConfig = inject(NoticeConfigService);

  /** Etiquetas con el rango real de días configurado por el usuario para cada Notice. */
  public readonly noticeLabels = computed(() => {
    const cfg = this.noticeConfig.config();
    const t = this.i18n.t().dashboard;
    const unit = this.i18n.currentLang() === 'es' ? 'd' : 'd';
    if (!cfg) {
      return {
        first: t.firstNotice,
        second: t.secondNotice,
        third: t.thirdNotice,
        postThird: t.postThirdNotice,
        final: t.finalNotice,
      };
    }
    const fmt = (start: number, nextStart?: number): string => {
      if (nextStart === undefined) return `${start}+ ${unit}`;
      const end = nextStart - 1;
      return end <= start ? `${start}${unit}` : `${start}-${end}${unit}`;
    };
    return {
      first: `${t.firstNotice} (${fmt(cfg.first_day, cfg.second_day)})`,
      second: `${t.secondNotice} (${fmt(cfg.second_day, cfg.third_day)})`,
      third: `${t.thirdNotice} (${fmt(cfg.third_day, cfg.post_third_day)})`,
      postThird: `${t.postThirdNotice} (${fmt(cfg.post_third_day, cfg.final_day)})`,
      final: `${t.finalNotice} (${fmt(cfg.final_day)})`,
    };
  });

  public onCopyCustomerMessage(deal: EnrichedDeal): void {
    this.store.copyCustomerMessage(deal);
  }

  public onSelectDeal(deal: EnrichedDeal): void {
    this.store.selectDeal(deal);
  }

  public getPercent(part: number, total: number): number {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  }

  public scrollToNotice(sectionId: string): void {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  public getNoticeSum(deals: EnrichedDeal[]): number {
    return (deals || []).reduce((acc, d) => acc + (d.due_amount || 0), 0);
  }
}
