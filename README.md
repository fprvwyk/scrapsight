<div align="center">
  <img src="assets/logo.svg" width="350" alt="Open Material ID">
</div>

# Open Material ID

**Identify the material. Find a buyer. Know when you're not sure.**

A concept with an early prototype for small recyclers and waste pickers in South Africa. The repository name and site address stay in place for stable links. [Open the live identifier](https://open-waste-rules.pages.dev/app.html)

> Early prototype. Suggestions only: always confirm with your buyer. Not endorsed by any company or authority.

| What exists | Still ahead |
| --- | --- |
| Question-based identification for 11 common scrap materials with explanations and manual confirmation | Field testing with small recyclers and waste pickers |
| Eight SAMPLE/FICTIONAL buyers across five cities | A verified, opt-in directory of real buyers |
| Synthetic examples and a device-only reference photo | Consent-based open labelled photos and an on-device image experiment |
| An offline-capable app shell and exportable identification records | Offline hardening on low-end phones |

## Quick start

Run from the repository root. The site uses plain HTML and ES modules without a build step or npm dependencies.

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/app.html`. Use the checks or load a synthetic example, then confirm a material to see sample buyers. “Works offline after first load” appears after the service worker verifies its cache. Use your browser’s “Add to Home Screen” or “Install” option if available.

```sh
sh scripts/check.sh
node scripts/make-example-trace.mjs
```

The script prints a synthetic identification record with no human confirmation. The checks need Python 3 and Node 20 or newer.

## Layout and data model

| Path | Contents |
| --- | --- |
| `app.html`, `data.html`, `index.html` | Identifier, data browser and project overview |
| `schema/` | Ordered cue vocabulary and material and buyer schemas |
| `data/` | Versioned manifest, individual materials and fictional buyers |
| `engine/` | Pure scoring, sample matching, record export and a Node loader |
| `examples/` | Synthetic scenarios and expected outcomes |
| `sw.js`, `manifest.webmanifest` | Offline cache and install metadata |
| `scripts/`, `tests/` | Dataset validation and automated checks |

Each material profile records expected cue values, weights, handling notes, common confusions and a draft review status. The directory connects fictional buyers to material IDs and cities. An identification record includes the answers, result, any explicit confirmation and the matched sample buyer IDs. [Data formats](docs/DATA.md)

## How identification works

Matching checks add their weights, soft conflicts subtract them, and a hard conflict rules a material out. Remaining candidates sort by score, then ID. The confidence heuristic is transparent, uncalibrated and not a probability. High needs three answered cues, a score of six, a lead of three and no soft conflicts. Medium needs two answers, a score of four and a lead of two. Low needs two answers, a score of three and a lead of one. The single electronic-item cue can also suggest e-waste at low confidence. Other weak or tied results present “Not sure” and, when available, the unanswered question that best separates the leading candidates. [Method and limits](docs/METHOD.md)

## Privacy and neutral matching

Photos are optional visual references in the current page. The photo stays on the device and the identifier uses only your answers. The app has no accounts, analytics, cookies or server-side processing. You choose whether to download, copy or print a photo-free record. [Privacy](docs/PRIVACY.md)

The app shows fictional buyers only after you confirm a material. Accepting buyers in the selected city come first, then names A–Z within each group. Buyers in other cities appear under their own heading. Any area sorts all names A–Z. There is no paid placement, commission ranking or pricing. [Independence](docs/INDEPENDENCE.md)

## Licences

Apache-2.0 covers the code. CC BY 4.0 covers the data records, schemas and documentation. [Apache-2.0](LICENSE) · [CC BY 4.0](LICENSE-DATA)

## Author

Francois Pieter Retief van Wyk is Business Development Manager at Circular Edge (since January 2025) and also runs Harvest Wings (agricultural drone spraying). [LinkedIn](https://www.linkedin.com/in/francoisvwyk). How neutrality is protected: [docs/INDEPENDENCE.md](docs/INDEPENDENCE.md).

Built with AI coding assistance. The identifier itself is plain deterministic code and uses no AI model. [Fellowship proposal](ROADMAP.md) · [Contributing](CONTRIBUTING.md)
