using AutoMapper;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.DTOs.DTOs;
using System;

namespace CRMReact.DTOs.Mappings
{
    public class TicketCommentDTOMappings : Profile
    {
        public TicketCommentDTOMappings()
        {
            CreateMap<TicketCommentDTO, TicketComment>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.TicketId, y => y.Ignore())
                .ForMember(x => x.Ticket, y => y.Ignore())
                .ForMember(x => x.AuthorUserId, y => y.Ignore())
                .ForMember(x => x.AuthorUser, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    if (Guid.TryParse(dto.TicketId, out var ticketGuid))
                    {
                        entity.TicketId = ticketGuid;
                    }
                    if (Guid.TryParse(dto.AuthorUserId, out var authorGuid))
                    {
                        entity.AuthorUserId = authorGuid;
                    }
                });

            CreateMap<TicketComment, TicketCommentDTO>()
                .ForMember(x => x.AuthorName, y => y.MapFrom(s => !string.IsNullOrEmpty(s.AuthorName) ? s.AuthorName : (s.AuthorUser != null ? s.AuthorUser.Name : s.CreatedBy)));
        }
    }
}
