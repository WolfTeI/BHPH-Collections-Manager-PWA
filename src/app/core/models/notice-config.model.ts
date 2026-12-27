/**
 * Configuración editable del módulo de Notices.
 * Espeja el struct `NoticeConfig` del backend (Rust, snake_case).
 */
export interface NoticeConfig {
  first_day: number;
  second_day: number;
  third_day: number;
  post_third_day: number;
  final_day: number;
  grace_tier_a: number;
  grace_tier_b: number;
  grace_tier_c: number;
  first_template: string;
  second_template: string;
  third_template: string;
  post_third_template: string;
  final_template: string;
}

/** Claves de los niveles configurables, en orden de severidad creciente. */
export type NoticeConfigLevelKey = 'first' | 'second' | 'third' | 'post_third' | 'final';

/** Descripción de un marcador disponible para insertar en los textos. */
export interface NoticePlaceholder {
  /** Nombre del marcador, se escribe como {{key}} dentro del texto. */
  key: string;
  /** Explicación en español de qué dato reemplaza. */
  description: string;
  /** Ejemplo ilustrativo para la vista previa. */
  sample: string;
}
