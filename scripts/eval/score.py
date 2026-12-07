"""Score browser-eval rows (JSON list from runEval()) -> summary used in model/accuracy-trashnet.json.
Usage: python3 scripts/eval/score.py rows.json"""
import json, sys, collections
rows = json.load(open(sys.argv[1]))
fam = {'cardboard': 'cardboard', 'glass': 'glass', 'metal': 'metal', 'paper': 'paper', 'plastic': 'plastic', 'trash': 'other'}
per = collections.defaultdict(lambda: [0, 0]); bins = collections.defaultdict(lambda: [0, 0]); conf = collections.Counter(); t3 = n = 0
for r in rows:
    pred = r['top'][0][1]; ok = pred == fam[r['c']]
    per[r['c']][0] += ok; per[r['c']][1] += 1; conf[(r['c'], pred)] += 1
    if r['c'] != 'trash':
        n += 1; t3 += fam[r['c']] in [x[1] for x in r['top']]; p = r['top'][0][2]
        b = '<50%' if p < .5 else ('50-80%' if p < .8 else '>=80%'); bins[b][0] += ok; bins[b][1] += 1
rec = [c for c in per if c != 'trash']; c5 = sum(per[c][0] for c in rec); n5 = sum(per[c][1] for c in rec)
print(json.dumps({"top1_family_accuracy": round(c5 / n5, 3), "correct": c5, "n": n5, "top3_family_accuracy": round(t3 / n, 3),
  "per_class": {c: {"correct": per[c][0], "n": per[c][1], "accuracy": round(per[c][0] / per[c][1], 3)} for c in sorted(per)},
  "by_confidence": {k: {"correct": v[0], "n": v[1], "accuracy": round(v[0] / v[1], 3)} for k, v in sorted(bins.items())},
  "confusions": [[a, b, c] for (a, b), c in conf.most_common() if fam[a] != b][:8]}, indent=1))
