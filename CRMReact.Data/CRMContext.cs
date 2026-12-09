using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Base.Exceptions;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.Domain.Users.Entities;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Data
{
    public class CRMContext : DbContext
    {
        private readonly ICurrentUserProvider? _currentUserProvider;

        internal DbSet<Account> Accounts { get; private set; }
        internal DbSet<Contact> Contacts { get; private set; }
        internal DbSet<Ticket> Tickets { get; private set; }
        internal DbSet<TicketComment> TicketComments { get; private set; }
        internal DbSet<User> Users { get; private set; }
        internal DbSet<Deal> Deals { get; private set; }
        internal DbSet<Activity> Activities { get; private set; }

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
        }

        public override int SaveChanges(bool acceptAllChangesOnSuccess)
        {
            ApplyAuditFields();
            ValidateErrors();
            return base.SaveChanges(acceptAllChangesOnSuccess);
        }

        public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
        {
            ApplyAuditFields();
            ValidateErrors();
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
