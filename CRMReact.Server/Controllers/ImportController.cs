using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ImportController : ControllerBase
    {
        private const int MaxCsvBytes = 2 * 1024 * 1024; // 2 MB
        private const int MaxImportRows = 2000;
        private readonly IUnitOfWork _unitOfWork;

        public ImportController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public class CsvPreviewRequest
        {
            public string EntityType { get; set; } = "Contacts"; // Accounts, Contacts, Deals
            public string CsvContent { get; set; } = string.Empty;
        }

        public class CsvExecuteRequest
        {
            public string EntityType { get; set; } = "Contacts";
            public string CsvContent { get; set; } = string.Empty;
            public Dictionary<string, string> ColumnMapping { get; set; } = new();
            public bool SkipDuplicates { get; set; } = true;
        }

        [HttpPost("preview")]
        [RequestSizeLimit(MaxCsvBytes)]
        public ActionResult Preview([FromBody] CsvPreviewRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.CsvContent))
            {
                return BadRequest("CSV content is empty.");
            }
            if (request.CsvContent.Length > MaxCsvBytes)
            {
                return BadRequest("CSV content exceeds maximum allowed size of 2 MB.");
            }

            var rows = ParseCsv(request.CsvContent);
            if (rows.Count < 1)
            {
                return BadRequest("Could not parse CSV headers.");
            }

            var headers = rows[0].Select(h => h.Trim()).ToList();
            var dataRows = rows.Skip(1).Where(r => r.Any(c => !string.IsNullOrWhiteSpace(c))).ToList();
            if (dataRows.Count > MaxImportRows)
            {
                return BadRequest($"CSV exceeds maximum of {MaxImportRows} rows per import.");
            }
            var sample = dataRows.Take(5).Select(r =>
            {
                var dict = new Dictionary<string, string>();
                for (int i = 0; i < headers.Count; i++)
                {
                    dict[headers[i]] = i < r.Count ? r[i].Trim() : string.Empty;
                }
                return dict;
            }).ToList();

            return Ok(new
            {
                headers,
                totalRows = dataRows.Count,
                sampleRows = sample
            });
        }

        [HttpPost("execute")]
        [RequestSizeLimit(MaxCsvBytes)]
        public async Task<ActionResult> Execute([FromBody] CsvExecuteRequest request, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(request.CsvContent))
            {
                return BadRequest("CSV content is empty.");
            }
            if (request.CsvContent.Length > MaxCsvBytes)
            {
                return BadRequest("CSV content exceeds maximum allowed size of 2 MB.");
            }

            var rows = ParseCsv(request.CsvContent);
            if (rows.Count < 2)
            {
                return BadRequest("CSV must contain headers and at least one data row.");
            }

            var headers = rows[0].Select(h => h.Trim()).ToList();
            var dataRows = rows.Skip(1).Where(r => r.Any(c => !string.IsNullOrWhiteSpace(c))).ToList();
            if (dataRows.Count > MaxImportRows)
            {
                return BadRequest($"CSV exceeds maximum of {MaxImportRows} rows per import.");
            }

            static bool TryValidateRow(object entity, int rowNumber, List<string> errs)
            {
                var validationResults = new List<ValidationResult>();
                if (!Validator.TryValidateObject(entity, new ValidationContext(entity), validationResults, validateAllProperties: true))
                {
                    var msg = string.Join("; ", validationResults.Select(v => v.ErrorMessage).Where(m => !string.IsNullOrWhiteSpace(m)));
                    errs.Add($"Row {rowNumber}: {msg}");
                    return false;
                }
                return true;
            }

            string? GetField(List<string> row, string targetField)
            {
                if (!request.ColumnMapping.TryGetValue(targetField, out var csvHeader) || string.IsNullOrWhiteSpace(csvHeader))
                {
                    return null;
                }
                var idx = headers.FindIndex(h => string.Equals(h, csvHeader, StringComparison.OrdinalIgnoreCase));
                if (idx < 0 || idx >= row.Count) return null;
                var val = row[idx].Trim();
                return string.IsNullOrEmpty(val) ? null : val;
            }

            int created = 0;
            int skipped = 0;
            var errors = new List<string>();

            switch (request.EntityType.ToLowerInvariant())
            {
                case "accounts":
                    {
                        var existingNames = (await _unitOfWork.Accounts
                            .FindByExpression(x => true)
                            .AsNoTrackingSafe()
                            .Select(x => x.Name)
                            .ToListSafeAsync(cancellationToken))
                            .Select(n => n.Trim().ToLowerInvariant())
                            .ToHashSet();

                        for (int i = 0; i < dataRows.Count; i++)
                        {
                            var name = GetField(dataRows[i], "Name");
                            if (string.IsNullOrWhiteSpace(name))
                            {
                                errors.Add($"Row {i + 2}: missing required Account Name.");
                                continue;
                            }
                            if (request.SkipDuplicates && existingNames.Contains(name.ToLowerInvariant()))
                            {
                                skipped++;
                                continue;
                            }

                            var accountEntity = new Account
                            {
                                Id = Guid.NewGuid(),
                                Name = name,
                                Industry = GetField(dataRows[i], "Industry"),
                                Website = GetField(dataRows[i], "Website"),
                                Phone = GetField(dataRows[i], "Phone"),
                                Address = GetField(dataRows[i], "Address"),
                                Status = GetField(dataRows[i], "Status") ?? "Prospect",
                                Notes = GetField(dataRows[i], "Notes")
                            };
                            if (!TryValidateRow(accountEntity, i + 2, errors)) continue;
                            _unitOfWork.Accounts.Add(accountEntity);
                            existingNames.Add(name.ToLowerInvariant());
                            created++;
                        }
                        break;
                    }

                case "contacts":
                    {
                        var existingEmails = (await _unitOfWork.Contacts
                            .FindByExpression(x => x.Email != null)
                            .AsNoTrackingSafe()
                            .Select(x => x.Email!)
                            .ToListSafeAsync(cancellationToken))
                            .Select(e => e.Trim().ToLowerInvariant())
                            .ToHashSet();

                        var accountsByName = (await _unitOfWork.Accounts
                            .FindByExpression(x => true)
                            .AsNoTrackingSafe()
                            .Select(x => new { x.Id, x.Name })
                            .ToListSafeAsync(cancellationToken))
                            .GroupBy(a => a.Name.Trim().ToLowerInvariant())
                            .ToDictionary(g => g.Key, g => g.First().Id);

                        for (int i = 0; i < dataRows.Count; i++)
                        {
                            var name = GetField(dataRows[i], "Name");
                            if (string.IsNullOrWhiteSpace(name))
                            {
                                errors.Add($"Row {i + 2}: missing required Contact Name.");
                                continue;
                            }
                            var email = GetField(dataRows[i], "Email");
                            if (request.SkipDuplicates && !string.IsNullOrWhiteSpace(email) && existingEmails.Contains(email.ToLowerInvariant()))
                            {
                                skipped++;
                                continue;
                            }

                            Guid? accountId = null;
                            var accountName = GetField(dataRows[i], "Account");
                            if (!string.IsNullOrWhiteSpace(accountName) && accountsByName.TryGetValue(accountName.ToLowerInvariant(), out var foundAccId))
                            {
                                accountId = foundAccId;
                            }

                            var contactEntity = new Contact
                            {
                                Id = Guid.NewGuid(),
                                Name = name,
                                Email = email,
                                Telephone = GetField(dataRows[i], "Telephone"),
                                JobTitle = GetField(dataRows[i], "JobTitle"),
                                Role = GetField(dataRows[i], "Role"),
                                Tags = GetField(dataRows[i], "Tags"),
                                AccountId = accountId
                            };
                            if (!TryValidateRow(contactEntity, i + 2, errors)) continue;
                            _unitOfWork.Contacts.Add(contactEntity);
                            if (!string.IsNullOrWhiteSpace(email)) existingEmails.Add(email.ToLowerInvariant());
                            created++;
                        }
                        break;
                    }

                case "deals":
                    {
                        var existingTitles = (await _unitOfWork.Deals
                            .FindByExpression(x => true)
                            .AsNoTrackingSafe()
                            .Select(x => x.Title)
                            .ToListSafeAsync(cancellationToken))
                            .Select(t => t.Trim().ToLowerInvariant())
                            .ToHashSet();

                        var accountsByName = (await _unitOfWork.Accounts
                            .FindByExpression(x => true)
                            .AsNoTrackingSafe()
                            .Select(x => new { x.Id, x.Name })
                            .ToListSafeAsync(cancellationToken))
                            .GroupBy(a => a.Name.Trim().ToLowerInvariant())
                            .ToDictionary(g => g.Key, g => g.First().Id);

                        for (int i = 0; i < dataRows.Count; i++)
                        {
                            var title = GetField(dataRows[i], "Title");
                            if (string.IsNullOrWhiteSpace(title))
                            {
                                errors.Add($"Row {i + 2}: missing required Deal Title.");
                                continue;
                            }
                            if (request.SkipDuplicates && existingTitles.Contains(title.ToLowerInvariant()))
                            {
                                skipped++;
                                continue;
                            }

                            decimal.TryParse(GetField(dataRows[i], "Value")?.Replace("$", "").Replace(",", ""), NumberStyles.Any, CultureInfo.InvariantCulture, out var dealVal);
                            int.TryParse(GetField(dataRows[i], "Probability"), out var prob);
                            DateTime? closeDate = DateTime.TryParse(GetField(dataRows[i], "ExpectedCloseDate"), out var parsedDate) ? parsedDate : null;

                            Guid? accountId = null;
                            var accountName = GetField(dataRows[i], "Account");
                            if (!string.IsNullOrWhiteSpace(accountName) && accountsByName.TryGetValue(accountName.ToLowerInvariant(), out var foundAccId))
                            {
                                accountId = foundAccId;
                            }

                            var dealEntity = new Deal
                            {
                                Id = Guid.NewGuid(),
                                Title = title,
                                Stage = GetField(dataRows[i], "Stage") ?? "Lead",
                                Value = Math.Max(0, dealVal),
                                Currency = (GetField(dataRows[i], "Currency") ?? "USD").ToUpperInvariant(),
                                Probability = prob > 0 ? Math.Clamp(prob, 0, 100) : 20,
                                ExpectedCloseDate = closeDate,
                                AccountId = accountId,
                                Notes = GetField(dataRows[i], "Notes")
                            };
                            if (!TryValidateRow(dealEntity, i + 2, errors)) continue;
                            _unitOfWork.Deals.Add(dealEntity);
                            existingTitles.Add(title.ToLowerInvariant());
                            created++;
                        }
                        break;
                    }

                default:
                    return BadRequest($"Unsupported EntityType '{request.EntityType}'. Use Accounts, Contacts, or Deals.");
            }

            if (created > 0)
            {
                await _unitOfWork.Commit();
            }

            return Ok(new { created, skipped, errors });
        }

        public static List<List<string>> ParseCsv(string content)
        {
            var rows = new List<List<string>>();
            var currentRow = new List<string>();
            var field = new StringBuilder();
            bool inQuotes = false;

            for (int i = 0; i < content.Length; i++)
            {
                char c = content[i];
                if (inQuotes)
                {
                    if (c == '"')
                    {
                        if (i + 1 < content.Length && content[i + 1] == '"')
                        {
                            field.Append('"');
                            i++;
                        }
                        else
                        {
                            inQuotes = false;
                        }
                    }
                    else
                    {
                        field.Append(c);
                    }
                }
                else
                {
                    if (c == '"')
                    {
                        inQuotes = true;
                    }
                    else if (c == ',')
                    {
                        currentRow.Add(field.ToString());
                        field.Clear();
                    }
                    else if (c == '\r')
                    {
                        if (i + 1 < content.Length && content[i + 1] == '\n') i++;
                        currentRow.Add(field.ToString());
                        field.Clear();
                        rows.Add(currentRow);
                        currentRow = new List<string>();
                    }
                    else if (c == '\n')
                    {
                        currentRow.Add(field.ToString());
                        field.Clear();
                        rows.Add(currentRow);
                        currentRow = new List<string>();
                    }
                    else
                    {
                        field.Append(c);
                    }
                }
            }

            if (field.Length > 0 || currentRow.Count > 0)
            {
                currentRow.Add(field.ToString());
                rows.Add(currentRow);
            }

            return rows;
        }
    }
}
