import { Routes } from '@angular/router';
import {
  authGuard,
  guestGuard,
  requireSessionGuard,
  techAdminGuard,
} from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./components/login/login.component').then(
        (m) => m.LoginComponent
      ),
    canActivate: [guestGuard],
    title: 'Iniciar Sesión - BHPH Manager',
  },
  {
    path: 'change-password',
    loadComponent: () =>
      import('./pages/change-password/change-password.component').then(
        (m) => m.ChangePasswordComponent
      ),
    canActivate: [requireSessionGuard],
    title: 'Cambiar Contraseña - BHPH Manager',
  },
  {
    path: 'users',
    loadComponent: () =>
      import('./pages/users/users.component').then((m) => m.UsersComponent),
    canActivate: [techAdminGuard],
    title: 'Usuarios - BHPH Manager',
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
    canActivate: [authGuard],
    title: 'Dashboard - BHPH Manager',
  },
  {
    path: 'reconciliation',
    loadComponent: () =>
      import('./pages/reconciliation/reconciliation.component').then(
        (m) => m.ReconciliationComponent
      ),
    canActivate: [authGuard],
    title: 'Conciliación Chase - BHPH Manager',
  },
  {
    path: 'deals',
    loadComponent: () =>
      import('./pages/deals/deals.component').then((m) => m.DealsComponent),
    canActivate: [authGuard],
    title: 'Cuentas & Contratos - BHPH Manager',
  },
  {
    path: 'reminders',
    loadComponent: () =>
      import('./pages/reminders/reminders.component').then(
        (m) => m.RemindersComponent
      ),
    canActivate: [authGuard],
    title: 'Recordatorios WhatsApp - BHPH Manager',
  },
  {
    path: 'analytics',
    loadComponent: () =>
      import('./pages/analytics/analytics.component').then(
        (m) => m.AnalyticsComponent
      ),
    canActivate: [authGuard],
    title: 'Finanzas & Ganancias - BHPH Manager',
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
