using CRMReact.Domain.Base.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SearchController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;

        public SearchController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public IActionResult Search([FromQuery] string? q)
        {
            var term = q?.Trim();
            if (string.IsNullOrWhiteSpace(term))
            {
                return Ok(new
                {
                    accounts = Array.Empty<object>(),
                    contacts = Array.Empty<object>(),
                    tickets = Array.Empty<object>(),
                    deals = Array.Empty<object>(),
                    activities = Array.Empty<object>()
                });
            }

            var accounts = _unitOfWork.Accounts
                .FindByExpression(a => a.Name.Contains(term) || (a.Industry != null && a.Industry.Contains(term)))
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
                .ToList();

            var contacts = _unitOfWork.Contacts
                .FindByExpression(c => c.Name.Contains(term) || (c.Email != null && c.Email.Contains(term)) || (c.JobTitle != null && c.JobTitle.Contains(term)))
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
                .ToList();

            var tickets = _unitOfWork.Tickets
                .FindByExpression(t => t.Title.Contains(term) || t.Description.Contains(term) || (t.Category != null && t.Category.Contains(term)))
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
                .ToList();

            var deals = _unitOfWork.Deals
                .FindByExpression(d => d.Title.Contains(term) || (d.Notes != null && d.Notes.Contains(term)))
                .OrderByDescending(d => (double)d.Value)
                .Take(5)
                .Select(d => new
                {
                    id = d.Id.ToString(),
                    title = d.Title,
                    subtitle = d.Account != null ? d.Account.Name : $"${d.Value:N2}",
                    badge = d.Stage,
                    route = $"/deals/{d.Id}"
                })
                .ToList();

            var activities = _unitOfWork.Activities
                .FindByExpression(a => a.Subject.Contains(term) || (a.Description != null && a.Description.Contains(term)))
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
                .ToList();

            return Ok(new
            {
                accounts,
                contacts,
                tickets,
                deals,
                activities
            });
        }
    }
}
