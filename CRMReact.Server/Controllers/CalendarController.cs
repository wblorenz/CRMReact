using CRMReact.Domain.Base.Interfaces;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Text;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class CalendarController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;

        public CalendarController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public record CalendarEventItem(
            string Id,
            string Kind, // Activity, Ticket, Deal
            string SubType,
            string Title,
            DateTime Date,
            string? Subtitle,
            string Route,
            bool IsCompleted,
            bool IsOverdue);

        [HttpGet]
        public async Task<ActionResult> GetEvents([FromQuery] DateTime? start, [FromQuery] DateTime? end, CancellationToken cancellationToken = default)
        {
            var events = await BuildEventsAsync(start, end, cancellationToken);
            return Ok(events);
        }

        [HttpGet("export.ics")]
        public async Task<IActionResult> ExportIcs([FromQuery] DateTime? start, [FromQuery] DateTime? end, CancellationToken cancellationToken = default)
        {
            var events = await BuildEventsAsync(start, end, cancellationToken);
            const string crlf = "\r\n";
            var sb = new StringBuilder();
            sb.Append("BEGIN:VCALENDAR").Append(crlf);
            sb.Append("VERSION:2.0").Append(crlf);
            sb.Append("PRODID:-//CRMReact//CRM Calendar//EN").Append(crlf);
            sb.Append("CALSCALE:GREGORIAN").Append(crlf);

            var dtStamp = DateTime.UtcNow.ToString("yyyyMMddTHHmmssZ");
            foreach (var ev in events)
            {
                var day = ev.Date.ToString("yyyyMMdd");
                var nextDay = ev.Date.AddDays(1).ToString("yyyyMMdd");
                sb.Append("BEGIN:VEVENT").Append(crlf);
                sb.Append($"UID:{ev.Kind.ToLowerInvariant()}-{ev.Id}@crmreact").Append(crlf);
                sb.Append($"DTSTAMP:{dtStamp}").Append(crlf);
                sb.Append($"DTSTART;VALUE=DATE:{day}").Append(crlf);
                sb.Append($"DTEND;VALUE=DATE:{nextDay}").Append(crlf);
                sb.Append($"SUMMARY:{EscapeIcs($"[{ev.SubType}] {ev.Title}")}").Append(crlf);
                if (!string.IsNullOrWhiteSpace(ev.Subtitle))
                {
                    sb.Append($"DESCRIPTION:{EscapeIcs(ev.Subtitle)}").Append(crlf);
                }
                sb.Append("END:VEVENT").Append(crlf);
            }

            sb.Append("END:VCALENDAR").Append(crlf);
            var bytes = Encoding.UTF8.GetBytes(sb.ToString());
            return File(bytes, "text/calendar; charset=utf-8", $"crm-calendar-{DateTime.UtcNow:yyyyMMdd}.ics");
        }

        private async Task<List<CalendarEventItem>> BuildEventsAsync(DateTime? start, DateTime? end, CancellationToken cancellationToken)
        {
            var fromDate = (start ?? DateTime.UtcNow.Date.AddMonths(-1)).Date;
            var toDateExclusive = (end ?? DateTime.UtcNow.Date.AddMonths(2)).Date.AddDays(1);
            var today = DateTime.UtcNow.Date;

            var activities = await _unitOfWork.Activities
                .FindByExpression(a => a.DueDate.HasValue && a.DueDate.Value >= fromDate && a.DueDate.Value < toDateExclusive)
                .AsNoTrackingSafe()
                .Select(a => new
                {
                    a.Id,
                    a.Type,
                    a.Subject,
                    DueDate = a.DueDate!.Value,
                    a.IsCompleted,
                    Related = a.Deal != null ? a.Deal.Title
                        : a.Ticket != null ? a.Ticket.Title
                        : a.Account != null ? a.Account.Name
                        : a.Contact != null ? a.Contact.Name : null
                })
                .ToListSafeAsync(cancellationToken);

            var tickets = await _unitOfWork.Tickets
                .FindByExpression(t => t.DueDate.HasValue && t.DueDate.Value >= fromDate && t.DueDate.Value < toDateExclusive)
                .AsNoTrackingSafe()
                .Select(t => new
                {
                    t.Id,
                    t.Title,
                    t.Priority,
                    t.Status,
                    DueDate = t.DueDate!.Value,
                    ContactName = t.Contact != null ? t.Contact.Name : null
                })
                .ToListSafeAsync(cancellationToken);

            var deals = await _unitOfWork.Deals
                .FindByExpression(d => d.ExpectedCloseDate.HasValue && d.ExpectedCloseDate.Value >= fromDate && d.ExpectedCloseDate.Value < toDateExclusive)
                .AsNoTrackingSafe()
                .Select(d => new
                {
                    d.Id,
                    d.Title,
                    d.Stage,
                    d.Value,
                    d.Currency,
                    CloseDate = d.ExpectedCloseDate!.Value,
                    AccountName = d.Account != null ? d.Account.Name : null
                })
                .ToListSafeAsync(cancellationToken);

            var result = new List<CalendarEventItem>();

            foreach (var a in activities)
            {
                result.Add(new CalendarEventItem(
                    a.Id.ToString(),
                    "Activity",
                    a.Type,
                    a.Subject,
                    a.DueDate,
                    a.Related,
                    $"/activities/{a.Id}",
                    a.IsCompleted,
                    !a.IsCompleted && a.DueDate.Date < today));
            }

            foreach (var t in tickets)
            {
                var done = t.Status == "Resolved" || t.Status == "Closed";
                result.Add(new CalendarEventItem(
                    t.Id.ToString(),
                    "Ticket",
                    $"SLA ({t.Priority})",
                    t.Title,
                    t.DueDate,
                    t.ContactName ?? t.Status,
                    $"/tickets/{t.Id}",
                    done,
                    !done && t.DueDate.Date < today));
            }

            foreach (var d in deals)
            {
                var done = d.Stage == "Won" || d.Stage == "Lost";
                result.Add(new CalendarEventItem(
                    d.Id.ToString(),
                    "Deal",
                    $"Close ({d.Stage})",
                    d.Title,
                    d.CloseDate,
                    $"{d.Currency} {d.Value:N2}" + (d.AccountName != null ? $" • {d.AccountName}" : ""),
                    $"/deals/{d.Id}",
                    done,
                    !done && d.CloseDate.Date < today));
            }

            return result.OrderBy(e => e.Date).ThenBy(e => e.Kind).ToList();
        }

        private static string EscapeIcs(string value) =>
            value.Replace("\\", "\\\\").Replace(";", "\\;").Replace(",", "\\,").Replace("\r\n", "\\n").Replace("\r", "\\n").Replace("\n", "\\n");
    }
}
