from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any


PHONE_PATTERN = re.compile(r"^\+33[67][0-9]{8}$")


class SMSError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class SMSHistoryEntry:
    id: str
    patient_id: int
    patient_nom: str
    message: str
    phone_last4: str
    dry_run: bool
    date: str
    template: str = "manuel"
    success: bool = True
    status: str = "sent"
    error_message: str | None = None


@dataclass
class SMSResult:
    success: bool
    status: str
    dry_run: bool
    phone: str
    error_message: str | None = None


def sms_dry_run_enabled() -> bool:
    return os.getenv("BIOLENS_SMS_DRY_RUN", "true").lower() not in {"0", "false", "no"}


def sanitize_phone(phone: str) -> str:
    cleaned = "".join(char for char in phone.strip() if char.isdigit() or char == "+")
    if cleaned.startswith("0033"):
        cleaned = "+33" + cleaned[4:]
    if cleaned.startswith("0"):
        cleaned = "+33" + cleaned[1:]
    return cleaned


def validate_phone(phone: str) -> str:
    sanitized = sanitize_phone(phone)
    if not PHONE_PATTERN.match(sanitized):
        raise SMSError("invalid_phone", "Numero invalide. Format attendu : 06XXXXXXXX ou +33XXXXXXXXX.")
    return sanitized


def escape_applescript_text(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"').replace("\r", " ").replace("\n", " ")


def get_sms_status() -> dict[str, Any]:
    dry_run = sms_dry_run_enabled()
    is_macos = platform.system() == "Darwin"
    osascript_path = shutil.which("osascript")
    ready = dry_run or (is_macos and osascript_path is not None)
    return {
        "ready": ready,
        "dry_run": dry_run,
        "is_macos": is_macos,
        "osascript_available": osascript_path is not None,
        "requires_user_setup": [
            "iPhone : Reglages > Messages > Transfert de messages texte > activer le Mac",
            "iPhone allume, meme Wi-Fi, meme compte Apple",
            "macOS autorise BioLens/Terminal a controler Messages.app",
        ],
    }


def send_sms_via_messages(message: str, phone: str) -> dict[str, Any]:
    if not message.strip():
        raise SMSError("empty_message", "Le message est vide.")
    if len(message) > 160:
        raise SMSError("message_too_long", f"Message trop long ({len(message)} caracteres). Maximum recommande : 160.")

    sanitized = validate_phone(phone)

    if sms_dry_run_enabled():
        return {"sent": True, "dry_run": True, "phone": sanitized}

    status = get_sms_status()
    if not status["is_macos"] or not status["osascript_available"]:
        raise SMSError("messages_unavailable", "Envoi reel disponible uniquement sur macOS avec osascript.")

    escaped_message = escape_applescript_text(message)
    local_phone = f"0{sanitized[3:]}" if sanitized.startswith("+33") else sanitized

    script = f"""
tell application "Messages"
    set sentMessage to false
    set lastError to ""
    set phoneCandidates to {{"{sanitized}", "{local_phone}"}}
    repeat with phoneCandidate in phoneCandidates
        repeat with targetService in (services whose service type = SMS)
            try
                set targetBuddy to buddy (phoneCandidate as text) of targetService
                send "{escaped_message}" to targetBuddy
                set sentMessage to true
                exit repeat
            on error errMsg
                set lastError to errMsg
            end try
        end repeat
        if sentMessage is true then exit repeat
    end repeat
    if sentMessage is false then
        repeat with phoneCandidate in phoneCandidates
            repeat with targetService in (services whose service type = iMessage)
                try
                    set targetBuddy to buddy (phoneCandidate as text) of targetService
                    send "{escaped_message}" to targetBuddy
                    set sentMessage to true
                    exit repeat
                on error errMsg
                    set lastError to errMsg
                end try
            end repeat
            if sentMessage is true then exit repeat
        end repeat
    end if
    if sentMessage is false then error "Aucun service SMS/iMessage utilisable. " & lastError
end tell
"""

    try:
        completed = subprocess.run(
            ["osascript", "-e", script],
            check=False,
            capture_output=True,
            text=True,
            timeout=20,
        )
    except subprocess.TimeoutExpired as exc:
        raise SMSError("messages_timeout", "Messages.app ne repond pas. Verifie l'iPhone et le transfert SMS.") from exc

    if completed.returncode != 0:
        detail = (completed.stderr or completed.stdout or "Erreur inconnue Messages.app").strip()
        raise SMSError("applescript_error", detail)

    return {"sent": True, "dry_run": False, "phone": sanitized}


def send_sms_via_messages_app(
    phone: str,
    message: str,
    patient_id: int | None = None,
    patient_nom: str = "",
) -> SMSResult:
    try:
        result = send_sms_via_messages(message=message, phone=phone)
    except SMSError as exc:
        sanitized = sanitize_phone(phone)
        return SMSResult(
            success=False,
            status=exc.code,
            dry_run=sms_dry_run_enabled(),
            phone=sanitized,
            error_message=exc.message,
        )
    return SMSResult(
        success=True,
        status="dry_run" if result["dry_run"] else "sent",
        dry_run=result["dry_run"],
        phone=result["phone"],
    )


class SMSHistoryStore:
    def __init__(self, file_path: Path | None = None):
        self.file_path = file_path or Path.home() / "Library" / "Application Support" / "BioLens" / "sms_history.json"

    def _read(self) -> list[dict[str, Any]]:
        if not self.file_path.exists():
            return []
        try:
            return json.loads(self.file_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return []

    def save(
        self,
        patient_id: int,
        patient_nom: str,
        message: str,
        phone: str,
        dry_run: bool,
        template: str = "manuel",
        success: bool = True,
        status: str = "sent",
        error_message: str | None = None,
    ) -> SMSHistoryEntry:
        now = datetime.utcnow().isoformat()
        entry = SMSHistoryEntry(
            id=f"{patient_id}-{now}",
            patient_id=patient_id,
            patient_nom=patient_nom,
            message=message,
            phone_last4=phone[-4:],
            dry_run=dry_run,
            date=now,
            template=template,
            success=success,
            status=status,
            error_message=error_message,
        )
        history = self._read()
        history.append(entry.__dict__)
        self.file_path.parent.mkdir(parents=True, exist_ok=True)
        self.file_path.write_text(json.dumps(history, ensure_ascii=False, indent=2), encoding="utf-8")
        return entry

    def entries_for_patient(self, patient_id: int) -> list[dict[str, Any]]:
        return [entry for entry in self._read() if entry.get("patient_id") == patient_id]

    def all_entries(self) -> list[dict[str, Any]]:
        return self._read()


sms_history_store = SMSHistoryStore()


def get_sms_history(patient_id: int) -> list[dict[str, Any]]:
    return sms_history_store.entries_for_patient(patient_id)
