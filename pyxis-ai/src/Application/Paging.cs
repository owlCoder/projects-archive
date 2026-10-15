using Pyxis.Contracts;
using Pyxis.Domain;

namespace Pyxis.Application;

public static class Paging
{
    public const int MaxPageSize = 100;
    private const int MaxPageNumber = 1_000_000;

    public static void Validate(int page, int size) =>
        Flow.Require(
            page is >= 1 and <= MaxPageNumber && size is >= 1 and <= MaxPageSize,
            ErrorCodes.PaginationInvalid, "Page must be positive and pageSize 1–100.", ErrorKind.Validation);

    public static Page<T> Slice<T>(IEnumerable<T> source, int page, int size)
    {
        Validate(page, size);
        var rows = source.ToArray();
        return new(rows.Skip(checked((page - 1) * size)).Take(size).ToArray(), page, size, rows.Length);
    }

    public static Page<TOut> Map<TIn, TOut>(this Page<TIn> page, Func<TIn, TOut> map) =>
        new(page.Items.Select(map).ToArray(), page.PageNumber, page.PageSize, page.Total);
}
