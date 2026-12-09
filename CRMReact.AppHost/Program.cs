var builder = DistributedApplication.CreateBuilder(args);

builder.AddDotnetProject("crmreact-server", "../CRMReact.Server");

builder.Build().Run();
