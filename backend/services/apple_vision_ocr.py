import subprocess
import tempfile
from pathlib import Path
from typing import Optional


VISION_OCR_BIN = Path(__file__).resolve().parents[1] / "tools" / "vision_ocr"


def extraire_texte_apple_vision(image_bytes: bytes) -> Optional[str]:
    if not VISION_OCR_BIN.exists():
        return None

    with tempfile.NamedTemporaryFile(suffix=".jpg", dir="/private/tmp", delete=True) as tmp:
        tmp.write(image_bytes)
        tmp.flush()
        try:
            completed = subprocess.run(
                [str(VISION_OCR_BIN), tmp.name],
                check=False,
                capture_output=True,
                text=True,
                timeout=12,
            )
        except Exception:
            return None

    if completed.returncode != 0:
        return None
    text = completed.stdout.strip()
    return text or None
