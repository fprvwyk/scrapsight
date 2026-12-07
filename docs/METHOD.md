# Identification method

The identifier runs deterministic local checks against draft material profiles. It does not analyse photos.

Missing values, skipped checks, `not_tested`, `not_sure` and unreadable resin codes add no evidence. Profile-specific neutral values also add no evidence to that profile. A check absent from a material profile has no effect on that material. A matching answer adds the cue's weight. A soft conflict subtracts that weight and remains visible in the explanation. A hard conflict takes the material out of the candidate list and records a reason. Remaining candidates sort by descending score, then ascending ID.

Let **n** be the number of answered cues, **top** the leading score and **margin** the difference between the leading and runner-up score. If there is only one candidate, the runner-up score is zero.

| Confidence | First applicable condition |
| --- | --- |
| High | n ≥ 3, top ≥ 6, margin ≥ 3 and no soft conflicts for the leader |
| Medium | n ≥ 2, top ≥ 4 and margin ≥ 2 |
| Low | top ≥ 3 and margin ≥ 1, with n ≥ 2 or the electronic-item cue leading to e-waste |
| Not sure | None of the thresholds are reached |

Confidence is a transparent heuristic. It is uncalibrated and is not a probability. A single answer generally leads to abstention. The four-point electronic-item check can produce a low-confidence e-waste suggestion, which still needs human confirmation. If every candidate is ruled out, the tool returns `no_match` and tells the user to avoid guessing.

To choose the next question, take up to the four leading candidates and group their expected answers for each unanswered cue by distinct value set. Candidates without a profile for that cue form their own group. Ignore cues with no expectations across those candidates. Prefer the cue with the most groups and break ties using vocabulary order. The prompt may offer an unreadable code again so a user can check the marking on another part of the item.

## Known limits

- HDPE and PP can float and look alike. Look for the resin code where available.
- Aluminium and some stainless steel can both pass the non-magnetic check. The aluminium profile is specific to cans. Ask a buyer about ambiguous metal.
- Tarnish, plating or other coatings can obscure the colour that helps separate copper and brass.
- A container can trap air. Skip the float check when a safe clean piece is unavailable. Fillers and mixed materials can also change how plastic behaves.
- Profiles cover common examples, including primarily magnetic steel and container glass. Mixed or atypical items may fit poorly even when the tool offers a suggestion. Always confirm with your buyer.

Documentation licensed under [CC BY 4.0](../LICENSE-DATA).
