namespace CRMReact.Server.DTOs
{
    public class ReturnFromGetAllEntities<TDTO>
    {
        public IEnumerable<TDTO> Entities { get; set; } = Array.Empty<TDTO>();
        public int Count { get; set; }
    }
}
