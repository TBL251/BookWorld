# Tries deploy.ps1 with a pretend Docker: an image older than the running one must stay out, everything else goes on.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\deploy.check.ps1
# Nothing of the real site is touched. Keep this file ASCII, like the script it checks.

$ErrorActionPreference = 'Stop'

$running = 'a' * 40
$latest = 'b' * 40
$folder = Join-Path ([IO.Path]::GetTempPath()) "bookworld-deploy-check-$PID"
$log = Join-Path $folder 'deploy.log'
$path = $env:Path
$failed = 0

# Answers what the script asks. Fetching the new image by its SHA fails, which ends the script there.
$docker = @'
@echo off
echo %*| findstr /c:"image.revision" >nul && (echo %LATEST_SHA%& exit /b 0)
echo %*| findstr /c:"image.created" >nul && (echo %*| findstr /c:":latest" >nul && (echo %LATEST_AT%& exit /b 0) || (echo %RUNNING_AT%& exit /b 0))
echo %*| findstr /c:"pull --quiet x/y:latest" >nul && exit /b 0
echo %*| findstr /c:"pull --quiet" >nul && (echo no such image& exit /b 1)
echo %*| findstr /c:"--profile mail" >nul && (echo mailer is broken& exit /b 1)
echo %*| findstr /c:"--profile media" >nul && (echo media is broken& exit /b 1)
exit /b 0
'@

function Test-Case([string]$name, [string]$latestAt, [string]$runningAt, [int]$code, [string[]]$lines) {
    [IO.File]::WriteAllLines((Join-Path $folder '.env'), [string[]]@('IMAGE_NAME=x/y', "IMAGE_TAG=$running"))
    if (Test-Path $log) { Remove-Item $log }
    $env:LATEST_SHA = $latest
    $env:LATEST_AT = $latestAt
    $env:RUNNING_AT = $runningAt
    # Twice, as the scheduler does.
    foreach ($run in 1, 2) {
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $folder 'deploy.ps1') | Out-Null
        $exit = $LASTEXITCODE
    }
    # Without the time in front.
    $found = @(Get-Content $log -ErrorAction SilentlyContinue | ForEach-Object { $_.Substring(20) })
    $kept = (Get-Content (Join-Path $folder '.env')) -contains "IMAGE_TAG=$running"
    if ($exit -eq $code -and $kept -and ($found -join '|') -eq ($lines -join '|')) { Write-Host "ok      $name"; return }
    Write-Host "FAILED  $name`n        exit $exit, log: $($found -join ' | ')"
    $script:failed++
}

try {
    [void](New-Item -ItemType Directory -Path (Join-Path $folder 'bin'))
    [IO.File]::WriteAllText((Join-Path $folder 'bin\docker.cmd'), $docker)
    [IO.File]::WriteAllText((Join-Path $folder 'mailer.env'), '')
    [IO.File]::WriteAllText((Join-Path $folder 'media.env'), '')
    # Another name for the lock, so that the real task is neither held up nor in the way.
    $script = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'deploy.ps1'))
    if (-not $script.Contains('Local\BookWorldDeploy')) { throw 'the lock of deploy.ps1 has another name now' }
    [IO.File]::WriteAllText((Join-Path $folder 'deploy.ps1'), $script.Replace('Local\BookWorldDeploy', "Local\BookWorldDeployCheck$PID"))
    $env:Path = (Join-Path $folder 'bin') + ';' + $path

    $older = '2027-01-01T10:00:00.000Z'
    $newer = '2027-01-01T12:00:00.000Z'
    $goesOn = "cannot pull ${latest}: no such image"
    Test-Case 'an older image stays out, and that is written once' $older $newer 0 @("ignored $latest, which is older than $running", 'mailer did not start: mailer is broken', 'media did not start: media is broken')
    Test-Case 'a newer image goes on' $newer $older 1 @($goesOn, $goesOn)
    Test-Case 'an image without a date goes on' '' $older 1 @($goesOn, $goesOn)
    Test-Case 'so does one when the running image has none' $older '' 1 @($goesOn, $goesOn)
} finally {
    $env:Path = $path
    Remove-Item -Recurse -Force $folder
}
if ($failed) { exit 1 }
