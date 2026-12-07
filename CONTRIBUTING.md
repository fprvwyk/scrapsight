# Contributing to Open Material ID

This is a concept with an early prototype. Use synthetic examples and keep all sample buyers fictional.

## Materials and questions

- Browse the ordered vocabulary in `schema/cues.json`. Use familiar words and include a way to skip unsafe or unclear checks.
- Add one file per material and update `data/manifest.json`. Explain its common confusions and use conservative, practical handling notes. Keep review status at `draft-unreviewed`.
- Treat a hard cue as a strong contradiction for the specific profile. Account for coatings, mixed items and readings affected by shape.
- Suggest new cues with examples that show what they distinguish. Update the engine cue order, vocabulary, schemas, validator and offline cache together.
- Add or update synthetic scenarios to cover changed behavior. Run `sh scripts/check.sh` and update the service worker's cache version when shipping cached changes.

## Labelled photos

A contribution feature would require informed, explicit consent covering the intended open dataset and how photos could be reused. Use photos of materials only. Keep faces, people, identifying details and personal data out of the image and its metadata. The current app keeps reference photos on the device.

## Offtakers

The checked-in sample entries stay fictional. Real buyers would have to opt in themselves with written consent and verifiable details through a separate reviewed process. Do not submit real contact details through these sample records.

Data records, schemas and documentation use [CC BY 4.0](LICENSE-DATA). Code uses [Apache-2.0](LICENSE).
