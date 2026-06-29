from __future__ import annotations

import argparse
import sys
import urllib.request
from pathlib import Path


CHECKPOINTS = {
    "vit_b": (
        "sam_vit_b_01ec64.pth",
        "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_b_01ec64.pth",
    ),
    "vit_l": (
        "sam_vit_l_0b3195.pth",
        "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_l_0b3195.pth",
    ),
    "vit_h": (
        "sam_vit_h_4b8939.pth",
        "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_h_4b8939.pth",
    ),
}


def format_size(size: float) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} TB"


def download(url: str, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url) as response:
        total = int(response.headers.get("Content-Length", "0"))
        tmp_path = destination.with_suffix(destination.suffix + ".download")
        downloaded = 0
        with tmp_path.open("wb") as output:
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                output.write(chunk)
                downloaded += len(chunk)
                if total:
                    pct = downloaded * 100 / total
                    print(
                        f"\r{pct:5.1f}%  {format_size(downloaded)} / {format_size(total)}",
                        end="",
                        flush=True,
                    )
                else:
                    print(f"\r{format_size(downloaded)}", end="", flush=True)
        print()
        tmp_path.replace(destination)


def main() -> int:
    parser = argparse.ArgumentParser(description="Download a Segment Anything checkpoint.")
    parser.add_argument("--model-type", choices=CHECKPOINTS.keys(), default="vit_b")
    parser.add_argument("--output-dir", type=Path, default=Path("models"))
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    filename, url = CHECKPOINTS[args.model_type]
    destination = args.output_dir / filename
    if destination.exists() and not args.force:
        print(f"Checkpoint already exists: {destination}")
        return 0

    print(f"Downloading {args.model_type} checkpoint to {destination}")
    download(url, destination)
    print(f"Saved: {destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
