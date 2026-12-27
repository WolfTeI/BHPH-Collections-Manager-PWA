import { Injectable, inject, signal } from '@angular/core';
import { NoticeConfig } from '../models';
import { TauriBridgeService } from './tauri-bridge.service';

/**
 * Servicio reactivo con la configuración vigente de Notices (días por nivel y textos).
 * Módulo aislado: solo habla con los comandos `*_notice_config` del backend.
 */
@Injectable({ providedIn: 'root' })
export class NoticeConfigService {
  private readonly tauri = inject(TauriBridgeService);

  /** Configuración vigente (null hasta que se carga por primera vez). */
  public readonly config = signal<NoticeConfig | null>(null);

  /** Carga la configuración desde el backend. Ante un fallo conserva la última conocida. */
  public async load(): Promise<void> {
    try {
      this.config.set(await this.tauri.getNoticeConfig());
    } catch {
      /* Se mantiene el valor previo; el backend ya aplica sus defaults. */
    }
  }

  /** Guarda la configuración (el backend valida) y actualiza el estado local. */
  public async save(next: NoticeConfig): Promise<NoticeConfig> {
    const saved = await this.tauri.saveNoticeConfig(next);
    this.config.set(saved);
    return saved;
  }

  /** Restaura los valores por defecto del criterio operativo. */
  public async reset(): Promise<NoticeConfig> {
    const defaults = await this.tauri.resetNoticeConfig();
    this.config.set(defaults);
    return defaults;
  }
}
