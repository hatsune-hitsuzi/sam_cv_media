param(
    [string]$HostName = "127.0.0.1",
    [int]$Port = 8000,
    [string]$Checkpoint = "models\sam_vit_b_01ec64.pth",
    [string]$ModelType = "vit_b",
    [string]$Device = "auto"
)

$root = Split-Path -Parent $PSScriptRoot
if ([System.IO.Path]::IsPathRooted($Checkpoint)) {
    $checkpointPath = $Checkpoint
} else {
    $checkpointPath = Join-Path $root $Checkpoint
}

$env:SAM_CHECKPOINT = $checkpointPath
$env:SAM_MODEL_TYPE = $ModelType
$env:SAM_DEVICE = $Device

Set-Location $root
$python = Join-Path $root ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    $python = "python"
}

& $python -m uvicorn backend.app:app --host $HostName --port $Port
