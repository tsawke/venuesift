"""Exercise the example directory without remote services."""

from datetime import datetime, timezone
import json
import os
import unittest
from urllib.parse import urlencode
from xml.etree import ElementTree

os.environ.pop("VENUESIFT_DATA_DIR", None)
import app
from events import utc
from submissions import journal_events

BASE = "1767225600"  # 2026-01-01 00:00 UTC


def request(path, **query):
    result = {}
    env = {"PATH_INFO": path, "QUERY_STRING": urlencode(query), "REQUEST_METHOD": "GET"}

    def start(status, headers):
        result.update(status=int(status.split()[0]), headers=dict(headers))

    body = b"".join(app.app(env, start))
    return result["status"], result["headers"], body


class DirectoryTests(unittest.TestCase):
    def rows(self, **params):
        return app.select(dict(base=BASE, **params))["rows"]

    def test_type_filters_and_sort(self):
        rows = self.rows()
        self.assertEqual(len(rows), 5)
        self.assertEqual(len(self.rows(type="j")), 3)
        self.assertEqual(len(self.rows(type="c")), 2)
        self.assertEqual(
            [r["state"] for r in rows[:3]], ["upcoming", "upcoming", "pending"]
        )
        self.assertLess(rows[0]["next"]["at"], rows[1]["next"]["at"])

    def test_rankings_and_exact_search(self):
        self.assertEqual(self.rows(cas="2", xr="2", jcr="Q1")[0]["abbr"], "DEMO")
        self.assertEqual(self.rows(ccf="A")[0]["title"], "EXAMPLE")
        self.assertEqual(len(self.rows(q="DEMO")), 1)
        self.assertEqual(self.rows(q="nonexistent"), [])
        self.assertEqual(
            self.rows(q="EXAMPLE 2024", past="1")[0]["edition"]["year"], 2024
        )

    def test_top_flags_are_independent(self):
        a = self.rows(q="DEMO")[0]
        b = self.rows(q="ROLL")[0]
        self.assertEqual((a["casTop"], a["xrTop"]), (True, False))
        self.assertEqual((b["casTop"], b["xrTop"]), (False, True))

    def test_modes_and_saved_filter(self):
        self.assertEqual(self.rows(mode="rolling")[0]["abbr"], "ROLL")
        self.assertEqual(self.rows(mode="regular")[0]["abbr"], "SNET")
        self.assertEqual(self.rows(mode="rounds")[0]["callCount"], 3)
        self.assertEqual(len(self.rows(ids="AI/example,sample-rounds")), 2)

    def test_pending_conference_retains_history(self):
        status, _, body = request("/api/item", id="SE/sample")
        self.assertEqual(status, 200)
        records = json.loads(body)["editions"]
        self.assertEqual([r["year"] for r in records], [2031, 2023])
        self.assertEqual(records[0]["events"], [])
        self.assertEqual(records[1]["place"], "Example Town")
        self.assertEqual(records[1]["events"][0]["date"], "2023-01-10")

    def test_timeline_preserves_rounds(self):
        _, _, body = request(
            "/api/timeline", base=BASE, type="c", year=2030, kind="paper"
        )
        papers = json.loads(body)
        self.assertEqual([e["round"] for e in papers], [1, 2])
        self.assertEqual(app.iso(papers[0]["at"]), "20300510T160000Z")

    def test_ical_uniqueness_and_time_conversion(self):
        status, headers, body = request("/api/feed.ics", base=BASE)
        self.assertEqual(status, 200)
        self.assertIn("text/calendar", headers["Content-Type"])
        self.assertIn(b"DTSTART:20301010T095900Z\r\n", body)
        ids = [line for line in body.splitlines() if line.startswith(b"UID:")]
        self.assertEqual(len(ids), 5)
        self.assertEqual(len(set(ids)), len(ids))
        self.assertTrue(body.endswith(b"END:VCALENDAR\r\n"))

    def test_all_day_and_rss(self):
        _, _, ical = request("/api/feed.ics", base=BASE, past=1, kind="issue")
        self.assertIn(b"DTSTART;VALUE=DATE:20240318", ical)
        _, _, xml = request("/api/feed.xml", base=BASE, ids="sample-rounds")
        items = ElementTree.fromstring(xml).findall("./channel/item")
        self.assertEqual(len(items), 2)
        self.assertTrue(all("DEMO" in item.findtext("title") for item in items))

    def test_invalid_requests_and_file_boundaries(self):
        for url in (
            "/api/reminders",
            "/examples/history.json",
            "/app.py",
            "/.env",
            "/api/item",
        ):
            self.assertEqual(request(url)[0], 404)
        self.assertEqual(request("/api/list", base="wrong")[0], 400)
        self.assertEqual(request("/", base=BASE)[0], 200)

    def test_zone_offsets(self):
        self.assertEqual(app.iso(utc("2030-01-02 09:00:00", "PT")), "20300102T170000Z")
        self.assertEqual(app.iso(utc("2030-07-02 09:00:00", "PT")), "20300702T160000Z")
        self.assertEqual(app.iso(utc("2030-07-02 23:59:59", "AoE")), "20300703T115959Z")
        self.assertEqual(
            utc("2030-07-02T08:00:00+08:00", "UTC"),
            int(datetime(2030, 7, 2, tzinfo=timezone.utc).timestamp()),
        )

    def test_ambiguous_or_duplicate_calls_fail(self):
        call = ["Sample", "https://example.org/call", {"paper": "2030-07-10T10:00:00"}]
        policy = {"mode": "rounds", "calls": [call]}
        with self.assertRaisesRegex(ValueError, "Missing offset"):
            journal_events({"id": "sample"}, policy, {})
        call[2]["paper"] = "2030-07-10"
        policy["calls"].append(call)
        with self.assertRaisesRegex(ValueError, "Duplicate stage"):
            journal_events({"id": "sample"}, policy, {})

    def test_unverified_dates_stay_out_of_feeds(self):
        row = app.schedule()[5]["sample-rounds"]
        original = row["events"]
        self.addCleanup(row.update, events=original)
        for flag in ("estimated", "secondary"):
            row["events"] = [dict(e, origin=flag) for e in original]
            self.assertEqual(
                app.select({"ids": "sample-rounds", "base": BASE}, True), []
            )
