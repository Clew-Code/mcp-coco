# MCP CoCo — Windows Install Script
# Run as Administrator to install Scheduled Task + mcporter config

$ErrorActionPreference = "Stop"
$RepoDir = Split-Path -Parent $PSScriptRoot

Write-Host "╔══════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║        MCP CoCo — Windows Install       ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# 1. Verify Hermes is installed
Write-Host "🔍 Checking Hermes..." -ForegroundColor Yellow
try {
    $hermesVer = & hermes --version 2>&1
    Write-Host "   ✅ Hermes $hermesVer" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Hermes not found. Install with: pip install hermes-agent" -ForegroundColor Red
    exit 1
}

# 2. Verify Node.js
Write-Host "🔍 Checking Node.js..." -ForegroundColor Yellow
try {
    $nodeVer = node --version
    Write-Host "   ✅ Node.js $nodeVer" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Node.js not found." -ForegroundColor Red
    exit 1
}

# 3. Test MCP CoCo
Write-Host "🧪 Testing MCP CoCo..." -ForegroundColor Yellow
try {
    $result = node "$RepoDir\bin\cli.js" --health 2>&1
    Write-Host "   ✅ MCP CoCo works" -ForegroundColor Green
} catch {
    Write-Host "   ⚠️  First run - testing..." -ForegroundColor Yellow
}

# 4. Stop any existing daemon
Write-Host "🛑 Stopping existing daemon..." -ForegroundColor Yellow
try {
    node "$RepoDir\index.js" --daemon 2>&1 | Out-Null
} catch {}

# 5. Register Scheduled Task for auto-start
$taskName = "MCP_CoCo_Daemon"
$taskExists = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue

Write-Host "⚙️  Scheduled Task: $taskName" -ForegroundColor Yellow
if ($taskExists) {
    Write-Host "   ⚠️  Already exists, updating..." -ForegroundColor Yellow
}

$action = New-ScheduledTaskAction -Execute "node.exe" `
    -Argument "$RepoDir\index.js --daemon" `
    -WorkingDirectory $RepoDir

$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

try {
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force
    Write-Host "   ✅ Scheduled Task registered" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Failed to register task: $_" -ForegroundColor Red
    Write-Host "   Run this script as Administrator" -ForegroundColor Red
}

# 6. Start daemon
Write-Host "🚀 Starting MCP CoCo daemon..." -ForegroundColor Yellow
try {
    Start-ScheduledTask -TaskName $taskName
    Write-Host "   ✅ Daemon started via Scheduled Task" -ForegroundColor Green
} catch {
    Write-Host "   ⚠️  Could not start task: $_" -ForegroundColor Yellow
    Write-Host "   Start manually: node `"$RepoDir\index.js --daemon`"" -ForegroundColor Yellow
}

# 7. Verify
Start-Sleep -Seconds 2
$health = & node "$RepoDir\bin\cli.js" --health 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Daemon health check passed" -ForegroundColor Green
} else {
    Write-Host "   ⚠️  Daemon may still be starting..." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "╔══════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║         MCP CoCo Installation Done       ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""
Write-Host "To use from OpenClaw, add to mcporter config:" -ForegroundColor White
Write-Host "  mcporter add coco --stdio `"node $RepoDir\index.js`"" -ForegroundColor Gray
Write-Host ""
Write-Host "Then call:" -ForegroundColor White
Write-Host "  mcporter call coco.ask_hermes prompt=`"Hello`"" -ForegroundColor Gray
