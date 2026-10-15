using System.Text.RegularExpressions;

namespace Pyxis.Domain;

public static partial class Text
{
    public const int CodeMaxLength = 40;
    public const int NameMaxLength = 200;
    public const int NoteMaxLength = 2000;
    public const int DocumentMaxLength = 10000;

    [GeneratedRegex("^[A-Z0-9][A-Z0-9_-]{0,39}$", RegexOptions.CultureInvariant)]
    private static partial Regex CodePattern();

    public static string Code(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new RuleViolation(ErrorCodes.CodeInvalid, "Code is required.");
        var code = value.Trim().ToUpperInvariant();
        if (!CodePattern().IsMatch(code))
            throw new RuleViolation(ErrorCodes.CodeInvalid, "Code must contain 1–40 letters, digits, _ or -.");
        return code;
    }

    public static string Required(string value, int max = NameMaxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new RuleViolation(ErrorCodes.ValueInvalid, "Value is required.");
        var result = value.Trim();
        if (result.Length > max)
            throw new RuleViolation(ErrorCodes.ValueInvalid, $"Value must contain 1–{max} characters.");
        return result;
    }

    // Only exact, defined member names are accepted; numeric strings and case variants are rejected.
    public static T EnumValue<T>(string value, string errorCode) where T : struct, Enum
    {
        if (!Enum.GetNames<T>().Contains(value, StringComparer.Ordinal))
            throw new RuleViolation(errorCode, "Unknown value.");
        return Enum.Parse<T>(value);
    }
}
