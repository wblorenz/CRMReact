using CRMReact.Domain.Base.Interfaces;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class DuplicateController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;

        public DuplicateController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public class MergeRequest
        {
            public Guid PrimaryId { get; set; }
            public Guid DuplicateId { get; set; }
        }

        [HttpGet("contacts")]
        public async Task<ActionResult> FindDuplicateContacts(CancellationToken cancellationToken = default)
        {
            var contacts = await _unitOfWork.Contacts
                .FindByExpression(x => true)
                .AsNoTrackingSafe()
                .Select(c => new
                {
                    id = c.Id.ToString(),
                    name = c.Name,
                    email = c.Email,
                    telephone = c.Telephone,
                    jobTitle = c.JobTitle,
                    account = c.Account != null ? c.Account.Name : null,
                    createdAt = c.CreatedAt
                })
                .ToListSafeAsync(cancellationToken);

            var groups = new List<object>();

            var byEmail = contacts
                .Where(c => !string.IsNullOrWhiteSpace(c.email))
                .GroupBy(c => c.email!.Trim().ToLowerInvariant())
                .Where(g => g.Count() > 1);

            var seenPairs = new HashSet<string>();
            foreach (var g in byEmail)
            {
                var key = string.Join("|", g.Select(x => x.id).OrderBy(x => x));
                if (seenPairs.Add(key))
                {
                    groups.Add(new { reason = $"Same email ({g.Key})", records = g.OrderBy(x => x.createdAt).ToList() });
                }
            }

            var byName = contacts
                .GroupBy(c => c.name.Trim().ToLowerInvariant())
                .Where(g => g.Count() > 1);

            foreach (var g in byName)
            {
                var key = string.Join("|", g.Select(x => x.id).OrderBy(x => x));
                if (seenPairs.Add(key))
                {
                    groups.Add(new { reason = $"Same name ({g.Key})", records = g.OrderBy(x => x.createdAt).ToList() });
                }
            }

            return Ok(groups);
        }

        [HttpGet("accounts")]
        public async Task<ActionResult> FindDuplicateAccounts(CancellationToken cancellationToken = default)
        {
            var accounts = await _unitOfWork.Accounts
                .FindByExpression(x => true)
                .AsNoTrackingSafe()
                .Select(a => new
                {
                    id = a.Id.ToString(),
                    name = a.Name,
                    industry = a.Industry,
                    website = a.Website,
                    status = a.Status,
                    contactCount = a.Contacts.Count,
                    createdAt = a.CreatedAt
                })
                .ToListSafeAsync(cancellationToken);

            var groups = accounts
                .GroupBy(a => a.name.Trim().ToLowerInvariant())
                .Where(g => g.Count() > 1)
                .Select(g => new
                {
                    reason = $"Same account name ({g.Key})",
                    records = g.OrderBy(x => x.createdAt).ToList()
                })
                .ToList();

            return Ok(groups);
        }

        [HttpPost("merge-contacts")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> MergeContacts([FromBody] MergeRequest request, CancellationToken cancellationToken = default)
        {
            if (request.PrimaryId == Guid.Empty || request.DuplicateId == Guid.Empty || request.PrimaryId == request.DuplicateId)
            {
                return BadRequest("PrimaryId and DuplicateId must be distinct valid IDs.");
            }

            var primary = await _unitOfWork.Contacts.GetByIdAsync(request.PrimaryId);
            var duplicate = await _unitOfWork.Contacts.GetByIdAsync(request.DuplicateId);
            if (primary == null || duplicate == null) return NotFound("One or both contacts were not found.");

            // Backfill missing fields onto primary
            primary.Email ??= duplicate.Email;
            primary.Telephone ??= duplicate.Telephone;
            primary.JobTitle ??= duplicate.JobTitle;
            primary.Role ??= duplicate.Role;
            primary.Tags ??= duplicate.Tags;
            primary.AccountId ??= duplicate.AccountId;
            if (!string.IsNullOrWhiteSpace(duplicate.Notes))
            {
                var merged = string.IsNullOrWhiteSpace(primary.Notes)
                    ? duplicate.Notes
                    : $"{primary.Notes}\n\n[Merged from {duplicate.Name}]\n{duplicate.Notes}";
                primary.Notes = merged.Length > 2000 ? merged[..2000] : merged;
            }

            // Re-point related records
            var tickets = await _unitOfWork.Tickets.FindByExpression(t => t.ContactId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var t in tickets) t.ContactId = primary.Id;

            var deals = await _unitOfWork.Deals.FindByExpression(d => d.ContactId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var d in deals) d.ContactId = primary.Id;

            var activities = await _unitOfWork.Activities.FindByExpression(a => a.ContactId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var a in activities) a.ContactId = primary.Id;

            var attachments = await _unitOfWork.Attachments.FindByExpression(a => a.ContactId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var a in attachments) a.ContactId = primary.Id;

            _unitOfWork.Contacts.Delete(duplicate);
            await _unitOfWork.Commit();

            return Ok(new
            {
                primaryId = primary.Id.ToString(),
                mergedTickets = tickets.Count,
                mergedDeals = deals.Count,
                mergedActivities = activities.Count,
                mergedAttachments = attachments.Count
            });
        }

        [HttpPost("merge-accounts")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> MergeAccounts([FromBody] MergeRequest request, CancellationToken cancellationToken = default)
        {
            if (request.PrimaryId == Guid.Empty || request.DuplicateId == Guid.Empty || request.PrimaryId == request.DuplicateId)
            {
                return BadRequest("PrimaryId and DuplicateId must be distinct valid IDs.");
            }

            var primary = await _unitOfWork.Accounts.GetByIdAsync(request.PrimaryId);
            var duplicate = await _unitOfWork.Accounts.GetByIdAsync(request.DuplicateId);
            if (primary == null || duplicate == null) return NotFound("One or both accounts were not found.");

            primary.Industry ??= duplicate.Industry;
            primary.Website ??= duplicate.Website;
            primary.Phone ??= duplicate.Phone;
            primary.Address ??= duplicate.Address;
            primary.OwnerId ??= duplicate.OwnerId;
            if (!string.IsNullOrWhiteSpace(duplicate.Notes))
            {
                var merged = string.IsNullOrWhiteSpace(primary.Notes)
                    ? duplicate.Notes
                    : $"{primary.Notes}\n\n[Merged from {duplicate.Name}]\n{duplicate.Notes}";
                primary.Notes = merged.Length > 2000 ? merged[..2000] : merged;
            }

            var contacts = await _unitOfWork.Contacts.FindByExpression(c => c.AccountId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var c in contacts) c.AccountId = primary.Id;

            var deals = await _unitOfWork.Deals.FindByExpression(d => d.AccountId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var d in deals) d.AccountId = primary.Id;

            var activities = await _unitOfWork.Activities.FindByExpression(a => a.AccountId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var a in activities) a.AccountId = primary.Id;

            var attachments = await _unitOfWork.Attachments.FindByExpression(a => a.AccountId == duplicate.Id).ToListSafeAsync(cancellationToken);
            foreach (var a in attachments) a.AccountId = primary.Id;

            _unitOfWork.Accounts.Delete(duplicate);
            await _unitOfWork.Commit();

            return Ok(new
            {
                primaryId = primary.Id.ToString(),
                mergedContacts = contacts.Count,
                mergedDeals = deals.Count,
                mergedActivities = activities.Count,
                mergedAttachments = attachments.Count
            });
        }
    }
}
