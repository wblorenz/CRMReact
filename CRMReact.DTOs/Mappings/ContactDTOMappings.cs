using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using System;
using System.Linq;

namespace CRMReact.DTOs.Mappings
{
    public class ContactDTOMappings : Profile
    {
        public ContactDTOMappings()
        {
            CreateMap<ContactDTO, Contact>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.Account, y => y.Ignore())
                .ForMember(x => x.AccountId, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity, context) =>
                {
                    if (string.IsNullOrWhiteSpace(dto.Email))
                    {
                        entity.Email = null;
                    }
                    if (!string.IsNullOrWhiteSpace(dto.AccountId) && Guid.TryParse(dto.AccountId, out var guid))
                    {
                        entity.AccountId = guid;
                        if (context.Items.TryGetValue(DTOConfiguration.ContextKey, out var uowObj) && uowObj is IUnitOfWork uow)
                        {
                            entity.Account = uow.Accounts.FindByExpression(x => x.Id == guid).FirstOrDefault();
                        }
                    }
                    else
                    {
                        entity.AccountId = null;
                        entity.Account = null;
                    }
                });

            CreateMap<Contact, ContactDTO>()
                .ForMember(x => x.Account, y => y.MapFrom(s => s.Account != null ? s.Account.Name : null));
        }
    }
}
