using System;

namespace CRMReact.Domain.Base.Interfaces
{
    public interface ICurrentUserProvider
    {
        string? Username { get; }
        Guid? UserId { get; }
    }
}
