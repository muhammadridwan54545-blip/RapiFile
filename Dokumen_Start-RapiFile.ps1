$ErrorActionPreference = "Stop"

$ProjectRoot = $PSScriptRoot
$Port = 3721
$AppUrl = "http://localhost:$Port"
$EdgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$EdgePath64 = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"

function Test-LocalPort {
    param([int]$Port)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $result = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $success = $result.AsyncWaitHandle.WaitOne(600)
        if (-not $success) { return $false }
        $client.EndConnect($result)
        return $true
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "        RAPIFILE DESKTOP v1.1 LAUNCHER         " -ForegroundColor Cyan
Write-Host "    Smart Desktop File Organizer for Windows   " -ForegroundColor White
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""

$isServerRunning = Test-LocalPort -Port $Port

if ($isServerRunning) {
    Write-Host "[OK]   RapiFile Backend Server sudah aktif di port $Port." -ForegroundColor Green
} else {
    Write-Host "[INFO] Memulai RapiFile Backend Engine..." -ForegroundColor Yellow
    
    # Jalankan Node server dalam mode terminimasi
    Start-Process -FilePath "node" -ArgumentList "server\index.js" -WorkingDirectory $ProjectRoot -WindowStyle Minimized
    
    # Tunggu server siap
    $ready = $false
    for ($i = 0; $i -lt 25; $i++) {
        if (Test-LocalPort -Port $Port) {
            $ready = $true
            break
        }
        Start-Sleep -Milliseconds 600
    }
    
    if ($ready) {
        Write-Host "[OK]   RapiFile Server siap merespons!" -ForegroundColor Green
    } else {
        Write-Host "[WARN] Server sedang bersiap di latar belakang..." -ForegroundColor Yellow
    }
}

Write-Host "[INFO] Membuka jendela aplikasi desktop..." -ForegroundColor Cyan

# Buka jendela mandiri aplikasi tanpa address bar (Standalone App Mode)
if (Test-Path $EdgePath) {
    Start-Process -FilePath $EdgePath -ArgumentList "--app=$AppUrl", "--window-size=1280,820"
} elseif (Test-Path $EdgePath64) {
    Start-Process -FilePath $EdgePath64 -ArgumentList "--app=$AppUrl", "--window-size=1280,820"
} else {
    Start-Process $AppUrl
}

Write-Host "[OK]   Aplikasi RapiFile berhasil diluncurkan." -ForegroundColor Green
Start-Sleep -Seconds 2
