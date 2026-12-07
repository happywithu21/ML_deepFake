"""
Image validation, metadata extraction, and safe temporary-file helpers.

Validates file existence, extension, MIME/image header via Pillow, upload size,
empty files, and corrupted payloads without permanently storing user uploads.
"""

from __future__ import annotations

import os
import tempfile
from contextlib import contextmanager
from io import BytesIO
from pathlib import Path
from typing import Any, Iterator

from dotenv import load_dotenv
from PIL import Image, UnidentifiedImageError


MODULE_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(MODULE_ROOT / ".env", override=False)

EXTENSION_MIME_MAP: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
if ".avif" in Image.registered_extensions():
    EXTENSION_MIME_MAP[".avif"] = "image/avif"

ALLOWED_PIL_FORMATS: dict[str, str] = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
    "AVIF": "image/avif",
}


def is_avif_supported() -> bool:
    """Return True if the active Pillow installation supports AVIF decoding."""
    return ".avif" in EXTENSION_MIME_MAP


def get_supported_extensions() -> tuple[str, ...]:
    """Return supported lowercase image file extensions."""
    return tuple(sorted(EXTENSION_MIME_MAP.keys()))


def get_max_upload_mb(max_size_mb: float | None = None) -> float:
    """Return configured maximum upload size in megabytes."""
    if max_size_mb is not None:
        val = float(max_size_mb)
        if val <= 0:
            raise ValueError("max_size_mb must be greater than 0.")
        return val
    try:
        val = float(os.getenv("IMAGE_MAX_UPLOAD_MB", "10.0"))
        return val if val > 0 else 10.0
    except ValueError:
        return 10.0


def _invalid_result(error: str, metadata: dict[str, Any] | None = None) -> dict[str, Any]:
    return {
        "valid": False,
        "error": error,
        "metadata": metadata or {},
    }


def _verify_image_stream(stream: Any, filename: str, ext: str, size_bytes: int) -> dict[str, Any]:
    """Verify image integrity with Pillow and extract safe metadata."""
    try:
        with Image.open(stream) as img:
            img.verify()
        stream.seek(0)
        with Image.open(stream) as img:
            pil_format = (img.format or "").upper()
            width, height = img.size
            mode = img.mode
    except Image.DecompressionBombError:
        return _invalid_result("Image exceeds safe pixel decompression limits.")
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        return _invalid_result("File is corrupted or not a valid readable image.")

    if pil_format not in ALLOWED_PIL_FORMATS:
        return _invalid_result(
            f"Unsupported image format '{pil_format or 'unknown'}'. "
            f"Supported formats: {', '.join(sorted(ALLOWED_PIL_FORMATS))}."
        )

    if width <= 0 or height <= 0:
        return _invalid_result("Image has invalid zero dimensions.")

    mime_type = ALLOWED_PIL_FORMATS.get(pil_format) or EXTENSION_MIME_MAP.get(ext, "application/octet-stream")
    return {
        "valid": True,
        "error": None,
        "metadata": {
            "filename": filename,
            "extension": ext,
            "format": pil_format,
            "mime_type": mime_type,
            "size_bytes": size_bytes,
            "size_mb": round(size_bytes / (1024 * 1024), 4),
            "width": int(width),
            "height": int(height),
            "mode": mode,
        },
    }


def validate_image_file(image_path: Any, max_size_mb: float | None = None) -> dict[str, Any]:
    """Validate an image file on disk for extension, size, emptiness, and integrity."""
    if image_path is None or (isinstance(image_path, str) and not image_path.strip()):
        return _invalid_result("Image path must be a non-empty file path.")

    try:
        path = Path(image_path)
    except (TypeError, ValueError):
        return _invalid_result("Invalid image path provided.")

    if not path.exists():
        return _invalid_result(f"Image file not found: {path.name}")
    if not path.is_file():
        return _invalid_result(f"Path is not a regular file: {path.name}")

    ext = path.suffix.lower()
    if ext not in EXTENSION_MIME_MAP:
        return _invalid_result(
            f"Unsupported file extension '{ext or '(none)'}'. "
            f"Allowed extensions: {', '.join(get_supported_extensions())}."
        )

    size_bytes = path.stat().st_size
    if size_bytes == 0:
        return _invalid_result("Uploaded or selected image file is empty (0 bytes).")

    limit_mb = get_max_upload_mb(max_size_mb)
    max_bytes = int(limit_mb * 1024 * 1024)
    if size_bytes > max_bytes:
        return _invalid_result(
            f"Image file size ({size_bytes / (1024 * 1024):.2f} MB) exceeds "
            f"configured limit of {limit_mb:.1f} MB."
        )

    with path.open("rb") as fh:
        result = _verify_image_stream(fh, filename=path.name, ext=ext, size_bytes=size_bytes)
    if result["valid"]:
        result["metadata"]["resolved_path"] = str(path.resolve())
    return result


def validate_image_bytes(
    data: bytes,
    filename: str,
    max_size_mb: float | None = None,
) -> dict[str, Any]:
    """Validate raw uploaded image bytes before saving to temporary storage."""
    if not filename or not filename.strip():
        return _invalid_result("Uploaded file is missing a filename.")

    ext = Path(filename).suffix.lower()
    if ext not in EXTENSION_MIME_MAP:
        return _invalid_result(
            f"Unsupported file extension '{ext or '(none)'}'. "
            f"Allowed extensions: {', '.join(get_supported_extensions())}."
        )

    if not data:
        return _invalid_result("Uploaded image is empty (0 bytes).")

    size_bytes = len(data)
    limit_mb = get_max_upload_mb(max_size_mb)
    max_bytes = int(limit_mb * 1024 * 1024)
    if size_bytes > max_bytes:
        return _invalid_result(
            f"Image size ({size_bytes / (1024 * 1024):.2f} MB) exceeds "
            f"configured limit of {limit_mb:.1f} MB."
        )

    return _verify_image_stream(BytesIO(data), filename=Path(filename).name, ext=ext, size_bytes=size_bytes)


def cleanup_temp_file(path: str | Path | None) -> bool:
    """Delete a temporary file if it exists; return True if removed."""
    if path is None:
        return False
    try:
        target = Path(path)
        if target.exists() and target.is_file():
            target.unlink()
            return True
    except OSError:
        return False
    return False


@contextmanager
def temporary_image_file(data: bytes, suffix: str = ".jpg") -> Iterator[Path]:
    """Write uploaded bytes to a temporary file and always remove it afterwards."""
    clean_suffix = suffix if suffix.startswith(".") else f".{suffix}"
    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=clean_suffix) as tmp:
            tmp.write(data)
            tmp_path = Path(tmp.name)
        yield tmp_path
    finally:
        cleanup_temp_file(tmp_path)
