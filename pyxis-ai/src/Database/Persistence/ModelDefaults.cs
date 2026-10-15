using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Pyxis.Domain;

namespace Pyxis.Database.Persistence;

internal static class ModelDefaults
{
    // Upper bound for free-text columns unless the entity configuration sets a tighter one.
    public const int TextMaxLength = Text.DocumentMaxLength;
    public const int EnumMaxLength = 40;
    public const int QuantityPrecision = 12;
    public const int QuantityScale = 2;

    private const string CodeProperty = "Code";

    internal static EntityTypeBuilder<T> Table<T>(ModelBuilder model, string name, string schema) where T : Entity
    {
        var type = model.Entity<T>();
        type.HasBaseType((Type?)null);
        type.ToTable(name, schema);
        type.HasKey(x => x.Id);
        type.Property(x => x.Version).IsConcurrencyToken();
        foreach (var property in type.Metadata.GetProperties().Where(x => x.ClrType == typeof(string)))
            type.Property(property.Name).HasMaxLength(property.Name == CodeProperty ? Text.CodeMaxLength : TextMaxLength);
        return type;
    }

    internal static PropertyBuilder<TEnum> AsText<TEnum>(this PropertyBuilder<TEnum> property) where TEnum : struct, Enum
    {
        property.HasConversion<string>().HasMaxLength(EnumMaxLength);
        return property;
    }
}
