using CRMReact.Domain.Attachments.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AttachmentController : ControllerBase
    {
        private const long MaxFileSizeBytes = 10 * 1024 * 1024; // 10 MB
        private static readonly Dictionary<string, string> ExtensionToMime = new(StringComparer.OrdinalIgnoreCase)
        {
            [".pdf"] = "application/pdf",
            [".png"] = "image/png",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".gif"] = "image/gif",
            [".webp"] = "image/webp",
            [".txt"] = "text/plain",
            [".csv"] = "text/csv",
            [".md"] = "text/plain",
            [".doc"] = "application/msword",
            [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            [".xls"] = "application/vnd.ms-excel",
            [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            [".ppt"] = "application/vnd.ms-powerpoint",
            [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            [".zip"] = "application/zip"
        };

        private static readonly HashSet<string> InlineSafeMimeTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            "image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf"
        };

        private readonly IUnitOfWork _unitOfWork;
        private readonly string _uploadsRoot;
        private readonly string _uploadsRootWithSep;

        public AttachmentController(IUnitOfWork unitOfWork, IConfiguration configuration)
        {
            _unitOfWork = unitOfWork;
            var configured = configuration["Storage:UploadsPath"];
            _uploadsRoot = Path.GetFullPath(string.IsNullOrWhiteSpace(configured) ? "uploads" : configured);
            _uploadsRootWithSep = Path.TrimEndingDirectorySeparator(_uploadsRoot) + Path.DirectorySeparatorChar;
            Directory.CreateDirectory(_uploadsRoot);
        }

        [HttpGet]
        public async Task<ActionResult> List(
            [FromQuery] Guid? accountId,
            [FromQuery] Guid? contactId,
            [FromQuery] Guid? dealId,
            [FromQuery] Guid? ticketId,
            CancellationToken cancellationToken = default)
        {
            if (!accountId.HasValue && !contactId.HasValue && !dealId.HasValue && !ticketId.HasValue)
            {
                return BadRequest("At least one parent entity ID (accountId, contactId, dealId, or ticketId) is required.");
            }

            var query = _unitOfWork.Attachments.FindByExpression(x => true).AsNoTrackingSafe();
            if (accountId.HasValue) query = query.Where(x => x.AccountId == accountId);
            if (contactId.HasValue) query = query.Where(x => x.ContactId == contactId);
            if (dealId.HasValue) query = query.Where(x => x.DealId == dealId);
            if (ticketId.HasValue) query = query.Where(x => x.TicketId == ticketId);

            var list = await query
                .OrderByDescending(x => x.CreatedAt)
                .Select(x => new AttachmentDTO
                {
                    Id = x.Id.ToString(),
                    FileName = x.FileName,
                    ContentType = x.ContentType,
                    SizeBytes = x.SizeBytes,
                    AccountId = x.AccountId.HasValue ? x.AccountId.ToString() : null,
                    ContactId = x.ContactId.HasValue ? x.ContactId.ToString() : null,
                    DealId = x.DealId.HasValue ? x.DealId.ToString() : null,
                    TicketId = x.TicketId.HasValue ? x.TicketId.ToString() : null,
                    CreatedAt = x.CreatedAt,
                    CreatedBy = x.CreatedBy
                })
                .ToListSafeAsync(cancellationToken);

            return Ok(list);
        }

        [HttpPost]
        [RequestSizeLimit(MaxFileSizeBytes)]
        public async Task<ActionResult> Upload(
            IFormFile? file,
            [FromForm] Guid? accountId,
            [FromForm] Guid? contactId,
            [FromForm] Guid? dealId,
            [FromForm] Guid? ticketId,
            CancellationToken cancellationToken = default)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest("A non-empty file is required.");
            }
            if (!accountId.HasValue && !contactId.HasValue && !dealId.HasValue && !ticketId.HasValue)
            {
                return BadRequest("At least one parent entity ID (accountId, contactId, dealId, or ticketId) is required.");
            }
            if (file.Length > MaxFileSizeBytes)
            {
                return BadRequest("File exceeds maximum allowed size of 10 MB.");
            }

            var safeOriginalName = Path.GetFileName(file.FileName);
            var ext = Path.GetExtension(safeOriginalName);
            if (string.IsNullOrWhiteSpace(ext) || !ExtensionToMime.TryGetValue(ext, out var resolvedContentType))
            {
                return BadRequest($"File extension '{ext}' is not allowed.");
            }

            if (safeOriginalName.Length > 260)
            {
                var stemMax = Math.Max(1, 260 - ext.Length);
                var stem = Path.GetFileNameWithoutExtension(safeOriginalName);
                safeOriginalName = stem[..Math.Min(stem.Length, stemMax)] + ext;
            }

            var storedName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
            var fullPath = Path.Combine(_uploadsRoot, storedName);

            await using (var fs = new FileStream(fullPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                await file.CopyToAsync(fs, cancellationToken);
            }

            var attachment = new Attachment
            {
                Id = Guid.NewGuid(),
                FileName = safeOriginalName,
                ContentType = resolvedContentType,
                SizeBytes = file.Length,
                StoredFileName = storedName,
                AccountId = accountId,
                ContactId = contactId,
                DealId = dealId,
                TicketId = ticketId
            };

            try
            {
                _unitOfWork.Attachments.Add(attachment);
                await _unitOfWork.Commit();
            }
            catch
            {
                if (System.IO.File.Exists(fullPath))
                {
                    try { System.IO.File.Delete(fullPath); } catch { /* ignore cleanup error */ }
                }
                throw;
            }

            return Ok(new AttachmentDTO
            {
                Id = attachment.Id.ToString(),
                FileName = attachment.FileName,
                ContentType = attachment.ContentType,
                SizeBytes = attachment.SizeBytes,
                AccountId = attachment.AccountId?.ToString(),
                ContactId = attachment.ContactId?.ToString(),
                DealId = attachment.DealId?.ToString(),
                TicketId = attachment.TicketId?.ToString(),
                CreatedAt = attachment.CreatedAt,
                CreatedBy = attachment.CreatedBy
            });
        }

        [HttpGet("{id:guid}/download")]
        public async Task<IActionResult> Download(Guid id, [FromQuery] bool inline = false, CancellationToken cancellationToken = default)
        {
            var attachment = await _unitOfWork.Attachments.FindByExpression(x => x.Id == id).AsNoTrackingSafe().FirstOrDefaultSafeAsync(cancellationToken);
            if (attachment == null)
            {
                return NotFound();
            }

            var fullPath = Path.GetFullPath(Path.Combine(_uploadsRoot, Path.GetFileName(attachment.StoredFileName)));
            if (!fullPath.StartsWith(_uploadsRootWithSep, StringComparison.OrdinalIgnoreCase) || !System.IO.File.Exists(fullPath))
            {
                return NotFound("File content not found on storage.");
            }

            var ext = Path.GetExtension(attachment.StoredFileName);
            var safeMime = !string.IsNullOrWhiteSpace(ext) && ExtensionToMime.TryGetValue(ext, out var mappedMime)
                ? mappedMime
                : "application/octet-stream";

            Response.Headers.XContentTypeOptions = "nosniff";

            if (inline && InlineSafeMimeTypes.Contains(safeMime))
            {
                if (string.Equals(safeMime, "application/pdf", StringComparison.OrdinalIgnoreCase))
                {
                    Response.Headers.ContentSecurityPolicy = "sandbox";
                }
                return PhysicalFile(fullPath, safeMime);
            }

            return PhysicalFile(fullPath, "application/octet-stream", attachment.FileName);
        }

        [HttpDelete("{id:guid}")]
        public async Task<ActionResult> Delete(Guid id, CancellationToken cancellationToken = default)
        {
            var attachment = await _unitOfWork.Attachments.FindByExpression(x => x.Id == id).FirstOrDefaultSafeAsync(cancellationToken);
            if (attachment == null)
            {
                return NotFound();
            }

            var fullPath = Path.GetFullPath(Path.Combine(_uploadsRoot, Path.GetFileName(attachment.StoredFileName)));
            _unitOfWork.Attachments.Delete(attachment);
            await _unitOfWork.Commit();

            if (fullPath.StartsWith(_uploadsRootWithSep, StringComparison.OrdinalIgnoreCase) && System.IO.File.Exists(fullPath))
            {
                try { System.IO.File.Delete(fullPath); } catch { /* ignore file delete race */ }
            }

            return Ok(new { id });
        }
    }
}
