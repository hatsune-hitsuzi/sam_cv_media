param(
    [int]$Port = 8000,
    [string]$RuleName = "SAM Local Studio 8000"
)

$existing = netsh advfirewall firewall show rule name="$RuleName" 2>$null
if ($LASTEXITCODE -eq 0 -and ($existing -join "`n") -match [regex]::Escape($RuleName)) {
    Write-Host "Firewall rule already exists: $RuleName"
    exit 0
}

netsh advfirewall firewall add rule name="$RuleName" dir=in action=allow protocol=TCP localport=$Port
