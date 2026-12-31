using CRMReact.Domain.Base.Interfaces;

namespace CRMReact.Server.Services
{
    public interface IGlobalSearchService
    {
        Task<object> SearchAsync(string? query, CancellationToken cancellationToken = default);
    }

    public class GlobalSearchService : IGlobalSearchService
    {
        private readonly IUnitOfWork _unitOfWork;

        public GlobalSearchService(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public async Task<object> SearchAsync(string? query, CancellationToken cancellationToken = default)
        {
            var term = query?.Trim();
            if (string.IsNullOrWhiteSpace(term))
            {
                return new
                {
                    accounts = Array.Empty<object>(),
                    contacts = Array.Empty<object>(),
                    tickets = Array.Empty<object>(),
                    deals = Array.Empty<object>(),
                    activities = Array.Empty<object>()
                };
            }

            var accounts = await _unitOfWork.Accounts
                .FindByExpression(a => a.Name.Contains(term) || (a.Industry != null && a.Industry.Contains(term)))
                .AsNoTrackingSafe()
                .OrderBy(a => a.Name)
                .Take(5)
                .Select(a => new
                {
                    id = a.Id.ToString(),
                    title = a.Name,
                    subtitle = a.Industry ?? a.Website ?? "Account",
                    badge = a.Status,
                    route = $"/accounts/{a.Id}"
                })
                .ToListSafeAsync(cancellationToken);

            var contacts = await _unitOfWork.Contacts
                .FindByExpression(c => c.Name.Contains(term) || (c.Email != null && c.Email.Contains(term)) || (c.JobTitle != null && c.JobTitle.Contains(term)))
                .AsNoTrackingSafe()
                .OrderBy(c => c.Name)
                .Take(5)
                .Select(c => new
                {
                    id = c.Id.ToString(),
                    title = c.Name,
                    subtitle = c.Email ?? c.JobTitle ?? "Contact",
                    badge = c.Account != null ? c.Account.Name : c.Role,
                    route = $"/contacts/{c.Id}"
                })
                .ToListSafeAsync(cancellationToken);

            var tickets = await _unitOfWork.Tickets
                .FindByExpression(t => t.Title.Contains(term) || t.Description.Contains(term) || (t.Category != null && t.Category.Contains(term)))
                .AsNoTrackingSafe()
                .OrderByDescending(t => t.CreatedAt)
                .Take(5)
                .Select(t => new
                {
                    id = t.Id.ToString(),
                    title = t.Title,
                    subtitle = t.Contact != null ? t.Contact.Name : (t.Category ?? "Ticket"),
                    badge = t.Status,
                    route = $"/tickets/{t.Id}"
                })
                .ToListSafeAsync(cancellationToken);

            var deals = await _unitOfWork.Deals
                .FindByExpression(d => d.Title.Contains(term) || (d.Notes != null && d.Notes.Contains(term)))
                .AsNoTrackingSafe()
                .OrderByDescending(d => (double)d.Value)
                .Take(5)
                .Select(d => new
                {
                    id = d.Id.ToString(),
                    title = d.Title,
                    subtitle = d.Account != null ? d.Account.Name : $"{(string.IsNullOrEmpty(d.Currency) ? "USD" : d.Currency)} {d.Value:N2}",
                    badge = d.Stage,
                    route = $"/deals/{d.Id}"
                })
                .ToListSafeAsync(cancellationToken);

            var activities = await _unitOfWork.Activities
                .FindByExpression(a => a.Subject.Contains(term) || (a.Description != null && a.Description.Contains(term)))
                .AsNoTrackingSafe()
                .OrderByDescending(a => a.CreatedAt)
                .Take(5)
                .Select(a => new
                {
                    id = a.Id.ToString(),
                    title = a.Subject,
                    subtitle = a.Type,
                    badge = a.IsCompleted ? "Completed" : "Open",
                    route = $"/activities/{a.Id}"
                })
                .ToListSafeAsync(cancellationToken);

            return new
            {
                accounts,
                contacts,
                tickets,
                deals,
                activities
            };
        }
    }
}
