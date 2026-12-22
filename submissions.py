"""Normalize journal calls while preserving the origin and scope of each date."""

from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from hashlib import sha256

SUBMIT = {"paper", "abstract", "issue"}
STAGES = SUBMIT | {
    "start",
    "review",
    "review2",
    "revision2",
    "response",
    "revision",
    "decision",
    "final",
}


def journal_events(journal, policy, conferences):
    """Return date-only and exact events. Year refers to the local paper cutoff."""
    events = []
    modes = {policy["mode"]}
    if policy.get("openTrack"):
        modes.add("openTrack")
    calls = list(policy.get("calls", []))
    for label, url, dates, *flags in calls:
        cutoff = dates.get("paper") or dates["issue"]
        if "issue" in dates:
            modes.add("issue")
        if "start" in dates:
            modes.add("window")
        if "paper" in dates:
            modes.add("rounds")
        flag = flags[0] if flags else ""
        key = sha256((label + "|" + url).encode()).hexdigest()[:18]
        for kind, raw in dates.items():
            moment = datetime.fromisoformat(raw)
            if kind not in STAGES or not url.startswith("https://"):
                raise ValueError(f"Invalid call in {journal['id']}")
            event = dict(
                kind=kind,
                note=label,
                url=url,
                eid=key,
                round=1,
                year=int(cutoff[:4]),
                origin=flag or "publisher",
                cutoff=cutoff[:10],
            )
            if len(flags) > 1:
                # Independent journal-track dates can still link to a specific meeting.
                conf, year = flags[1]
                edition = next(
                    (
                        e
                        for e in conferences.get(conf, {}).get("editions", [])
                        if e["year"] == year
                    ),
                    None,
                )
                if edition:
                    event.update(conf=conf, edition=edition["id"])
            if len(raw) == 10:
                event.update(date=raw)
                moment = moment.replace(tzinfo=timezone.utc)
                if flag in ("aoe", "eastern"):
                    zone = (
                        ZoneInfo("America/New_York")
                        if flag == "eastern"
                        else timezone(timedelta(hours=-12))
                    )
                    event["dayEnd"] = int(
                        moment.replace(
                            tzinfo=zone, hour=23, minute=59, second=59
                        ).timestamp()
                    )
            elif not moment.tzinfo:
                raise ValueError(f"Missing offset in {label}")
            event["at"] = int(moment.timestamp())
            events.append(event)

    for key, first, last in policy.get("links", []):
        conf = conferences.get(key)
        if not conf:
            continue
        for ed in conf["editions"]:
            if not first <= ed["year"] <= last or not ed.get("link"):
                continue
            for n, turn in enumerate(ed["timeline"], 1):
                note = turn.get("comment", "").lower()
                if (
                    "conference track" in note
                    or "conflicting" in note
                    or "research track" in note
                ):
                    continue
                if policy.get("requireJournalLabel") and "journal" not in note:
                    continue
                deadline = turn.get("deadline")
                if not deadline or deadline == "TBD":
                    continue
                modes.add("rounds")
                label = f"{conf['title']} {ed['year']}"
                for point in ed["events"]:
                    if point["round"] != n or point["kind"] not in STAGES:
                        continue
                    events.append(
                        dict(
                            point,
                            note=label,
                            url=ed["link"],
                            eid=f"{ed['id']}-r{n}",
                            origin="track",
                            conf=key,
                            edition=ed["id"],
                            year=int(deadline[:4]),
                            cutoff=deadline[:10],
                        )
                    )
    if len({(e["eid"], e["kind"]) for e in events}) != len(events):
        raise ValueError(f"Duplicate stage in {journal['id']}")
    return dict(
        events=sorted(events, key=lambda e: e["at"]),
        mode=policy["mode"],
        modes=sorted(modes),
        callCount=len({e["eid"] for e in events}),
        guide=policy.get("url", ""),
        extra=policy.get("extra", ""),
        notes=policy.get("notes", []),
    )
