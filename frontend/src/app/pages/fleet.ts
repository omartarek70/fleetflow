import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Driver, Vehicle } from '../core/models';

@Component({
  selector: 'app-fleet',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <header class="page-head"><div><h1>Fleet</h1><p class="muted small">Vehicles and drivers</p></div></header>
    @if (err()) { <div class="error" style="margin-bottom:12px">{{ err() }}</div> }
    <div class="two-col" style="grid-template-columns:1fr 1fr">
      <div class="card">
        <div class="spread pad"><h2>Vehicles</h2></div>
        <div class="table-wrap"><table class="grid">
          <thead><tr><th>Plate</th><th>Type</th><th>Capacity</th><th>Status</th><th></th></tr></thead>
          <tbody>@for (v of vehicles(); track v.id) {
            <tr><td>{{ v.plate }}</td><td>{{ v.type }}</td><td>{{ v.capacityKg | number }} kg</td>
              <td><span class="badge" [class]="v.status === 'Available' ? 'green' : v.status === 'OnTrip' ? 'teal' : 'amber'">{{ v.status }}</span></td>
              <td>@if (auth.can('Admin')) { <button class="btn ghost small" (click)="toggle(v)">{{ v.status === 'Maintenance' ? 'Back in service' : 'Maintenance' }}</button> }</td></tr>
          }</tbody></table></div>
        @if (auth.can('Admin')) {
          <form class="pad row" style="flex-wrap:wrap" (ngSubmit)="addV()">
            <input class="input" style="flex:1" placeholder="Plate" name="p" [(ngModel)]="vf.plate" />
            <select class="input" style="width:100px" name="t" [(ngModel)]="vf.type"><option>Van</option><option>Pickup</option><option>Truck</option></select>
            <input class="input" style="width:110px" type="number" placeholder="kg" name="c" [(ngModel)]="vf.capacityKg" />
            <button class="btn small">Add vehicle</button>
          </form>
        }
      </div>
      <div class="card">
        <div class="spread pad"><h2>Drivers</h2></div>
        <div class="table-wrap"><table class="grid">
          <thead><tr><th>Name</th><th>Phone</th><th>License</th><th>Status</th></tr></thead>
          <tbody>@for (d of drivers(); track d.id) {
            <tr><td>{{ d.name }}</td><td>{{ d.phone }}</td><td class="mono">{{ d.licenseNo }}</td>
              <td><span class="badge" [class]="d.status === 'Available' ? 'green' : d.status === 'OnTrip' ? 'teal' : ''">{{ d.status }}</span></td></tr>
          }</tbody></table></div>
        @if (auth.can('Admin')) {
          <form class="pad row" style="flex-wrap:wrap" (ngSubmit)="addD()">
            <input class="input" style="flex:1" placeholder="Name" name="n" [(ngModel)]="df.name" />
            <input class="input" style="width:140px" placeholder="Phone" name="ph" [(ngModel)]="df.phone" />
            <input class="input" style="width:120px" placeholder="License" name="l" [(ngModel)]="df.licenseNo" />
            <button class="btn small">Add driver</button>
          </form>
        }
      </div>
    </div>
  `
})
export class FleetPage {
  api = inject(ApiService); auth = inject(AuthService);
  vehicles = signal<Vehicle[]>([]); drivers = signal<Driver[]>([]); err = signal('');
  vf: any = { plate: '', type: 'Van', capacityKg: 1000 }; df: any = { name: '', phone: '', licenseNo: '' };
  constructor() { this.load(); }
  load() { this.api.vehicles().subscribe(x => this.vehicles.set(x)); this.api.drivers().subscribe(x => this.drivers.set(x)); }
  private h = { next: () => { this.err.set(''); this.load(); }, error: (e: any) => this.err.set(e?.error?.message ?? 'Request failed.') };
  addV() { this.api.addVehicle(this.vf).subscribe(this.h); }
  addD() { this.api.addDriver(this.df).subscribe(this.h); }
  toggle(v: Vehicle) { this.api.toggleMaintenance(v.id).subscribe(this.h); }
}
