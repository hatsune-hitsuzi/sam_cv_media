from __future__ import annotations

import base64
import io
import threading
import time
import uuid
from collections import OrderedDict
from dataclasses import dataclass
from dataclasses import replace
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageFilter, ImageOps


class SAMRuntimeError(RuntimeError):
    """Raised when SAM is not installed or not ready to run."""


@dataclass(frozen=True)
class SAMSettings:
    checkpoint: Path
    model_type: str = "vit_b"
    device: str = "auto"
    max_long_side: int = 1600
    max_sessions: int = 3


@dataclass
class PreparedImage:
    image: np.ndarray
    png_bytes: bytes
    width: int
    height: int


@dataclass
class PredictorSession:
    session_id: str
    predictor: Any
    image: np.ndarray
    width: int
    height: int
    filename: str
    created_at: float
    last_used_at: float
    mask_prompts: OrderedDict[str, np.ndarray]


@dataclass
class MaskResult:
    overlay_data_url: str
    mask_data_url: str
    score: float
    area: int
    area_ratio: float
    bbox: list[int] | None
    mask_prompt_id: str


class SAMService:
    def __init__(self, settings: SAMSettings):
        self.settings = settings
        self._sam: Any | None = None
        self._sam_predictor_cls: Any | None = None
        self._device: str | None = None
        self._sessions: OrderedDict[str, PredictorSession] = OrderedDict()
        self._load_lock = threading.Lock()
        self._predict_lock = threading.Lock()
        self._sessions_lock = threading.Lock()

    @property
    def device(self) -> str | None:
        return self._device

    def status(self) -> dict[str, Any]:
        return {
            "loaded": self._sam is not None,
            "device": self._device,
            "model_type": self.settings.model_type,
            "checkpoint": str(self.settings.checkpoint),
            "checkpoint_exists": self.settings.checkpoint.exists(),
            "sessions": len(self._sessions),
            "max_long_side": self.settings.max_long_side,
        }

    def switch_model(self, model_type: str, checkpoint: Path) -> dict[str, Any]:
        checkpoint = Path(checkpoint)
        if not checkpoint.exists():
            raise SAMRuntimeError(f"Checkpoint was not found: {checkpoint}")

        with self._load_lock, self._predict_lock, self._sessions_lock:
            if (
                self.settings.model_type == model_type
                and self.settings.checkpoint == checkpoint
            ):
                return self.status()

            self.settings = replace(
                self.settings,
                model_type=model_type,
                checkpoint=checkpoint,
            )
            self._sam = None
            self._sam_predictor_cls = None
            self._device = None
            self._sessions.clear()

            try:
                import gc
                import torch

                gc.collect()
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
            except Exception:
                pass

            return self.status()

    def prepare_image(self, data: bytes) -> PreparedImage:
        try:
            image = Image.open(io.BytesIO(data))
        except Exception as exc:  # pragma: no cover - Pillow gives varied errors.
            raise SAMRuntimeError(
                "Unable to read the image. Use PNG, JPEG, or WebP."
            ) from exc

        image = ImageOps.exif_transpose(image).convert("RGB")
        if max(image.size) > self.settings.max_long_side:
            resampling = getattr(Image.Resampling, "LANCZOS", Image.LANCZOS)
            image.thumbnail(
                (self.settings.max_long_side, self.settings.max_long_side),
                resampling,
            )

        buffer = io.BytesIO()
        image.save(buffer, format="PNG", optimize=True)
        array = np.asarray(image)
        return PreparedImage(
            image=array,
            png_bytes=buffer.getvalue(),
            width=image.width,
            height=image.height,
        )

    def create_session(
        self,
        session_id: str,
        image: np.ndarray,
        width: int,
        height: int,
        filename: str,
    ) -> None:
        self._ensure_loaded()
        predictor = self._sam_predictor_cls(self._sam)

        with self._predict_lock:
            predictor.set_image(image)

        now = time.time()
        session = PredictorSession(
            session_id=session_id,
            predictor=predictor,
            image=image,
            width=width,
            height=height,
            filename=filename,
            created_at=now,
            last_used_at=now,
            mask_prompts=OrderedDict(),
        )

        with self._sessions_lock:
            self._sessions[session_id] = session
            self._sessions.move_to_end(session_id)
            while len(self._sessions) > self.settings.max_sessions:
                self._sessions.popitem(last=False)

    def get_image(self, session_id: str) -> np.ndarray:
        return self._get_session(session_id).image

    def predict(
        self,
        session_id: str,
        points: list[tuple[float, float, int]],
        box: tuple[float, float, float, float] | None = None,
        mask_prompt_id: str | None = None,
        mask_data_url: str | None = None,
    ) -> MaskResult:
        session = self._get_session(session_id)
        mask_input = self._resolve_mask_input(session, mask_prompt_id, mask_data_url)
        if not points and box is None and mask_input is None:
            raise SAMRuntimeError("Please provide a point, box, text, or mask prompt.")

        point_coords = None
        point_labels = None
        if points:
            point_coords = np.array([[x, y] for x, y, _ in points], dtype=np.float32)
            point_labels = np.array([label for _, _, label in points], dtype=np.int32)

        box_array = np.array(box, dtype=np.float32) if box is not None else None

        with self._predict_lock:
            masks, scores, low_res_masks = session.predictor.predict(
                point_coords=point_coords,
                point_labels=point_labels,
                box=box_array,
                mask_input=mask_input,
                multimask_output=True,
            )

        best_index = int(np.argmax(scores))
        mask = masks[best_index].astype(bool)
        next_mask_prompt_id = self._store_mask_prompt(
            session,
            low_res_masks[best_index : best_index + 1].astype(np.float32),
        )
        area = int(mask.sum())
        return MaskResult(
            overlay_data_url=self._mask_to_overlay(mask),
            mask_data_url=self._mask_to_binary_png(mask),
            score=float(scores[best_index]),
            area=area,
            area_ratio=area / float(session.width * session.height),
            bbox=self._mask_bbox(mask),
            mask_prompt_id=next_mask_prompt_id,
        )

    def _ensure_loaded(self) -> None:
        if self._sam is not None:
            return

        with self._load_lock:
            if self._sam is not None:
                return

            if not self.settings.checkpoint.exists():
                raise SAMRuntimeError(
                    f"SAM checkpoint was not found: {self.settings.checkpoint}"
                )

            try:
                import torch
                from segment_anything import SamPredictor, sam_model_registry
            except Exception as exc:  # pragma: no cover - depends on local env.
                raise SAMRuntimeError(
                    "SAM dependencies are missing. Run: python -m pip install -r requirements.txt"
                ) from exc

            if self.settings.device == "auto":
                self._device = "cuda" if torch.cuda.is_available() else "cpu"
            else:
                self._device = self.settings.device

            if self.settings.model_type not in sam_model_registry:
                available = ", ".join(sorted(sam_model_registry.keys()))
                raise SAMRuntimeError(
                    f"Unknown model type: {self.settings.model_type}. Available: {available}"
                )

            sam = sam_model_registry[self.settings.model_type](
                checkpoint=str(self.settings.checkpoint)
            )
            sam.to(device=self._device)
            sam.eval()
            self._sam = sam
            self._sam_predictor_cls = SamPredictor

    def _get_session(self, session_id: str) -> PredictorSession:
        with self._sessions_lock:
            session = self._sessions.get(session_id)
            if session is None:
                raise SAMRuntimeError("Image session was not found. Upload again.")
            session.last_used_at = time.time()
            self._sessions.move_to_end(session_id)
            return session

    def _resolve_mask_input(
        self,
        session: PredictorSession,
        mask_prompt_id: str | None,
        mask_data_url: str | None,
    ) -> np.ndarray | None:
        if mask_data_url:
            return self._data_url_to_mask_input(mask_data_url)
        if not mask_prompt_id:
            return None
        mask_input = session.mask_prompts.get(mask_prompt_id)
        if mask_input is None:
            raise SAMRuntimeError("Mask prompt was not found. Run a prediction first.")
        session.mask_prompts.move_to_end(mask_prompt_id)
        return mask_input

    @staticmethod
    def _data_url_to_mask_input(mask_data_url: str) -> np.ndarray:
        if "," in mask_data_url and mask_data_url.startswith("data:"):
            _, encoded = mask_data_url.split(",", 1)
            payload = base64.b64decode(encoded)
        else:
            payload = base64.b64decode(mask_data_url)

        try:
            image = Image.open(io.BytesIO(payload)).convert("L")
        except Exception as exc:  # pragma: no cover - Pillow gives varied errors.
            raise SAMRuntimeError("Unable to read the uploaded mask prompt.") from exc

        resampling = getattr(Image.Resampling, "NEAREST", Image.NEAREST)
        image = image.resize((256, 256), resampling)
        mask = np.asarray(image) > 127
        return np.where(mask, 10.0, -10.0).astype(np.float32)[None, :, :]

    @staticmethod
    def _store_mask_prompt(
        session: PredictorSession,
        mask_input: np.ndarray,
    ) -> str:
        prompt_id = uuid.uuid4().hex
        session.mask_prompts[prompt_id] = mask_input
        session.mask_prompts.move_to_end(prompt_id)
        while len(session.mask_prompts) > 8:
            session.mask_prompts.popitem(last=False)
        return prompt_id

    @staticmethod
    def _mask_to_overlay(mask: np.ndarray) -> str:
        h, w = mask.shape
        overlay = np.zeros((h, w, 4), dtype=np.uint8)
        overlay[mask] = np.array([24, 196, 158, 145], dtype=np.uint8)

        edge = Image.fromarray((mask.astype(np.uint8) * 255), mode="L").filter(
            ImageFilter.FIND_EDGES
        )
        edge_array = np.asarray(edge) > 0
        overlay[edge_array] = np.array([255, 255, 255, 230], dtype=np.uint8)
        return SAMService._png_data_url(Image.fromarray(overlay, mode="RGBA"))

    @staticmethod
    def _mask_to_binary_png(mask: np.ndarray) -> str:
        image = Image.fromarray((mask.astype(np.uint8) * 255), mode="L")
        return SAMService._png_data_url(image)

    @staticmethod
    def _png_data_url(image: Image.Image) -> str:
        buffer = io.BytesIO()
        image.save(buffer, format="PNG", optimize=True)
        encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
        return f"data:image/png;base64,{encoded}"

    @staticmethod
    def _mask_bbox(mask: np.ndarray) -> list[int] | None:
        ys, xs = np.where(mask)
        if xs.size == 0 or ys.size == 0:
            return None
        x0 = int(xs.min())
        y0 = int(ys.min())
        x1 = int(xs.max())
        y1 = int(ys.max())
        return [x0, y0, x1 - x0 + 1, y1 - y0 + 1]
