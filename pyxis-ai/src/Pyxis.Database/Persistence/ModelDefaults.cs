using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Pyxis.Domain;
namespace Pyxis.Database.Persistence;

internal static class ModelDefaults
{
    internal static EntityTypeBuilder<T> Table<T>(ModelBuilder model, string name, string schema) where T : Entity
    {
        var type = model.Entity<T>();
        type.HasBaseType((Type?)null);
        type.ToTable(name, schema);
        type.HasKey(x => x.Id);
        type.Property(x => x.Version).IsConcurrencyToken();
        foreach (var property in type.Metadata.GetProperties().Where(x => x.ClrType == typeof(string)))
            type.Property(property.Name).HasMaxLength(property.Name == "Code" ? 40 : 10000);
        return type;
    }
}
