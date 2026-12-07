# Data formats

The dataset is versioned in `data/manifest.json`, which lists material and fictional buyer IDs alongside the sample notice. The filename of each record matches its ID.

| Format | Fields |
| --- | --- |
| Cue vocabulary | Ordered cue objects with `id`, `question`, optional `hint` and ordered `values`. Each value has an `id`, `label` and optional `help`. Resin codes are strings. Each cue accepts the implicit value `skip`. |
| Material | `id`, `name`, `short_name`, `category`, `aliases`, `cues`, `handling_notes`, `common_confusions`, `review_status` and `notes`. Subtypes are defined for e-waste. |
| Material cue | A vocabulary-keyed profile with expected `values`, `weight` from 1 to 4, `hard` and optional `neutral_values`. |
| Common confusion | `material_id` for a nearby possibility and `cue_id` for a check that can separate them. |
| Sample buyer | `id`, fictional `name`, `is_sample: true`, city `area`, `materials_accepted`, `prep_notes`, `contact`, `price_info` and `sample_notice`. The contact and price fields contain fixed display notices. |
| Identification record | `record_version`, `engine_version`, `dataset_version`, caller-supplied `created_at`, `synthetic`, `synthetic_notice`, `answers`, `result`, `user_confirmed_material`, `area`, `matched_sample_offtaker_ids`, `photo_included`, `photo_note` and `disclaimer`. |

The answer map pairs cue IDs with value IDs. The exported result includes status, confidence, answered count, candidate IDs and scores, and the next question when available. Confirmation stays null until the user explicitly chooses a material. The sample buyer IDs follow the on-screen order and are empty until confirmation. `photo_included` is always false.

All profiles are `draft-unreviewed`. All checked-in examples are synthetic. The directory is SAMPLE/FICTIONAL. Data records, schemas and documentation use [CC BY 4.0](../LICENSE-DATA).

## Continuous integration

`ci/github-actions-ci.yml` is a ready-to-use GitHub Actions workflow that runs `scripts/check.sh`. To enable it, copy it to `.github/workflows/ci.yml` (that step needs a token with the `workflow` permission, so it is left for the maintainer).
