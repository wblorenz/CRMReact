using CRMReact.Domain.Base.Interfaces;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class DashboardController : ControllerBase
    {
        private readonly IDashboardService _dashboardService;

        public DashboardController(IUnitOfWork unitOfWork, IDashboardService? dashboardService = null)
        {
            _dashboardService = dashboardService ?? new DashboardService(unitOfWork);
        }

        [HttpGet]
        public async Task<ActionResult> ReturnDashboard(CancellationToken cancellationToken = default)
        {
            var currentUserIdStr = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            Guid? currentUserId = Guid.TryParse(currentUserIdStr, out var uid) ? uid : null;

            var payload = await _dashboardService.GetDashboardMetricsAsync(currentUserId, cancellationToken);
            return Ok(payload);
        }
    }
}
