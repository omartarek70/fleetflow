import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Dashboard } from '../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, RouterLink],
  template: `
    <header class="page-head">
      <div><h1>Dashboard</h1><p class="muted small">{{ isDriver ? 'Your assigned shipments' : 'Operations at a glance' }}</p></div>
      <a class="btn small" routerLink="/shipments">Shipments</a>
    </header>
    @if (d(); as s) {
      <section class="kpis">
        <div class="card pad kpi"><span class="kpi-label">Active shipments</span><div class="kpi-value">{{ s.active }}</div><span class="small muted">{{ s.pending }} waiting for assignment</span></div>
        <div class="card pad kpi"><span class="kpi-label">Delivered</span><div class="kpi-value">{{ s.delivered }}</div><span class="small muted">of {{ s.total }} total</span></div>
        <div class="card pad kpi"><span class="kpi-label">Delivery success</span><div class="kpi-value">{{ s.onTimeRate }}%</div><span class="small muted">delivered vs failed</span></div>
        @if (s.revenue !== null) {
          <div class="card pad kpi"><span class="kpi-label">Revenue (delivered)</span><div class="kpi-value">{{ s.revenue | number:'1.0-0' }} <span class="unit">EGP</span></div><span class="small muted">closed shipments</span></div>
        } @else {
          <div class="card pad kpi"><span class="kpi-label">Open for you</span><div class="kpi-value">{{ s.active }}</div><span class="small muted">update status from Shipments</span></div>
        }
      </section>
      <section class="two-col">
        <div class="card pad">
          <h2>New shipments, last 7 days</h2>
          <div class="bars">
            @for (x of s.last7; track x.day) {
              <div class="bar"><div class="fill" [style.height.%]="pct(x.count, max7(s))"><span>{{ x.count }}</span></div><label>{{ x.day }}</label></div>
            }
          </div>
        </div>
        <div class="card pad">
          <h2>By status</h2>
          <div class="hb">
            @for (x of s.byStatus; track x.status) {
              <div class="hrow"><span class="small">{{ x.status }}</span><div class="track"><div class="hfill" [style.width.%]="pct(x.count, s.total)"></div></div><b class="small">{{ x.count }}</b></div>
            }
          </div>
        </div>
      </section>
      <section class="two-col">
        <div class="card pad">
          <h2>Top destinations</h2>
          <div class="hb">
            @for (x of s.byCity; track x.city) {
              <div class="hrow"><span class="small">{{ x.city }}</span><div class="track"><div class="hfill alt" [style.width.%]="pct(x.count, s.byCity[0].count)"></div></div><b class="small">{{ x.count }}</b></div>
            }
          </div>
        </div>
        @if (s.fleet; as f) {
          <div class="card pad">
            <h2>Fleet availability</h2>
            <div class="fleet">
              <div><div class="kpi-value">{{ f.vehiclesAvailable }}<span class="unit">/{{ f.vehiclesTotal }}</span></div><span class="small muted">vehicles available</span></div>
              <div><div class="kpi-value">{{ f.driversAvailable }}<span class="unit">/{{ f.driversTotal }}</span></div><span class="small muted">drivers available</span></div>
            </div>
          </div>
        }
      </section>
    } @else { <div class="card pad muted">Loading...</div> }
  `,
  styles: [`
    .bars { display: flex; align-items: flex-end; gap: 10px; height: 190px; margin-top: 18px; }
    .bar { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 6px; }
    .fill { width: 100%; max-width: 44px; background: linear-gradient(180deg, var(--brand-2), var(--brand)); border-radius: 8px 8px 3px 3px; min-height: 4px; position: relative; }
    .fill span { position: absolute; top: -18px; width: 100%; text-align: center; font-size: 11.5px; font-weight: 700; color: var(--slate); }
    .bar label { font-size: 11px; color: var(--muted); }
    .hb { display: flex; flex-direction: column; gap: 11px; margin-top: 16px; }
    .hrow { display: grid; grid-template-columns: 84px 1fr 28px; gap: 10px; align-items: center; }
    .track { background: #eef1f6; border-radius: 99px; height: 9px; overflow: hidden; }
    .hfill { height: 100%; background: var(--brand); border-radius: 99px; }
    .hfill.alt { background: #0ea5a4; }
    .fleet { display: flex; gap: 40px; margin-top: 16px; }
  `]
})
export class DashboardPage {
  private api = inject(ApiService);
  isDriver = inject(AuthService).user()?.role === 'Driver';
  d = signal<Dashboard | null>(null);
  constructor() { this.api.dashboard().subscribe(x => this.d.set(x)); }
  max7(s: Dashboard) { return Math.max(1, ...s.last7.map(x => x.count)); }
  pct(v: number, max: number) { return max ? Math.round((v / max) * 100) : 0; }
}
