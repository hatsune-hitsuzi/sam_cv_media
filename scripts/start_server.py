from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path


CREATE_NO_WINDOW = 0x08000000
DETACHED_PROCESS = 0x00000008


def clean_environment() -> dict[str, str]:
    env: dict[str, str] = {}
    path_value: str | None = None
    for key, value in os.environ.items():
        if key.lower() == "path":
            path_value = path_value or value
        else:
            env[key] = value
    if path_value:
        env["PATH"] = path_value
    return env


def main() -> int:
    parser = argparse.ArgumentParser(description="Start the local SAM server in background.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default="8000")
    args = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    python = root / ".venv" / "Scripts" / "python.exe"
    if not python.exists():
        python = Path(sys.executable)

    log_dir = root / "runtime" / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    stdout = (log_dir / "server.out.log").open("ab")
    stderr = (log_dir / "server.err.log").open("ab")

    process = subprocess.Popen(
        [
            str(python),
            "-m",
            "uvicorn",
            "backend.app:app",
            "--host",
            args.host,
            "--port",
            str(args.port),
        ],
        cwd=root,
        stdin=subprocess.DEVNULL,
        stdout=stdout,
        stderr=stderr,
        creationflags=CREATE_NO_WINDOW | DETACHED_PROCESS,
        close_fds=False,
        env=clean_environment(),
    )
    (root / "runtime" / "server.pid").write_text(str(process.pid), encoding="utf-8")
    print(process.pid)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
