import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login').then(m => m.LoginPage) },
  { path: 'track', loadComponent: () => import('./pages/track').then(m => m.TrackPage) },
  { path: 'track/:no', loadComponent: () => import('./pages/track').then(m => m.TrackPage) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard').then(m => m.DashboardPage) },
      { path: 'shipments', loadComponent: () => import('./pages/shipments').then(m => m.ShipmentsPage) },
      { path: 'fleet', loadComponent: () => import('./pages/fleet').then(m => m.FleetPage) }
    ]
  },
  { path: '**', redirectTo: '' }
];
