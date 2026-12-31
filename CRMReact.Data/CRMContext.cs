using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Attachments.Entities;
using CRMReact.Domain.AuditLogs.Entities;
using CRMReact.Domain.Automations.Entities;
using CRMReact.Domain.Base.Exceptions;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.EmailTemplates.Entities;
using CRMReact.Domain.Notifications.Entities;
using CRMReact.Domain.Products.Entities;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.Domain.Users.Entities;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Globalization;

namespace CRMReact.Data
{
    public class CRMContext : DbContext
    {
        private static readonly HashSet<string> AuditedEntityTypes = new(StringComparer.Ordinal)
        {
            nameof(Account), nameof(Contact), nameof(Deal), nameof(Ticket), nameof(Product)
        };

        private static readonly HashSet<string> IgnoredAuditFields = new(StringComparer.Ordinal)
        {
            nameof(IEntity.Id),
            nameof(IEntity.CreatedAt),
            nameof(IEntity.UpdatedAt),
            nameof(IEntity.CreatedBy),
            nameof(User.Password),
            nameof(User.TwoFactorSecret),
            nameof(User.TwoFactorRecoveryCodes),
            nameof(User.LastTotpTimeStep)
        };

        private readonly ICurrentUserProvider? _currentUserProvider;

        internal DbSet<Account> Accounts { get; private set; }
        internal DbSet<Contact> Contacts { get; private set; }
        internal DbSet<Ticket> Tickets { get; private set; }
        internal DbSet<TicketComment> TicketComments { get; private set; }
        internal DbSet<User> Users { get; private set; }
        internal DbSet<LoginHistory> LoginHistories { get; private set; }
        internal DbSet<Deal> Deals { get; private set; }
        internal DbSet<DealLineItem> DealLineItems { get; private set; }
        internal DbSet<Activity> Activities { get; private set; }
        internal DbSet<Attachment> Attachments { get; private set; }
        internal DbSet<AuditLog> AuditLogs { get; private set; }
        internal DbSet<Product> Products { get; private set; }
        internal DbSet<EmailTemplate> EmailTemplates { get; private set; }
        internal DbSet<Notification> Notifications { get; private set; }
        internal DbSet<AutomationRule> AutomationRules { get; private set; }

        public CRMContext(DbContextOptions options, ICurrentUserProvider? currentUserProvider = null) : base(options)
        {
            _currentUserProvider = currentUserProvider;
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Account>(entity =>
            {
                entity.HasOne(a => a.Owner)
                    .WithMany()
                    .HasForeignKey(a => a.OwnerId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Contact>(entity =>
            {
                entity.HasOne(c => c.Account)
                    .WithMany(a => a.Contacts)
                    .HasForeignKey(c => c.AccountId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Ticket>(entity =>
            {
                entity.HasOne(t => t.Contact)
                    .WithMany()
                    .HasForeignKey(t => t.ContactId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(t => t.AssignedToUser)
                    .WithMany()
                    .HasForeignKey(t => t.AssignedToUserId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<TicketComment>(entity =>
            {
                entity.HasOne(tc => tc.Ticket)
                    .WithMany(t => t.Comments)
                    .HasForeignKey(tc => tc.TicketId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(tc => tc.AuthorUser)
                    .WithMany()
                    .HasForeignKey(tc => tc.AuthorUserId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Deal>(entity =>
            {
                entity.Property(d => d.Value).HasPrecision(18, 2);

                entity.HasOne(d => d.Account)
                    .WithMany()
                    .HasForeignKey(d => d.AccountId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(d => d.Contact)
                    .WithMany()
                    .HasForeignKey(d => d.ContactId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(d => d.Owner)
                    .WithMany()
                    .HasForeignKey(d => d.OwnerId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<DealLineItem>(entity =>
            {
                entity.Property(i => i.Quantity).HasPrecision(18, 2);
                entity.Property(i => i.UnitPrice).HasPrecision(18, 2);
                entity.Property(i => i.DiscountPercent).HasPrecision(5, 2);
                entity.Property(i => i.LineTotal).HasPrecision(18, 2);

                entity.HasOne(i => i.Deal)
                    .WithMany(d => d.LineItems)
                    .HasForeignKey(i => i.DealId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(i => i.Product)
                    .WithMany()
                    .HasForeignKey(i => i.ProductId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Product>(entity =>
            {
                entity.Property(p => p.UnitPrice).HasPrecision(18, 2);
            });

            modelBuilder.Entity<Activity>(entity =>
            {
                entity.HasOne(a => a.Account)
                    .WithMany()
                    .HasForeignKey(a => a.AccountId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Contact)
                    .WithMany()
                    .HasForeignKey(a => a.ContactId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Ticket)
                    .WithMany()
                    .HasForeignKey(a => a.TicketId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Deal)
                    .WithMany()
                    .HasForeignKey(a => a.DealId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Owner)
                    .WithMany()
                    .HasForeignKey(a => a.OwnerId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Attachment>(entity =>
            {
                entity.HasOne(a => a.Account)
                    .WithMany()
                    .HasForeignKey(a => a.AccountId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Contact)
                    .WithMany()
                    .HasForeignKey(a => a.ContactId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Deal)
                    .WithMany()
                    .HasForeignKey(a => a.DealId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Ticket)
                    .WithMany()
                    .HasForeignKey(a => a.TicketId)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<AuditLog>(entity =>
            {
                entity.HasIndex(a => new { a.EntityType, a.EntityId, a.ChangedAt });
            });

            modelBuilder.Entity<Notification>(entity =>
            {
                entity.HasOne(n => n.User)
                    .WithMany()
                    .HasForeignKey(n => n.UserId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });
            });

            modelBuilder.Entity<LoginHistory>(entity =>
            {
                entity.HasOne(l => l.User)
                    .WithMany()
                    .HasForeignKey(l => l.UserId)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasIndex(l => new { l.UserId, l.CreatedAt });
            });
        }

        public override int SaveChanges(bool acceptAllChangesOnSuccess)
        {
            ApplyAuditFields();
            ValidateErrors();
            CaptureFieldAuditLogs();
            return base.SaveChanges(acceptAllChangesOnSuccess);
        }

        public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
        {
            ApplyAuditFields();
            ValidateErrors();
            CaptureFieldAuditLogs();
            return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }

        private void ApplyAuditFields()
        {
            var now = DateTime.UtcNow;
            var currentUser = _currentUserProvider?.Username;

            foreach (var entry in ChangeTracker.Entries<IEntity>())
            {
                if (entry.State == EntityState.Added)
                {
                    if (entry.Entity.Id == Guid.Empty)
                    {
                        entry.Entity.Id = Guid.NewGuid();
                    }
                    if (entry.Entity.CreatedAt == default)
                    {
                        entry.Entity.CreatedAt = now;
                    }
                    entry.Entity.UpdatedAt = now;
                    if (string.IsNullOrEmpty(entry.Entity.CreatedBy) && !string.IsNullOrEmpty(currentUser))
                    {
                        entry.Entity.CreatedBy = currentUser;
                    }
                }
                else if (entry.State == EntityState.Modified)
                {
                    entry.Entity.UpdatedAt = now;
                    entry.Property(e => e.CreatedAt).IsModified = false;
                    entry.Property(e => e.CreatedBy).IsModified = false;
                }
            }
        }

        private void CaptureFieldAuditLogs()
        {
            var now = DateTime.UtcNow;
            var actor = _currentUserProvider?.Username ?? "System";
            var logsToAdd = new List<AuditLog>();

            var tracked = ChangeTracker.Entries<IEntity>()
                .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
                .ToList();

            foreach (var entry in tracked)
            {
                var typeName = entry.Entity.GetType().Name;
                if (!AuditedEntityTypes.Contains(typeName))
                {
                    continue;
                }

                if (entry.State == EntityState.Added)
                {
                    logsToAdd.Add(new AuditLog
                    {
                        Id = Guid.NewGuid(),
                        EntityType = typeName,
                        EntityId = entry.Entity.Id,
                        Action = "Created",
                        FieldName = "Record",
                        OldValue = null,
                        NewValue = "Created",
                        ChangedBy = actor,
                        ChangedAt = now,
                        CreatedAt = now,
                        UpdatedAt = now,
                        CreatedBy = actor
                    });
                }
                else if (entry.State == EntityState.Deleted)
                {
                    logsToAdd.Add(new AuditLog
                    {
                        Id = Guid.NewGuid(),
                        EntityType = typeName,
                        EntityId = entry.Entity.Id,
                        Action = "Deleted",
                        FieldName = "Record",
                        OldValue = "Active",
                        NewValue = null,
                        ChangedBy = actor,
                        ChangedAt = now,
                        CreatedAt = now,
                        UpdatedAt = now,
                        CreatedBy = actor
                    });
                }
                else if (entry.State == EntityState.Modified)
                {
                    foreach (var prop in entry.Properties)
                    {
                        if (!prop.IsModified || IgnoredAuditFields.Contains(prop.Metadata.Name))
                        {
                            continue;
                        }

                        var oldStr = FormatAuditValue(prop.OriginalValue);
                        var newStr = FormatAuditValue(prop.CurrentValue);
                        if (oldStr == newStr)
                        {
                            continue;
                        }

                        logsToAdd.Add(new AuditLog
                        {
                            Id = Guid.NewGuid(),
                            EntityType = typeName,
                            EntityId = entry.Entity.Id,
                            Action = "Updated",
                            FieldName = prop.Metadata.Name,
                            OldValue = Truncate(oldStr, 1000),
                            NewValue = Truncate(newStr, 1000),
                            ChangedBy = actor,
                            ChangedAt = now,
                            CreatedAt = now,
                            UpdatedAt = now,
                            CreatedBy = actor
                        });
                    }
                }
            }

            if (logsToAdd.Count > 0)
            {
                AuditLogs.AddRange(logsToAdd);
            }
        }

        private static string? FormatAuditValue(object? val) => val switch
        {
            null => null,
            DateTime dt => dt.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
            decimal d => d.ToString("0.00", CultureInfo.InvariantCulture),
            _ => val.ToString()
        };

        private static string? Truncate(string? value, int maxLength)
        {
            if (string.IsNullOrEmpty(value) || value.Length <= maxLength) return value;
            return value[..maxLength];
        }

        private void ValidateErrors()
        {
            var changedEntities = ChangeTracker
                .Entries()
                .Where(_ => _.State == EntityState.Added ||
                            _.State == EntityState.Modified);

            var errors = new List<ValidationResult>();
            foreach (var e in changedEntities)
            {
                var vc = new ValidationContext(e.Entity, null);
                Validator.TryValidateObject(
                    e.Entity, vc, errors, validateAllProperties: true);
            }
            if (errors.Any())
            {
                throw new DomainValidationException(errors);
            }
        }
    }
}
