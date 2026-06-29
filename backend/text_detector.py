from __future__ import annotations

import threading
from dataclasses import dataclass
from typing import Any

import numpy as np
from PIL import Image


class TextDetectionError(RuntimeError):
    pass


@dataclass(frozen=True)
class TextDetectorSettings:
    model_id: str = "google/owlvit-base-patch32"
    device: str = "auto"


@dataclass(frozen=True)
class TextDetection:
    box: tuple[float, float, float, float]
    score: float
    label: str


class TextPromptDetector:
    def __init__(self, settings: TextDetectorSettings):
        self.settings = settings
        self._processor: Any | None = None
        self._model: Any | None = None
        self._torch: Any | None = None
        self._device: str | None = None
        self._load_lock = threading.Lock()
        self._detect_lock = threading.Lock()

    @property
    def loaded(self) -> bool:
        return self._model is not None

    @property
    def device(self) -> str | None:
        return self._device

    def status(self) -> dict[str, Any]:
        return {
            "loaded": self.loaded,
            "device": self._device,
            "model_id": self.settings.model_id,
        }

    def detect(
        self,
        image: np.ndarray,
        prompt: str,
        threshold: float = 0.1,
    ) -> TextDetection:
        labels = self._parse_labels(prompt)
        if not labels:
            raise TextDetectionError("Text prompt is empty.")

        self._ensure_loaded()
        pil_image = Image.fromarray(image).convert("RGB")
        queries = [self._format_label(label) for label in labels]

        with self._detect_lock, self._torch.no_grad():
            inputs = self._processor(
                text=[queries],
                images=pil_image,
                return_tensors="pt",
            )
            inputs = {
                key: value.to(self._device) if hasattr(value, "to") else value
                for key, value in inputs.items()
            }
            outputs = self._model(**inputs)
            target_sizes = self._torch.tensor(
                [(pil_image.height, pil_image.width)], device=self._device
            )
            if hasattr(self._processor, "post_process_object_detection"):
                results = self._processor.post_process_object_detection(
                    outputs=outputs,
                    target_sizes=target_sizes,
                    threshold=threshold,
                )[0]
            else:
                results = self._processor.post_process_grounded_object_detection(
                    outputs=outputs,
                    target_sizes=target_sizes,
                    threshold=threshold,
                    text_labels=[labels],
                )[0]

        scores = results["scores"].detach().cpu().numpy()
        boxes = results["boxes"].detach().cpu().numpy()
        label_indices = results.get("labels")
        text_labels = results.get("text_labels")
        if label_indices is not None:
            label_indices = label_indices.detach().cpu().numpy()
        if len(scores) == 0:
            raise TextDetectionError(
                f"No object matched text prompt above threshold {threshold:.2f}."
            )

        best_index = int(np.argmax(scores))
        x0, y0, x1, y1 = boxes[best_index].astype(float).tolist()
        x0 = max(0.0, min(float(pil_image.width - 1), x0))
        y0 = max(0.0, min(float(pil_image.height - 1), y0))
        x1 = max(0.0, min(float(pil_image.width - 1), x1))
        y1 = max(0.0, min(float(pil_image.height - 1), y1))
        if x1 <= x0 or y1 <= y0:
            raise TextDetectionError("Text prompt produced an invalid bounding box.")

        if text_labels:
            label = text_labels[best_index]
        else:
            label = labels[int(label_indices[best_index])]
        return TextDetection(
            box=(x0, y0, x1, y1),
            score=float(scores[best_index]),
            label=label,
        )

    def _ensure_loaded(self) -> None:
        if self._model is not None:
            return

        with self._load_lock:
            if self._model is not None:
                return
            try:
                import torch
                from transformers import OwlViTForObjectDetection, OwlViTProcessor
            except Exception as exc:  # pragma: no cover - depends on local env.
                raise TextDetectionError(
                    "Text prompt dependencies are missing. Run: python -m pip install transformers huggingface-hub safetensors"
                ) from exc

            if self.settings.device == "auto":
                self._device = "cuda" if torch.cuda.is_available() else "cpu"
            else:
                self._device = self.settings.device

            try:
                processor = OwlViTProcessor.from_pretrained(self.settings.model_id)
                model = OwlViTForObjectDetection.from_pretrained(self.settings.model_id)
            except Exception as exc:  # pragma: no cover - network/cache dependent.
                raise TextDetectionError(
                    f"Unable to load text prompt model {self.settings.model_id}."
                ) from exc

            model.to(self._device)
            model.eval()
            self._torch = torch
            self._processor = processor
            self._model = model

    @staticmethod
    def _parse_labels(prompt: str) -> list[str]:
        labels = []
        for chunk in prompt.replace("\n", ",").split(","):
            label = chunk.strip()
            if label:
                labels.append(label)
        return labels[:16]

    @staticmethod
    def _format_label(label: str) -> str:
        lower = label.lower()
        if lower.startswith(("a ", "an ", "the ")):
            return label
        return f"a photo of {label}"
