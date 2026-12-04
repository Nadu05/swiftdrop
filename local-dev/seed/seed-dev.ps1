<#
.SYNOPSIS
    Development-only idempotent database seed runner for SwiftDrop Dispatcher Portal.
.DESCRIPTION
    Populates realistic operational seed data across swiftdrop_organization,
    swiftdrop_order, swiftdrop_dispatch, and swiftdrop_notification without
    deleting or overwriting existing records. Safe to run repeatedly.
.EXAMPLE
    powershell -ExecutionPolicy Bypass -File local-dev/seed/seed-dev.ps1
#>

param(
    [string]$ContainerName = "swiftdrop-postgres",
    [string]$PgUser = "postgres"
)

$ErrorActionPreference = "Stop"

if ($env:SPRING_PROFILES_ACTIVE -match "prod" -or $env:NODE_ENV -eq "production" -or $env:SWIFTDROP_ENV -eq "production") {
    Write-Error "ABORTED: Refusing to execute development seed script in a production environment."
    exit 1
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sqlDir = Join-Path $scriptDir "sql"

$steps = @(
    @{ Db = "swiftdrop_organization"; File = "01_organization_branches.sql" },
    @{ Db = "swiftdrop_order";        File = "02_order_service_orders.sql" },
    @{ Db = "swiftdrop_dispatch";     File = "03_dispatch_service_operations.sql" },
    @{ Db = "swiftdrop_notification"; File = "04_notification_service_alerts.sql" }
)

Write-Host "Running SwiftDrop development seed against container '$ContainerName'..." -ForegroundColor Cyan

foreach ($step in $steps) {
    $sqlPath = Join-Path $sqlDir $step.File
    if (-not (Test-Path $sqlPath)) {
        throw "Missing seed SQL file: $sqlPath"
    }

    Write-Host " -> Seeding $($step.Db) using $($step.File)..." -ForegroundColor Yellow
    Get-Content -Raw -Path $sqlPath | docker exec -i $ContainerName psql -v ON_ERROR_STOP=1 -U $PgUser -d $step.Db | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "Seed failed for $($step.Db) ($($step.File)) with exit code $LASTEXITCODE"
    }
}

Write-Host "`nSeed completed successfully. Current table counts:" -ForegroundColor Green

docker exec $ContainerName psql -U $PgUser -d swiftdrop_organization -c "SELECT 'branches' AS table_name, count(*) FROM branches;"
docker exec $ContainerName psql -U $PgUser -d swiftdrop_order -c "SELECT 'delivery_orders' AS table_name, count(*) FROM delivery_orders UNION ALL SELECT 'parcels', count(*) FROM parcels UNION ALL SELECT 'tracking_events', count(*) FROM tracking_events UNION ALL SELECT 'payment_references', count(*) FROM payment_references;"
docker exec $ContainerName psql -U $PgUser -d swiftdrop_dispatch -c "SELECT 'couriers' AS table_name, count(*) FROM couriers UNION ALL SELECT 'pickup_tasks', count(*) FROM pickup_tasks UNION ALL SELECT 'delivery_jobs', count(*) FROM delivery_jobs UNION ALL SELECT 'courier_assignments', count(*) FROM courier_assignments UNION ALL SELECT 'transfer_manifests', count(*) FROM transfer_manifests UNION ALL SELECT 'transfer_manifest_parcels', count(*) FROM transfer_manifest_parcels UNION ALL SELECT 'delivery_exceptions', count(*) FROM delivery_exceptions UNION ALL SELECT 'return_tasks', count(*) FROM return_tasks UNION ALL SELECT 'delivery_attempts', count(*) FROM delivery_attempts UNION ALL SELECT 'proofs_of_delivery', count(*) FROM proofs_of_delivery UNION ALL SELECT 'parcel_custody_records', count(*) FROM parcel_custody_records;"
docker exec $ContainerName psql -U $PgUser -d swiftdrop_notification -c "SELECT 'notifications' AS table_name, count(*) FROM notifications;"
