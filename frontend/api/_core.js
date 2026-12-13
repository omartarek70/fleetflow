// FleetFlow demo API.
// Runs as a Vercel serverless function (api/[...path].js) and is also importable
// by the browser fallback. Data is seeded in memory per instance; it resets when
// the instance is recycled, which is fine for a read-mostly showcase.
'use strict';

const SECRET = 'fleetflow-demo-signing';
const DEMO_PASSWORD = 'Demo@12345';

/* ---------- tiny helpers (no node-only APIs so the same file runs in a browser) ---------- */
function b64(str) {
  if (typeof Buffer !== 'undefined') return Buffer.from(str, 'utf8').toString('base64url');
  return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64(str) {
  if (typeof Buffer !== 'undefined') return Buffer.from(str, 'base64url').toString('utf8');
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(escape(atob(s)));
}
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}
function makeToken(user) {
  const payload = b64(JSON.stringify({ id: user.id, email: user.email, role: user.role, driverId: user.driverId ?? null, exp: Date.now() + 12 * 3600 * 1000 }));
  return payload + '.' + hash(payload + SECRET);
}
function readToken(header) {
  const raw = String(header || '').replace(/^Bearer\s+/i, '').trim();
  if (!raw) return null;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig || hash(payload + SECRET) !== sig) return null;
  try {
    const claims = JSON.parse(unb64(payload));
    if (!claims.exp || claims.exp < Date.now()) return null;
    return claims;
  } catch { return null; }
}
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const iso = (d) => new Date(d).toISOString();

/* ---------- seed ---------- */
function seed() {
  const now = Date.now();
  const rnd = rng(7);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a));

  const warehouses = [
    { id: 1, name: 'Cairo Hub', city: 'Cairo' },
    { id: 2, name: 'Alexandria Depot', city: 'Alexandria' },
    { id: 3, name: 'Assiut Depot', city: 'Assiut' }
  ];
  const vehicles = [
    { id: 1, plate: 'ق ن ر 4821', type: 'Van', capacityKg: 1200, status: 'Available' },
    { id: 2, plate: 'س ب ج 1930', type: 'Truck', capacityKg: 6000, status: 'Available' },
    { id: 3, plate: 'م ك ط 7745', type: 'Pickup', capacityKg: 900, status: 'Available' },
    { id: 4, plate: 'ع ه د 3308', type: 'Truck', capacityKg: 8000, status: 'Maintenance' },
    { id: 5, plate: 'ف ل ح 5512', type: 'Van', capacityKg: 1500, status: 'Available' }
  ];
  const drivers = [
    { id: 1, name: 'Hassan Ibrahim', phone: '+20 100 555 0101', licenseNo: 'L-448210', status: 'Available' },
    { id: 2, name: 'Mahmoud Saeed', phone: '+20 101 555 0102', licenseNo: 'L-338120', status: 'Available' },
    { id: 3, name: 'Youssef Adel', phone: '+20 102 555 0103', licenseNo: 'L-229871', status: 'Available' },
    { id: 4, name: 'Karim Nabil', phone: '+20 106 555 0104', licenseNo: 'L-110934', status: 'OffDuty' }
  ];
  const users = [
    { id: 1, email: 'admin@fleetflow.demo', fullName: 'Nadia Farouk (Admin)', role: 'Admin', driverId: null },
    { id: 2, email: 'dispatcher@fleetflow.demo', fullName: 'Tarek Mostafa (Dispatcher)', role: 'Dispatcher', driverId: null },
    { id: 3, email: 'driver@fleetflow.demo', fullName: 'Hassan Ibrahim (Driver)', role: 'Driver', driverId: 1 }
  ];

  const customers = ['Delta Pharma', 'Nile Electronics', 'Orascom Foods', 'Zahra Fashion', 'Sphinx Books', 'Mena Hardware', 'Lotus Cosmetics', 'Pyramids Auto Parts'];
  const cities = [
    ['Alexandria', 'Smouha, 12 Fawzy Moaz St'], ['Giza', '6th October, Industrial Zone 3'],
    ['Mansoura', 'El Gomhoria St 45'], ['Tanta', 'El Bahr St 8'],
    ['Minya', 'Corniche El Nile 101'], ['Aswan', 'Sadat St 22'],
    ['Luxor', 'Television St 14'], ['Hurghada', 'Sheraton Rd 7']
  ];
  const statuses = ['Delivered', 'Delivered', 'Delivered', 'InTransit', 'InTransit', 'PickedUp', 'Assigned', 'Pending', 'Pending', 'Failed'];

  const shipments = [];
  for (let i = 0; i < 32; i++) {
    const status = statuses[i % statuses.length];
    const city = pick(cities);
    const createdAt = now - int(0, 14) * 86400000 - int(0, 12) * 3600000;
    const shipment = {
      id: i + 1,
      trackingNo: 'FF-' + (240100 + i * 7),
      customer: pick(customers),
      originId: pick(warehouses).id,
      destinationCity: city[0],
      destinationAddress: city[1],
      weightKg: int(20, 900),
      price: int(300, 4500),
      status,
      driverId: null,
      vehicleId: null,
      createdAt,
      eta: createdAt + 2 * 86400000,
      events: []
    };
    if (status !== 'Pending') {
      shipment.driverId = i % 3 === 0 ? drivers[0].id : pick(drivers.slice(0, 3)).id;
      shipment.vehicleId = pick(vehicles.slice(0, 3)).id;
    }
    const chain = ['Pending'];
    if (status !== 'Pending') chain.push('Assigned');
    if (['PickedUp', 'InTransit', 'Delivered'].includes(status)) chain.push('PickedUp');
    if (['InTransit', 'Delivered'].includes(status)) chain.push('InTransit');
    if (status === 'Delivered') chain.push('Delivered');
    if (status === 'Failed') { chain.push('InTransit'); chain.push('Failed'); }
    let at = createdAt;
    for (const step of chain) {
      shipment.events.push({ status: step, note: step === 'Failed' ? 'Recipient unavailable' : '', by: 'system', at });
      at += 5 * 3600000;
    }
    shipments.push(shipment);
  }

  return { warehouses, vehicles, drivers, users, shipments, seq: 33 };
}

let db = seed();

/* ---------- mapping ---------- */
function shipmentDto(s) {
  const origin = db.warehouses.find((w) => w.id === s.originId);
  const driver = db.drivers.find((d) => d.id === s.driverId);
  const vehicle = db.vehicles.find((v) => v.id === s.vehicleId);
  return {
    id: s.id, trackingNo: s.trackingNo, customer: s.customer, origin: origin ? origin.name : '',
    destinationCity: s.destinationCity, destinationAddress: s.destinationAddress,
    weightKg: s.weightKg, price: s.price, status: s.status,
    driverId: s.driverId ?? null, driverName: driver ? driver.name : null,
    vehicleId: s.vehicleId ?? null, vehiclePlate: vehicle ? vehicle.plate : null,
    createdAt: iso(s.createdAt), eta: s.eta ? iso(s.eta) : null,
    events: s.events.slice().sort((a, b) => a.at - b.at).map((e) => ({ status: e.status, note: e.note, by: e.by, at: iso(e.at) }))
  };
}
function userDto(u) { return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, driverId: u.driverId ?? null }; }

const NEXT = {
  Pending: [], Assigned: ['PickedUp'], PickedUp: ['InTransit'],
  InTransit: ['Delivered', 'Failed'], Delivered: [], Failed: []
};

/* ---------- handler ----------
   handle({ method, path, query, body, auth }) -> { status, body }
   path: '/api/shipments/3/assign' (no query string) */
function handle(req) {
  const method = (req.method || 'GET').toUpperCase();
  const query = req.query || {};
  const body = req.body || {};
  const path = ('/' + String(req.path || '').replace(/^\/+/, '')).replace(/\/+$/, '') || '/';
  const claims = readToken(req.auth);
  const me = claims ? db.users.find((u) => u.id === claims.id) : null;

  const seg = path.split('/').filter(Boolean); // ['api', ...]
  const route = seg.slice(1).join('/');
  const need = (roles) => {
    if (!me) return { status: 401, body: { message: 'Unauthorized' } };
    if (roles && !roles.includes(me.role)) return { status: 403, body: { message: 'Not allowed for your role.' } };
    return null;
  };

  /* ---- auth ---- */
  if (route === 'auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email === email);
    if (!user || String(body.password || '') !== DEMO_PASSWORD) return { status: 401, body: { message: 'Wrong email or password.' } };
    return { status: 200, body: { token: makeToken(user), user: userDto(user) } };
  }
  if (route === 'auth/me' && method === 'GET') {
    const bad = need(); if (bad) return bad;
    return { status: 200, body: userDto(me) };
  }
  if (route === 'health') return { status: 200, body: { status: 'ok', service: 'fleetflow-demo-api', time: iso(Date.now()) } };

  /* ---- public tracking ---- */
  if (seg[1] === 'track' && method === 'GET') {
    const no = decodeURIComponent(seg[2] || '').trim().toUpperCase();
    const s = db.shipments.find((x) => x.trackingNo === no);
    if (!s) return { status: 404, body: { message: 'Tracking number not found.' } };
    const origin = db.warehouses.find((w) => w.id === s.originId);
    return {
      status: 200,
      body: {
        trackingNo: s.trackingNo, origin: origin ? origin.name : '', destinationCity: s.destinationCity,
        status: s.status, eta: s.eta ? iso(s.eta) : null,
        events: s.events.slice().sort((a, b) => a.at - b.at).map((e) => ({ status: e.status, note: e.note, at: iso(e.at) }))
      }
    };
  }

  /* ---- dashboard ---- */
  if (route === 'dashboard' && method === 'GET') {
    const bad = need(); if (bad) return bad;
    let list = db.shipments;
    if (me.role === 'Driver') list = list.filter((s) => s.driverId === me.driverId);
    const delivered = list.filter((s) => s.status === 'Delivered');
    const closed = list.filter((s) => s.status === 'Delivered' || s.status === 'Failed');
    const byStatus = ['Pending', 'Assigned', 'PickedUp', 'InTransit', 'Delivered', 'Failed']
      .map((st) => ({ status: st, count: list.filter((s) => s.status === st).length }));
    const cityCount = {};
    for (const s of list) cityCount[s.destinationCity] = (cityCount[s.destinationCity] || 0) + 1;
    const byCity = Object.keys(cityCount).map((c) => ({ city: c, count: cityCount[c] })).sort((a, b) => b.count - a.count).slice(0, 6);
    const day = 86400000;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const start = today.getTime() - i * day;
      const end = start + day;
      last7.push({
        day: new Date(start).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        count: list.filter((s) => s.createdAt >= start && s.createdAt < end).length
      });
    }
    const fleet = me.role === 'Driver' ? null : {
      vehiclesAvailable: db.vehicles.filter((v) => v.status === 'Available').length,
      vehiclesTotal: db.vehicles.length,
      driversAvailable: db.drivers.filter((d) => d.status === 'Available').length,
      driversTotal: db.drivers.length
    };
    return {
      status: 200,
      body: {
        total: list.length,
        active: list.filter((s) => ['Assigned', 'PickedUp', 'InTransit'].includes(s.status)).length,
        pending: list.filter((s) => s.status === 'Pending').length,
        delivered: delivered.length,
        onTimeRate: closed.length === 0 ? 0 : Math.round((1000 * delivered.length) / closed.length) / 10,
        revenue: me.role === 'Driver' ? null : delivered.reduce((sum, s) => sum + s.price, 0),
        byStatus, byCity, last7, fleet
      }
    };
  }

  /* ---- shipments ---- */
  if (seg[1] === 'shipments') {
    const bad = need(); if (bad) return bad;
    const id = seg[2] ? parseInt(seg[2], 10) : null;

    if (method === 'GET' && !id) {
      let list = db.shipments;
      if (me.role === 'Driver') list = list.filter((s) => s.driverId === me.driverId);
      if (query.status) list = list.filter((s) => s.status.toLowerCase() === String(query.status).toLowerCase());
      if (query.q) {
        const q = String(query.q).trim().toLowerCase();
        list = list.filter((s) => s.trackingNo.toLowerCase().includes(q) || s.customer.toLowerCase().includes(q) || s.destinationCity.toLowerCase().includes(q));
      }
      return { status: 200, body: list.slice().sort((a, b) => b.createdAt - a.createdAt).map(shipmentDto) };
    }

    if (method === 'GET' && id) {
      const s = db.shipments.find((x) => x.id === id);
      if (!s) return { status: 404, body: { message: 'Not found' } };
      if (me.role === 'Driver' && s.driverId !== me.driverId) return { status: 403, body: { message: 'Not allowed for your role.' } };
      return { status: 200, body: shipmentDto(s) };
    }

    if (method === 'POST' && !id) {
      const roleBad = need(['Admin', 'Dispatcher']); if (roleBad) return roleBad;
      const customer = String(body.customer || '').trim();
      const weightKg = Number(body.weightKg);
      const price = Number(body.price);
      if (!customer || !(weightKg > 0) || !(price >= 0)) return { status: 400, body: { message: 'Customer, positive weight and price are required.' } };
      if (!db.warehouses.some((w) => w.id === Number(body.originId))) return { status: 400, body: { message: 'Unknown origin warehouse.' } };
      const next = Math.max(...db.shipments.map((s) => s.id)) + 240700;
      const s = {
        id: db.seq++, trackingNo: 'FF-' + next, customer,
        originId: Number(body.originId),
        destinationCity: String(body.destinationCity || '').trim(),
        destinationAddress: String(body.destinationAddress || '').trim(),
        weightKg, price, status: 'Pending', driverId: null, vehicleId: null,
        createdAt: Date.now(), eta: Date.now() + 2 * 86400000,
        events: [{ status: 'Pending', by: me.fullName, note: 'Shipment created', at: Date.now() }]
      };
      db.shipments.push(s);
      return { status: 201, body: shipmentDto(s) };
    }

    if (method === 'POST' && seg[3] === 'assign' && id) {
      const roleBad = need(['Admin', 'Dispatcher']); if (roleBad) return roleBad;
      const s = db.shipments.find((x) => x.id === id);
      if (!s) return { status: 404, body: { message: 'Not found' } };
      if (s.status === 'Delivered' || s.status === 'Failed') return { status: 400, body: { message: 'Shipment is already closed.' } };
      const driver = db.drivers.find((d) => d.id === Number(body.driverId));
      const vehicle = db.vehicles.find((v) => v.id === Number(body.vehicleId));
      if (!driver || !vehicle) return { status: 400, body: { message: 'Unknown driver or vehicle.' } };
      if (driver.status === 'OffDuty') return { status: 400, body: { message: 'Driver is off duty.' } };
      if (vehicle.status === 'Maintenance') return { status: 400, body: { message: 'Vehicle is in maintenance.' } };
      if (s.weightKg > vehicle.capacityKg) return { status: 400, body: { message: `Shipment (${s.weightKg} kg) exceeds vehicle capacity (${vehicle.capacityKg} kg).` } };
      s.driverId = driver.id; s.vehicleId = vehicle.id;
      if (s.status === 'Pending') s.status = 'Assigned';
      s.events.push({ status: s.status, by: me.fullName, note: `Assigned to ${driver.name} / ${vehicle.plate}`, at: Date.now() });
      return { status: 200, body: shipmentDto(s) };
    }

    if (method === 'POST' && seg[3] === 'status' && id) {
      const s = db.shipments.find((x) => x.id === id);
      if (!s) return { status: 404, body: { message: 'Not found' } };
      if (me.role === 'Driver' && s.driverId !== me.driverId) return { status: 403, body: { message: 'Not allowed for your role.' } };
      const to = String(body.status || '');
      const canonical = ['Pending', 'Assigned', 'PickedUp', 'InTransit', 'Delivered', 'Failed'].find((x) => x.toLowerCase() === to.toLowerCase());
      if (!canonical) return { status: 400, body: { message: 'Unknown status.' } };
      if (!NEXT[s.status].includes(canonical)) return { status: 400, body: { message: `Cannot move from ${s.status} to ${canonical}.` } };
      s.status = canonical;
      s.events.push({ status: canonical, by: me.fullName, note: body.note || '', at: Date.now() });
      if (s.driverId && s.vehicleId) {
        const open = canonical === 'PickedUp' || canonical === 'InTransit';
        const driver = db.drivers.find((d) => d.id === s.driverId);
        const vehicle = db.vehicles.find((v) => v.id === s.vehicleId);
        if (driver) driver.status = open ? 'OnTrip' : 'Available';
        if (vehicle) vehicle.status = open ? 'OnTrip' : 'Available';
      }
      return { status: 200, body: shipmentDto(s) };
    }
  }

  /* ---- fleet ---- */
  if (seg[1] === 'fleet') {
    const bad = need(); if (bad) return bad;
    const what = seg[2];
    if (method === 'GET' && what === 'vehicles') return { status: 200, body: db.vehicles.slice().sort((a, b) => a.id - b.id) };
    if (method === 'GET' && what === 'drivers') return { status: 200, body: db.drivers.slice().sort((a, b) => a.id - b.id) };
    if (method === 'GET' && what === 'warehouses') return { status: 200, body: db.warehouses };

    if (method === 'POST' && what === 'vehicles' && !seg[3]) {
      const roleBad = need(['Admin']); if (roleBad) return roleBad;
      const plate = String(body.plate || '').trim();
      const capacityKg = Number(body.capacityKg);
      if (!plate || !(capacityKg > 0)) return { status: 400, body: { message: 'Plate and capacity are required.' } };
      if (db.vehicles.some((v) => v.plate === plate)) return { status: 409, body: { message: 'Plate already exists.' } };
      const v = { id: Math.max(...db.vehicles.map((x) => x.id)) + 1, plate, type: body.type || 'Van', capacityKg, status: 'Available' };
      db.vehicles.push(v);
      return { status: 200, body: v };
    }
    if (method === 'POST' && what === 'drivers') {
      const roleBad = need(['Admin']); if (roleBad) return roleBad;
      const name = String(body.name || '').trim();
      const licenseNo = String(body.licenseNo || '').trim();
      if (!name || !licenseNo) return { status: 400, body: { message: 'Name and license are required.' } };
      const d = { id: Math.max(...db.drivers.map((x) => x.id)) + 1, name, phone: body.phone || '', licenseNo, status: 'Available' };
      db.drivers.push(d);
      return { status: 200, body: d };
    }
    if (method === 'POST' && what === 'vehicles' && seg[4] === 'maintenance') {
      const roleBad = need(['Admin']); if (roleBad) return roleBad;
      const v = db.vehicles.find((x) => x.id === parseInt(seg[3], 10));
      if (!v) return { status: 404, body: { message: 'Not found' } };
      if (v.status === 'OnTrip') return { status: 400, body: { message: 'Vehicle is on a trip.' } };
      v.status = v.status === 'Maintenance' ? 'Available' : 'Maintenance';
      return { status: 200, body: v };
    }
  }

  return { status: 404, body: { message: `No demo route for ${method} ${path}` } };
}

module.exports = { handle, seed: () => { db = seed(); return db; }, _db: () => db };
