param(
    [int]$Port = 8000,
    [string]$Checkpoint = "models\sam_vit_b_01ec64.pth",
    [string]$ModelType = "vit_b",
    [string]$Device = "auto"
)

$ipLines = ipconfig | Select-String -Pattern "IPv4.*:\s*([0-9.]+)"
foreach ($line in $ipLines) {
    if ($line.Matches[0].Groups.Count -gt 1) {
        $ip = $line.Matches[0].Groups[1].Value
        if (-not $ip.StartsWith("127.")) {
            Write-Host "LAN URL: http://${ip}:$Port"
        }
    }
}
Write-Host "Binding server to 0.0.0.0:$Port"

$script = Join-Path $PSScriptRoot "run.ps1"
& $script -HostName "0.0.0.0" -Port $Port -Checkpoint $Checkpoint -ModelType $ModelType -Device $Device
