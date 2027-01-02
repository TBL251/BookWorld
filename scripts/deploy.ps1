# Pulls the newest BookWorld image, starts it, and goes back to the old one if it is unhealthy.
# Copy this file and docker-compose.yml to the deploy folder. See README.md.
# Runs on Windows PowerShell 5.1; keep this file ASCII.

$ErrorActionPreference = 'Stop'

$envFile = Join-Path $PSScriptRoot '.env'
$failedFile = Join-Path $PSScriptRoot 'failed.txt'
$logFile = Join-Path $PSScriptRoot 'deploy.log'

# Other programs, such as a virus scanner, may hold a file for a moment.
function Invoke-WithRetry([scriptblock]$action) {
    for ($try = 1; ; $try++) {
        try { & $action; return } catch {
            if ($try -eq 20) { throw }
            Start-Sleep -Milliseconds 500
        }
    }
}

function Write-Log([string]$message) {
    $line = '{0:yyyy-MM-dd HH:mm:ss} {1}' -f (Get-Date), $message
    # Not Write-Output: that would become part of the calling function's result.
    Write-Host $line
    # A locked log must never stop an update or a rollback.
    try {
        Invoke-WithRetry {
            $lines = @(if (Test-Path $logFile) { Get-Content $logFile -Tail 499 }) + $line
            [IO.File]::WriteAllLines($logFile, [string[]]$lines)
        }
    } catch { Write-Host "cannot write the log: $($_.Exception.Message)" }
}

# This runs every five minutes, so what is still true is written once. Three such lines may take turns.
function Write-LogOnce([string]$message) {
    $last = @(Get-Content $logFile -Tail 3 -ErrorAction SilentlyContinue)
    if (-not ($last | Where-Object { $_.EndsWith($message) })) { Write-Log $message }
}

# Docker writes progress to stderr, which PowerShell 5.1 would turn into a terminating error.
function Invoke-Docker {
    $ErrorActionPreference = 'Continue'
    $output = & docker @args 2>&1 | ForEach-Object { "$_" }
    [pscustomobject]@{ Ok = $LASTEXITCODE -eq 0; Output = @($output) }
}

function Read-Setting([string]$name) {
    $line = Get-Content $envFile | Where-Object { $_ -match "^$name=" } | Select-Object -Last 1
    if ($line) { $line.Substring($name.Length + 1).Trim() } else { '' }
}

# Replaces .env in one step, so an interrupted run never leaves half a file.
function Set-ImageTag([string]$tag) {
    $temporary = "$envFile.tmp"
    Invoke-WithRetry {
        $lines = @(Get-Content $envFile | Where-Object { $_ -notmatch '^IMAGE_TAG=' }) + "IMAGE_TAG=$tag"
        [IO.File]::WriteAllLines($temporary, [string[]]$lines, [Text.Encoding]::ASCII)
        [IO.File]::Replace($temporary, $envFile, [NullString]::Value)
    }
}

function Start-Site {
    $up = Invoke-Docker compose --project-directory $PSScriptRoot up -d --wait --wait-timeout 60
    if (-not $up.Ok) {
        Write-Log "compose up failed: $($up.Output | Select-Object -Last 1)"
        return $false
    }
    try {
        $health = Invoke-WebRequest "http://127.0.0.1:$port/healthz" -UseBasicParsing -TimeoutSec 5
        $page = Invoke-WebRequest "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 5
        if ($health.StatusCode -eq 200 -and $page.Content -match 'id="root"') { return $true }
        Write-Log 'site answered with unexpected content'
    } catch {
        Write-Log "site check failed: $($_.Exception.Message)"
    }
    return $false
}

# The emails about orders, and the recordings and covers. The site goes on without either, so nothing is rolled back.
function Start-Helper([string]$name, [string]$composeProfile) {
    if (-not (Test-Path (Join-Path $PSScriptRoot "$name.env"))) { return }
    $up = Invoke-Docker compose --project-directory $PSScriptRoot --profile $composeProfile up -d "bookworld-$name"
    if ($up.Ok) { return }
    Write-LogOnce "$name did not start: $($up.Output | Select-Object -Last 1)"
}
function Start-Helpers {
    Start-Helper 'mailer' 'mail'
    Start-Helper 'media' 'media'
}

# When an image was built. Nothing when that cannot be told, for example because the image is gone.
function Get-Created([string]$tag) {
    $label = Invoke-Docker image inspect --format '{{index .Config.Labels \"org.opencontainers.image.created\"}}' "${image}:$tag"
    try { [DateTimeOffset]::Parse("$($label.Output | Select-Object -First 1)", [Globalization.CultureInfo]::InvariantCulture) } catch { $null }
}

$mutex = New-Object Threading.Mutex($false, 'Local\BookWorldDeploy')
try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
if (-not $locked) { exit 0 }

try {
    if (Test-Path (Join-Path $PSScriptRoot 'PAUSE')) { exit 0 }
    if (-not (Invoke-Docker info).Ok) { exit 0 }

    $image = Read-Setting 'IMAGE_NAME'
    $current = Read-Setting 'IMAGE_TAG'
    $port = Read-Setting 'APP_PORT'
    if (-not $port) { $port = '18090' }

    $pull = Invoke-Docker pull --quiet "${image}:latest"
    if (-not $pull.Ok) {
        Write-Log "cannot pull latest: $($pull.Output | Select-Object -Last 1)"
        exit 1
    }
    $label = Invoke-Docker image inspect --format '{{index .Config.Labels \"org.opencontainers.image.revision\"}}' "${image}:latest"
    $new = "$($label.Output | Select-Object -First 1)".Trim()
    if ($new -notmatch '^[0-9a-f]{40}$') {
        Write-Log "latest has no usable revision label: '$new'"
        exit 1
    }

    if ($new -eq $current) { Start-Helpers; exit 0 }
    # This host went back to an older image by itself once. To go back on purpose, see README.md.
    $newAt = Get-Created 'latest'
    $currentAt = Get-Created $current
    if ($newAt -and $currentAt -and $newAt -le $currentAt) {
        Write-LogOnce "ignored $new, which is older than $current"
        Start-Helpers
        exit 0
    }
    if ((Test-Path $failedFile) -and "$(Get-Content $failedFile -TotalCount 1)".Trim() -eq $new) { exit 0 }

    $pull = Invoke-Docker pull --quiet "${image}:$new"
    if (-not $pull.Ok) {
        Write-Log "cannot pull ${new}: $($pull.Output | Select-Object -Last 1)"
        exit 1
    }

    Set-ImageTag $new
    if (-not (Start-Site)) {
        [IO.File]::WriteAllText($failedFile, $new)
        if (-not $current) {
            Write-Log "FAILED $new, and there is no earlier version to go back to"
        } else {
            Set-ImageTag $current
            if (Start-Site) { Write-Log "FAILED $new, went back to $current" }
            else { Write-Log "FAILED $new, and going back to $current failed too" }
        }
        exit 1
    }

    if (Test-Path $failedFile) { Remove-Item $failedFile }
    Write-Log "deployed $new"
    Start-Helpers

    # Newest first. Only tags of this image are touched; other projects share this Docker.
    $tags = (Invoke-Docker image ls $image --format '{{.Tag}}').Output | Where-Object { $_ -match '^[0-9a-f]{40}$' }
    $keep = @($new, $current) + @($tags | Select-Object -First 3) | Where-Object { $_ } | Select-Object -Unique | Select-Object -First 3
    foreach ($tag in $tags) {
        if ($keep -notcontains $tag) { [void](Invoke-Docker image rm "${image}:$tag" "${image}:mailer-$tag" "${image}:media-$tag") }
    }
} catch {
    Write-Log "deploy script error: $($_.Exception.Message)"
    exit 1
} finally {
    $mutex.ReleaseMutex()
}
