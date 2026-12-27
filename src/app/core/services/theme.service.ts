import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly THEME_KEY = 'bhph_dark_mode';
  public isDarkMode = signal<boolean>(false);

  constructor() {
    const saved = localStorage.getItem(this.THEME_KEY);
    if (saved !== null) {
      this.isDarkMode.set(saved === 'true');
    } else {
      // Preferencia del sistema operativo por defecto
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.isDarkMode.set(prefersDark);
    }

    effect(() => {
      const dark = this.isDarkMode();
      localStorage.setItem(this.THEME_KEY, String(dark));
      if (dark) {
        document.documentElement.classList.add('dark-theme');
        document.body.classList.add('dark-theme');
      } else {
        document.documentElement.classList.remove('dark-theme');
        document.body.classList.remove('dark-theme');
      }
    });
  }

  public toggleTheme(): void {
    this.isDarkMode.update((current) => !current);
  }
}
