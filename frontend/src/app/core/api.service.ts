import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE } from './api-base';
import { Dashboard, Driver, Shipment, Tracking, Vehicle, Warehouse } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private u = (p: string) => `${API_BASE}/api/${p}`;

  dashboard() { return this.http.get<Dashboard>(this.u('dashboard')); }
  shipments(status?: string, q?: string) {
    const params: Record<string, string> = {};
    if (status) params['status'] = status;
    if (q) params['q'] = q;
    return this.http.get<Shipment[]>(this.u('shipments'), { params });
  }
  createShipment(body: unknown) { return this.http.post<Shipment>(this.u('shipments'), body); }
  assign(id: number, driverId: number, vehicleId: number) { return this.http.post<Shipment>(this.u(`shipments/${id}/assign`), { driverId, vehicleId }); }
  setStatus(id: number, status: string, note?: string) { return this.http.post<Shipment>(this.u(`shipments/${id}/status`), { status, note }); }
  vehicles() { return this.http.get<Vehicle[]>(this.u('fleet/vehicles')); }
  drivers() { return this.http.get<Driver[]>(this.u('fleet/drivers')); }
  warehouses() { return this.http.get<Warehouse[]>(this.u('fleet/warehouses')); }
  addVehicle(body: unknown) { return this.http.post<Vehicle>(this.u('fleet/vehicles'), body); }
  addDriver(body: unknown) { return this.http.post<Driver>(this.u('fleet/drivers'), body); }
  toggleMaintenance(id: number) { return this.http.post<Vehicle>(this.u(`fleet/vehicles/${id}/maintenance`), {}); }
  track(no: string) { return this.http.get<Tracking>(this.u(`track/${encodeURIComponent(no)}`)); }
}
