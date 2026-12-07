import {AREAS, DISCLAIMER, buildRecord, identify, matchOfftakers} from "../engine/identify.mjs";
import {loadDataset, loadScenarios} from "./data.js";
import {addOption, buyerCard, downloadJSON, element, list} from "./dom.js";

const byId = id => document.getElementById(id);
const photo = byId("photo");
const preview = byId("photo-preview");
const remove = byId("remove-photo");
let photoURL;

function clearPhoto(clearInput = true) {
  if (photoURL) URL.revokeObjectURL(photoURL);
  photoURL = undefined;
  preview.removeAttribute("src");
  preview.hidden = remove.hidden = true;
  if (clearInput) photo.value = "";
}

photo.addEventListener("change", () => {
  const file = photo.files[0];
  clearPhoto(false);
  if (!file) return;
  photoURL = URL.createObjectURL(file);
  preview.src = photoURL;
  preview.hidden = remove.hidden = false;
});
remove.addEventListener("click", () => {
  clearPhoto();
  photo.focus();
});
window.addEventListener("pagehide", clearPhoto);

const indicators = {
  high: "✓ High confidence",
  medium: "◐ Medium confidence",
  low: "△ Low confidence",
  not_sure: "? Not sure",
};

function start({manifest, cues, materials, offtakers}, scenarios) {
  const materialPicker = byId("material");
  const examplePicker = byId("example");
  const areaPicker = byId("area");
  const materialById = new Map(materials.map(material => [material.id, material]));
  const confirmBest = byId("confirm-best");
  const confirmSelected = byId("confirm-selected");
  const jump = byId("jump");
  let answers = {};
  let result;
  let cueIndex = 0;
  let confirmed = null;
  let example = null;

  for (const material of materials) addOption(materialPicker, material.name, material.id);
  for (const scenario of scenarios) addOption(examplePicker, "SYNTHETIC · " + scenario.label, scenario.id);
  for (const area of AREAS) addOption(areaPicker, area, area);

  function showQuestion(focus = false) {
    const cue = cues[cueIndex];
    const question = byId("question");
    question.textContent = cue.question;
    byId("question-hint").textContent = cue.hint ?? "";
    const choices = cue.values.map(value => {
      const button = element("button", value.label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(answers[cue.id] === value.id));
      if (value.help) button.append(element("small", value.help));
      button.addEventListener("click", () => answer(value.id));
      return button;
    });
    byId("choices").replaceChildren(...choices);
    byId("check-progress").textContent = `Check ${cueIndex + 1} of ${cues.length} · ${result.answered_count} answered`;
    byId("back").disabled = cueIndex === 0;
    if (focus) question.focus();
  }

  function showResult() {
    const best = result.candidates[0];
    const suggestion = result.status === "suggestion";
    const status = byId("result-status");
    const label = result.status === "no_match"
      ? "× No match"
      : indicators[result.confidence] + (suggestion ? ` · ${best.name}` : "");
    if (status.textContent !== label) status.textContent = label;
    status.dataset.confidence = result.confidence;

    const evidence = byId("evidence");
    evidence.replaceChildren();
    if (result.status === "no_match") {
      evidence.append(element("p", "This does not fit any material in this tool's list. Do not guess."));
    } else {
      const visible = suggestion ? [best] : result.candidates.filter(candidate => best.score - candidate.score <= 2);
      const details = element("details");
      details.open = evidenceOpen;
      details.addEventListener("toggle", () => { evidenceOpen = details.open; });
      details.append(element("summary", suggestion ? "Why this suggestion?" : "Close possibilities"));
      for (const candidate of visible) {
        const lines = [...candidate.matched, ...candidate.contradictions];
        details.append(element("h4", candidate.name), lines.length ? list(lines) : element("p", "No scored checks yet."));
      }
      if (!suggestion) {
        evidence.append(element("p", visible.map(candidate => candidate.name).join(", ")));
      }
      evidence.append(details);
    }

    const next = cues.find(cue => cue.id === result.next_question?.cue_id);
    const nextText = byId("next-question");
    jump.hidden = nextText.hidden = !next;
    nextText.textContent = next ? `Next best question: ${next.question} ${result.next_question.why}` : "";
    confirmBest.hidden = !suggestion;
    confirmBest.textContent = suggestion ? `Yes, this is ${best.name}` : "";
    byId("confirm-hint").textContent = suggestion
      ? "Check the material yourself before confirming."
      : "If you're unsure, ask a buyer or colleague to check before selling.";
  }

  let evidenceOpen = false;
  function showBuyers() {
    const buyers = byId("buyers");
    buyers.replaceChildren();
    if (!confirmed) {
      buyers.append(element("p", "Confirm a material first to see its sample buyers."));
      return;
    }
    const area = areaPicker.value;
    const matches = matchOfftakers(offtakers, confirmed, area);
    if (area === "Any") {
      buyers.append(...matches.map(buyer => buyerCard(buyer)));
      if (!matches.length) buyers.append(element("p", "No sample buyers for this material."));
      return;
    }
    const local = matches.filter(buyer => buyer.area === area);
    const elsewhere = matches.filter(buyer => buyer.area !== area);
    if (local.length) buyers.append(element("h3", `Sample buyers in ${area}`), ...local.map(buyer => buyerCard(buyer)));
    else buyers.append(element("p", `No sample buyer in your area (${area}) for this material.`));
    if (elsewhere.length) buyers.append(element("h3", "Sample buyers in other areas"), ...elsewhere.map(buyer => buyerCard(buyer)));
  }

  function setConfirmation(id, explicitUnsure = false) {
    confirmed = id;
    materialPicker.value = id ?? "";
    confirmSelected.disabled = !id;
    const material = materialById.get(id);
    byId("confirmation").textContent = material ? `You confirmed ${material.name}.` : explicitUnsure
      ? "Not sure. Ask a buyer or colleague to check before selling."
      : "No material confirmed yet.";
    const handling = byId("handling");
    handling.replaceChildren();
    if (material) handling.append(element("h3", "Handling notes"), list(material.handling_notes));
    invalidateExport();
    showBuyers();
  }

  function update(focus = false) {
    result = identify(materials, answers);
    setConfirmation(null);
    showQuestion(focus);
    showResult();
    const active = byId("example-active");
    active.hidden = !example;
    active.textContent = example ? `SYNTHETIC example loaded · ${example.label}` : "";
  }

  function answer(value) {
    answers[cues[cueIndex].id] = value;
    const last = cueIndex === cues.length - 1;
    if (!last) cueIndex += 1;
    update(!last);
    if (last) byId("confirm-title").focus();
  }

  byId("back").addEventListener("click", () => { cueIndex -= 1; showQuestion(true); });
  byId("skip-check").addEventListener("click", () => answer("skip"));
  jump.addEventListener("click", () => {
    cueIndex = cues.findIndex(cue => cue.id === result.next_question.cue_id);
    showQuestion(true);
  });
  byId("load-example").addEventListener("click", () => {
    const selected = scenarios.find(scenario => scenario.id === examplePicker.value);
    if (!selected) return;
    example = selected;
    answers = {...selected.answers};
    cueIndex = 0;
    clearPhoto();
    update(true);
  });
  byId("reset").addEventListener("click", () => {
    example = null;
    examplePicker.value = "";
    areaPicker.value = "Any";
    answers = {};
    cueIndex = 0;
    clearPhoto();
    update(true);
  });
  materialPicker.addEventListener("change", () => { confirmSelected.disabled = !materialPicker.value; });
  confirmSelected.addEventListener("click", () => { if (materialPicker.value) setConfirmation(materialPicker.value); });
  confirmBest.addEventListener("click", () => {
    if (result.status === "suggestion") setConfirmation(result.candidates[0].id);
  });
  byId("unsure").addEventListener("click", () => setConfirmation(null, true));
  areaPicker.addEventListener("change", () => { invalidateExport(); showBuyers(); });

  const record = () => buildRecord({
    datasetVersion: manifest.dataset_version, createdAt: new Date().toISOString(), synthetic: Boolean(example),
    answers, result, confirmedMaterial: confirmed, area: areaPicker.value, offtakers,
  });
  const copyBox = byId("copy-text");
  const copyLabel = byId("copy-label");
  const exportStatus = byId("export-status");
  let exportRevision = 0;

  function invalidateExport() {
    exportRevision += 1;
    copyBox.hidden = copyLabel.hidden = true;
    copyBox.value = "";
    exportStatus.textContent = "";
  }

  byId("download").addEventListener("click", () => downloadJSON("material-identification.json", record()));
  byId("copy").addEventListener("click", async () => {
    invalidateExport();
    const revision = exportRevision;
    const json = JSON.stringify(record(), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      if (revision === exportRevision) exportStatus.textContent = "Record copied.";
    } catch {
      if (revision !== exportRevision) return;
      copyBox.value = json;
      copyBox.hidden = copyLabel.hidden = false;
      copyBox.focus();
      copyBox.select();
    }
  });
  const printView = byId("print-view");
  window.addEventListener("afterprint", () => { printView.hidden = true; printView.replaceChildren(); });
  byId("print").addEventListener("click", () => {
    printView.replaceChildren(element("h1", "Identification record"), element("p", DISCLAIMER),
      element("pre", JSON.stringify(record(), null, 2)));
    printView.hidden = false;
    window.print();
  });

  byId("tool").hidden = false;
  byId("app-loading").hidden = true;
  update();
}

Promise.all([loadDataset(), loadScenarios()])
  .then(([dataset, scenarios]) => start(dataset, scenarios))
  .catch(() => { byId("app-loading").textContent = "Material data could not load. Reopen this page while connected and try again."; });
