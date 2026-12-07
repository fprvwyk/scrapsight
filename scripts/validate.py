#!/usr/bin/env python3
"""Check the draft dataset using the standard library."""
import json
import re
import sys
from pathlib import Path
from datetime import date
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
TYPES = {"object": dict, "array": list, "string": str, "integer": int, "boolean": bool}

def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def validate(value, schema, where):
    if "type" in schema:
        require(type(value) is TYPES[schema["type"]], f"{where}: expected {schema['type']}")
    if "const" in schema:
        expected = schema["const"]
        require(type(value) is type(expected) and value == expected, f"{where}: expected {expected!r}")
    if "enum" in schema:
        require(value in schema["enum"], f"{where}: unexpected value {value!r}")
    if "pattern" in schema:
        require(re.fullmatch(schema["pattern"], value) is not None, f"{where}: invalid format")
    if schema.get("format") == "date":
        date.fromisoformat(value)
    if schema.get("format") == "uri" or (where.endswith(".website") and value):
        url = urlsplit(value)
        require(url.scheme == "https" and url.hostname, f"{where}: expected HTTPS URL")
    if "minLength" in schema:
        require(len(value.strip()) >= schema["minLength"], f"{where}: missing text")
    if "minimum" in schema:
        require(schema["minimum"] <= value <= schema["maximum"], f"{where}: out of range")
    if isinstance(value, list):
        require(len(value) >= schema.get("minItems", 0), f"{where}: too few items")
        if schema.get("uniqueItems"):
            require(len({json.dumps(item, sort_keys=True) for item in value}) == len(value), f"{where}: repeated items")
        for index, item in enumerate(value):
            validate(item, schema.get("items", {}), f"{where}[{index}]")
    if isinstance(value, dict):
        properties = schema.get("properties", {})
        require(set(schema.get("required", [])) <= value.keys(), f"{where}: missing fields")
        require(len(value) >= schema.get("minProperties", 0), f"{where}: too few fields")
        if schema.get("additionalProperties") is False:
            require(value.keys() <= properties.keys(), f"{where}: unrecognised fields")
        for key, item in value.items():
            validate(item, properties.get(key, {}), f"{where}.{key}")


def load_records(folder, ids, schema):
    require(isinstance(ids, list) and all(isinstance(item, str) for item in ids), f"{folder}: invalid manifest list")
    files = {path.stem for path in (ROOT / folder).glob("*.json")}
    require(files == set(ids) and len(ids) == len(files), f"{folder}: files and manifest differ")
    records = {}
    for id_ in ids:
        path = f"{folder}/{id_}.json"
        row = read(path)
        validate(row, schema, path)
        require(row["id"] == id_, f"{path}: id must match filename")
        records[id_] = row
    return records


def main():
    expected = {
        "item_form": "bottle_jar can film_bag wire_cable pipe_tap_fitting sheet_box_paper rigid_container_crate electronic_item other",
        "resin_code": "1 2 4 5 other_number none_or_unreadable",
        "look": "clear_colourless white_milky_natural coloured_opaque coloured_translucent red_orange_metal yellow_gold_metal silver_grey_metal brown_cardboard other",
        "flex": "soft_stretchy squeezable stiff_springy hard_unbending bends_easily",
        "float_in_water": "floats sinks not_tested",
        "magnet": "sticks no_stick not_tested",
        "weight_for_size": "light heavy not_sure",
    }
    cues = read("schema/cues.json")
    require([cue["id"] for cue in cues] == list(expected), "Cue ids or order differ from the vocabulary")
    for cue in cues:
        require([value["id"] for value in cue["values"]] == expected[cue["id"]].split(), f"{cue['id']}: wrong value ids or order")
        require(isinstance(cue["question"], str) and cue["question"].strip(), f"{cue['id']}: missing question")
        require(all(isinstance(v["label"], str) and v["label"].strip() for v in cue["values"]), f"{cue['id']}: missing labels")
    vocab = {key: set(value.split()) for key, value in expected.items()}

    manifest = read("data/manifest.json")
    require(set(manifest) == {"dataset_version", "materials", "buyers"} and
            manifest["dataset_version"] == "0.4.0-draft" and
            manifest["buyers"] == "data/buyers/za-buyers.json", "Invalid dataset metadata")
    materials = load_records("data/materials", manifest["materials"], read("schema/material.schema.json"))
    require(len(materials) == 12, "Unexpected material count")
    directory = read(manifest["buyers"])
    validate(directory, read("schema/buyer.schema.json"), manifest["buyers"])
    buyers = directory["entries"]
    require(len({buyer["id"] for buyer in buyers}) == len(buyers), "Repeated buyer ID")
    covered = {id_ for buyer in buyers for id_ in buyer["materials"]}
    require(covered <= materials.keys(), f"Unknown buyer materials: {covered - materials.keys()}")
    require(materials.keys() <= covered, f"Materials without a buyer: {materials.keys() - covered}")

    for id_, material in materials.items():
        for cue, profile in material["cues"].items():
            values = set(profile["values"])
            neutral = set(profile.get("neutral_values", []))
            require((values | neutral) <= vocab[cue] and not (values & neutral), f"{id_}: invalid values for {cue}")
        for confusion in material["common_confusions"]:
            require(confusion["material_id"] in materials and confusion["material_id"] != id_, f"{id_}: unknown or self-referential confusion")
        if material["category"] == "e-waste":
            require(material.get("subtypes") == ["small appliances", "cables", "circuit boards", "batteries", "phones & computers"], f"{id_}: invalid subtypes")
        else:
            require("subtypes" not in material, f"{id_}: subtypes reserved for electronics")

    for scenario in read("examples/scenarios.json"):
        require(scenario["synthetic"] is True, "Examples must be synthetic")
        for cue, value in scenario["answers"].items():
            require(cue in vocab and (value == "skip" or value in vocab[cue]), f"{scenario['id']}: unknown cue or value")
    print(f"Validated {len(materials)} materials, {len(buyers)} buyers and the cue vocabulary.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.exit(f"Dataset check failed: {exc}")
