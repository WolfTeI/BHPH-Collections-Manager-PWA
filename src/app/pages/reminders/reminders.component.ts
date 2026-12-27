import { Component, computed, inject, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { DealStoreService } from "../../core/services/deal-store.service";
import { I18nService, NoticeLevel as UiNoticeLevel } from "../../core/services/i18n.service";
import { EnrichedDeal } from "../../core/models";
import { AppDatePipe } from "../../core/pipes";

import { GlassButtonComponent } from "../../components";

export type ReminderNoticeFilter =
  | "ALL"
  | "first"
  | "second"
  | "third"
  | "post-third"
  | "final"
  | "arrangement";

/**
 * Vista de Centro de Comunicaciones y Recordatorios de Cobranzas en Inglés.
 * Muestra los 5 niveles de Notice configurables (1st, 2nd, 3rd, Post-3rd, Final)
 * más acuerdos activos (PTP), con filtros por etapa y contadores en vivo.
 */
@Component({
  selector: "app-reminders",
  standalone: true,
  imports: [CommonModule, AppDatePipe, GlassButtonComponent],
  templateUrl: "./reminders.component.html",
  styleUrls: ["./reminders.component.css"],
})
export class RemindersComponent {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);

  /** Filtro activo por nivel de Notice en la cola de recordatorios. */
  public activeFilter = signal<ReminderNoticeFilter>("ALL");

  /** Base completa de cuentas morosas activas elegibles para recordatorio. */
  private readonly eligibleDeals = computed(() => {
    const levelWeights: Record<UiNoticeLevel, number> = {
      final: 6,
      "post-third": 5,
      third: 4,
      second: 3,
      first: 2,
      "final-exception": 1,
      arrangement: 1,
      courtesy: 0,
    };
    const tierWeights = { TierC: 3, TierB: 2, TierA: 1 };

    return this.store
      .deals()
      .filter(
        (d) =>
          d.status !== "PaidOff" &&
          d.status !== "Repossessed" &&
          d.status !== "ChargedOff" &&
          d.status !== "Cancelled" &&
          d.status !== "Bulk" &&
          d.due_amount > 0.001 &&
          d.notice_level !== "UpToDate",
      )
      .sort((a, b) => {
        const lvlA = this.i18n.determineNoticeLevel(a);
        const lvlB = this.i18n.determineNoticeLevel(b);
        const lvlDiff = (levelWeights[lvlB] ?? 0) - (levelWeights[lvlA] ?? 0);
        if (lvlDiff !== 0) return lvlDiff;
        const tierDiff =
          (tierWeights[b.reputation_tier] || 1) -
          (tierWeights[a.reputation_tier] || 1);
        if (tierDiff !== 0) return tierDiff;
        return b.days_past_due - a.days_past_due;
      });
  });

  /** Contadores por etapa de Notice para las píldoras de filtro. */
  public readonly counts = computed(() => {
    const all = this.eligibleDeals();
    const res = {
      all: all.length,
      first: 0,
      second: 0,
      third: 0,
      postThird: 0,
      final: 0,
      arrangement: 0,
    };
    for (const d of all) {
      const lvl = this.i18n.determineNoticeLevel(d);
      if (lvl === "first") res.first++;
      else if (lvl === "second") res.second++;
      else if (lvl === "third") res.third++;
      else if (lvl === "post-third") res.postThird++;
      else if (lvl === "final") res.final++;
      else if (lvl === "arrangement" || lvl === "final-exception") res.arrangement++;
    }
    return res;
  });

  /** Lista filtrada según la pestaña de Notice seleccionada. */
  public readonly prioritizedDeals = computed(() => {
    const filter = this.activeFilter();
    const list = this.eligibleDeals();
    if (filter === "ALL") return list;
    return list.filter((d) => {
      const lvl = this.i18n.determineNoticeLevel(d);
      if (filter === "arrangement") {
        return lvl === "arrangement" || lvl === "final-exception";
      }
      return lvl === filter;
    });
  });

  public setFilter(filter: ReminderNoticeFilter): void {
    this.activeFilter.set(filter);
  }

  public onCopyCustomerMessage(deal: EnrichedDeal): void {
    this.store.copyCustomerMessage(deal);
  }
}
