import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NoticeConfig, NoticeConfigLevelKey } from '../../../core/models';
import { NoticeConfigService } from '../../../core/services/notice-config.service';
import { DealStoreService } from '../../../core/services/deal-store.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  NOTICE_PLACEHOLDERS,
  findUnknownPlaceholders,
  renderNoticeTemplate,
  sampleNoticeValues,
} from '../../../core/utils/notice-template.util';
import { GlassButtonComponent } from '../../../components';

/** Definición declarativa de cada nivel configurable (evita repetir markup por nivel). */
interface NoticeLevelDef {
  key: NoticeConfigLevelKey;
  label: string;
  hint: string;
  dayField: keyof NoticeConfig;
  templateField: keyof NoticeConfig;
  badgeClass: string;
}

const LEVELS: readonly NoticeLevelDef[] = [
  { key: 'first', label: 'First Notice', hint: 'Primer aviso por cuota vencida', dayField: 'first_day', templateField: 'first_template', badgeClass: 'badge--notice-1' },
  { key: 'second', label: 'Second Notice', hint: 'Segundo aviso con detalle de saldo', dayField: 'second_day', templateField: 'second_template', badgeClass: 'badge--notice-2' },
  { key: 'third', label: 'Third Notice', hint: 'Tercer aviso con advertencia de incumplimiento', dayField: 'third_day', templateField: 'third_template', badgeClass: 'badge--notice-3' },
  { key: 'post_third', label: 'Post-Third Notice', hint: 'Aviso posterior a varios avisos sin respuesta', dayField: 'post_third_day', templateField: 'post_third_template', badgeClass: 'badge--post-third' },
  { key: 'final', label: 'Final Notice', hint: 'Último aviso previo a acciones de recupero', dayField: 'final_day', templateField: 'final_template', badgeClass: 'badge--final-notice' },
];

/**
 * Pantalla de configuración de Notices: días de mora de cada nivel, días de gracia por
 * reputación y textos editables con marcadores que se reemplazan por los datos de la cuenta.
 */
@Component({
  selector: 'app-notice-settings',
  standalone: true,
  imports: [CommonModule, GlassButtonComponent],
  templateUrl: './notice-settings.component.html',
  styleUrls: ['./notice-settings.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoticeSettingsComponent {
  private readonly service = inject(NoticeConfigService);
  private readonly store = inject(DealStoreService);
  private readonly toast = inject(ToastService);

  public readonly levels = LEVELS;
  public readonly placeholders = NOTICE_PLACEHOLDERS;

  /** Copia de trabajo editable (no toca la config vigente hasta guardar). */
  public readonly draft = signal<NoticeConfig | null>(null);
  public readonly isSaving = signal(false);

  private readonly sample = sampleNoticeValues();

  constructor() {
    void this.reload();
  }

  /** Error de coherencia de los días (null si todo está bien). */
  public readonly daysError = computed<string | null>(() => {
    const d = this.draft();
    if (!d) return null;
    const days = LEVELS.map((l) => Number(d[l.dayField]));
    if (days.some((v) => !Number.isInteger(v) || v < 1 || v > 365)) {
      return 'Cada día debe ser un número entero entre 1 y 365.';
    }
    if (days.some((v, i) => i > 0 && v <= days[i - 1])) {
      return 'Los días deben ser crecientes: First < Second < Third < Post-Third < Final.';
    }
    return null;
  });

  /** Indica si hay cambios sin guardar respecto a la configuración vigente. */
  public readonly isDirty = computed(() => {
    const d = this.draft();
    const c = this.service.config();
    return !!d && !!c && JSON.stringify(d) !== JSON.stringify(c);
  });

  /** Marcadores desconocidos detectados por nivel (para advertir al usuario). */
  public readonly unknownByLevel = computed(() => {
    const d = this.draft();
    const result: Record<string, string[]> = {};
    if (!d) return result;
    for (const l of LEVELS) {
      result[l.key] = findUnknownPlaceholders(String(d[l.templateField]));
    }
    return result;
  });

  /** Vista previa renderizada con datos de ejemplo. */
  public preview(level: NoticeLevelDef): string {
    const d = this.draft();
    return d ? renderNoticeTemplate(String(d[level.templateField]), this.sample) : '';
  }

  /** Recarga la copia de trabajo desde la configuración vigente (descarta cambios). */
  public async reload(): Promise<void> {
    await this.service.load();
    const c = this.service.config();
    this.draft.set(c ? { ...c } : null);
  }

  /** Actualiza un campo numérico de la copia de trabajo. */
  public setNumber(field: keyof NoticeConfig, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.patch(field, Number.isFinite(value) ? Math.trunc(value) : 0);
  }

  /** Actualiza un campo de texto de la copia de trabajo. */
  public setText(field: keyof NoticeConfig, event: Event): void {
    this.patch(field, (event.target as HTMLTextAreaElement).value);
  }

  /** Inserta un marcador en la posición del cursor del textarea del nivel indicado. */
  public insertPlaceholder(level: NoticeLevelDef, key: string): void {
    const d = this.draft();
    if (!d) return;
    const area = document.getElementById(`tpl-${level.key}`) as HTMLTextAreaElement | null;
    const current = String(d[level.templateField]);
    const token = `{{${key}}}`;
    const start = area?.selectionStart ?? current.length;
    const end = area?.selectionEnd ?? current.length;
    this.patch(level.templateField, current.slice(0, start) + token + current.slice(end));
    // Reposiciona el cursor luego de que Angular actualice el valor
    queueMicrotask(() => {
      if (!area) return;
      area.focus();
      area.selectionStart = area.selectionEnd = start + token.length;
    });
  }

  /** Guarda la configuración y refresca los datos para recalcular los niveles de cada cuenta. */
  public async save(): Promise<void> {
    const d = this.draft();
    if (!d || this.daysError()) return;
    this.isSaving.set(true);
    try {
      const saved = await this.service.save(d);
      this.draft.set({ ...saved });
      await this.store.refreshData();
      this.toast.success('Configuración de Notices guardada.');
    } catch (err) {
      this.toast.error(typeof err === 'string' ? err : 'No se pudo guardar la configuración.');
    } finally {
      this.isSaving.set(false);
    }
  }

  /** Restaura los valores por defecto (previa confirmación del usuario). */
  public async restoreDefaults(): Promise<void> {
    if (!window.confirm('¿Restaurar los días y textos por defecto? Se perderán tus cambios guardados.')) return;
    this.isSaving.set(true);
    try {
      const defaults = await this.service.reset();
      this.draft.set({ ...defaults });
      await this.store.refreshData();
      this.toast.success('Se restauraron los valores por defecto.');
    } catch {
      this.toast.error('No se pudo restaurar la configuración.');
    } finally {
      this.isSaving.set(false);
    }
  }

  private patch(field: keyof NoticeConfig, value: number | string): void {
    this.draft.update((d) => (d ? { ...d, [field]: value } : d));
  }
}
