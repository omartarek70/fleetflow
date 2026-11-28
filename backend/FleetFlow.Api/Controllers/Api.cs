using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using FleetFlow.Api.Data;
using FleetFlow.Api.Models;
using FleetFlow.Api.Services;

namespace FleetFlow.Api.Controllers;

public record LoginRequest(string Email, string Password);
public record UserDto(int Id, string Email, string FullName, string Role, int? DriverId);
public record LoginResponse(string Token, UserDto User);
public record ShipmentRequest(string Customer, int OriginId, string DestinationCity, string DestinationAddress, int WeightKg, decimal Price);
public record AssignRequest(int DriverId, int VehicleId);
public record StatusRequest(string Status, string? Note);
public record VehicleRequest(string Plate, string Type, int CapacityKg);
public record DriverRequest(string Name, string Phone, string LicenseNo);
public record EventDto(string Status, string Note, string By, DateTime At);
public record ShipmentDto(int Id, string TrackingNo, string Customer, string Origin, string DestinationCity, string DestinationAddress,
    int WeightKg, decimal Price, string Status, int? DriverId, string? DriverName, int? VehicleId, string? VehiclePlate, DateTime CreatedAt, DateTime? Eta, List<EventDto> Events);

static class Map
{
    public static ShipmentDto Dto(Shipment s) => new(s.Id, s.TrackingNo, s.Customer, s.Origin?.Name ?? "", s.DestinationCity, s.DestinationAddress,
        s.WeightKg, s.Price, s.Status.ToString(), s.DriverId, s.Driver?.Name, s.VehicleId, s.Vehicle?.Plate, s.CreatedAt, s.Eta,
        s.Events.OrderBy(e => e.At).Select(e => new EventDto(e.Status.ToString(), e.Note, e.By, e.At)).ToList());
    public static IQueryable<Shipment> Full(AppDbContext db) =>
        db.Shipments.Include(s => s.Origin).Include(s => s.Driver).Include(s => s.Vehicle).Include(s => s.Events);
}

[ApiController, Route("api/auth")]
public class AuthController(AppDbContext db, TokenService tokens) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest r)
    {
        var email = r.Email.Trim().ToLowerInvariant();
        var u = await db.Users.FirstOrDefaultAsync(x => x.Email == email);
        if (u == null || !PasswordService.Verify(r.Password, u.PasswordHash)) return Unauthorized(new { message = "Wrong email or password." });
        return new LoginResponse(tokens.Create(u), new UserDto(u.Id, u.Email, u.FullName, u.Role, u.DriverId));
    }

    [Authorize, HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var u = await db.Users.FindAsync(User.UserId());
        return u == null ? Unauthorized() : new UserDto(u.Id, u.Email, u.FullName, u.Role, u.DriverId);
    }
}

[ApiController, Route("api/track")]
public class TrackController(AppDbContext db) : ControllerBase
{
    // Public, no login: customers track by number. Only non-sensitive fields.
    [HttpGet("{no}")]
    public async Task<IActionResult> Track(string no)
    {
        var s = await Map.Full(db).FirstOrDefaultAsync(x => x.TrackingNo == no.Trim().ToUpper());
        if (s == null) return NotFound(new { message = "Tracking number not found." });
        return Ok(new { s.TrackingNo, Origin = s.Origin?.Name, s.DestinationCity, Status = s.Status.ToString(), s.Eta,
            Events = s.Events.OrderBy(e => e.At).Select(e => new { Status = e.Status.ToString(), e.Note, e.At }) });
    }
}

[ApiController, Authorize, Route("api/shipments")]
public class ShipmentsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<List<ShipmentDto>> List([FromQuery] string? status, [FromQuery] string? q)
    {
        var query = Map.Full(db);
        if (User.Role() == "Driver") { var d = User.DriverId(); query = query.Where(s => s.DriverId == d); }
        if (Enum.TryParse<ShipmentStatus>(status, true, out var st)) query = query.Where(s => s.Status == st);
        if (!string.IsNullOrWhiteSpace(q)) { var t = q.Trim().ToLower(); query = query.Where(s => s.TrackingNo.ToLower().Contains(t) || s.Customer.ToLower().Contains(t) || s.DestinationCity.ToLower().Contains(t)); }
        return (await query.OrderByDescending(s => s.CreatedAt).ToListAsync()).Select(Map.Dto).ToList();
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ShipmentDto>> Get(int id)
    {
        var s = await Map.Full(db).FirstOrDefaultAsync(x => x.Id == id);
        if (s == null) return NotFound();
        if (User.Role() == "Driver" && s.DriverId != User.DriverId()) return Forbid();
        return Map.Dto(s);
    }

    [Authorize(Roles = "Admin,Dispatcher"), HttpPost]
    public async Task<ActionResult<ShipmentDto>> Create(ShipmentRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Customer) || r.WeightKg <= 0 || r.Price < 0) return BadRequest(new { message = "Customer, positive weight and price are required." });
        if (!await db.Warehouses.AnyAsync(w => w.Id == r.OriginId)) return BadRequest(new { message = "Unknown origin warehouse." });
        var next = (await db.Shipments.MaxAsync(x => x.Id)) + 240700;
        var s = new Shipment { TrackingNo = $"FF-{next}", Customer = r.Customer.Trim(), OriginId = r.OriginId, DestinationCity = r.DestinationCity.Trim(),
            DestinationAddress = r.DestinationAddress.Trim(), WeightKg = r.WeightKg, Price = r.Price, Eta = DateTime.UtcNow.AddDays(2) };
        s.Events.Add(new ShipmentEvent { Status = ShipmentStatus.Pending, By = User.Identity?.Name ?? "", Note = "Shipment created" });
        db.Shipments.Add(s);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = s.Id }, Map.Dto((await Map.Full(db).FirstAsync(x => x.Id == s.Id))));
    }

    [Authorize(Roles = "Admin,Dispatcher"), HttpPost("{id:int}/assign")]
    public async Task<IActionResult> Assign(int id, AssignRequest r)
    {
        var s = await Map.Full(db).FirstOrDefaultAsync(x => x.Id == id);
        if (s == null) return NotFound();
        if (s.Status is ShipmentStatus.Delivered or ShipmentStatus.Failed) return BadRequest(new { message = "Shipment is already closed." });
        var d = await db.Drivers.FindAsync(r.DriverId); var v = await db.Vehicles.FindAsync(r.VehicleId);
        if (d == null || v == null) return BadRequest(new { message = "Unknown driver or vehicle." });
        if (d.Status == DriverStatus.OffDuty) return BadRequest(new { message = "Driver is off duty." });
        if (v.Status == VehicleStatus.Maintenance) return BadRequest(new { message = "Vehicle is in maintenance." });
        if (s.WeightKg > v.CapacityKg) return BadRequest(new { message = $"Shipment ({s.WeightKg} kg) exceeds vehicle capacity ({v.CapacityKg} kg)." });
        s.DriverId = d.Id; s.VehicleId = v.Id;
        if (s.Status == ShipmentStatus.Pending) s.Status = ShipmentStatus.Assigned;
        s.Events.Add(new ShipmentEvent { Status = s.Status, By = User.Identity?.Name ?? "", Note = $"Assigned to {d.Name} / {v.Plate}" });
        await db.SaveChangesAsync();
        return Ok(Map.Dto(await Map.Full(db).FirstAsync(x => x.Id == id)));
    }

    // Allowed forward transitions only.
    static readonly Dictionary<ShipmentStatus, ShipmentStatus[]> Next = new()
    {
        [ShipmentStatus.Pending] = [],
        [ShipmentStatus.Assigned] = [ShipmentStatus.PickedUp],
        [ShipmentStatus.PickedUp] = [ShipmentStatus.InTransit],
        [ShipmentStatus.InTransit] = [ShipmentStatus.Delivered, ShipmentStatus.Failed],
        [ShipmentStatus.Delivered] = [], [ShipmentStatus.Failed] = []
    };

    [HttpPost("{id:int}/status")]
    public async Task<IActionResult> SetStatus(int id, StatusRequest r)
    {
        var s = await Map.Full(db).FirstOrDefaultAsync(x => x.Id == id);
        if (s == null) return NotFound();
        if (User.Role() == "Driver" && s.DriverId != User.DriverId()) return Forbid();
        if (!Enum.TryParse<ShipmentStatus>(r.Status, true, out var to)) return BadRequest(new { message = "Unknown status." });
        if (!Next[s.Status].Contains(to)) return BadRequest(new { message = $"Cannot move from {s.Status} to {to}." });
        s.Status = to;
        s.Events.Add(new ShipmentEvent { Status = to, By = User.Identity?.Name ?? "", Note = r.Note ?? "" });
        if (s.Driver != null && s.Vehicle != null)
        {
            var open = to is ShipmentStatus.PickedUp or ShipmentStatus.InTransit;
            s.Driver.Status = open ? DriverStatus.OnTrip : DriverStatus.Available;
            s.Vehicle.Status = open ? VehicleStatus.OnTrip : VehicleStatus.Available;
        }
        await db.SaveChangesAsync();
        return Ok(Map.Dto(s));
    }
}

[ApiController, Authorize(Roles = "Admin,Dispatcher"), Route("api/fleet")]
public class FleetController(AppDbContext db) : ControllerBase
{
    [HttpGet("vehicles")] public Task<List<Vehicle>> Vehicles() => db.Vehicles.OrderBy(v => v.Id).ToListAsync();
    [HttpGet("drivers")] public Task<List<Driver>> Drivers() => db.Drivers.OrderBy(v => v.Id).ToListAsync();
    [HttpGet("warehouses")] public Task<List<Warehouse>> Warehouses() => db.Warehouses.ToListAsync();

    [Authorize(Roles = "Admin"), HttpPost("vehicles")]
    public async Task<IActionResult> AddVehicle(VehicleRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Plate) || r.CapacityKg <= 0) return BadRequest(new { message = "Plate and capacity are required." });
        if (await db.Vehicles.AnyAsync(v => v.Plate == r.Plate.Trim())) return Conflict(new { message = "Plate already exists." });
        var v = new Vehicle { Plate = r.Plate.Trim(), Type = r.Type, CapacityKg = r.CapacityKg };
        db.Vehicles.Add(v); await db.SaveChangesAsync(); return Ok(v);
    }

    [Authorize(Roles = "Admin"), HttpPost("drivers")]
    public async Task<IActionResult> AddDriver(DriverRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || string.IsNullOrWhiteSpace(r.LicenseNo)) return BadRequest(new { message = "Name and license are required." });
        var d = new Driver { Name = r.Name.Trim(), Phone = r.Phone, LicenseNo = r.LicenseNo.Trim() };
        db.Drivers.Add(d); await db.SaveChangesAsync(); return Ok(d);
    }

    [Authorize(Roles = "Admin"), HttpPost("vehicles/{id:int}/maintenance")]
    public async Task<IActionResult> ToggleMaintenance(int id)
    {
        var v = await db.Vehicles.FindAsync(id); if (v == null) return NotFound();
        if (v.Status == VehicleStatus.OnTrip) return BadRequest(new { message = "Vehicle is on a trip." });
        v.Status = v.Status == VehicleStatus.Maintenance ? VehicleStatus.Available : VehicleStatus.Maintenance;
        await db.SaveChangesAsync(); return Ok(v);
    }
}

[ApiController, Authorize, Route("api/dashboard")]
public class DashboardController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        IQueryable<Shipment> q = db.Shipments;
        if (User.Role() == "Driver") { var d = User.DriverId(); q = q.Where(s => s.DriverId == d); }
        var list = await q.Select(s => new { s.Status, s.Price, s.CreatedAt, s.DestinationCity }).ToListAsync();
        var delivered = list.Count(s => s.Status == ShipmentStatus.Delivered);
        var closed = list.Count(s => s.Status is ShipmentStatus.Delivered or ShipmentStatus.Failed);
        var byStatus = Enum.GetValues<ShipmentStatus>().Select(x => new { status = x.ToString(), count = list.Count(s => s.Status == x) });
        var byCity = list.GroupBy(s => s.DestinationCity).Select(g => new { city = g.Key, count = g.Count() }).OrderByDescending(x => x.count).Take(6);
        var last7 = Enumerable.Range(0, 7).Select(i => DateTime.UtcNow.Date.AddDays(-6 + i))
            .Select(day => new { day = day.ToString("MMM d"), count = list.Count(s => s.CreatedAt.Date == day) });
        var fleet = User.Role() == "Driver" ? null : new
        {
            vehiclesAvailable = await db.Vehicles.CountAsync(v => v.Status == VehicleStatus.Available),
            vehiclesTotal = await db.Vehicles.CountAsync(),
            driversAvailable = await db.Drivers.CountAsync(v => v.Status == DriverStatus.Available),
            driversTotal = await db.Drivers.CountAsync()
        };
        return Ok(new
        {
            total = list.Count, active = list.Count(s => s.Status is ShipmentStatus.Assigned or ShipmentStatus.PickedUp or ShipmentStatus.InTransit),
            pending = list.Count(s => s.Status == ShipmentStatus.Pending), delivered,
            onTimeRate = closed == 0 ? 0 : Math.Round(100.0 * delivered / closed, 1),
            revenue = User.Role() == "Driver" ? (decimal?)null : list.Where(s => s.Status == ShipmentStatus.Delivered).Sum(s => s.Price),
            byStatus, byCity, last7, fleet
        });
    }
}
