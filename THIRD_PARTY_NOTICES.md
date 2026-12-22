# Third-party notices

## Conference schedules and journal calls

[CCFDDL](https://github.com/ccfddl/ccf-deadlines) inspired the conference calendar. Copyright (c) 2021 CCFDDL. The [MIT license](public/CCFDDL-LICENSE.txt) accompanies this release.

The production site imports [conference schedules](https://github.com/ccfddl/ccf-deadlines/tree/main/conference) and [acceptance statistics](https://github.com/ccfddl/ccf-deadlines/tree/main/accept_rates) from the public CCFDDL repository. It converts times, links selected conference tracks to journal calls and adds separately sourced history. The open-source edition uses fictional records and runs offline.

Historical records draw on [dblp bibliographic metadata](https://dblp.org/db/about/copyright.html), released under CC0 1.0, and on official proceedings and calls for papers. Additional listings include [MyHuiban](https://www.myhuiban.com/) and [EE Times China](https://www.eet-china.com/). Production entries link to the relevant sources. The metadata license does not cover linked articles or call texts.

## Ranking data

The production build imports tables from [ShowJCR](https://github.com/hitfyd/ShowJCR/tree/4687a8f608f20aaf004299992f5d347dba009361) and checks directory entries against the [China Computer Federation recommendations](https://www.ccf.org.cn/Academic_Evaluation/By_category/). ShowJCR publishes its software under the [GNU General Public License version 3](https://github.com/hitfyd/ShowJCR/blob/master/LICENSE). This release excludes ShowJCR code and ranking tables.

The production directory identifies the editions of the [Chinese Academy of Sciences rankings](https://www.fenqubiao.com/), [XR-Scholar rankings](https://www.xr-scholar.com/Guide) and [Journal Citation Reports](https://jcr.clarivate.com/). Confirm permission for public display and redistribution separately before supplying any dataset. Consult [Clarivate's data use guidance](https://clarivate.com/academia-government/blog/a-quick-refresher-on-journal-citation-reports-use-cases-branding-and-terms-of-use/?category=science-research-connect) for Journal Citation Reports.

## Bundled assets

Browser tests use [Playwright Core](https://github.com/microsoft/playwright/blob/main/LICENSE) under the Apache License 2.0. Windows installations use [tzdata](https://github.com/python/tzdata/blob/master/LICENSE) for time zone rules. Package managers install these dependencies separately.

The icons in `public/icons.js` come from [Lucide 0.468.0](https://github.com/lucide-icons/lucide). Keep the [Lucide notice](public/Lucide-LICENSE.txt) and the [Feather MIT notice](public/Feather-LICENSE.txt) with the icons. [Inter](https://rsms.me/inter/) is distributed under the [SIL Open Font License](public/Inter-LICENSE.txt).

The [MIT License](LICENSE) applies to original VenueSift software. Third-party data, services, assets and trademarks remain subject to their own terms.
