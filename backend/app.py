from __future__ import annotations

import os
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .sam_service import SAMRuntimeError, SAMService, SAMSettings
from .text_detector import (
    TextDetectionError,
    TextDetectorSettings,
    TextPromptDetector,
)


ROOT = Path(__file__).resolve().parents[1]
FRONTEND_DIR = ROOT / "frontend"
UPLOAD_DIR = ROOT / "runtime" / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

SAM_MODEL_CATALOG = {
    "vit_b": {
        "label": "ViT-B",
        "filename": "sam_vit_b_01ec64.pth",
        "note": "Fastest; lowest memory use.",
    },
    "vit_l": {
        "label": "ViT-L",
        "filename": "sam_vit_l_0b3195.pth",
        "note": "More accurate; needs more VRAM/RAM.",
    },
    "vit_h": {
        "label": "ViT-H",
        "filename": "sam_vit_h_4b8939.pth",
        "note": "Largest model; slow on CPU.",
    },
}


def _env_int(name: str, default: int) -> int:
    value = os.getenv(name)
    if value is None:
        return default
    try:
        return int(value)
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    value = os.getenv(name)
    if value is None:
        return default
    try:
        return float(value)
    except ValueError:
        return default


settings = SAMSettings(
    checkpoint=Path(os.getenv("SAM_CHECKPOINT", ROOT / "models" / "sam_vit_b_01ec64.pth")),
    model_type=os.getenv("SAM_MODEL_TYPE", "vit_b"),
    device=os.getenv("SAM_DEVICE", "auto"),
    max_long_side=_env_int("SAM_MAX_LONG_SIDE", 1600),
    max_sessions=_env_int("SAM_MAX_SESSIONS", 3),
)
text_settings = TextDetectorSettings(
    model_id=os.getenv("TEXT_PROMPT_MODEL", "google/owlvit-base-patch32"),
    device=os.getenv("TEXT_PROMPT_DEVICE", "auto"),
)
service = SAMService(settings)
text_detector = TextPromptDetector(text_settings)
max_upload_mb = _env_int("SAM_MAX_UPLOAD_MB", 25)
default_text_threshold = _env_float("TEXT_PROMPT_THRESHOLD", 0.10)

app = FastAPI(title="Local SAM Preview", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "https://hitsuji.tech",
        "https://www.hitsuji.tech",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PointPrompt(BaseModel):
    x: float = Field(ge=0)
    y: float = Field(ge=0)
    label: int = Field(ge=0, le=1)


class BoxPrompt(BaseModel):
    x0: float = Field(ge=0)
    y0: float = Field(ge=0)
    x1: float = Field(ge=0)
    y1: float = Field(ge=0)


class TextPrompt(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    threshold: float = Field(default=default_text_threshold, ge=0.0, le=1.0)


class MaskPrompt(BaseModel):
    prompt_id: str | None = None
    data_url: str | None = None


class PredictRequest(BaseModel):
    session_id: str
    points: list[PointPrompt] = Field(default_factory=list)
    box: BoxPrompt | None = None
    text: TextPrompt | None = None
    mask: MaskPrompt | None = None


class SwitchModelRequest(BaseModel):
    model_type: str


@app.exception_handler(SAMRuntimeError)
async def sam_runtime_error_handler(_, exc: SAMRuntimeError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(TextDetectionError)
async def text_detection_error_handler(_, exc: TextDetectionError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "sam": service.status(),
        "models": _model_options(),
        "text_prompt": text_detector.status(),
    }


@app.get("/api/models")
def list_models():
    return {
        "current": service.status(),
        "models": _model_options(),
    }


@app.post("/api/models/switch")
def switch_model(request: SwitchModelRequest):
    if request.model_type not in SAM_MODEL_CATALOG:
        raise HTTPException(status_code=400, detail="Unknown SAM model type.")

    checkpoint = _checkpoint_for_model(request.model_type)
    if not checkpoint.exists():
        raise HTTPException(
            status_code=404,
            detail=(
                f"Checkpoint is missing for {request.model_type}. "
                f"Run: python .\\scripts\\download_checkpoint.py --model-type {request.model_type}"
            ),
        )

    status = service.switch_model(request.model_type, checkpoint)
    return {
        "current": status,
        "models": _model_options(),
    }


@app.post("/api/upload")
async def upload_image(file: UploadFile = File(...)):
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=415, detail="Upload an image file.")

    payload = await file.read()
    limit = max_upload_mb * 1024 * 1024
    if len(payload) > limit:
        raise HTTPException(status_code=413, detail=f"Image must be under {max_upload_mb} MB.")

    prepared = service.prepare_image(payload)
    session_id = uuid.uuid4().hex
    output_path = UPLOAD_DIR / f"{session_id}.png"
    output_path.write_bytes(prepared.png_bytes)

    service.create_session(
        session_id=session_id,
        image=prepared.image,
        width=prepared.width,
        height=prepared.height,
        filename=file.filename or "uploaded-image",
    )
    return {
        "session_id": session_id,
        "width": prepared.width,
        "height": prepared.height,
        "image_url": f"/api/images/{session_id}.png",
        "device": service.device,
        "model_type": service.status()["model_type"],
    }


@app.get("/api/images/{session_id}.png")
def image(session_id: str):
    path = UPLOAD_DIR / f"{session_id}.png"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Image was not found.")
    return FileResponse(path, media_type="image/png")


@app.post("/api/predict")
def predict(request: PredictRequest):
    points = [(point.x, point.y, point.label) for point in request.points]
    box = _box_tuple(request.box)
    text_detection = None

    if request.text is not None:
        detection = text_detector.detect(
            image=service.get_image(request.session_id),
            prompt=request.text.prompt,
            threshold=request.text.threshold,
        )
        box = detection.box
        text_detection = {
            "label": detection.label,
            "score": detection.score,
            "box": list(detection.box),
        }

    mask_prompt_id = request.mask.prompt_id if request.mask is not None else None
    mask_data_url = request.mask.data_url if request.mask is not None else None
    result = service.predict(
        session_id=request.session_id,
        points=points,
        box=box,
        mask_prompt_id=mask_prompt_id,
        mask_data_url=mask_data_url,
    )
    return {
        "overlay": result.overlay_data_url,
        "mask": result.mask_data_url,
        "score": result.score,
        "area": result.area,
        "area_ratio": result.area_ratio,
        "bbox": result.bbox,
        "mask_prompt_id": result.mask_prompt_id,
        "text_detection": text_detection,
    }


def _box_tuple(box: BoxPrompt | None) -> tuple[float, float, float, float] | None:
    if box is None:
        return None
    x0 = min(box.x0, box.x1)
    y0 = min(box.y0, box.y1)
    x1 = max(box.x0, box.x1)
    y1 = max(box.y0, box.y1)
    return (x0, y0, x1, y1)


def _checkpoint_for_model(model_type: str) -> Path:
    return ROOT / "models" / SAM_MODEL_CATALOG[model_type]["filename"]


def _model_options() -> list[dict[str, object]]:
    current = service.status()
    options = []
    for model_type, model in SAM_MODEL_CATALOG.items():
        checkpoint = _checkpoint_for_model(model_type)
        options.append(
            {
                "id": model_type,
                "label": model["label"],
                "filename": model["filename"],
                "checkpoint": str(checkpoint),
                "exists": checkpoint.exists(),
                "current": model_type == current["model_type"],
                "loaded": model_type == current["model_type"] and current["loaded"],
                "note": model["note"],
            }
        )
    return options


app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
