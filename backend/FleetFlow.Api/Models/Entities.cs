namespace FleetFlow.Api.Models;

public enum ShipmentStatus { Pending, Assigned, PickedUp, InTransit, Delivered, Failed }
public enum VehicleStatus { Available, OnTrip, Maintenance }
public enum DriverStatus { Available, OnTrip, OffDuty }

public class User
{
    public int Id { get; set; }
    public string Email { get; set; } = "";
    public string FullName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = "Dispatcher"; // Admin, Dispatcher, Driver
    public int? DriverId { get; set; }
}

public class Warehouse
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string City { get; set; } = "";
}

public class Vehicle
{
    public int Id { get; set; }
    public string Plate { get; set; } = "";
    public string Type { get; set; } = "Van";
    public int CapacityKg { get; set; }
    public VehicleStatus Status { get; set; } = VehicleStatus.Available;
}

public class Driver
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public string LicenseNo { get; set; } = "";
    public DriverStatus Status { get; set; } = DriverStatus.Available;
}

public class Shipment
{
    public int Id { get; set; }
    public string TrackingNo { get; set; } = "";
    public string Customer { get; set; } = "";
    public int OriginId { get; set; }
    public Warehouse? Origin { get; set; }
    public string DestinationCity { get; set; } = "";
    public string DestinationAddress { get; set; } = "";
    public int WeightKg { get; set; }
    public decimal Price { get; set; }
    public ShipmentStatus Status { get; set; } = ShipmentStatus.Pending;
    public int? DriverId { get; set; }
    public Driver? Driver { get; set; }
    public int? VehicleId { get; set; }
    public Vehicle? Vehicle { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? Eta { get; set; }
    public List<ShipmentEvent> Events { get; set; } = new();
}

public class ShipmentEvent
{
    public int Id { get; set; }
    public int ShipmentId { get; set; }
    public ShipmentStatus Status { get; set; }
    public string Note { get; set; } = "";
    public string By { get; set; } = "";
    public DateTime At { get; set; } = DateTime.UtcNow;
}
