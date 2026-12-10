using CRMReact.Domain.Base.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace CRMReact.Server.Handlers
{
    public class DomainValidationExceptionHandler : IExceptionHandler
    {
        private readonly ILogger<DomainValidationExceptionHandler> _logger;

        public DomainValidationExceptionHandler(ILogger<DomainValidationExceptionHandler> logger)
        {
            _logger = logger;
        }

        public async ValueTask<bool> TryHandleAsync(
            HttpContext httpContext,
            Exception exception,
            CancellationToken cancellationToken)
        {
            if (exception is not DomainValidationException validationException)
            {
                return false;
            }

            _logger.LogWarning(
                "Domain validation failed on {Path}: {Message}",
                httpContext.Request.Path,
                exception.Message);

            var errors = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
            var allMessages = new List<string>();

            foreach (var result in validationException.Validators)
            {
                var msg = string.IsNullOrWhiteSpace(result.ErrorMessage) ? "Invalid value." : result.ErrorMessage;
                allMessages.Add(msg);

                var members = result.MemberNames?.Any() == true
                    ? result.MemberNames
                    : new[] { "General" };

                foreach (var member in members)
                {
                    if (!errors.TryGetValue(member, out var list))
                    {
                        list = new List<string>();
                        errors[member] = list;
                    }
                    list.Add(msg);
                }
            }

            var problemDetails = new ValidationProblemDetails(
                errors.ToDictionary(k => k.Key, v => v.Value.ToArray()))
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Validation Failed",
                Detail = string.Join(" ", allMessages.Distinct()),
                Instance = httpContext.Request.Path
            };

            httpContext.Response.StatusCode = StatusCodes.Status400BadRequest;
            await httpContext.Response.WriteAsJsonAsync(problemDetails, cancellationToken);
            return true;
        }
    }
}
