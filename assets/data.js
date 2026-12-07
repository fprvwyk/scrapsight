export const read = async path => {
  const response = await fetch(new URL(`../${path}`, import.meta.url));
  if (!response.ok) throw new Error(`Could not read ${path}`);
  return response.json();
};

export async function loadDataset() {
  const [manifest, cues] = await Promise.all([read("data/manifest.json"), read("schema/cues.json")]);
  const [materials, buyers] = await Promise.all([
    Promise.all(manifest.materials.map(id => read(`data/materials/${id}.json`))),
    read(manifest.buyers),
  ]);
  return {manifest, cues, materials, buyers};
}
