# Contributing to VenueSift

## Report a correction

Start a [discussion](https://github.com/KiyaLab/venuesift/discussions) in English or Chinese or open a [date correction issue](https://github.com/KiyaLab/venuesift/issues/new?template=date.md). Give the full name, year, track and stage. Keep private links, personal messages and manuscripts out of public posts.

Start from a journal's author instructions or the official call for the exact track. Record the source URL, the cutoff as printed, the applicable time zone, and the date you checked it. Summarize the facts in your own words.

## Submission records

The keys in `examples/submissions.json` match journal IDs in `examples/journals.json`. Use `regular` for a documented direct submission route and `rolling` only when the publisher explicitly accepts papers year-round. Use `rounds` for fixed cycles, `issue` for topic-specific calls, `archive` for historical titles, `guide` for an entry with only a reference or an earlier submission route, and `unknown` while the schedule is unverified.

Each call contains a label, a source URL, a map of stages to dates, and an optional source flag. For journal tracks with independently verified dates, append the conference key and edition year as a two-element array after the source flag. This links to the meeting without inheriting the conference deadline. Use `paper` or `issue` as the main deadline. Other stages include `start`, `abstract`, `review`, `review2`, `response`, `revision`, `revision2`, `decision` and `final`. Timed entries need a numeric offset, such as `2030-10-09T23:59:00-10:00`. Keep a date like `2030-10-09` when the source gives only a calendar day. Use `estimated` for tentative dates and `secondary` for unverified reports. Both stay out of calendar feeds.

Use the fictional records for tests. Keep commercial ranking exports, full call texts, personal messages, deployment files and credentials out of pull requests. A reviewer checks scope, evidence and redistribution rights before merging.

## Local records

The server reads four files at startup. The examples use invented titles, ratings and dates. To test changes privately, copy the folder outside this checkout, set `VENUESIFT_DATA_DIR` to the copy and restart the server.

| File | Contents |
| --- | --- |
| [journals.json](examples/journals.json) | Journal identity, subject labels and independent ranking flags |
| [submissions.json](examples/submissions.json) | Submission modes and stages keyed by journal ID |
| [events.json](examples/events.json) | Conference series, optional acceptance counts and a reference timestamp in seconds since the Unix epoch |
| [history.json](examples/history.json) | Venues, dates, time zones and submission rounds by conference ID and year |

Each conference edition has an ordered `timeline`. A round can include `abstract_deadline`, `deadline`, `rebuttal_deadline` and `decision_deadline`. Use an explicit time zone such as `Asia/Shanghai` for local times. The code also recognizes `PT` (Pacific time), `AoE` (Anywhere on Earth, UTC−12) and `UTC` (Coordinated Universal Time). Use `TBD` (to be determined) for an unannounced cutoff. A plain date stays a calendar day.

## Submit a change

Use a branch and include a regression test. Run the following checks from a Git checkout with Python 3.11 or later, Node.js 24 and Google Chrome.

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
node --check public/main.js
node --check public/icons.js
npm ci --ignore-scripts
npm test
```

Stage only intended files, inspect `git diff --cached` and run `python scripts/release.py` before pushing. The script checks the Git index against a file list and verifies the example and font checksums. If the public file set changes, review each path before updating `FILES`. Update an example checksum only after checking that every field is fictional. Scan your changes for credentials before pushing. The hosted checks run after GitHub receives a commit.

## Publish a version

Maintainers add a dated section to [CHANGELOG.md](CHANGELOG.md), merge it into `main` and wait for [the checks](https://github.com/KiyaLab/venuesift/actions/workflows/ci.yml) to pass. Build locally with `python scripts/release.py --tag vX.Y.Z`, substituting the new numeric version. Review the source archive and its SHA-256 checksum in `dist/`.

Push a new `vX.Y.Z` tag at the reviewed commit on `main`. GitHub Actions reruns the tests, checks the tag against the changelog and publishes a GitHub Release with the archive and `SHA256SUMS.txt`. Only the publishing job gets repository write access. This workflow has no production deployment step.

Verify a download with `sha256sum -c SHA256SUMS.txt` in the download directory on Linux. On Windows, compare `Get-FileHash .\venuesift-vX.Y.Z.zip -Algorithm SHA256` with the value in `SHA256SUMS.txt`.
