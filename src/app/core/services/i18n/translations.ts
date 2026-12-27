import { AppTranslations } from './translations.types';
import { ES_TRANSLATIONS } from './es.translations';
import { EN_TRANSLATIONS } from './en.translations';

export * from './translations.types';

export const TRANSLATIONS: Record<'es' | 'en', AppTranslations> = {
  es: ES_TRANSLATIONS,
  en: EN_TRANSLATIONS,
};
