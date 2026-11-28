import { Component, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Driver, Shipment, Vehicle, Warehouse } from '../core/models';

const NEXT: Record<string, string> = { Assigned: 'PickedUp', PickedUp: 'InTransit' };

@Component({
  selector: 'app-shipments',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  template: `
    <header class="page-head">
      <div><h1>Shipments</h1><p class="muted small">{{ rows().length }} shown</p></div>
      @if (auth.can('Admin','Dispatcher')) { <button class="btn" (click)="openNew()">New shipment</button> }
    </header>
    <div class="toolbar">
      <input class="input" placeholder="Search tracking no, customer, city" [(ngModel)]="q" (ngModelChange)="load()" />
      <select class="input" [(ngModel)]="status" (ngModelChange)="load()">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
      </select>
    </div>
    @if (msg()) { <div class="error" style="margin-bottom:12px">{{ msg() }}</div> }
    <div class="card table-wrap">
      <table class="grid">
        <thead><tr><th>Tracking</th><th>Customer</th><th>Route</th><th>Weight</th><th>Driver / vehicle</th><th>Status</th><th></th></tr></thead>
        <tbody>
          @for (s of rows(); track s.id) {
            <tr>
              <td class="mono">{{ s.trackingNo }}</td>
              <td>{{ s.customer }}</td>
              <td>{{ s.origin }} &rarr; {{ s.destinationCity }}</td>
              <td>{{ s.weightKg | number }} kg</td>
              <td>{{ s.driverName ?? 'Unassigned' }}<div class="small muted">{{ s.vehiclePlate ?? '' }}</div></td>
              <td><span class="badge" [class]="cls(s.status)">{{ s.status }}</span></td>
              <td><button class="btn ghost small" (click)="open(s)">Details</button></td>
            </tr>
          } @empty { <tr><td colspan="7" class="muted">No shipments match.</td></tr> }
        </tbody>
      </table>
    </div>

    @if (sel(); as s) {
      <div class="modal-backdrop" (click)="sel.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <header><div><b class="mono">{{ s.trackingNo }}</b><div class="small muted">{{ s.customer }} &middot; {{ s.destinationAddress }}, {{ s.destinationCity }}</div></div>
            <span class="badge" [class]="cls(s.status)">{{ s.status }}</span></header>
          <div class="body">
            @if (err()) { <div class="error">{{ err() }}</div> }
            @if (auth.can('Admin','Dispatcher') && ['Pending','Assigned'].includes(s.status)) {
              <div class="row">
                <select class="input" [(ngModel)]="drv"><option [ngValue]="0">Driver</option>@for (d of drivers(); track d.id) { <option [ngValue]="d.id">{{ d.name }} ({{ d.status }})</option> }</select>
                <select class="input" [(ngModel)]="veh"><option [ngValue]="0">Vehicle</option>@for (v of vehicles(); track v.id) { <option [ngValue]="v.id">{{ v.plate }} {{ v.capacityKg }}kg ({{ v.status }})</option> }</select>
                <button class="btn small" [disabled]="!drv || !veh" (click)="assign(s)">Assign</button>
              </div>
            }
            <div class="row" style="flex-wrap:wrap">
              @if (next(s); as n) { <button class="btn small" (click)="move(s, n)">Mark {{ n }}</button> }
              @if (s.status === 'InTransit') { <button class="btn small" (click)="move(s, 'Delivered')">Mark Delivered</button>
                <button class="btn ghost small" (click)="move(s, 'Failed')">Delivery failed</button> }
            </div>
            <ul class="timeline">
              @for (e of s.events; track $index) { <li><b>{{ e.status }}</b> <span class="small muted">{{ e.at | date:'MMM d, HH:mm' }}</span>
                @if (e.note) { <div class="small">{{ e.note }}</div> }</li> }
            </ul>
          </div>
          <footer><button class="btn ghost" (click)="sel.set(null)">Close</button></footer>
        </div>
      </div>
    }

    @if (creating()) {
      <div class="modal-backdrop" (click)="creating.set(false)">
        <form class="modal" (click)="$event.stopPropagation()" (ngSubmit)="create()">
          <header><b>New shipment</b></header>
          <div class="body">
            @if (err()) { <div class="error">{{ err() }}</div> }
            <div class="field"><label>Customer</label><input class="input" name="c" [(ngModel)]="f.customer" /></div>
            <div class="field"><label>Origin warehouse</label><select class="input" name="o" [(ngModel)]="f.originId">@for (w of warehouses(); track w.id) { <option [ngValue]="w.id">{{ w.name }}</option> }</select></div>
            <div class="row"><div class="field" style="flex:1"><label>Destination city</label><input class="input" name="dc" [(ngModel)]="f.destinationCity" /></div>
              <div class="field" style="flex:1"><label>Address</label><input class="input" name="da" [(ngModel)]="f.destinationAddress" /></div></div>
            <div class="row"><div class="field" style="flex:1"><label>Weight (kg)</label><input class="input" type="number" name="w" [(ngModel)]="f.weightKg" /></div>
              <div class="field" style="flex:1"><label>Price (EGP)</label><input class="input" type="number" name="p" [(ngModel)]="f.price" /></div></div>
          </div>
          <footer><button type="button" class="btn ghost" (click)="creating.set(false)">Cancel</button><button class="btn" type="submit">Create</button></footer>
        </form>
      </div>
    }
  `
})
export class ShipmentsPage {
  api = inject(ApiService);
  auth = inject(AuthService);
  statuses = ['Pending', 'Assigned', 'PickedUp', 'InTransit', 'Delivered', 'Failed'];
  rows = signal<Shipment[]>([]);
  sel = signal<Shipment | null>(null);
  creating = signal(false);
  err = signal(''); msg = signal('');
  drivers = signal<Driver[]>([]); vehicles = signal<Vehicle[]>([]); warehouses = signal<Warehouse[]>([]);
  q = ''; status = ''; drv = 0; veh = 0;
  f: any = { customer: '', originId: 1, destinationCity: '', destinationAddress: '', weightKg: 100, price: 500 };

  constructor() {
    this.load();
    if (this.auth.can('Admin', 'Dispatcher')) {
      this.api.drivers().subscribe(x => this.drivers.set(x));
      this.api.vehicles().subscribe(x => this.vehicles.set(x));
      this.api.warehouses().subscribe(x => this.warehouses.set(x));
    }
  }
  load() { this.api.shipments(this.status, this.q).subscribe(x => this.rows.set(x)); }
  cls(s: string) { return { Delivered: 'green', Failed: 'red', InTransit: 'teal', PickedUp: 'teal', Assigned: 'amber', Pending: '' }[s] ?? ''; }
  next(s: Shipment) { const n = NEXT[s.status]; return n ?? null; }
  open(s: Shipment) { this.err.set(''); this.drv = s.driverId ?? 0; this.veh = s.vehicleId ?? 0; this.sel.set(s); }
  openNew() { this.err.set(''); this.creating.set(true); }
  private done(s: Shipment) { this.sel.set(s); this.err.set(''); this.load(); this.api.drivers().subscribe(x => this.drivers.set(x)); this.api.vehicles().subscribe(x => this.vehicles.set(x)); }
  private fail = (e: any) => this.err.set(e?.error?.message ?? 'Request failed.');
  assign(s: Shipment) { this.api.assign(s.id, this.drv, this.veh).subscribe({ next: r => this.done(r), error: this.fail }); }
  move(s: Shipment, to: string) { this.api.setStatus(s.id, to).subscribe({ next: r => this.done(r), error: this.fail }); }
  create() { this.api.createShipment(this.f).subscribe({ next: () => { this.creating.set(false); this.load(); }, error: this.fail }); }
}
