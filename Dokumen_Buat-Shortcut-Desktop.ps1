$ErrorActionPreference = "Stop"

$Launcher = Join-Path $PSScriptRoot "Jalankan_RapiFile.bat"
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "Jalankan RapiFile.lnk"
$IconFile = Join-Path $PSScriptRoot "rapifile.ico"

if (-not (Test-Path $Launcher)) {
    throw "File Jalankan_RapiFile.bat tidak ditemukan di $PSScriptRoot"
}

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $Launcher
$Shortcut.WorkingDirectory = $PSScriptRoot
$Shortcut.Description = "RapiFile — Smart Desktop File Organizer for Windows"

if (Test-Path $IconFile) {
    $Shortcut.IconLocation = "$IconFile,0"
} else {
    $Shortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,220"
}

$Shortcut.Save()

Write-Host ""
Write-Host "[OK] Shortcut Desktop berhasil dibuat/diperbarui:" -ForegroundColor Green
Write-Host "     Path    : $ShortcutPath"
Write-Host "     Target  : $Launcher"
Write-Host "     Icon    : $($Shortcut.IconLocation)"
