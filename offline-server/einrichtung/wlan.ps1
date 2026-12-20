param([ValidateSet("an", "aus")][string]$Was = "aus")
$IP = "192.168.178.250"; $PRAEFIX = 24
$wurzel = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$merk = Join-Path $wurzel "WLAN_AN.txt"
$namenDatei = Join-Path $wurzel "WLAN_NAME.txt"
$wlan = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.PhysicalMediaType -like "*802.11*" -or $_.Name -like "WLAN*" -or $_.Name -like "Wi-Fi*" })
if ($wlan.Count -eq 0) { Write-Host "  Kein WLAN-Adapter gefunden." -ForegroundColor Red; exit 1 }
$ssid = ""
if (Test-Path $namenDatei) { $ssid = (Get-Content $namenDatei -Raw).Trim() }

if ($Was -eq "aus") {
  foreach ($p in @(netsh wlan show profiles | Select-String ':\s*(.+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value.Trim() })) {
    if ($p -and $p -ne $ssid) { netsh wlan delete profile name="$p" | Out-Null }
  }
  foreach ($f in @(netsh wlan show filters permission=allow | Select-String 'SSID[^:]*:\s*"?([^"]+)"?\s*$' | ForEach-Object { $_.Matches[0].Groups[1].Value.Trim() })) { netsh wlan delete filter permission=allow ssid="$f" networktype=infrastructure | Out-Null }
  foreach ($a in $wlan) { Disable-NetAdapter -Name $a.Name -Confirm:$false; Write-Host "  WLAN AUS: $($a.Name)" -ForegroundColor Green }
  Remove-Item $merk -ErrorAction SilentlyContinue
  exit 0
}

if (-not $ssid) {
  $ssid = (Read-Host "  Name (SSID) des Netzes eingeben (nur beim ersten Mal)").Trim()
  if (-not $ssid) { Write-Host "  Kein Name - abgebrochen." -ForegroundColor Red; exit 1 }
  Set-Content -Path $namenDatei -Value $ssid
}
Set-Content -Path $merk -Value (Get-Date)
foreach ($a in $wlan) {
  if ($a.PnPDeviceID) { Enable-PnpDevice -InstanceId $a.PnPDeviceID -Confirm:$false -ErrorAction SilentlyContinue }
  Enable-NetAdapter -Name $a.Name -Confirm:$false
  Write-Host "  WLAN AN: $($a.Name)" -ForegroundColor Yellow
}
netsh wlan add filter permission=allow ssid="$ssid" networktype=infrastructure | Out-Null
Write-Host "  Erlaubt: nur '$ssid'" -ForegroundColor Yellow
$bekannt = @(netsh wlan show profiles | Select-String ':\s*(.+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value.Trim() }) -contains $ssid
if (-not $bekannt) {
  $sicher = Read-Host "  WLAN-Passwort fuer '$ssid' (nur beim ersten Mal)" -AsSecureString
  $pw = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sicher))
  $esc = [Security.SecurityElement]::Escape($ssid); $pwEsc = [Security.SecurityElement]::Escape($pw)
  $xml = "<?xml version=`"1.0`"?><WLANProfile xmlns=`"http://www.microsoft.com/networking/WLAN/profile/v1`"><name>$esc</name><SSIDConfig><SSID><name>$esc</name></SSID></SSIDConfig><connectionType>ESS</connectionType><connectionMode>manual</connectionMode><MSM><security><authEncryption><authentication>WPA2PSK</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption><sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>$pwEsc</keyMaterial></sharedKey></security></MSM></WLANProfile>"
  $tmp = Join-Path $env:TEMP ("offk3y_wlan_" + [guid]::NewGuid().ToString() + ".xml")
  Set-Content -Path $tmp -Value $xml -Encoding UTF8
  netsh wlan add profile filename="$tmp" user=all | Out-Null
  Remove-Item $tmp -Force
  $pw = $null; $pwEsc = $null; $xml = $null
}
foreach ($a in $wlan) {
  Set-NetIPInterface -InterfaceAlias $a.Name -AddressFamily IPv4 -Dhcp Disabled -ErrorAction SilentlyContinue
  Get-NetIPAddress -InterfaceAlias $a.Name -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -ne $IP } | Remove-NetIPAddress -Confirm:$false -ErrorAction SilentlyContinue
  Get-NetRoute -InterfaceAlias $a.Name -DestinationPrefix "0.0.0.0/0" -ErrorAction SilentlyContinue | Remove-NetRoute -Confirm:$false -ErrorAction SilentlyContinue
  if (-not (Get-NetIPAddress -InterfaceAlias $a.Name -AddressFamily IPv4 -IPAddress $IP -ErrorAction SilentlyContinue)) {
    New-NetIPAddress -InterfaceAlias $a.Name -AddressFamily IPv4 -IPAddress $IP -PrefixLength $PRAEFIX -ErrorAction SilentlyContinue | Out-Null
  }
  Set-DnsClientServerAddress -InterfaceAlias $a.Name -ResetServerAddresses -ErrorAction SilentlyContinue
}
netsh wlan connect name="$ssid" | Out-Null
Start-Sleep -Seconds 6
$verb = (netsh wlan show interfaces | Select-String 'SSID\s*:\s*(.+)$' | Select-Object -First 1)
Write-Host ""
if ($verb -and $verb.Matches[0].Groups[1].Value.Trim() -eq $ssid) { Write-Host "  VERBUNDEN mit '$ssid' - Adresse $IP (ohne Weg ins Internet)" -ForegroundColor Green }
else { Write-Host "  Noch nicht verbunden - unten rechts auf das WLAN-Symbol und '$ssid' waehlen." -ForegroundColor Yellow }
Write-Host "  Vorher am Router das INTERNET-KABEL ziehen. Danach die Werkstatt NEU starten."
Write-Host "  Fertig mit Einrichten: 'WLAN AUS' doppelklicken - ERST DANN das Kabel wieder einstecken."
Write-Host "  Das WLAN geht nach spaetestens 60 Minuten von selbst wieder AUS (Netz-Waechter). Laenger: nochmal 'WLAN AN'." -ForegroundColor Yellow
Write-Host "  Im Einrichtungs-WLAN NUR der Medion und das eine iPhone - kein anderes Geraet (Handys, Fernseher ...) im Netz!" -ForegroundColor Yellow
