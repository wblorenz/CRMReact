using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.DTOs.DTOs;
using System;
using System.Linq;

namespace CRMReact.DTOs.Mappings
{
    public class TicketDTOMappings : Profile
    {
        public TicketDTOMappings()
        {
            CreateMap<TicketDTO, Ticket>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.Contact, y => y.Ignore())
                .ForMember(x => x.ContactId, y => y.Ignore())
                .ForMember(x => x.AssignedToUser, y => y.Ignore())
                .ForMember(x => x.AssignedToUserId, y => y.Ignore())
                .ForMember(x => x.Comments, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity, context) =>
                {
                    if (!string.IsNullOrWhiteSpace(dto.ContactId) && Guid.TryParse(dto.ContactId, out var contactGuid))
                    {
                        entity.ContactId = contactGuid;
                        if (context.Items.TryGetValue(DTOConfiguration.ContextKey, out var uowObj) && uowObj is IUnitOfWork uow)
                        {
                            entity.Contact = uow.Contacts.FindByExpression(x => x.Id == contactGuid).FirstOrDefault();
                        }
                    }
                    else
                    {
                        entity.ContactId = null;
                        entity.Contact = null;
                    }

                    entity.AssignedToUserId = Guid.TryParse(dto.AssignedToUserId, out var userGuid) ? userGuid : null;
                    entity.Status = string.IsNullOrWhiteSpace(dto.Status) ? "Open" : dto.Status;
                    entity.Priority = string.IsNullOrWhiteSpace(dto.Priority) ? "Medium" : dto.Priority;
                });

            CreateMap<Ticket, TicketDTO>()
                .ForMember(x => x.Contact, y => y.MapFrom(s => s.Contact != null ? s.Contact.Name : null))
                .ForMember(x => x.AccountId, y => y.MapFrom(s => s.Contact != null && s.Contact.AccountId.HasValue ? s.Contact.AccountId.ToString() : null))
                .ForMember(x => x.Account, y => y.MapFrom(s => s.Contact != null && s.Contact.Account != null ? s.Contact.Account.Name : null))
                .ForMember(x => x.AssignedToUserName, y => y.MapFrom(s => s.AssignedToUser != null ? s.AssignedToUser.Name : null))
                .ForMember(x => x.CommentCount, y => y.MapFrom(s => s.Comments != null ? s.Comments.Count : 0));
        }
    }
}
