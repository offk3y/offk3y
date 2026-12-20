$ErrorActionPreference = "SilentlyContinue"
$merk = Join-Path (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)) "WLAN_AN.txt"
$wlanErlaubt = Test-Path $merk
if ($wlanErlaubt -and ((Get-Date) - (Get-Item $merk).LastWriteTime).TotalMinutes -ge 60) {
  Remove-Item $merk -Force
  $wlanErlaubt = $false
  $namen = Join-Path (Split-Path -Parent $merk) "WLAN_NAME.txt"
  if (Test-Path $namen) { $ssid = (Get-Content $namen -Raw).Trim(); if ($ssid) { netsh wlan delete filter permission=allow ssid="$ssid" networktype=infrastructure | Out-Null } }
}
foreach ($a in @(Get-NetAdapter)) {
  if ($a.Status -eq "Disabled" -or $a.Status -eq "Not Present") { continue }
  if ($wlanErlaubt -and ($a.PhysicalMediaType -like "*802.11*")) { continue }
  Disable-NetAdapter -Name $a.Name -Confirm:$false
  if ((Get-NetAdapter -Name $a.Name).Status -ne "Disabled" -and $a.PnPDeviceID) { Disable-PnpDevice -InstanceId $a.PnPDeviceID -Confirm:$false }
}
foreach ($b in @(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" })) { Disable-PnpDevice -InstanceId $b.InstanceId -Confirm:$false }
netsh wlan add filter permission=denyall networktype=infrastructure | Out-Null
netsh wlan add filter permission=denyall networktype=adhoc | Out-Null
