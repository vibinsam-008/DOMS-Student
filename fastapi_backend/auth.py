import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Dict, Optional, Tuple

_EPHEMERAL_SECRET = secrets.token_hex(32)


def _secret() -> bytes:
    return os.getenv("SESSION_SECRET", _EPHEMERAL_SECRET).encode("utf-8")


def hash_password(password: str, existing_salt: Optional[str] = None) -> Tuple[str, str]:
    salt = existing_salt or secrets.token_hex(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1, dklen=64
    )
    return salt, digest.hex()


def verify_password(password: str, salt: str, expected_hex: str) -> bool:
    _, computed_hex = hash_password(password, salt)
    return hmac.compare_digest(computed_hex, expected_hex)


def create_token(student_id: str, register_number: str) -> str:
    payload = {
        "sub": student_id,
        "reg": register_number,
        "exp": int((time.time() + 7 * 24 * 60 * 60) * 1000),
    }
    encoded = (
        base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8"))
        .rstrip(b"=")
        .decode("ascii")
    )
    signature = (
        base64.urlsafe_b64encode(
            hmac.new(_secret(), encoded.encode("ascii"), hashlib.sha256).digest()
        )
        .rstrip(b"=")
        .decode("ascii")
    )
    return f"{encoded}.{signature}"


def verify_token(token: str) -> Optional[Dict[str, str]]:
    if not token or "." not in token:
        return None
    parts = token.split(".")
    if len(parts) != 2:
        return None
    encoded, provided_sig = parts
    expected_sig = (
        base64.urlsafe_b64encode(
            hmac.new(_secret(), encoded.encode("ascii"), hashlib.sha256).digest()
        )
        .rstrip(b"=")
        .decode("ascii")
    )
    if not hmac.compare_digest(provided_sig, expected_sig):
        return None

    padded = encoded + "=" * (-len(encoded) % 4)
    try:
        payload = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if not payload.get("sub") or not payload.get("reg"):
            return None
        if int(time.time() * 1000) > int(payload.get("exp", 0)):
            return None
        return {"sub": str(payload["sub"]), "reg": str(payload["reg"])}
    except Exception:
        return None
