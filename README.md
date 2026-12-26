# VenueSift

[Browse VenueSift](https://venuesift.com/) | [Journals](https://venuesift.com/?type=j) | [Conferences](https://venuesift.com/?type=c) | [Timeline](https://venuesift.com/?nav=timeline) | [Email reminders](#get-email-reminders-on-the-live-site) | [Run locally](#run-locally)

Compare journal and conference rankings, see every recorded submission round in your time zone, and **get a morning email only when a saved deadline is approaching**.

The [live directory](https://venuesift.com/) covers **23,000+ journals and 440+ conference series** as of December 2026. Browse both together or switch to journals or conferences. The default view puts the nearest abstract, full paper or special issue deadline first. Search by name, acronym or International Standard Serial Number (ISSN). Browsing and saving favorites require no account.

## Compare rankings side by side

| Ranking | What VenueSift shows |
| --- | --- |
| Chinese Academy of Sciences (CAS, 中科院), 2025 | Journal tiers 1–4, subject categories and the CAS **Top** designation |
| XR-Scholar (新锐), 2026 | Journal tiers 1–4, additional subject categories and XR-Scholar's own **Top** designation |
| Journal Citation Reports (JCR), 2026 edition | Quartiles Q1–Q4 by subject, category ranks and the 2025 journal impact factor |
| China Computer Federation (CCF), seventh directory | A, B and C ratings for listed journals and conferences |
| [CORE conference rankings](https://portal.core.edu.au/about.html) | A\*, A, B and C from the Computing Research and Education Association of Australasia |
| [Tsinghua University's recommended publication list (TH-CPL)](https://numbda.cs.tsinghua.edu.cn/~yuwj/TH-CPL.pdf) | A and B for listed conferences |

**How to read a Top badge.** A journal can be in Tier 2 in both systems and earn **Top** from CAS alone. In that case, the card shows **CAS 25 Tier 2 Top** alongside **XR 26 Tier 2**. The [Top journals filter](https://venuesift.com/?type=j&top=1) matches either source.

**Journal filters.** Narrow the list by ranking, subject or open access. For journals with multiple JCR categories, the card shows the best quartile. Filters match any listed category. Open the journal to see every recorded quartile and rank.

**Conference ratings.** CCF ratings apply to regular full papers. Workshops do not inherit the parent conference's rating.

## Plan around the next submission round

**Journals.** Distinguish [year-round submissions](https://venuesift.com/?type=j&mode=rolling) from regular submission routes, [fixed rounds](https://venuesift.com/?type=j&mode=rounds), limited windows and [special issues](https://venuesift.com/?type=j&mode=issue). Open a call to check recorded review, revision, decision and final manuscript dates alongside the source.

**Conferences.** Even when the next deadline is [still pending](https://venuesift.com/?type=c&state=pending), you can open earlier editions to compare locations, meeting dates, submission rounds, rebuttals and decisions. Historical acceptance rates include submission and acceptance counts when available. Conference schedules and acceptance statistics refresh daily.

**Time zones.** VenueSift follows your device's time zone automatically. Select the globe to save a different zone, or choose **Use system zone** and **Save** to switch back. Timed deadlines convert to the selected zone, including daylight saving changes. The countdown stays the same. Date-only deadlines keep their original calendar day.

The interface starts in English. Choose **中文** for Simplified Chinese. Your browser remembers your language, time zone and favorites.

## Get email reminders on the live site

1. Star the journals and conferences you want to follow on [VenueSift](https://venuesift.com/). Each subscription covers up to 100 saved venues.
2. Open **Subscribe**, enter your email address and choose **1, 3, 7 or 14 days before** the deadline. The default is **3 days**.
3. Select **Send confirmation link** and confirm within 24 hours.

VenueSift sends **one digest around 9 AM** in the time zone you chose when you subscribed. It groups abstract, full paper and special issue deadlines due on the same day. If nothing matches, you get no email. Estimated, rule-based and unverified dates are excluded.

> If a special issue and a conference paper are both due on May 10, a three-day reminder puts both in your May 7 email.

Each address has one confirmed list. If you change your favorites, language, time zone or lead time, subscribe again and confirm to replace the previous settings. Every digest includes an unsubscribe link. Unsubscribing keeps your browser favorites intact.

## Add deadlines to your calendar

Use **Subscribe** to download an iCalendar file, copy a calendar subscription link or open a Really Simple Syndication (RSS) feed. Feeds use your current filters. To follow only your favorites, open **Saved** before subscribing and generate a new link when your list changes.

## Run locally

The open-source edition includes the browser interface, Python server and [five fictional venues](examples/). It runs without an account, API key or remote data feed. Real listings and email delivery are available on the [live site](https://venuesift.com/). The public repository excludes production data, subscriber records and deployment configuration.

[Download the latest release](https://github.com/KiyaLab/venuesift/releases/latest) and install Python 3.11 or later. Extract the archive, open a terminal in the folder containing `app.py` and run these commands.

```sh
python -m pip install -r requirements.txt
python app.py
```

Open [127.0.0.1:8764](http://127.0.0.1:8764/). If your system uses `python3`, use that command throughout. Windows uses the `tzdata` package for time zone rules. Linux and macOS use the system time zone database. Local calendar feeds work while the server is running and the calendar client can reach it.

Search for `DEMO` to explore a journal's submission rounds and special issue, `EXAMPLE` for a two-round conference or `PENDING` for a conference with a previous meeting and no announced cutoff.

To use your own records, copy the four files in [examples](examples/) to a separate folder. Set `VENUESIFT_DATA_DIR` to its path before starting the server. The [contribution guide](CONTRIBUTING.md) explains the format. Use trusted data that you have permission to process. Keep private material outside the checkout.

## Development and feedback

[Discussions](https://github.com/KiyaLab/venuesift/discussions) | [Test results](https://github.com/KiyaLab/venuesift/actions/workflows/ci.yml) | [Changelog](CHANGELOG.md)

Run `python -m unittest discover -s tests -v` for directory, calendar and packaging tests. For desktop and mobile browser tests, install Node.js 24 and Google Chrome, then run `npm ci --ignore-scripts` and `npm test`. The browser tests start a temporary local server with the fictional records.

See [CONTRIBUTING.md](CONTRIBUTING.md) for corrections, code review and release instructions.

## License and acknowledgments

VenueSift's original code is available under the [MIT License](LICENSE). Bundled fonts and icons retain their [own licenses](THIRD_PARTY_NOTICES.md#bundled-assets).

Thank you to the maintainers and contributors of [CCFDDL](https://github.com/ccfddl/ccf-deadlines) for their conference calendar. The live site uses their [conference schedules](https://github.com/ccfddl/ccf-deadlines/tree/main/conference) and [acceptance statistics](https://github.com/ccfddl/ccf-deadlines/tree/main/accept_rates). Copyright (c) 2021 CCFDDL. See the [upstream MIT notice](public/CCFDDL-LICENSE.txt).

The live site also draws on [dblp](https://dblp.org/db/about/copyright.html), [ShowJCR](https://github.com/hitfyd/ShowJCR), the [China Computer Federation directory](https://www.ccf.org.cn/Academic_Evaluation/By_category/) and calls from organizers and publishers. The [third-party notices](THIRD_PARTY_NOTICES.md) describe these sources and their terms. The code license covers no third-party ranking or conference dataset.
