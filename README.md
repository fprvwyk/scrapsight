# ScrapSight

<img src="assets/logo.png" alt="ScrapSight. Scan, identify, connect." width="480" height="130">

Informal collectors and small recycling collectors across Africa help keep waste materials out of dumps. ScrapSight is a free, phone-first platform that helps collectors identify materials from photos and connects them with buyers. The prototype lists buyers for 12 materials across all nine South African provinces. [Open ScrapSight](https://scrapsight-app.pages.dev/)

Take or choose a photo of one item. The on-device CLIP ViT-B/32 model compares it with descriptions of 12 materials and an Other category. Review the top three suggestions with model confidence, use optional manual checks, then confirm a material. The directory shows matching buyers in your selected province first. Contact buyers directly to confirm what they accept, their preparation requirements and their prices.

## Measured accuracy

These figures come from the held-out TrashNet evaluation in [model/accuracy-trashnet.json](model/accuracy-trashnet.json). The family results cover cardboard, glass, metal, paper and plastic. Trash is reported separately.

| Measure | Correct / photos | Accuracy |
| --- | ---: | ---: |
| Top-1 family | 297/402 | 73.9% |
| Top-3 family | 379/402 | 94.3% |

| TrashNet class | Correct / photos | Top-1 accuracy |
| --- | ---: | ---: |
| Cardboard | 53/70 | 75.7% |
| Glass | 55/82 | 67.1% |
| Metal | 51/68 | 75.0% |
| Paper | 68/108 | 63.0% |
| Plastic | 70/74 | 94.6% |
| Trash | 4/29 | 13.8% |

| Top model confidence | Correct / photos | Top-1 family accuracy |
| --- | ---: | ---: |
| Below 50% | 52/101 | 51.5% |
| 50% to below 80% | 101/151 | 66.9% |
| 80% or higher | 144/150 | 96.0% |

TrashNet shows single household items against white backgrounds. Separate public benchmarks found the exact label first for 57 of 60 PET bottles, 16 of 60 HDPE milk bottles and 129 of 300 e-waste images. These results describe known positives in those datasets. A separate copper and brass experiment uses annotated regions from calibrated images. See the method for its limits. Field accuracy for South African scrap remains unmeasured. [Exact-label results](model/accuracy-exact.json) Model confidence is not a guarantee. [Evaluation method](METHOD.md)

## Privacy and offline use

Photos are processed on your device and never uploaded. On the first photo, the app downloads the model from Hugging Face (about 89 MB) and the model runtime (about 4 MB compressed, or 14 MB with the fallback), both checked against fixed SHA-256 digests. Photo identification works offline once the app and model are cached. Manual checks work without the model. You can copy, download or print a record without the photo. There are no analytics. [Privacy](docs/PRIVACY.md)

## Sources and licences

- ScrapSight code is Apache-2.0. Directory data, material profiles, schemas and documentation are CC BY 4.0. Buyer contacts come from public business and industry listings. [Code licence](LICENSE) · [Data licence](LICENSE-DATA) · [Directory sources](docs/DATA.md)
- The Xenova/clip-vit-base-patch32 model and the bundled onnxruntime-web runtime use the MIT licence. [Model card](https://huggingface.co/Xenova/clip-vit-base-patch32/tree/6b7c523703ae26e39be4b03774966f8571c7f523) · [Runtime licence](assets/vendor/ort/LICENSE)
- TrashNet is MIT-licensed and was created by Gary Thung and Mindy Yang. [TrashNet](https://github.com/garythung/trashnet)

To request a buyer correction or removal, open a GitHub issue with the listing ID and a public source for any proposed replacement details. [GitHub issues](https://github.com/fprvwyk/scrapsight/issues)

## Run locally

Use Python 3 and Node.js 20 or newer. The app is a static site and has no build step. Serve the repo with `python3 -m http.server 8000` and open `http://localhost:8000/app.html`. Run `sh scripts/check.sh` to validate the data and run the Node tests.

The static server uses the file URLs `/app.html` and `/data.html`. On Cloudflare Pages use `/app` and `/data`. For browser verification on an iPhone, use an HTTPS preview and follow the manual checklist. [iPhone checklist](docs/IPHONE-TEST.md)

## Roadmap and participation

The next step is a consented dataset of South African scrap and a held-out evaluation that reflects the conditions where small recyclers work. The roadmap also covers field testing and directory maintenance. [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security and privacy reporting](SECURITY.md)

## Author

Francois Pieter Retief van Wyk is Business Development Manager at Circular Edge (since January 2025). [LinkedIn](https://www.linkedin.com/in/francoisvwyk). How neutrality is protected: [docs/INDEPENDENCE.md](docs/INDEPENDENCE.md).
