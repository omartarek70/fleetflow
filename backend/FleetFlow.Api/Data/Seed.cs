using FleetFlow.Api.Models;
using FleetFlow.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace FleetFlow.Api.Data;

public static class Seed
{
    public static async Task RunAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;
        var rnd = new Random(7);
        var wh = new[] {
            new Warehouse { Name = "Cairo Hub", City = "Cairo" },
            new Warehouse { Name = "Alexandria Depot", City = "Alexandria" },
            new Warehouse { Name = "Assiut Depot", City = "Assiut" } };
        db.Warehouses.AddRange(wh);
        var vehicles = new[] {
            new Vehicle { Plate = "ق ن ر 4821", Type = "Van", CapacityKg = 1200 },
            new Vehicle { Plate = "س ب ج 1930", Type = "Truck", CapacityKg = 6000 },
            new Vehicle { Plate = "م ك ط 7745", Type = "Pickup", CapacityKg = 900 },
            new Vehicle { Plate = "ع ه د 3308", Type = "Truck", CapacityKg = 8000, Status = VehicleStatus.Maintenance },
            new Vehicle { Plate = "ف ل ح 5512", Type = "Van", CapacityKg = 1500 } };
        db.Vehicles.AddRange(vehicles);
        var drivers = new[] {
            new Driver { Name = "Hassan Ibrahim", Phone = "+20 100 555 0101", LicenseNo = "L-448210" },
            new Driver { Name = "Mahmoud Saeed", Phone = "+20 101 555 0102", LicenseNo = "L-338120" },
            new Driver { Name = "Youssef Adel", Phone = "+20 102 555 0103", LicenseNo = "L-229871" },
            new Driver { Name = "Karim Nabil", Phone = "+20 106 555 0104", LicenseNo = "L-110934", Status = DriverStatus.OffDuty } };
        db.Drivers.AddRange(drivers);
        await db.SaveChangesAsync();

        db.Users.AddRange(
            new User { Email = "admin@fleetflow.demo", FullName = "Nadia Farouk (Admin)", Role = "Admin", PasswordHash = PasswordService.Hash("Demo@12345") },
            new User { Email = "dispatcher@fleetflow.demo", FullName = "Tarek Mostafa (Dispatcher)", Role = "Dispatcher", PasswordHash = PasswordService.Hash("Demo@12345") },
            new User { Email = "driver@fleetflow.demo", FullName = "Hassan Ibrahim (Driver)", Role = "Driver", DriverId = drivers[0].Id, PasswordHash = PasswordService.Hash("Demo@12345") });

        var customers = new[] { "Delta Pharma", "Nile Electronics", "Orascom Foods", "Zahra Fashion", "Sphinx Books", "Mena Hardware", "Lotus Cosmetics", "Pyramids Auto Parts" };
        var cities = new[] { ("Alexandria", "Smouha, 12 Fawzy Moaz St"), ("Giza", "6th October, Industrial Zone 3"), ("Mansoura", "El Gomhoria St 45"), ("Tanta", "El Bahr St 8"), ("Minya", "Corniche El Nile 101"), ("Aswan", "Sadat St 22"), ("Luxor", "Television St 14"), ("Hurghada", "Sheraton Rd 7") };
        var statuses = new[] { ShipmentStatus.Delivered, ShipmentStatus.Delivered, ShipmentStatus.Delivered, ShipmentStatus.InTransit, ShipmentStatus.InTransit, ShipmentStatus.PickedUp, ShipmentStatus.Assigned, ShipmentStatus.Pending, ShipmentStatus.Pending, ShipmentStatus.Failed };
        for (int i = 0; i < 32; i++)
        {
            var st = statuses[i % statuses.Length];
            var c = cities[rnd.Next(cities.Length)];
            var created = DateTime.UtcNow.AddDays(-rnd.Next(0, 14)).AddHours(-rnd.Next(0, 12));
            var s = new Shipment
            {
                TrackingNo = $"FF-{240100 + i * 7}",
                Customer = customers[rnd.Next(customers.Length)],
                OriginId = wh[rnd.Next(wh.Length)].Id,
                DestinationCity = c.Item1, DestinationAddress = c.Item2,
                WeightKg = rnd.Next(20, 900),
                Price = rnd.Next(300, 4500),
                Status = st, CreatedAt = created,
                Eta = created.AddDays(2)
            };
            if (st != ShipmentStatus.Pending)
            {
                var d = i % 3 == 0 ? drivers[0] : drivers[rnd.Next(3)];
                s.DriverId = d.Id; s.VehicleId = vehicles[rnd.Next(3)].Id;
            }
            var chain = new List<ShipmentStatus> { ShipmentStatus.Pending };
            if (st != ShipmentStatus.Pending) chain.Add(ShipmentStatus.Assigned);
            if (st is ShipmentStatus.PickedUp or ShipmentStatus.InTransit or ShipmentStatus.Delivered) chain.Add(ShipmentStatus.PickedUp);
            if (st is ShipmentStatus.InTransit or ShipmentStatus.Delivered) chain.Add(ShipmentStatus.InTransit);
            if (st == ShipmentStatus.Delivered) chain.Add(ShipmentStatus.Delivered);
            if (st == ShipmentStatus.Failed) { chain.Add(ShipmentStatus.InTransit); chain.Add(ShipmentStatus.Failed); }
            var t = created;
            foreach (var x in chain) { s.Events.Add(new ShipmentEvent { Status = x, At = t, By = "system", Note = x == ShipmentStatus.Failed ? "Recipient unavailable" : "" }); t = t.AddHours(5); }
            db.Shipments.Add(s);
        }
        await db.SaveChangesAsync();
    }
}
