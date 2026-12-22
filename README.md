# VenueSift

[Live directory](https://venuesift.com/) | [Download the latest release](https://github.com/tsawke/venuesift/releases/latest) | [Discussions](https://github.com/tsawke/venuesift/discussions) | [Test results](https://github.com/tsawke/venuesift/actions/workflows/ci.yml)

VenueSift helps researchers compare journals and conferences, check submission windows and plan around deadlines. Search by name or acronym, filter the directory by subject and ranking, or open a venue to see its previous rounds, dates and locations.

The open-source edition includes the browser interface, Python server and **five fictional venues**. The [live directory](https://venuesift.com/) has real listings. The source release runs locally without an account, API key or remote data feed. It excludes the production directory, ranking tables, mail service, subscriber records and deployment configuration.

## Run locally

Install Python 3.11 or later. Extract the release archive, open a terminal in the folder containing `app.py` and run these commands.

```sh
python -m pip install -r requirements.txt
python app.py
```

Open [127.0.0.1:8764](http://127.0.0.1:8764/). On systems where Python is called `python3`, use that command throughout. Windows uses the `tzdata` package for time zone rules. Linux and macOS use the system time zone database. The server listens on the local computer.

## Explore the examples

Search for `DEMO` to compare a journal's submission rounds and special issue. Each Top label belongs to the ranking source beside it. Try `EXAMPLE` for a two-round conference or `PENDING` for a conference whose next deadline is unknown. Open its history to see a previous meeting.

The interface starts in English. Choose 中文 to switch to Simplified Chinese. VenueSift follows your device's time zone until you select another one. Date-only entries keep their original calendar day. Stars and preferences stay in your browser.

Use **Subscribe** to download an iCalendar file or open an RSS feed. The feed reflects the current filters. A feed on the local server is available only while the server is running and only to clients that can reach it.

## Use your own records

Copy the four files in [examples](examples/) to a separate folder. Set `VENUESIFT_DATA_DIR` to its path before starting the server. The [contribution guide](CONTRIBUTING.md) explains the format. Use trusted data that you have permission to process. Keep private material outside the checkout.

## Development

Run `python -m unittest discover -s tests -v` for directory, calendar and packaging tests. For desktop and mobile browser tests, install Node.js 24 and Google Chrome, then run `npm ci --ignore-scripts` and `npm test`. The browser tests start a temporary local server with the fictional records.

See [CONTRIBUTING.md](CONTRIBUTING.md) for corrections, code review and release instructions. See the [changelog](CHANGELOG.md) for version history.

## License and acknowledgments

VenueSift's original code is available under the [MIT License](LICENSE). Bundled fonts and icons retain their [own licenses](THIRD_PARTY_NOTICES.md#bundled-assets).

Thank you to the maintainers and contributors of [CCFDDL](https://github.com/ccfddl/ccf-deadlines) for their conference calendar. The live site uses their [conference schedules](https://github.com/ccfddl/ccf-deadlines/tree/main/conference) and [acceptance statistics](https://github.com/ccfddl/ccf-deadlines/tree/main/accept_rates). Copyright (c) 2021 CCFDDL. See the [upstream MIT notice](public/CCFDDL-LICENSE.txt).

The live site also draws on [dblp](https://dblp.org/db/about/copyright.html), [ShowJCR](https://github.com/hitfyd/ShowJCR), the [China Computer Federation directory](https://www.ccf.org.cn/Academic_Evaluation/By_category/) and calls from organizers and publishers. The [third-party notices](THIRD_PARTY_NOTICES.md) describe these sources and their terms. The code license covers no third-party ranking or conference dataset.
