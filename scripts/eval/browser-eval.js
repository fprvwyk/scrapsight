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
