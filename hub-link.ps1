# Started by the buttons on the hub's pages (gachahub: links). It takes one argument and refuses anything that isn't
# exactly one of these five actions with the short names of games, so another website can't make it do something else.
[CmdletBinding()]
param([Parameter(Mandatory = $true, Position = 0)][string]$Address)
$m = [regex]::Match($Address, '\Agachahub://(add|remove|update|start|pulls)/([a-z0-9]{2,20}(?:\+[a-z0-9]{2,20}){0,19})/?\z')
if (-not $m.Success) { exit 1 }
& (Join-Path $PSScriptRoot "gacha-hub.ps1") -Do $m.Groups[1].Value -Games ($m.Groups[2].Value -replace '\+', ',')
exit $LASTEXITCODE
