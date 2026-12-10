using CRMReact.Domain.Base.Interfaces;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SearchController : ControllerBase
    {
        private readonly IGlobalSearchService _searchService;

        public SearchController(IUnitOfWork unitOfWork, IGlobalSearchService? searchService = null)
        {
            _searchService = searchService ?? new GlobalSearchService(unitOfWork);
        }

        [HttpGet]
        public async Task<IActionResult> Search([FromQuery] string? q, CancellationToken cancellationToken = default)
        {
            var results = await _searchService.SearchAsync(q, cancellationToken);
            return Ok(results);
        }
    }
}
