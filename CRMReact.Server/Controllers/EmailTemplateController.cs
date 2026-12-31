using AutoMapper;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.EmailTemplates.Entities;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;
using System.Security.Claims;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class EmailTemplateController : AppController<EmailTemplate, EmailTemplateDTO>
    {
        public EmailTemplateController(IUnitOfWork unitOfWork, IMapper mapper)
            : base(unitOfWork, unitOfWork.EmailTemplates, mapper)
        {
        }

        protected override Expression<Func<EmailTemplate, EmailTemplateDTO>> SelectExpression => x => new EmailTemplateDTO
        {
            Id = x.Id.ToString(),
            Name = x.Name,
            Category = x.Category,
            Subject = x.Subject,
            Body = x.Body,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<EmailTemplate, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Name.Contains(filter) || x.Subject.Contains(filter) || x.Category.Contains(filter);
        }

        public class RenderTemplateRequest
        {
            public Guid? ContactId { get; set; }
            public Guid? AccountId { get; set; }
            public Guid? DealId { get; set; }
            public string? Subject { get; set; }
            public string? Body { get; set; }
            public string? RecipientEmail { get; set; }
        }

        [HttpPost("{id:guid}/render")]
        [Authorize]
        public async Task<ActionResult> Render(Guid id, [FromBody] RenderTemplateRequest request, CancellationToken cancellationToken = default)
        {
            var template = await Repository.FindByExpression(x => x.Id == id).AsNoTrackingSafe().FirstOrDefaultSafeAsync(cancellationToken);
            if (template == null) return NotFound();

            var (subject, body, recipientEmail) = await MergeAsync(template, request, cancellationToken);
            return Ok(new { subject, body, recipientEmail });
        }

        [HttpPost("{id:guid}/log-sent")]
        [Authorize]
        public async Task<ActionResult> LogSent(Guid id, [FromBody] RenderTemplateRequest request, CancellationToken cancellationToken = default)
        {
            var template = await Repository.FindByExpression(x => x.Id == id).AsNoTrackingSafe().FirstOrDefaultSafeAsync(cancellationToken);
            if (template == null) return NotFound();

            var (mergedSubject, mergedBody, mergedRecipient) = await MergeAsync(template, request, cancellationToken);
            var subject = string.IsNullOrWhiteSpace(request.Subject) ? mergedSubject : request.Subject.Trim();
            var body = string.IsNullOrWhiteSpace(request.Body) ? mergedBody : request.Body;
            var recipientEmail = string.IsNullOrWhiteSpace(request.RecipientEmail) ? mergedRecipient : request.RecipientEmail.Trim();

            var fullDescription = string.IsNullOrWhiteSpace(recipientEmail) ? body : $"To: {recipientEmail}\n\n{body}";
            var uidStr = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            Guid? ownerId = Guid.TryParse(uidStr, out var parsed) ? parsed : null;

            var activity = new Activity
            {
                Id = Guid.NewGuid(),
                Type = "Email",
                Subject = subject.Length > 200 ? subject[..200] : subject,
                Description = fullDescription.Length > 4000 ? fullDescription[..4000] : fullDescription,
                IsCompleted = true,
                CompletedAt = DateTime.UtcNow,
                AccountId = request.AccountId,
                ContactId = request.ContactId,
                DealId = request.DealId,
                OwnerId = ownerId
            };

            UnitOfWork.Activities.Add(activity);
            await UnitOfWork.Commit();

            return Ok(new { activityId = activity.Id.ToString(), subject, body, recipientEmail });
        }

        private async Task<(string Subject, string Body, string? RecipientEmail)> MergeAsync(
            EmailTemplate template,
            RenderTemplateRequest request,
            CancellationToken cancellationToken)
        {
            var contact = request.ContactId.HasValue
                ? await UnitOfWork.Contacts.FindByExpression(c => c.Id == request.ContactId.Value)
                    .AsNoTrackingSafe()
                    .Select(c => new { c.Name, c.Email, c.JobTitle, c.AccountId, AccountName = c.Account != null ? c.Account.Name : null })
                    .FirstOrDefaultSafeAsync(cancellationToken)
                : null;

            var accountId = request.AccountId ?? contact?.AccountId;
            var account = accountId.HasValue
                ? await UnitOfWork.Accounts.FindByExpression(a => a.Id == accountId.Value)
                    .AsNoTrackingSafe()
                    .Select(a => new { a.Name, a.Industry, a.Website })
                    .FirstOrDefaultSafeAsync(cancellationToken)
                : null;

            var deal = request.DealId.HasValue
                ? await UnitOfWork.Deals.FindByExpression(d => d.Id == request.DealId.Value)
                    .AsNoTrackingSafe()
                    .Select(d => new { d.Title, d.Value, d.Currency, d.Stage })
                    .FirstOrDefaultSafeAsync(cancellationToken)
                : null;

            var firstName = string.IsNullOrWhiteSpace(contact?.Name)
                ? "there"
                : contact!.Name.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? contact.Name;

            var replacements = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["{{contact.name}}"] = contact?.Name ?? "there",
                ["{{contact.firstName}}"] = firstName,
                ["{{contact.email}}"] = contact?.Email ?? "",
                ["{{contact.jobTitle}}"] = contact?.JobTitle ?? "",
                ["{{account.name}}"] = account?.Name ?? contact?.AccountName ?? "",
                ["{{account.industry}}"] = account?.Industry ?? "",
                ["{{deal.title}}"] = deal?.Title ?? "",
                ["{{deal.value}}"] = deal != null ? $"{deal.Currency} {deal.Value:N2}" : "",
                ["{{deal.stage}}"] = deal?.Stage ?? "",
                ["{{user.name}}"] = User?.Identity?.Name ?? "CRM Team"
            };

            string Apply(string input)
            {
                var result = input;
                foreach (var kv in replacements)
                {
                    result = result.Replace(kv.Key, kv.Value, StringComparison.OrdinalIgnoreCase);
                }
                return result;
            }

            return (Apply(template.Subject), Apply(template.Body), contact?.Email);
        }
    }
}
