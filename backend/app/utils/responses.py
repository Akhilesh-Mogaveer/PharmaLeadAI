from typing import Any, Dict, Optional
from fastapi.encoders import jsonable_encoder


def api_response(
    data: Any = None,
    message: str = "OK",
    meta: Optional[Dict[str, Any]] = None,
    success: bool = True,
) -> Dict[str, Any]:
    return {
        "success": success,
        "message": message,
        "data": jsonable_encoder(data) if data is not None else {},
        "meta": meta or {},
    }
