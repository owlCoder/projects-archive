using Microsoft.EntityFrameworkCore;
using Pyxis.Contracts;

namespace Pyxis.Database.Persistence;

internal static class QueryPaging
{
    // The query must already be ordered by a unique key so consecutive pages neither repeat nor skip rows.
    public static async Task<Page<T>> ToPage<T>(this IOrderedQueryable<T> ordered, int page, int size, CancellationToken ct)
    {
        var total = await ordered.CountAsync(ct);
        var items = await ordered.Page(page, size).ToListAsync(ct);
        return new(items, page, size, total);
    }

    public static IQueryable<T> Page<T>(this IOrderedQueryable<T> ordered, int page, int size) =>
        ordered.Skip(checked((page - 1) * size)).Take(size);
}
