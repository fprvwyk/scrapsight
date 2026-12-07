# ScrapSight

ScrapSight is a working prototype for small recyclers in South Africa. It identifies scrap from a photo on your device and provides real buyer contacts for 12 materials. [Open ScrapSight](https://scrapsight-app.pages.dev/)

Take or choose a photo of one item. Review the top three suggestions with model confidence, use optional manual checks, then confirm a material. The directory shows matching buyers in your selected province first. Contact buyers directly to confirm what they accept, their preparation requirements and their prices.

## Measured accuracy

These figures come from the held-out TrashNet evaluation in [model/accuracy-trashnet.json](model/accuracy-trashnet.json). The family results cover cardboard, glass, metal, paper and plastic. Trash is reported separately.

| Measure | Correct / photos | Accuracy |
| --- | ---: | ---: |
| Top-1 family | 297/402 | 73.9% |
| Top-3 family | | 94.3% |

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

TrashNet shows single household items against white backgrounds. Separate public benchmarks found the exact label first for 57 of 60 PET bottles, 16 of 60 HDPE milk bottles and 129 of 300 e-waste images. These results describe known positives in those datasets. Field accuracy for South African scrap remains unmeasured. [Exact-label results](model/accuracy-exact.json) Model confidence is not a guarantee. [Evaluation method](METHOD.md)

## Privacy and offline use

Photos are processed on your device and never uploaded. On the first photo, the app downloads the model from Hugging Face (about 89 MB) and the model runtime (about 4 MB compressed, or 14 MB with the fallback), both checked against fixed SHA-256 digests. Photo identification works offline once the app and model are cached. Manual checks work without the model. You can copy, download or print a record without the photo. There are no analytics. [Privacy](docs/PRIVACY.md)

## Sources and licences

- ScrapSight code is Apache-2.0. Directory data, material profiles, schemas and documentation are CC BY 4.0. Buyer contacts come from public business and industry listings. [Code licence](LICENSE) · [Data licence](LICENSE-DATA) · [Directory sources](docs/DATA.md)
- The Xenova/clip-vit-base-patch32 model and the bundled onnxruntime-web runtime use the MIT licence. [Runtime licence](assets/vendor/ort/LICENSE)
- TrashNet is MIT-licensed and was created by Gary Thung and Mindy Yang. [TrashNet](https://github.com/garythung/trashnet)

To request a buyer correction or removal, open a GitHub issue with the listing ID and a public source for any proposed replacement details. [GitHub issues](https://github.com/fprvwyk/scrapsight/issues)

## Run locally

Use Python 3 and Node.js 20 or newer. The app is a static site and has no build step. Serve the repo with `python3 -m http.server 8000` and open `http://localhost:8000/app.html`. Run `sh scripts/check.sh` to validate the data and run the Node tests.

## Author

Francois Pieter Retief van Wyk is Business Development Manager at Circular Edge (since January 2025). [LinkedIn](https://www.linkedin.com/in/francoisvwyk). How neutrality is protected: [docs/INDEPENDENCE.md](docs/INDEPENDENCE.md).
