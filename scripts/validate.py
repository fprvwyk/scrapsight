#!/usr/bin/env python3
"""Validate rule records with the Python standard library only (no installs, works offline).
Checks: required fields and types from the schema (subset), enums, the text hash, that
related IDs exist, that the filename matches the id, that no plain-language text is
marked authoritative, that every fact used is in schema/facts.json, and that data/manifest.json
lists exactly the record files. Usage: python3 scripts/validate.py
"""
import json, hashlib, glob, os, re, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
schema = json.load(open(os.path.join(root, "schema", "rule.schema.json")))
KINDS = set(schema["properties"]["kind"]["enum"])
STATUS = set(schema["properties"]["verification"]["properties"]["status"]["enum"])
OPS = {"==", "!=", ">", "<", ">=", "<=", "in"}

def check_pred(p, where, errs):
    if not isinstance(p, dict) or len(p) != 1 or next(iter(p)) not in ("all", "any"):
        errs.append(f"{where}: predicate must have exactly one key, 'all' or 'any'"); return
    for t in next(iter(p.values())):
        if "fact" in t:
            if set(t) != {"fact", "op", "value"} or t["op"] not in OPS:
                errs.append(f"{where}: bad test {t}")
        else:
            check_pred(t, where, errs)

facts_vocab = json.load(open(os.path.join(root, "schema", "facts.json")))["facts"]

def used_facts(p, out):
    for t in next(iter(p.values())):
        if "fact" in t: out.add(t["fact"])
        else: used_facts(t, out)

records, errs = {}, []
for f in sorted(glob.glob(os.path.join(root, "data", "*", "*.json"))):
    r = json.load(open(f)); name = os.path.basename(f)
    for k in schema["required"]:
        if k not in r: errs.append(f"{name}: missing '{k}'")
    for k in r:
        if k not in schema["properties"]: errs.append(f"{name}: unknown field '{k}'")
    if r.get("id") != name[:-5]: errs.append(f"{name}: id does not match filename")
    if not re.match(schema["properties"]["id"]["pattern"], r.get("id", "")): errs.append(f"{name}: bad id")
    if r.get("kind") not in KINDS: errs.append(f"{name}: bad kind")
    if r.get("verification", {}).get("status") not in STATUS: errs.append(f"{name}: bad verification status")
    if r.get("plain_language_is_authoritative") is not False: errs.append(f"{name}: plain language must not be authoritative")
    if hashlib.sha256(r.get("verbatim_text", "").encode()).hexdigest() != r.get("text_sha256"): errs.append(f"{name}: text_sha256 does not match verbatim_text")
    if "applies_when" in r:
        check_pred(r["applies_when"], name, errs)
        used = set()
        try: used_facts(r["applies_when"], used)
        except Exception: used = set()
        for fact in sorted(used - set(facts_vocab)): errs.append(f"{name}: fact '{fact}' is not in schema/facts.json")
    records[r.get("id")] = r
for i, r in records.items():
    for rel in r.get("related", []):
        if rel not in records: errs.append(f"{i}: related id '{rel}' not found")
manifest = json.load(open(os.path.join(root, "data", "manifest.json")))
listed = sorted(i for ids in manifest["jurisdictions"].values() for i in ids)
if listed != sorted(i for i in records): errs.append("data/manifest.json does not list exactly the record files")
unrev = sum(1 for r in records.values() if r["verification"]["status"] == "transcribed-unreviewed")
print(f"{len(records)} records checked; {unrev} still 'transcribed-unreviewed'.")
if errs:
    print("\n".join("ERROR: " + e for e in errs)); sys.exit(1)
print("OK")
