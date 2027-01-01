# CRMReact

A full-stack CRM (Customer Relationship Management) web application built with **React**, **TypeScript**, **Vite**, and a **.NET 11** backend API orchestrated with **.NET Aspire 17** and backed by **SQLite / Entity Framework Core**.

Default credentials: **`admin`** / **`admin`**

---

## Screenshots

### Desktop Dashboard & Grouped Navigation
![Desktop Dashboard with 4-Group Left Menu](docs/screenshots/desktop-dashboard.png)

### Mobile Support (Dashboard, Slide-Over Drawer & Sales Pipeline)
<table>
  <tr>
    <td align="center">
      <img src="docs/screenshots/mobile-dashboard.png" alt="Mobile Dashboard" width="240" /><br />
      <sub><strong>Mobile Dashboard</strong></sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/mobile-drawer.png" alt="Mobile Slide-Over Navigation Drawer" width="240" /><br />
      <sub><strong>Slide-Over Grouped Menu</strong></sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/mobile-deals.png" alt="Mobile Sales Pipeline Kanban" width="240" /><br />
      <sub><strong>Swipeable Deals Kanban</strong></sub>
    </td>
  </tr>
</table>

---

## Features

- **Actionable Dashboard & Analytics**: Clickable KPI cards (Active Pipeline, Weighted Forecast, Won Revenue, Open Tickets, Overdue Tasks, Accounts, Contacts), 6-month Tickets Trend chart, Pipeline by Stage funnel, Tickets by Priority breakdown, Open Tickets list, one-click Task completion, and Recent Activity feed.
- **Deals / Sales Pipeline, Multi-Currency & Quotes**: Toggle between a drag-and-drop **Kanban Board** (`Lead` → `Qualified` → `Proposal` → `Negotiation` → `Won` / `Lost`) and **Table View**, with multi-currency support (`USD`, `BRL`, `EUR`, `GBP`, `CAD`), monetary currency input (always displaying cents), probability forecasting, expected close dates, **Products Catalog & Deal Line Items** (auto-recalculating deal value), and **Printable / PDF Sales Quotes**.
- **Calendar View & `.ics` Export**: Interactive Month and Week calendar aggregating Activity due dates, Ticket SLAs, and Deal close dates with one-click RFC 5545 `.ics` calendar feed download.
- **360° Record Views, File Attachments & Field-Level Audit History**:
  - **Accounts**: Company profile (Industry, Status, Website, Phone, Address, Owner, Notes) with linked **Contacts**, **Deals**, **Tickets**, **Activity Timeline**, **Files**, and **History** tabs.
  - **Contacts**: Contact details (Job Title, Buying Role, Email, Phone, Tags, Notes, Account lookup) with **Email Template Composer**, linked **Tickets**, **Deals**, **Activity Timeline**, **Files**, and **History** tabs.
  - **File Attachments**: Upload, preview, download, and delete attachments on Accounts, Contacts, Deals, and Tickets (persisted in a dedicated uploads directory / Docker volume).
  - **Field-Level Audit History**: Automatic property-diff audit trail captured in `CRMContext` on every create/update/delete (redacting sensitive secrets) and rendered in the **History** tab on records.
- **Full Ticket Lifecycle & Real-Time Notifications (SignalR)**: Track support issues with explicit **Status** (`Open`, `In Progress`, `Waiting`, `Resolved`, `Closed`), **Priority** (`Low`, `Medium`, `High`, `Urgent`), **Category**, **Tags**, **SLA Due Date** (with overdue indicators), **Assigned Agent**, an interactive **Comments Thread** (supporting team-only internal notes and **`@username` mentions**), **Files**, **History**, and **Activity Timeline**. Live SignalR notifications (`/hubs/notifications`) power the header **Notification Bell** for ticket assignments, `@mentions`, and won deals.
- **Email Templates & Merge Fields**: Reusable email templates with dynamic merge tokens (`{{contact.name}}`, `{{account.name}}`, `{{deal.title}}`, `{{deal.value}}`, etc.), live preview, copy/mailto launch, and one-click logging to the Activity Timeline.
- **Lightweight Automation Rules**: Configurable trigger-to-action rules (`DealWon`, `TicketUrgentCreated`, `AccountCreated` → `SetAccountCustomer`, `CreateFollowUpTask`, `SetTicketSla24h`, `SendNotification`) with enable/disable toggles and default starter rules.
- **Data Tools (CSV Import Wizard & Duplicate Detection/Merge)**: Guided CSV import for Accounts, Contacts, and Deals with column mapping, live preview, and duplicate skipping, plus automated duplicate detection and safe record merging that preserves all linked records.
- **Activities & Follow-Up Tasks**: Log calls, emails, meetings, notes, and tasks directly on records (with full modal editing) or manage them centrally with one-click completion toggles and overdue filters.
- **Global Quick Search (`Ctrl+K`)**: Command palette in the header to jump straight to any Account, Contact, Deal, Ticket, Activity, or quick-create action from anywhere in the app.
- **Strict RBAC, 2FA (TOTP), Admin 2FA Reset & Login History**: Cookie-based authentication with salted password hashing (`IPasswordHasher<User>`), `[Authorize(Roles = "Admin")]` enforcement on user administration, RFC 6238 **TOTP Two-Factor Authentication** (scannable QR codes, manual secret keys, DataProtection-encrypted secrets, replay protection, and 8 single-use hashed recovery codes), Admin **Reset User 2FA**, and a **Login History** audit log on **My Profile**.
- **Navigation & Mobile-Ready UX**: Workflow-grouped sidebar navigation (**Workspace**, **Sales & CRM**, **Support & Outreach**, **Operations & Admin**) with desktop collapse mode and a responsive **off-canvas slide-over drawer** on mobile/tablet (`≤ 960px`), 2-column mobile KPI grids, swipe-snapping Deals Kanban, horizontally scrollable tables and Calendar, bottom-sheet mobile modals, server-side filtering, column sorting, pagination, **CSV export** (with formula-injection protection) across all entities, modal confirmation dialogs, toast notifications, and Light/Dark theme toggle.
- **Automatic Auditing**: `CreatedAt`, `UpdatedAt`, `CreatedBy`, and field-level `AuditLog` entries are populated automatically via `CRMContext`.

---

## Solution Structure

| Project | Description |
| :--- | :--- |
| `CRMReact.AppHost` | .NET Aspire 17 orchestrator for running the application locally with telemetry and dashboard. |
| `CRMReact.Server` | ASP.NET Core 11 Web API (`/api/[controller]`) serving REST endpoints and, in production, the bundled React SPA. |
| `CRMReact.Domain` | Core entities (`Account`, `Contact`, `Deal`, `DealLineItem`, `Product`, `Ticket`, `TicketComment`, `Activity`, `Attachment`, `AuditLog`, `EmailTemplate`, `Notification`, `AutomationRule`, `User`, `LoginHistory`), interfaces, and domain validation. |
| `CRMReact.Data` | EF Core 11 `CRMContext`, SQLite migrations, repositories, and `UnitOfWork`. |
| `CRMReact.DTOs` | Data Transfer Objects and AutoMapper 17 profiles. |
| `CRMReact.ServiceDefaults` | Shared OpenTelemetry, health checks, resilience, and service discovery defaults. |
| `CRMReact.Tests` | xUnit unit and SQLite in-memory integration tests. |
| `crmreact.client` | React 18 + TypeScript + Vite SPA frontend. |

---

## Technology Stack

- **Frontend**: [React 18](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [React Router](https://reactrouter.com/), [Vite](https://vitejs.dev/)
- **Backend**: [.NET 11](https://dotnet.microsoft.com/en-us/download/dotnet/11.0), ASP.NET Core Web API, Entity Framework Core 11 (SQLite), AutoMapper 17, Swashbuckle OpenAPI
- **Orchestration & Observability**: [.NET Aspire 17](https://learn.microsoft.com/dotnet/aspire/), OpenTelemetry
- **Testing**: xUnit, SQLite in-memory integration tests

---

## Getting Started

### Prerequisites

- [.NET 11 SDK](https://dotnet.microsoft.com/en-us/download/dotnet/11.0)
- [Node.js](https://nodejs.org/) (v18+ recommended) and npm

### Run Locally (Development)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/wblorenz/CRMReact.git
   cd CRMReact
   ```

2. **Install frontend dependencies:**
   ```bash
   cd crmreact.client
   npm install
   cd ..
   ```

3. **Run with .NET Aspire:**
   ```bash
   dotnet run --project CRMReact.AppHost
   ```
   - **CRM Web App**: `https://localhost:5173` (or `https://localhost:7187`)
   - **Swagger API Docs**: `https://localhost:7187/swagger`
   - **Aspire Dashboard**: URL with login token printed in the console (`https://localhost:17237/...`)

### Run Tests

```bash
# Backend (.NET 11 / xUnit)
dotnet test

# Frontend (Vitest + React Testing Library)
cd crmreact.client
npm test
```

### Database Migrations

Migrations are applied automatically on startup when `Database:AutoMigrate` is `true` in `CRMReact.Server/appsettings.json`. To create a new migration:

```bash
dotnet ef migrations add <MigrationName> --project CRMReact.Data --startup-project CRMReact.Server
```

---

## Configuration

Settings in `CRMReact.Server/appsettings.json` (overrideable via environment variables in production):

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=database/database.db"
  },
  "Database": {
    "AutoMigrate": true
  },
  "DataProtection": {
    "KeyPath": ""
  },
  "Storage": {
    "UploadsPath": "uploads"
  }
}
```

---

## Production Build & Deployment

### Option 1: Docker Compose (Recommended)

Run the multi-stage production container (bundles React with Vite in stage 1, publishes `.NET 11` in stage 2, and runs a minimal ASP.NET Core 11 runtime image with persistent volumes for SQLite and Data Protection keys):

```bash
docker compose up -d --build
```

The app will be available on `http://localhost:8080` with health check at `/healthz`.

### Option 2: Direct `dotnet publish`

You do **not** need Vite or Node.js on your production server. Publishing `CRMReact.Server` automatically compiles and bundles the React app into static files inside `wwwroot/`:

```bash
dotnet publish CRMReact.Server/CRMReact.Server.csproj -c Release -o ./publish
```

Upload the `./publish` folder to your server and run:

```bash
dotnet CRMReact.Server.dll
```

ASP.NET Core serves both the `/api/*` endpoints and the static React SPA (with precompressed Brotli/Gzip assets) from a single process.
