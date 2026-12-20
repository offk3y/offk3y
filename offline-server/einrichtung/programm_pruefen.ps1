param([string]$Ziel = "C:\OffKey-Werkstatt", [string]$Liste = "", [switch]$Start)
$ErrorActionPreference = "Stop"
$Hier = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Liste) {
  if ($Start) { $Liste = Join-Path $Ziel "PRUEFSUMMEN.txt" }
  else {
    $Liste = Join-Path (Split-Path -Parent (Split-Path -Parent $Hier)) "offline\PRUEFSUMMEN.txt"
    if (-not (Test-Path $Liste)) { $Liste = Join-Path (Split-Path -Parent $Hier) "..\offline\PRUEFSUMMEN.txt" }
    if (-not (Test-Path $Liste)) { $Liste = Join-Path $Ziel "PRUEFSUMMEN.txt" }
  }
}
if (-not (Test-Path -LiteralPath $Liste)) { Write-Host "  PRUEFSUMMEN.txt nicht gefunden ($Liste) - NICHT starten." -ForegroundColor Red; exit 1 }
$fp = (Get-FileHash -Algorithm SHA256 -LiteralPath $Liste).Hash.Substring(0, 16)
Write-Host ""
Write-Host ("  Fingerabdruck der Liste:  " + ($fp -replace '(.{4})(?!$)', '$1 ')) -ForegroundColor Yellow
Write-Host "  (muss GENAU der angekuendigte sein)   Liste: $Liste"
Write-Host ""

$ZielVoll = (Resolve-Path -LiteralPath $Ziel).Path.TrimEnd('\')
$soll = @{}
foreach ($z in Get-Content -LiteralPath $Liste -Encoding UTF8) {
  if ($z -match '^([0-9a-f]{64}) (.+)$') {
    $k = $Matches[2].Trim().ToLower()
    if ($k.StartsWith("python\") -or $k -match '__pycache__') { continue }
    $soll[$k] = $Matches[1]
  }
}
$pyListe = Join-Path $ZielVoll "PYTHON_PRUEFSUMMEN.txt"
$pyN = 0
if (Test-Path -LiteralPath $pyListe) {
  foreach ($z in Get-Content -LiteralPath $pyListe -Encoding UTF8) {
    if ($z -match '^([0-9a-f]{64}) (python\\.+)$') { $k = $Matches[2].Trim().ToLower(); if ($k -match '__pycache__') { continue }; if (-not $soll.ContainsKey($k)) { $soll[$k] = $Matches[1]; $pyN++ } }
  }
}
$fehler = 0; $n = 0
foreach ($rel in @($soll.Keys)) {
  $f = Join-Path $ZielVoll $rel; $n++
  if (-not (Test-Path -LiteralPath $f)) { Write-Host "  FEHLT:   $rel" -ForegroundColor Red; $fehler++; continue }
  $ist = (Get-FileHash -Algorithm SHA256 -LiteralPath $f).Hash.ToLower()
  if ($ist -ne $soll[$rel]) { Write-Host "  ANDERS:  $rel" -ForegroundColor Red; $fehler++ }
}
$frei = @("daten\", "daten_updates\", "offline-laptop\")
$freiDatei = @("start_helfer.log", "pruefsummen.txt", "python_pruefsummen.txt")
$fremd = 0
foreach ($d in Get-ChildItem -LiteralPath $ZielVoll -Recurse -Force -File -ErrorAction SilentlyContinue) {
  $rel = $d.FullName.Substring($ZielVoll.Length + 1)
  $k = $rel.ToLower()
  if ($soll.ContainsKey($k) -or $freiDatei -contains $k) { continue }
  $weg = $false
  foreach ($p in $frei) { if ($k.StartsWith($p)) { $weg = $true; break } }
  if ($weg) { continue }
  Write-Host "  FREMD:   $rel" -ForegroundColor Red; $fremd++
}
foreach ($d in Get-ChildItem -LiteralPath $ZielVoll -Recurse -Force -Directory -Filter "__pycache__" -ErrorAction SilentlyContinue) {
  Write-Host "  FREMD:   $($d.FullName.Substring($ZielVoll.Length + 1))\ (Ordner)" -ForegroundColor Red; $fremd++
}
Write-Host ""
if ($pyN -eq 0) { Write-Host "  !! python\ wird von keiner Liste erfasst (PYTHON_PRUEFSUMMEN.txt fehlt) - '2 - EINRICHTEN' vom Stick nochmal ausfuehren, es legt sie an." -ForegroundColor Red; $fehler++ }
if ($fehler -eq 0 -and $fremd -eq 0) { Write-Host "  ALLES OK - $n Dateien geprueft, keine fremde Datei im Programmordner." -ForegroundColor Green; exit 0 }
if ($fehler) { Write-Host "  $fehler von $n Dateien fehlen oder passen NICHT." -ForegroundColor Red }
if ($fremd) { Write-Host "  $fremd FREMDE Datei(en) im Programmordner (stehen in keiner Liste)." -ForegroundColor Red }
Write-Host "  NICHT starten - Foto machen." -ForegroundColor Red
exit 1
