import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Tracking } from '../core/models';

@Component({
  selector: 'app-track',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    <div class="wrap">
      <a routerLink="/login" class="small muted">&larr; Staff sign in</a>
      <h1>Track your shipment</h1>
      <form class="row" (ngSubmit)="go()">
        <input class="input" name="n" placeholder="e.g. FF-240100" [(ngModel)]="no" />
        <button class="btn">Track</button>
      </form>
      @if (err()) { <div class="error">{{ err() }}</div> }
      @if (t(); as t) {
        <div class="card pad stack">
          <div class="spread"><b class="mono">{{ t.trackingNo }}</b><span class="badge teal">{{ t.status }}</span></div>
          <div class="muted small">{{ t.origin }} &rarr; {{ t.destinationCity }}@if (t.eta) { &middot; ETA {{ t.eta | date:'MMM d' }} }</div>
          <ul class="timeline">@for (e of t.events; track $index) { <li><b>{{ e.status }}</b> <span class="small muted">{{ e.at | date:'MMM d, HH:mm' }}</span>@if (e.note) { <div class="small">{{ e.note }}</div> }</li> }</ul>
        </div>
      }
    </div>
  `,
  styles: [`.wrap { max-width: 520px; margin: 0 auto; padding: 40px 18px; display: flex; flex-direction: column; gap: 16px; } h1 { margin: 0; font-size: 26px; }`]
})
export class TrackPage {
  api = inject(ApiService);
  no = ''; t = signal<Tracking | null>(null); err = signal('');
  constructor() {
    const p = inject(ActivatedRoute).snapshot.paramMap.get('no');
    if (p) { this.no = p; this.go(); }
  }
  go() {
    this.err.set(''); this.t.set(null);
    this.api.track(this.no).subscribe({ next: x => this.t.set(x), error: e => this.err.set(e?.error?.message ?? 'Could not look that up.') });
  }
}
