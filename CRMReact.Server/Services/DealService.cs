using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Deals.Entities;

namespace CRMReact.Server.Services
{
    public interface IDealService
    {
        Task<Deal?> UpdateStageAsync(Guid id, string stage, CancellationToken cancellationToken = default);
    }

    public class DealService : IDealService
    {
        private static readonly HashSet<string> AllowedStages = new(StringComparer.OrdinalIgnoreCase)
        {
            "Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"
        };

        private readonly IUnitOfWork _unitOfWork;

        public DealService(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public async Task<Deal?> UpdateStageAsync(Guid id, string stage, CancellationToken cancellationToken = default)
        {
            var deal = await _unitOfWork.Deals.FindByExpression(x => x.Id == id).FirstOrDefaultSafeAsync(cancellationToken);
            if (deal == null)
            {
                return null;
            }

            if (!string.IsNullOrWhiteSpace(stage) && AllowedStages.Contains(stage))
            {
                // Normalize canonical casing
                deal.Stage = AllowedStages.First(s => string.Equals(s, stage, StringComparison.OrdinalIgnoreCase));
                if (deal.Stage == "Won") deal.Probability = 100;
                else if (deal.Stage == "Lost") deal.Probability = 0;
            }

            await _unitOfWork.Commit();
            return deal;
        }
    }
}
