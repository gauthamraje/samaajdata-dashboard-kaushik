# Nukkad data: what is in it and how to use it

Nukkad (https://nukkad.s1d.me) shows ward data for Indian cities. This export holds all of its data.
Built from the same files as the site. Version and date: see `manifest.json`.

## Coverage
- 257 cities: every municipal corporation with a ward map that covers at least 60% of its wards (Local Government Directory).
- 14,064 wards in 27 states and union territories.
- 5 cities have checks by hand: Jalandhar, Patiala, Jorhat, Bengaluru, Mysuru. The other cities are built automatically.
- Not in it: smaller urban bodies (municipalities, councils, nagar panchayats) and villages.

## Downloads (https://nukkad.s1d.me/data/export/)
| File | What it holds |
|---|---|
| `nukkad-geography.zip` | India-wide geography (below). Start here for overlays. |
| `nukkad-all.zip` | Every data file of the site, as in `manifest.json`, plus this guide and `verify.py`. |
| `manifest.json` | Every file: path, size, SHA-256, kind, number of records, source, licence. |
| `verify.py` | Checks that your copy is complete. Can fetch what is missing. |

Each file is also at `https://nukkad.s1d.me/data/<path>` (path as in `manifest.json`).

## Geography (`nukkad-geography.zip`)
All coordinates: longitude, latitude, WGS 84 (EPSG:4326). Population figures: Census 2011.

`wards.geojson` and `wards.csv` (one row per ward; the CSV has a point inside the ward instead of the shape):
| Field | Meaning |
|---|---|
| `city_id`, `city`, `state` | The city. `city_id` is the Nukkad key. |
| `lgd_body_code`, `body_type` | The urban body in the Local Government Directory. Use this to join with other data. |
| `ward_id` | Nukkad key of the ward, unique across India. |
| `ward_no` | The ward number on the source map. Unnamed shapes have a number that starts with `U`. |
| `ward_name_official` | The name on the source map, when it has one. |
| `locality_label` | Nukkad's own name for the ward, from the localities inside it. An estimate, not official. |
| `near` | When the evidence is weak: a place near the ward. |
| `localities` | Localities that sources place inside the ward. |
| `ac_no`, `ac_name` | The assembly constituency that covers most of the ward. |
| `zone`, `corporation` | Zone or corporation, where the city has them (Bengaluru). |
| `km2`, `pop2011`, `sc2011`, `st2011` | Area; population, Scheduled Castes and Scheduled Tribes (Census 2011), where known. |
| `map_source` | Which ward map, and how its ward count compares with the Local Government Directory. |
| `map_matches_council` | `false` when the elected council uses different wards (example: Jalandhar, map 2022 with 80 wards, council 2024 with 85). |
| `nukkad_url` | The ward page on Nukkad. |

`assembly_constituencies.geojson`: state, number, name, Lok Sabha seat, MLA, party, election, affidavit link.
Shapes: DataMeet (2008 delimitation) for most states; Local Government Directory for Assam (2023 delimitation).
`city_outlines.geojson`: one outline per city, with codes, counts and the council status.
`zones.geojson`: corporation zones where the city has them.

## Other files (`nukkad-all.zip`, folder `data/`)
- `index.json`: list of cities. `search.json`: one row per ward, for search.
- `<city>/city.json`: facts, MP, councillors, officers with published phone numbers, list of data layers.
- `<city>/layers/<id>.json`: points. `fields` names the columns. Each row is `[lon, lat, ward_index, value1, value2, ...]`.
  `ward_index` is the position of the ward in `<city>/wards.geojson` (-1: outside the wards; -2: in the city, ward not known).
  - `sd<N>`: SamaajData dataset N (your own data: do not import it twice). `osm`: OpenStreetMap places.
  - `udise`: schools. `services`: ration shops, Aadhaar and service centres, banks, ATMs. `booths`: polling stations (2017).
  - `police`, `tenders` (Jalandhar, Patiala, Jorhat), `fires` (2021).
- `<city>/coverage.json`: wards with and without citizen data. `stories/stories.json`: story titles and links.
- Air (`<city>/air.json`) changes every hour, so it is not in the manifest. Fetch it live.

## Keep your copy complete
1. Download `nukkad-all.zip` and unpack it.
2. Run `python3 verify.py data` (it reads the newest `manifest.json` from the site; `--offline` uses the one in the zip). Exit code 0 means complete.
3. Later: run `python3 verify.py data --fetch` to download only the files that changed. `version` in `manifest.json` changes when any file changes.

## Licences and care
Each file has a `licence` in `manifest.json`. In short:
- OpenStreetMap: ODbL 1.0. A database that includes it must keep attribution and share-alike.
- SamaajData: CC BY 4.0 as stated by SamaajData.
- Government records (UDISE+, ECI, department lists, e-procurement, ward maps): public records; the terms of each source apply.
- MLAs and MPs: election affidavits via myneta.info (ADR); their terms apply.
- Air model: Copernicus CAMS, credit Copernicus.
- Phone numbers are published official numbers of officers and councillors. There are no names of citizens.

## Limits
- Ward names by locality are an estimate. Weak matches say `near`.
- Street Audit has no day for each check: only July 2023 to October 2026.
- 252 of the 257 cities have no checks by hand.
- Ward maps differ in age. See `map_source` and `map_matches_council`.

## Ward of a point
`https://nukkad.s1d.me/ward?lat=<lat>&lng=<lon>` opens the ward page for a point.
