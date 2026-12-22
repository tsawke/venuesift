"""Produce a consistent conference snapshot, including source time zone and all editions."""

import json
import os
from datetime import datetime, timezone, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo


ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("VENUESIFT_DATA_DIR") or ROOT / "examples")


def read(name):
    return json.loads((DATA / name).read_text(encoding="utf8"))


def utc(value, tz):
    if not value or value == "TBD":
        return None
    instant = datetime.fromisoformat(value)
    if instant.tzinfo is None:
        if tz == "AoE":
            zone = timezone(-timedelta(hours=12))
        elif tz == "UTC" or tz.startswith(("UTC+", "UTC-")):
            zone = timezone(timedelta(hours=int(tz[3:] or "0")))
        else:
            zone = ZoneInfo("America/Los_Angeles" if tz == "PT" else tz)
        instant = instant.replace(tzinfo=zone)
    return int(instant.timestamp())
