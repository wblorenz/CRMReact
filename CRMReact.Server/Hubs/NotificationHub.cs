using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace CRMReact.Server.Hubs
{
    [Authorize]
    public class NotificationHub : Hub
    {
    }
}
