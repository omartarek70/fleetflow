using Microsoft.EntityFrameworkCore;
using FleetFlow.Api.Models;

namespace FleetFlow.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> o) : base(o) { }
    public DbSet<User> Users => Set<User>();
    public DbSet<Warehouse> Warehouses => Set<Warehouse>();
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<Driver> Drivers => Set<Driver>();
    public DbSet<Shipment> Shipments => Set<Shipment>();
    public DbSet<ShipmentEvent> Events => Set<ShipmentEvent>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(u => u.Email).IsUnique();
        b.Entity<Shipment>().HasIndex(s => s.TrackingNo).IsUnique();
        b.Entity<Shipment>().Property(s => s.Status).HasConversion<string>();
        b.Entity<Shipment>().Property(s => s.Price).HasPrecision(18, 2);
        b.Entity<ShipmentEvent>().Property(s => s.Status).HasConversion<string>();
        b.Entity<Vehicle>().Property(s => s.Status).HasConversion<string>();
        b.Entity<Driver>().Property(s => s.Status).HasConversion<string>();
        b.Entity<Shipment>().HasMany(s => s.Events).WithOne().HasForeignKey(e => e.ShipmentId);
    }
}
