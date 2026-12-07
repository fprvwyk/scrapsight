import {loadDataset} from "../engine/node.mjs";
import {buildRecord, identify} from "../engine/identify.mjs";

const {manifest, materials, offtakers, scenarios} = await loadDataset();
const {answers} = scenarios[0];
const record = buildRecord({
  datasetVersion: manifest.dataset_version,
  createdAt: new Date().toISOString(),
  synthetic: true,
  answers,
  result: identify(materials, answers),
  offtakers,
});
process.stdout.write(JSON.stringify(record, null, 2) + "\n");
