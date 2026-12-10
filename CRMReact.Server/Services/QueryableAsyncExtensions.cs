using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Query;

namespace CRMReact.Server.Services
{
    public static class QueryableAsyncExtensions
    {
        public static Task<List<T>> ToListSafeAsync<T>(this IQueryable<T> query, CancellationToken cancellationToken = default)
        {
            if (query.Provider is IAsyncQueryProvider)
            {
                return query.ToListAsync(cancellationToken);
            }
            return Task.FromResult(query.ToList());
        }

        public static Task<int> CountSafeAsync<T>(this IQueryable<T> query, CancellationToken cancellationToken = default)
        {
            if (query.Provider is IAsyncQueryProvider)
            {
                return query.CountAsync(cancellationToken);
            }
            return Task.FromResult(query.Count());
        }

        public static Task<T?> FirstOrDefaultSafeAsync<T>(this IQueryable<T> query, CancellationToken cancellationToken = default)
        {
            if (query.Provider is IAsyncQueryProvider)
            {
                return query.FirstOrDefaultAsync(cancellationToken);
            }
            return Task.FromResult(query.FirstOrDefault());
        }

        public static Task<bool> AnySafeAsync<T>(this IQueryable<T> query, CancellationToken cancellationToken = default)
        {
            if (query.Provider is IAsyncQueryProvider)
            {
                return query.AnyAsync(cancellationToken);
            }
            return Task.FromResult(query.Any());
        }

        public static IQueryable<T> AsNoTrackingSafe<T>(this IQueryable<T> query) where T : class
        {
            if (query.Provider is IAsyncQueryProvider)
            {
                return query.AsNoTracking();
            }
            return query;
        }
    }
}
