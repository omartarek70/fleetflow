import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

interface NavItem { label: string; path: string; icon: string; }

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside class="side">
        <div class="brand">
          <div class="mark">FF</div>
          <div>
            <div class="brand-name">FleetFlow</div>
            <div class="brand-sub">Logistics management</div>
          </div>
        </div>

        <nav>
          @for (item of nav; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active" class="nav-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path [attr.d]="item.icon" />
              </svg>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="side-foot">
          <div class="who">
            <div class="avatar">{{ initials() }}</div>
            <div class="who-text">
              <div class="who-name">{{ user()?.fullName }}</div>
              <div class="who-role">{{ user()?.role }}</div>
            </div>
          </div>
          <button class="btn ghost small logout" (click)="auth.logout()">Sign out</button>
        </div>
      </aside>

      <main class="main">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    .shell { display: flex; min-height: 100vh; }
    .side {
      width: 244px; flex: 0 0 244px; background: var(--ink); color: #cfd6e4;
      display: flex; flex-direction: column; padding: 20px 14px; position: sticky; top: 0; height: 100vh;
    }
    .brand { display: flex; gap: 10px; align-items: center; padding: 4px 8px 20px; }
    .mark {
      width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg, var(--brand-2), var(--brand));
      display: grid; place-items: center; color: #fff; font-weight: 800; font-size: 13px; letter-spacing: .02em;
    }
    .brand-name { color: #fff; font-weight: 700; font-size: 15px; }
    .brand-sub { font-size: 11.5px; color: #7f8aa0; }
    nav { display: flex; flex-direction: column; gap: 3px; }
    .nav-item {
      display: flex; align-items: center; gap: 11px; padding: 10px 11px; border-radius: 10px;
      color: #aab4c6; font-weight: 500; font-size: 13.5px;
    }
    .nav-item svg { width: 18px; height: 18px; }
    .nav-item:hover { background: #16213300; background: rgba(255,255,255,.05); color: #fff; }
    .nav-item.active { background: rgba(96,165,250,.16); color: #a9cbff; }
    .side-foot { margin-top: auto; display: flex; flex-direction: column; gap: 10px; padding: 12px 6px 0; border-top: 1px solid rgba(255,255,255,.08); }
    .who { display: flex; gap: 10px; align-items: center; }
    .avatar { width: 32px; height: 32px; border-radius: 50%; background: #22304a; color: #dfe6f3; display: grid; place-items: center; font-size: 12px; font-weight: 700; }
    .who-name { color: #fff; font-size: 13px; font-weight: 600; }
    .who-role { color: #7f8aa0; font-size: 11.5px; }
    .logout { background: transparent; color: #cfd6e4; border-color: rgba(255,255,255,.14); }
    .logout:hover { background: rgba(255,255,255,.06); }
    .main { flex: 1; min-width: 0; padding: 26px 30px 40px; }
    @media (max-width: 900px) {
      .shell { flex-direction: column; }
      .side { width: 100%; flex: none; height: auto; position: static; padding: 14px 12px 10px; }
      .brand { padding-bottom: 12px; }
      nav { flex-direction: row; overflow-x: auto; gap: 6px; padding-bottom: 4px; }
      .nav-item { white-space: nowrap; padding: 8px 12px; font-size: 13px; }
      .side-foot { display: none; }
      .main { padding: 16px 14px 32px; }
    }
  `]
})
export class Shell {
  auth = inject(AuthService);
  user = this.auth.user;
  initials = computed(() => (this.user()?.fullName ?? '')
    .split(' ').filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join(''));

  nav: NavItem[] = [];
  constructor() {
    const all: (NavItem & { roles: string[] })[] = [
      { label: 'Dashboard', path: 'dashboard', roles: ['Admin', 'Dispatcher', 'Driver'], icon: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-12h8V3h-8v6z' },
      { label: 'Shipments', path: 'shipments', roles: ['Admin', 'Dispatcher', 'Driver'], icon: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8' },
      { label: 'Fleet', path: 'fleet', roles: ['Admin', 'Dispatcher'], icon: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4' }
    ];
    this.nav = all.filter(n => n.roles.includes(this.user()?.role ?? ''));
  }
}
