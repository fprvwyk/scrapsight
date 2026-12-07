import {readFile} from "node:fs/promises";

const read = async path => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));

export async function loadDataset() {
  const [manifest, cues, scenarios] = await Promise.all([
    read("data/manifest.json"), read("schema/cues.json"), read("examples/scenarios.json"),
  ]);
  const [materials, offtakers] = await Promise.all([
    Promise.all(manifest.materials.map(id => read(`data/materials/${id}.json`))),
    Promise.all(manifest.offtakers.map(id => read(`data/offtakers/${id}.json`))),
  ]);
  return {manifest, cues, scenarios, materials, offtakers};
}
