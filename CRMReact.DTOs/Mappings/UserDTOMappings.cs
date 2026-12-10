using AutoMapper;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs.DTOs;

namespace CRMReact.DTOs.Mappings
{
    public class UserDTOMappings : Profile
    {
        public UserDTOMappings()
        {
            CreateMap<UserDTO, User>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.Password, y => y.Ignore())
                .ForMember(x => x.TwoFactorEnabled, y => y.Ignore())
                .ForMember(x => x.TwoFactorSecret, y => y.Ignore())
                .ForMember(x => x.TwoFactorRecoveryCodes, y => y.Ignore())
                .ForMember(x => x.LastTotpTimeStep, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    if (string.IsNullOrWhiteSpace(dto.Email))
                    {
                        entity.Email = null;
                    }
                    entity.Role = string.IsNullOrWhiteSpace(dto.Role) ? "User" : dto.Role;
                });

            CreateMap<User, UserDTO>()
                .ForMember(x => x.Password, y => y.Ignore());
        }
    }
}
