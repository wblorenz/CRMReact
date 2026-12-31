# Stage 1: Build React/TypeScript SPA with Vite
FROM node:22-alpine AS client-build
WORKDIR /src/crmreact.client

COPY crmreact.client/package.json crmreact.client/package-lock.json ./
RUN npm ci

COPY crmreact.client/ ./
RUN npm run build

# Stage 2: Build & publish .NET 11 backend API
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS server-build
WORKDIR /src

COPY CRMReact.Domain/CRMReact.Domain.csproj CRMReact.Domain/
COPY CRMReact.Data/CRMReact.Data.csproj CRMReact.Data/
COPY CRMReact.DTOs/CRMReact.DTOs.csproj CRMReact.DTOs/
COPY CRMReact.ServiceDefaults/CRMReact.ServiceDefaults.csproj CRMReact.ServiceDefaults/
COPY CRMReact.Server/CRMReact.Server.csproj CRMReact.Server/

RUN dotnet restore CRMReact.Server/CRMReact.Server.csproj -p:SkipClientBuild=true

COPY CRMReact.Domain/ CRMReact.Domain/
COPY CRMReact.Data/ CRMReact.Data/
COPY CRMReact.DTOs/ CRMReact.DTOs/
COPY CRMReact.ServiceDefaults/ CRMReact.ServiceDefaults/
COPY CRMReact.Server/ CRMReact.Server/

RUN dotnet publish CRMReact.Server/CRMReact.Server.csproj \
    -c Release \
    -o /app/publish \
    --no-restore \
    -p:SkipClientBuild=true

# Stage 3: Minimal production runtime image (no Node.js / no Vite)
FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app

COPY --from=server-build /app/publish ./
COPY --from=client-build /src/crmreact.client/dist ./wwwroot

RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/data /app/keys /app/uploads && chown -R $APP_UID:$APP_UID /app/data /app/keys /app/uploads

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    ConnectionStrings__DefaultConnection="Data Source=/app/data/database.db" \
    Database__AutoMigrate=true \
    DataProtection__KeyPath=/app/keys \
    Storage__UploadsPath=/app/uploads

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS http://localhost:8080/healthz || exit 1

USER $APP_UID
ENTRYPOINT ["dotnet", "CRMReact.Server.dll"]
