import hashlib
import os
from pathlib import Path
import re
import uuid
from fastapi import UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppException
from app.models.crm import UploadedDocument
from app.models.iam import User

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".pdf", ".jpg", ".jpeg", ".png"}
ALLOWED_MIMES = {
    ".csv": {"text/csv", "text/plain", "application/vnd.ms-excel", "application/csv"},
    ".xlsx": {"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream"},
    ".pdf": {"application/pdf"},
    ".jpg": {"image/jpeg"},
    ".jpeg": {"image/jpeg"},
    ".png": {"image/png"},
}


def _validate_file_signature(ext: str, content: bytes) -> None:
    if len(content) == 0:
        raise AppException("Uploaded file is empty.", status_code=400, code="EMPTY_FILE")
    if ext == ".pdf" and not content.startswith(b"%PDF-"):
        raise AppException("File content does not match PDF signature.", status_code=400, code="INVALID_FILE_CONTENT")
    if ext == ".png" and not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise AppException("File content does not match PNG signature.", status_code=400, code="INVALID_FILE_CONTENT")
    if ext in (".jpg", ".jpeg") and not content.startswith(b"\xff\xd8\xff"):
        raise AppException("File content does not match JPEG signature.", status_code=400, code="INVALID_FILE_CONTENT")
    if ext == ".xlsx" and not content.startswith(b"PK\x03\x04"):
        raise AppException("File content does not match XLSX OpenXML ZIP signature.", status_code=400, code="INVALID_FILE_CONTENT")
    if ext == ".csv":
        # Reject binary null bytes masquerading as CSV
        if b"\x00" in content[:4096]:
            raise AppException("Binary content detected in CSV upload.", status_code=400, code="INVALID_FILE_CONTENT")


async def validate_and_store_upload(
    db: Session,
    upload: UploadFile,
    actor: User,
) -> UploadedDocument:
    settings = get_settings()
    raw_name = os.path.basename(upload.filename or "")
    safe_original = re.sub(r"[^A-Za-z0-9._-]", "_", raw_name)
    ext = Path(safe_original).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise AppException(
            f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="UNSUPPORTED_FILE_TYPE",
        )

    mime = (upload.content_type or "").lower()
    if mime and mime not in ALLOWED_MIMES[ext]:
        raise AppException(
            f"MIME type '{mime}' is not valid for extension '{ext}'.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="MISMATCHED_MIME_TYPE",
        )

    content = await upload.read()
    if len(content) > settings.max_upload_bytes:
        status_413 = getattr(status, "HTTP_413_CONTENT_TOO_LARGE", getattr(status, "HTTP_413_REQUEST_ENTITY_TOO_LARGE", 413))
        raise AppException(
            f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
            status_code=status_413,
            code="FILE_TOO_LARGE",
        )

    _validate_file_signature(ext, content)

    sha256_digest = hashlib.sha256(content).hexdigest()
    stored_filename = f"{uuid.uuid4().hex}{ext}"

    storage_dir = Path(settings.UPLOAD_STORAGE_DIR).resolve()
    storage_dir.mkdir(parents=True, exist_ok=True)
    dest_path = (storage_dir / stored_filename).resolve()
    if storage_dir not in dest_path.parents:
        raise AppException("Unsafe storage path.", status_code=400, code="UNSAFE_PATH")

    dest_path.write_bytes(content)

    doc = UploadedDocument(
        original_filename=safe_original,
        stored_filename=stored_filename,
        mime_type=mime or "application/octet-stream",
        extension=ext,
        size_bytes=len(content),
        sha256_hash=sha256_digest,
        storage_backend="local",
        uploaded_by_id=actor.id,
    )
    db.add(doc)
    db.flush()
    return doc
