// Runs the exact shipped photo pipeline (assets/vision.js) over the staged TrashNet test images.
import { loadModel, identifyPhoto } from "../../assets/vision.js";
window.runEval = async () => {
  const text = await (await fetch("../../model/text-embeddings.json")).json();
  await loadModel(() => {});
  const list = await (await fetch("../../_testimg/test/list.json")).json();
  const rows = [];
  for (const [c, n] of list) {
    const blob = await (await fetch("../../_testimg/test/" + n)).blob();
    const r = await identifyPhoto(blob, text);
    rows.push({ c, f: n, top: r.slice(0, 3).map(x => [x.id, x.family, +x.confidence.toFixed(5)]) });
  }
  document.getElementById("out").textContent = JSON.stringify(rows);
  return rows;
};

// Ranks all 13 labels with the same preprocessing, encoder and prompts as /app.
window.runExactEval = async (dataset) => {
  const base = "../../_testimg/exact/";
  const text = await (await fetch("../../model/text-embeddings.json")).json();
  await loadModel();
  const samples = await (await fetch(base + dataset + ".json")).json();
  const rows = [];
  for (const {label, group, source, image} of samples) {
    const response = await fetch(base + image);
    if (!response.ok) throw new Error(`Missing evaluation image: ${image}`);
    const top = (await identifyPhoto(await response.blob(), text)).slice(0, 3).map(row => row.id);
    rows.push({label, group, source, top});
    document.getElementById("out").textContent = `${dataset}: ${rows.length}/${samples.length}`;
  }
  const score = subset => ({
    n: subset.length,
    top1: subset.filter(row => row.top[0] === row.label).length,
    top3: subset.filter(row => row.top.includes(row.label)).length,
  });
  const groups = Object.fromEntries([...new Set(rows.map(row => row.group))].sort()
    .map(group => [group, score(rows.filter(row => row.group === group))]));
  const report = {overall: score(rows), groups, rows};
  document.getElementById("out").textContent = JSON.stringify(report);
  return report;
};
