# Privacy

Your photo never leaves your device. ScrapSight processes it in your browser and displays it using a temporary local preview. The app does not store the photo in its offline cache or include it when you copy, download or print a record.

On first photo use, the browser downloads the model from huggingface.co (about 89 MB) and the runtime from the app host (about 4 MB compressed, or 14 MB with the fallback). The app tries cdn.jsdelivr.net for the full runtime only if the local copies fail. Both files are checked against fixed SHA-256 digests before use. Hugging Face and jsDelivr can see your IP address and the file request. No cookies are sent with those requests, and the photo is never part of them. After the app and model are cached, photo identification works offline.

The app remembers your selected province on the device. There are no accounts or analytics. Buyer contact buttons open your phone or email app. Website and source links open the relevant sites.

The compressed runtime file is 3,667,671 bytes. It expands to the same 14,264,838 bytes as the bundled WASM. Together with the pinned 89,117,001-byte model, the two assets total 92,784,672 bytes with the compressed route or 103,381,839 bytes with the original runtime. These are file sizes before protocol overhead and any host HTTP compression. The browser decodes the gzip file in the worker and caches the verified WASM when storage is available. Maintainers can regenerate the compressed asset with `gzip -n -9 -c assets/vendor/ort/ort-wasm-simd-threaded.wasm > assets/vendor/ort/ort-wasm-simd-threaded.wasm.gz`.
