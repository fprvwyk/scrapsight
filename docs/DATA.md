# ScrapSight data

The versioned manifest lists 12 material profiles and points to the buyers directory. Each material profile has a draft review status, aliases, expected manual check answers, handling notes and common confusions. [Dataset manifest](../data/manifest.json)

## Buyers directory

The directory contains 49 South African buyer and processor listings, compiled from public business websites and official industry listings. These include the PETCO buy-back centre list, Mpact branch pages and the WastePlan buy-back page; one depot note cites the Metal Recyclers Association member locator. Each entry links to its source. Every source page was loaded on 2026-12-07, and the phone and email details were matched against it. A blank field means the information could not be found. Staff-named personal email addresses were left out on purpose. [Directory data](../data/buyers/za-buyers.json)

> Compiled from public listings, not endorsed. Confirm prices and requirements directly.

The selected province appears first, with buyers A–Z by name. Other listings appear A–Z by province, then by name. There is no paid ranking. Businesses linked to the author are not listed to avoid conflicts of interest.

To request a correction or removal, open a GitHub issue with the listing ID or name and town. Include a public source URL for any corrected details. [GitHub issues](https://github.com/fprvwyk/scrapsight/issues)

## Buyer counts by material

A buyer can appear under more than one material.

| Material | Buyer listings |
| --- | ---: |
| PET | 14 |
| HDPE | 12 |
| LDPE film | 8 |
| PP | 11 |
| Aluminium cans | 12 |
| Steel | 17 |
| Copper wire or pipe | 16 |
| Brass | 15 |
| Cardboard | 15 |
| Paper | 17 |
| Glass | 9 |
| E-waste | 20 |

The directory, material profiles and schemas are licensed under [CC BY 4.0](../LICENSE-DATA).
