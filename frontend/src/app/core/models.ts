export interface User { id: number; email: string; fullName: string; role: 'Admin' | 'Dispatcher' | 'Driver'; driverId?: number | null; }
export interface LoginResponse { token: string; user: User; }
export interface ShipEvent { status: string; note: string; by: string; at: string; }
export interface Shipment {
  id: number; trackingNo: string; customer: string; origin: string; destinationCity: string; destinationAddress: string;
  weightKg: number; price: number; status: string; driverId?: number; driverName?: string; vehicleId?: number; vehiclePlate?: string;
  createdAt: string; eta?: string; events: ShipEvent[];
}
export interface Vehicle { id: number; plate: string; type: string; capacityKg: number; status: string; }
export interface Driver { id: number; name: string; phone: string; licenseNo: string; status: string; }
export interface Warehouse { id: number; name: string; city: string; }
export interface Dashboard {
  total: number; active: number; pending: number; delivered: number; onTimeRate: number; revenue: number | null;
  byStatus: { status: string; count: number }[]; byCity: { city: string; count: number }[]; last7: { day: string; count: number }[];
  fleet: { vehiclesAvailable: number; vehiclesTotal: number; driversAvailable: number; driversTotal: number } | null;
}
export interface Tracking { trackingNo: string; origin: string; destinationCity: string; status: string; eta?: string; events: { status: string; note: string; at: string }[]; }
