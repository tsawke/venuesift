"""VenueSift directory and calendar feeds."""

import json
import re
import time
import unicodedata
import mimetypes
from submissions import journal_events
from html import escape
from urllib.parse import parse_qs
from events import read, ROOT, DATA, utc

ORIGIN = "http://127.0.0.1:8764"
NAMES = {
    "paper": "Paper submission",
    "abstract": "Abstract",
    "decision": "Decision",
    "response": "Rebuttal",
    "open": "Opening",
    "issue": "Special issue",
    "start": "Submissions open",
    "review": "First review",
    "review2": "Second review",
    "revision2": "Second revision due",
    "revision": "Revision due",
    "final": "Final manuscript",
}


def norm(s):
    return "".join(
        c for c in unicodedata.normalize("NFKD", s.casefold()) if c.isalnum()
    )


history = read("history.json")


def archive_editions(r):
    """Convert source-local rounds to events for editions missing from the snapshot."""
    seen = {i["year"] for i in r["editions"]}
    key = r["id"]
    if key not in history and r.get("abbr"):
        key = "ccf-" + r["sub"] + "-" + norm(r["abbr"])
    for row in history.get(key, []):
        if row["year"] in seen:
            continue
        seen.add(row["year"])
        ed = dict(
            row,
            id=key + "-" + str(row["year"]),
            archive=row.get("archive", True),
            timeline=row.get("timeline", []),
            events=[],
            link=row.get("link", ""),
            source=row.get("source", row.get("link", "")),
            timezone=row.get("timezone", ""),
        )
        for i, turn in enumerate(ed["timeline"], 1):
            for name, field in (
                ("abstract", "abstract_deadline"),
                ("paper", "deadline"),
                ("response", "rebuttal_deadline"),
                ("decision", "decision_deadline"),
            ):
                value = turn.get(field)
                if not value or value == "TBD":
                    continue
                if len(value) == 10:
                    event = dict(at=utc(value, "UTC"), date=value)
                else:
                    event = dict(at=utc(value, ed["timezone"]))
                ed["events"].append(dict(event, kind=name, round=i))
        if row.get("start"):
            ed["events"].append(
                dict(
                    at=utc(row["start"], "UTC"), date=row["start"], kind="open", round=0
                )
            )
        r["editions"].append(ed)
    r["editions"].sort(key=lambda item: -item["year"])


def prepare(r):
    r["subjects"] = r.get("subjects", [r.get("sub", "")])
    r["fields"] = [r[k] for k in ("casField", "xrField", "xrField2") if r.get(k)]
    r["ccf"] = r.get("ccf", "N")
    r["events"] = []
    if r["type"] == "c":
        archive_editions(r)
        for e in r["editions"]:
            e.pop("stars", None)
            for t in e["events"]:
                r["events"].append(dict(t, year=e["year"], eid=e["id"]))
        r["events"].sort(key=lambda t: t["at"])
    else:
        r.update(mode="unknown", modes=["unknown"], callCount=0)
    r["exact"] = {
        norm(t) for t in [r["title"], r.get("abbr", ""), *r.get("issn", [])] if t
    }
    text = [
        r.get(k, "")
        for k in (
            "title",
            "abbr",
            "cn",
            "description",
            "publisher",
            "ccfName",
            "dblp",
            "index",
        )
    ]
    text += r.get("aliases", []) + r.get("issn", []) + r["fields"] + r["subjects"]
    for key in ("casSub", "xrSub", "jcrSub"):
        text += [a[0] for a in r.get(key, [])]
    if r["type"] == "c":
        text += [
            e["id"] + " " + str(e["year"]) + " " + e["place"] for e in r["editions"]
        ]
    text += [t["note"] for t in r["events"] if "note" in t]
    if r["type"] == "c":
        for e in r["editions"]:
            r["exact"].add(norm(r["title"] + str(e["year"])))
            r["exact"].add(norm(e["id"]))
    r["search"] = " ".join(norm(s) for s in text if s)
    try:
        r["impactNum"] = float(r.get("impact", "").lstrip("<"))
    except ValueError:
        r["impactNum"] = -1
    r["priority"] = (
        r["ccf"],
        r.get("cas", "9"),
        r.get("xr", "9"),
        (r.get("jcr") or ["Z"])[0],
        -r["impactNum"],
        r["title"].lower(),
    )
    return r


policies = read("submissions.json")
journals = sorted(map(prepare, read("journals.json")), key=lambda j: j["priority"])
fields = sorted({s for r in journals for s in r["fields"]})
journalMap = {r["id"]: r for r in journals}
snapshot = None


def schedule():
    global snapshot
    file = DATA / "events.json"
    stamp = file.stat().st_mtime_ns
    if snapshot is None or snapshot[0] != stamp:
        data = json.loads(file.read_text(encoding="utf8"))
        rows = [prepare(i) for i in data["rows"]]
        conferences = {r["id"]: r for r in rows}
        updates = {}
        for key, policy in policies.items():
            base = journalMap[key]
            row = dict(base, **journal_events(base, policy, conferences))
            row["search"] += " " + " ".join(
                dict.fromkeys(norm(e["note"]) for e in row["events"])
            )
            updates[key] = row
        snapshot = (
            stamp,
            data["synced"],
            rows,
            conferences,
            [updates.get(j["id"], j) for j in journals],
            updates,
        )

    return snapshot


schedule()


def present(r, detail=False):
    omit = {"search", "priority", "exact", "impactNum", "aliases", "fields"}
    if not detail:
        omit.update(
            (
                "notes",
                "extra",
                "editions",
                "rates",
                "casSub",
                "xrSub",
                "jcrSub",
                "events",
            )
        )
    return {k: v for k, v in r.items() if k not in omit}


def tokens(q, k):
    return set(filter(None, q.get(k, "").split(",")))


def until(t):
    return t.get("dayEnd", t["at"] + (86399 if t.get("date") else 0))


def select(q, feed=False):
    _, stamp, confs, _, current, profiles = schedule()
    now = int(q.get("base") or time.time())
    if not 946684800 <= now < 7258118400:
        raise ValueError("Invalid time")
    query = q.get("q", "").strip()[:120]
    keys = [norm(s) for s in query.split() if norm(s)]
    full = norm(query)
    filters = {
        k: tokens(q, k)
        for k in (
            "ccf",
            "core",
            "thcpl",
            "sub",
            "cas",
            "xr",
            "jcr",
            "field",
            "ids",
            "state",
            "year",
            "kind",
            "mode",
        )
        if q.get(k)
    }
    mode = q.get("type", "all")
    order = q.get("sort", "date")
    period = filters.get("year")
    kinds = filters.get("kind", {"abstract", "paper", "issue"})
    fav = filters.get("ids")
    state = filters.get("state")

    def match(r):
        if "mode" in filters and filters["mode"].isdisjoint(r.get("modes", [])):
            return False
        if fav and r["id"] not in fav:
            return False
        if keys and full not in r["exact"] and not all(s in r["search"] for s in keys):
            return False
        if "sub" in filters and filters["sub"].isdisjoint(r["subjects"]):
            return False
        if "field" in filters and filters["field"].isdisjoint(r["fields"]):
            return False
        for k in ("ccf", "core", "thcpl", "cas", "xr"):
            if (
                k in filters
                and r.get(k) not in filters[k]
                and not (k == "xr" and r.get("xr2") in filters[k])
            ):
                return False
        if "jcr" in filters and filters["jcr"].isdisjoint(r.get("jcr", [])):
            return False
        if q.get("top") and not (r.get("casTop") or r.get("xrTop")):
            return False
        if q.get("oa") and not r.get("oa"):
            return False
        return True

    results = []
    events = []
    counts = {"c": 0, "j": 0}
    allrows = confs + (current if not feed else [r for r in current if r["events"]])
    apply = bool(filters or keys or q.get("top") or q.get("oa"))
    for r in allrows:
        if apply and not match(r):
            continue
        c = r["type"] == "c"
        if (
            c
            and full in r["exact"]
            and len(full) > 4
            and full[-4:].isnumeric()
            and not period
        ):
            queryYear = full[-4:]
        else:
            queryYear = None
        if period and not any(
            str(e["year"]) in period
            and e.get("origin") not in {"estimated", "secondary"}
            for e in (r["editions"] if c else r["events"])
        ):
            continue
        if not c and not r["events"]:
            if "kind" in filters:
                continue
            if state and "regular" not in state:
                continue
            counts["j"] += 1
            if mode != "c":
                results.append((r, "regular", None, None))
            continue
        editions = [
            e
            for e in r.get("editions", [])
            if (not period or str(e["year"]) in period)
            and (not queryYear or str(e["year"]) == queryYear)
        ]
        points = [
            t
            for t in r["events"]
            if t["kind"] in kinds
            and t.get("origin") not in {"estimated", "secondary"}
            and (not period or str(t["year"]) in period)
            and (not queryYear or str(t["year"]) == queryYear)
        ]
        if (
            "kind" in filters
            and not points
            and not (
                c
                and "paper" in kinds
                and any(
                    a.get("deadline") == "TBD" for e in editions for a in e["timeline"]
                )
            )
        ):
            continue
        future = [t for t in points if until(t) >= now]
        nxt = future[0] if future else None
        e = next(
            (e for e in editions if nxt and nxt.get("eid") == e["id"]),
            editions[0] if editions else None,
        )
        pending = not e or (
            any(a.get("deadline") == "TBD" for a in e["timeline"])
            and not any(a["kind"] == "open" and until(a) < now for a in e["events"])
        )
        status = (
            "upcoming"
            if nxt
            else (
                ("past" if points else "regular")
                if not c
                else "pending"
                if pending or not points
                else "past"
            )
        )
        if c and not points and e and e.get("archive") and not e["timeline"]:
            status = "undated"
        if (
            state
            and status not in state
            and not (
                not c
                and "regular" in state
                and r["mode"] in {"regular", "rolling", "unknown", "guide"}
                and not nxt
            )
            and not (feed and "past" in state and any(until(p) < now for p in points))
        ):
            continue
        if not feed and q.get("hidePast") and status == "past":
            continue
        if status == "past":
            nxt = points[-1]
        counts[r["type"]] += 1
        if mode not in ("all", r["type"]):
            continue
        if feed:
            for t in points:
                if (
                    state
                    and "past" in state
                    and "upcoming" not in state
                    and until(t) >= now
                ):
                    continue
                if (
                    not q.get("past")
                    and not (state and "past" in state)
                    and not (period and q.get("timeline"))
                    and until(t) < now
                ):
                    continue
                if q.get("at") and str(t["at"]) != q["at"]:
                    continue
                if q.get("eid") and q["eid"] != t.get("eid"):
                    continue
                ed = next((z for z in editions if z["id"] == t.get("eid")), None)
                events.append(
                    dict(
                        t,
                        id=r["id"],
                        name=r.get("abbr") or r["title"],
                        link=ed["link"] if ed else t.get("url", ""),
                        place=ed["place"] if ed else "",
                        note=(
                            ed["timeline"][t["round"] - 1].get("comment", "")
                            if ed and t["round"]
                            else t.get("note", "")
                        ),
                    )
                )
        else:
            results.append((r, status, nxt, e))
    if (
        full
        and query.upper() == query
        and len(full) >= 3
        and not any(c.isspace() for c in query)
    ):
        exact = {r["id"] for r in allrows if full in r["exact"]}
        if exact and any(
            (r["id"] in exact and (mode == "all" or mode == r["type"])) for r in allrows
        ):
            results = [row for row in results if row[0]["id"] in exact]
            events = [row for row in events if row["id"] in exact]
            counts = {
                kind: sum(r["type"] == kind for r, _, _, _ in results)
                for kind in ("j", "c")
            }
    if feed:
        return sorted(events, key=lambda t: t["at"])

    def sorting(item):
        r, status, t, e = item
        rank = 0 if full in r["exact"] else 1
        p = r["priority"]
        if order == "impact":
            return (rank, -r["impactNum"], p)
        if order == "name":
            return (rank, p[-1])
        if order == "rank":
            return (rank, p)
        if order in ("cas", "xr", "jcr"):
            return (rank, (r.get(order) or ["Z"])[0], -r["impactNum"], p)
        return (
            rank,
            {"upcoming": 0, "pending": 1, "past": 2, "undated": 3, "regular": 4}[
                status
            ],
            t["at"] * (-1 if status == "past" else 1) if t else 0,
            p,
        )

    results.sort(key=sorting)
    size = 24
    page = min(
        max(1, int(q.get("page", "1"))), max(1, (len(results) + size - 1) // size)
    )
    rows = []
    for r, status, t, e in results[(page - 1) * size : page * size]:
        d = dict(present(r), state=status, next=t if status == "upcoming" else None)
        if r["type"] == "c":
            d["editionCount"] = len(r["editions"])
            d["lastSubmission"] = next(
                (
                    a
                    for a in reversed(r["events"])
                    if a["kind"] == "paper"
                    and until(a) < now
                    and (not period or str(a["year"]) in period)
                    and (not queryYear or str(a["year"]) == queryYear)
                ),
                None,
            )
        if status == "past":
            d["lastEvent"] = t
        if e:
            if t and status == "upcoming" and t.get("eid") != e["id"]:
                e = next(z for z in r["editions"] if z["id"] == t["eid"])
            d["edition"] = {k: e[k] for k in ("id", "link", "year", "place", "date")}
            d["edition"]["archive"] = e.get("archive", False)
            d["rate"] = next((a for a in r["rates"] if a["year"] <= e["year"]), None)
            d["note"] = (
                e["timeline"][t["round"] - 1].get("comment", "")
                if t and t["round"] and e["id"] == t["eid"]
                else ""
            )
        rows.append(d)
    return dict(
        rows=rows,
        page=page,
        size=size,
        total=len(results),
        counts=counts,
        synced=stamp,
        fields=fields,
        years=sorted(
            {str(e["year"]) for r in confs for e in r["editions"]}
            | {
                str(e["year"])
                for row in profiles.values()
                for e in row["events"]
                if e.get("origin") not in {"estimated", "secondary"}
            },
            reverse=True,
        ),
        sample=DATA.resolve() == (ROOT / "examples").resolve(),
        journals=len(journals),
        confs=len(confs),
    )


def iso(t):
    return time.strftime("%Y%m%dT%H%M%SZ", time.gmtime(t))


def safe(s):
    return (
        s.replace("\\", "\\\\")
        .replace("\r", "")
        .replace("\n", "\\n")
        .replace(";", "\\;")
        .replace(",", "\\,")
    )


def fold(line):
    out = ""
    n = 0
    for c in line:
        size = len(c.encode())
        if n + size > 74:
            out += "\r\n "
            n = 1
        out += c
        n += size
    return out


def calendar(events, rss=False):
    if rss:
        lines = [
            '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>VenueSift</title><link>'
            + ORIGIN
            + "</link><description>VenueSift submission calendar, UTC.</description>"
        ]
    else:
        lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//VenueSift//Submission Calendar//EN",
            "CALSCALE:GREGORIAN",
            "X-WR-CALNAME:VenueSift",
            "X-WR-CALDESC:Submission deadlines and conference dates",
        ]
    dtstamp = iso(schedule()[1])
    for e in events:
        name = f"{e['name']} {e.get('year', '')} / {NAMES[e['kind']]}" + (
            f" R{e['round']}" if e["round"] > 1 else ""
        )
        if e.get("origin"):
            name += " / " + e["note"]
            if e["origin"] == "rule":
                name += " (rule-based)"
        uid = f"{e['id']}-{e.get('eid', e.get('date'))}-{e['kind']}-{e['round']}@venues.example"
        url = e["link"] if e["link"].startswith(("https://", "http://")) else ORIGIN
        url = url.replace("\r", "").replace("\n", "")
        if rss:
            when = e.get("date") or time.strftime(
                "%Y-%m-%d %H:%M UTC", time.gmtime(e["at"])
            )
            lines += [
                "<item><title>"
                + escape(when + " " + name)
                + "</title><link>"
                + escape(url)
                + '</link><guid isPermaLink="false">'
                + escape(uid)
                + "</guid><description>"
                + escape(e["note"])
                + "</description></item>"
            ]
        else:
            start = (
                "DTSTART;VALUE=DATE:" + e["date"].replace("-", "")
                if e.get("date")
                else "DTSTART:" + iso(e["at"])
            )
            lines += [
                "BEGIN:VEVENT",
                "UID:" + safe(uid),
                "DTSTAMP:" + dtstamp,
                start,
                "SUMMARY:" + safe(name),
                "DESCRIPTION:" + safe(e["note"] + "\n" + url),
                "URL:" + url,
                "BEGIN:VALARM",
                "TRIGGER:-P1D",
                "ACTION:DISPLAY",
                "DESCRIPTION:" + safe(name),
                "END:VALARM",
                "END:VEVENT",
            ]
    return (
        "".join(lines + ["</channel></rss>"])
        if rss
        else "\r\n".join(map(fold, lines + ["END:VCALENDAR", ""]))
    )


def app(env, start):
    path = env["PATH_INFO"]
    ct = "application/json"
    status = "200 OK"
    headers = []
    try:
        q = {
            k: v[-1]
            for k, v in parse_qs(env["QUERY_STRING"], max_num_fields=38).items()
        }
        if path == "/api/list":
            body = select(q)
        elif path == "/api/item":
            key = q.get("id")
            snap = schedule()
            r = snap[5].get(key) or journalMap.get(key) or snap[3].get(key)
            if not r:
                raise KeyError
            body = present(r, True)
        elif path == "/api/timeline":
            body = select(dict(q, timeline="1"), True)
        elif path in ("/api/feed.ics", "/api/feed.xml"):
            rss = path.endswith("xml")
            ct = "application/rss+xml" if rss else "text/calendar"
            if not rss:
                headers.append(
                    ("Content-Disposition", 'attachment; filename="VenueSift.ics"')
                )
            body = calendar(select(q, True), rss)
        elif path == "/" or re.fullmatch(r"/[\w.-]+", path):
            file = ROOT / "public" / (path[1:] or "index.html")
            if file.is_symlink() or not file.is_file() or file.name.startswith("."):
                raise KeyError
            ct = mimetypes.guess_type(str(file))[0] or "application/octet-stream"
            body = file.read_bytes()
        else:
            raise KeyError
    except (ValueError, KeyError, OverflowError):
        status = (
            "404 Not Found"
            if path == "/api/item"
            or path
            not in {
                "/api/list",
                "/api/timeline",
                "/api/feed.xml",
                "/api/feed.ics",
            }
            else "400 Bad Request"
        )
        body = {"error": "Invalid request"}
    if not isinstance(body, (bytes, str)):
        body = json.dumps(body, ensure_ascii=False, separators=(",", ":"))
    if isinstance(body, str):
        body = body.encode("utf8")
    start(
        status,
        headers
        + [
            ("Cache-Control", "no-store"),
            ("Content-Type", ct + "; charset=utf-8"),
            ("Content-Length", str(len(body))),
        ],
    )
    return [body]


if __name__ == "__main__":
    from wsgiref.simple_server import make_server

    with make_server("127.0.0.1", 8764, app) as server:
        print(f"VenueSift is running at {ORIGIN}/", flush=True)
        server.serve_forever()
