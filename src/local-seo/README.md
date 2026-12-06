# European local service pages — staged implementation

## Current release boundary

The main website has 30 new international pages in English, Dutch, French and
German. The module was deployed on 2026-12-06 and is routed at
`https://marleo.tech/locations/*` through Cloudflare. The main website remains
on GitHub Pages; HQ, forms and existing paths retain their origin.

The user confirmed on 6 December 2026 that Marleo also visits clients outside
Belgium by appointment. The public wording now reflects remote delivery and
on-site appointments, with scope, language and travel agreed beforehand.

## Source coverage, not a claim of full European municipality coverage

The pinned snapshot contains 105,225 local administrative records across 32
countries from Eurostat's initial LAU 2026 workbook (created 22 September 2026).
The workbook is provisional and its source rows retain period 2025. LAU does
not consistently mean municipality: Greece, Ireland, Montenegro, Portugal and
Serbia require particular review of the administrative level. The remaining
countries also need validation against current municipal registers before the
records may be called verified municipalities.

This source does not cover Andorra, Belarus, Bosnia and Herzegovina, Iceland,
Kosovo, Liechtenstein, Moldova, Monaco, North Macedonia, Russia, San Marino,
Türkiye, Ukraine, the United Kingdom, Vatican City, Armenia, Azerbaijan or
Georgia. The registry explicitly lists these gaps. It never sets
`allEuropeComplete` to true. Country coverage is a planning scope, not a
political boundary claim. Some covered states include non-European territory.

Source: <https://ec.europa.eu/eurostat/web/nuts/local-administrative-units>

Workbook: <https://ec.europa.eu/eurostat/documents/d/nuts/eu-27-lau-2026-nuts-2024>

Accessed: 2026-12-06. Original SHA-256 is embedded in the snapshot registry.

Reuse: <https://ec.europa.eu/eurostat/help/copyright-notice>

The snapshot adapts the tabular correspondence list; it does not use GISCO
boundary geometry with its separate commercial-use restrictions. Names and
codes are preserved, whitespace is trimmed, URL slugs are added and duplicate
identical IDs are removed. Conflicting IDs fail the import. Eurostat is not
responsible for this adaptation. Attribution is rendered on record pages.

## Routes

`/locations/{language}/{country}/{name}--{official-id}/`

`/locations/{language}/{country}/{name}--{official-id}/{service}/`

Languages: en, nl, fr, de. Ten service keys are sourced from the existing site.
Each local overview links to its ten service pages. Country directories are
paginated at 250 records. Official IDs prevent collisions between identical
place names; wrong name slugs redirect to the canonical path. Unknown places,
languages and services return a real 404. HTML is rendered on the server.
No JavaScript-only SEO routes or redirects through the homepage are used.

The current data supports 4,629,900 possible overview/service/language routes.
This is **not** a count of published, municipality-verified or indexed pages.
The remaining European languages have not been translated.

## Indexing gate

All imported records start unverified. `INDEX_REVIEWED` defaults to false and
`reviews.json` is empty. Drafts have both a `noindex, follow` meta tag and an
X-Robots-Tag. Drafts are excluded from sitemaps. Preview hosts remain noindex
even when the release flag is enabled. The production route is configured in the Cloudflare dashboard.

To release an individual page, verify its municipality classification and add
public, factual, locally useful content to `reviews.json` keyed by official ID,
language and service (`overview` for the municipality overview). Required:
`municipalityVerified: true`, `status: approved`, `reviewedAt`, `evidenceUrls`,
and at least two substantive `sections` with heading/body. A word threshold is
only a mechanical gate, **not an SEO quality guarantee**. The editor must assess
whether the page helps a customer beyond substituting a place name. Do not add
fictional offices, projects, testimonials or generic population filler.

Canonical links are self-referential. Indexable hreflang alternates are emitted
only when all four counterparts are approved. Breadcrumb and Service schema
identify actual content and service area, not nonexistent branch offices.

Sitemaps are generated before deployment in chunks of at most 5,000 URLs,
with an XML sitemap index. Review content is sharded by country and official
ID; each request reads only its relevant shard. Generated shards above 24 MiB
fail the build. Indexing must be enabled deliberately after review. Actual load
and crawl performance still need measurement before a continental rollout.

## Reproduce and test

Requires Python with openpyxl for the importer and Node 18+ for the tests.

```
python src/local-seo/restore_data.py
node tests/check_local_seo.mjs
```

To refresh from a reviewed official workbook:

```
python src/local-seo/build_data.py /path/to/eurostat.xlsx
```

Review the changed coverage and data vintage before replacing the snapshot.
Generated data assets are ignored by git and rebuilt from snapshot.json.gz.
The official workbook does not need to be published in the repository.

## Hosting boundary

The current public site uses GitHub Pages. Millions of independent HTML files
would exceed its 1 GB published-site limit. This module prepares a dedicated
Cloudflare Worker with sharded data assets, isolated to `/locations/*` once a
route is explicitly configured. It does not migrate or proxy the full website.

Cloudflare CLI access and preview publication were explicitly authorized by the
user on 2026-12-06 after an initial automatic approval rejection. CLI authentication is unavailable in this environment. Publication was completed through the signed-in Cloudflare dashboard using
the existing GitHub connection and an explicitly approved build token. The four
apex GitHub Pages A records were switched to Proxied; mail records were unchanged.
The production location page, root website and HQ login were verified. Complete
data/content validation before indexation.

## Shared Marleo presentation

The location renderer reuses the main site’s actual SVG mark, navigation,
mobile drawer, footer, Inter font, European theme and motion assets through
src/site/location_theme.py. The same presentation is applied to the 30 public
international pages. Desktop and 390-pixel mobile samples were inspected.
Country names are localized; native Latin-script place names are preferred
for slugs, with official IDs retained for disambiguation.
