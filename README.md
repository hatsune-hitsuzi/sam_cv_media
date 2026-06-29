# SAM

## Install

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install torch torchvision
python -m pip install -r requirements.txt
```

## Checkpoints

Default model:

```powershell
python .\scripts\download_checkpoint.py --model-type vit_b
```

Optional models:

```powershell
python .\scripts\download_checkpoint.py --model-type vit_l
python .\scripts\download_checkpoint.py --model-type vit_h
```

## Start

Local:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run.ps1
```

LAN:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run_lan.ps1
```

Open:

```text
http://127.0.0.1:8000
```
