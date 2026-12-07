import {buildRecord, DISCLAIMER, identify} from "../engine/identify.mjs";
import {loadDataset, read} from "./data.js";
import {addOption, downloadJSON, element, list, setupProvincePicker, showBuyers} from "./dom.js";
import {identifyPhoto, modelStatus} from "./vision.js";

const byId = id => document.getElementById(id);
const percent = value => new Intl.NumberFormat("en-GB", {style: "percent", maximumFractionDigits: 1}).format(value);
const confidencePercent = value => value < 0.01 ? "under 1%" : value > 0.99 ? "over 99%" : percent(value);
const megabytes = bytes => (bytes / 1_000_000).toFixed(1);

function start({manifest, cues, materials, buyers}) {
  const camera = byId("photo");
  const library = byId("photo-library");
  const preview = byId("photo-preview");
  const status = byId("photo-status");
  const progress = byId("model-progress");
  const checks = byId("checks");
  const picker = byId("material");
  const province = byId("province");
  const materialById = new Map(materials.map(material => [material.id, material]));
  const checkPhoto = byId("confirm-check");
  let file;
  let photoURL;
  let request = 0;
  let queue = Promise.resolve();
  let embeddings;
  let accuracy;
  let predictions = [];
  let answers = {};
  let history = [];
  let currentCue;
  let cueResult;
  let confirmed = null;
  let exportRevision = 0;

  for (const material of materials) addOption(picker, material.name, material.id);
  setupProvincePicker(province, "Western Cape", renderBuyers);
  byId("buyers-label").textContent = buyers.label;

  function renderBuyers() {
    if (!confirmed) return;
    const count = showBuyers(byId("buyers"), buyers.entries, confirmed, province.value);
    byId("buyers-title").textContent = `${count} ${count === 1 ? "buyer" : "buyers"} for ${materialById.get(confirmed).name}`;
    invalidateExport();
  }

  function confirm(id) {
    confirmed = id;
    const material = materialById.get(id);
    picker.value = id ?? "";
    byId("confirm-selected").disabled = !id;
    byId("buyer-panel").hidden = !id;
    byId("confirmation").textContent = material ? `You confirmed ${material.name}.` : "";
    byId("handling").replaceChildren(...(material ? [element("h3", "Handling notes"), list(material.handling_notes)] : []));
    invalidateExport();
    if (id) {
      renderBuyers();
      byId("buyers-title").focus();
    }
  }

  picker.addEventListener("change", () => { byId("confirm-selected").disabled = !picker.value; });
  byId("confirm-selected").addEventListener("click", () => { if (picker.value) confirm(picker.value); });

  function renderChecks(focus = false) {
    const photoOptions = predictions.filter(({id}) => id !== "OTHER").slice(0, 5);
    const pool = photoOptions.length ? photoOptions.map(({id}) => materialById.get(id)) : materials;
    cueResult = identify(pool, answers);
    const candidates = cueResult.candidates;
    const remaining = cues.filter(cue => !Object.hasOwn(answers, cue.id));
    currentCue = candidates.length ? remaining.find(cue => cue.id === cueResult.next_question?.cue_id) ??
      remaining.find(cue => candidates.some(({id}) => materialById.get(id).cues[cue.id])) : undefined;

    const photoConfidence = new Map(photoOptions.map(({id, confidence}) => [id, confidence]));
    // Keep the highest photo confidence when checks give candidates the same score.
    const best = [...candidates].sort((a, b) => b.score - a.score ||
      ((photoConfidence.get(b.id) ?? 0) - (photoConfidence.get(a.id) ?? 0)))[0];
    const hasEvidence = cueResult.answered_count > 0;
    const bestConfidence = photoConfidence.get(best?.id);
    const showBest = Boolean(best && hasEvidence && (photoOptions.length || cueResult.status === "suggestion"));
    byId("cue-result").textContent = !best ? "The checks ruled out every candidate. Go back or choose a material below."
      : showBest ? `Best fit after checks: ${best.name}${bestConfidence === undefined ? "" : ` — ${confidencePercent(bestConfidence)} model confidence from the photo`}.`
        : !currentCue ? "The checks did not give a clear match. You can choose a material below." : "";
    checkPhoto.hidden = !showBest;
    checkPhoto.textContent = showBest ? `Confirm ${best.name}` : "";
    checkPhoto.onclick = showBest ? () => confirm(best.id) : null;

    const question = byId("question");
    byId("check-question").hidden = !currentCue;
    byId("skip-check").hidden = !currentCue;
    byId("back").disabled = !history.length;
    if (currentCue) {
      question.textContent = currentCue.question;
      byId("question-hint").textContent = currentCue.hint ?? "";
      byId("choices").replaceChildren(...currentCue.values.map(value => {
        const button = element("button", value.label);
        button.type = "button";
        if (value.help) button.append(element("small", value.help));
        button.addEventListener("click", () => answer(value.id));
        return button;
      }));
    }
    byId("check-progress").textContent = `${cueResult.answered_count} checks answered${currentCue ? "" : " · checks complete"}`;
    if (focus) (currentCue ? question : byId("check-progress")).focus();
  }

  function answer(value) {
    history.push(currentCue.id);
    answers[currentCue.id] = value;
    invalidateExport();
    renderChecks(true);
  }
  function resetChecks(focus = false) {
    answers = {};
    history = [];
    invalidateExport();
    renderChecks(focus);
  }

  byId("skip-check").addEventListener("click", () => { if (currentCue) answer("skip"); });
  byId("back").addEventListener("click", () => {
    delete answers[history.pop()];
    invalidateExport();
    renderChecks(true);
  });
  byId("reset-checks").addEventListener("click", () => resetChecks(true));

  function openChecks() {
    checks.open = true;
    renderChecks(true);
  }
  byId("manual").addEventListener("click", openChecks);
  byId("manual-after-error").addEventListener("click", openChecks);

  let exactAccuracy;

  function showExactAccuracy(top) {
    const target = byId("exact-accuracy");
    target.hidden = true;
    const groups = {"MAT-PET": "PET", "MAT-HDPE": "HDPEM", "MAT-EWASTE": "e-waste"};
    const group = groups[top.id];
    if (!group) return;

    const revision = request;
    exactAccuracy ??= read("model/accuracy-exact.json");
    exactAccuracy.then(({datasets}) => {
      if (revision !== request) return;
      const dataset = group === "e-waste" ? datasets.ewaste : datasets.plastics;
      const row = group === "e-waste" ? dataset.overall : dataset.groups[group];
      const name = group === "HDPEM" ? "HDPE milk bottles" : group;
      target.textContent = `In ${dataset.name}, ${row.top1} of ${row.n} known ${name} examples ranked first and ${row.top3} appeared in the top three. Local scrap accuracy still needs testing.`;
      target.hidden = false;
    }).catch(() => { exactAccuracy = undefined; });
  }

  function showAccuracy(top) {
    showExactAccuracy(top);
    const bucket = top.confidence < 0.5 ? "<50%" : top.confidence < 0.8 ? "50-80%" : ">=80%";
    const target = byId("accuracy-summary");
    const revision = request;
    target.textContent = "Loading evaluation results…";
    accuracy ??= read("model/accuracy-trashnet.json");
    accuracy.then(({test}) => {
      if (revision !== request) return;
      const {accuracy: rate, correct, n} = test.by_confidence[bucket];
      target.textContent = `On a public test set (TrashNet, ${test.n} photos), when the top answer was this confident, the material family was right ${percent(rate)} of the time (${correct} of ${n}).`;
    }).catch(() => {
      accuracy = undefined;
      if (revision === request) target.textContent = "Evaluation results could not load.";
    });
  }

  function renderPhoto() {
    const [top, second] = predictions;
    const topKnown = top && top.id !== "OTHER";
    const bestButton = byId("confirm-best");
    bestButton.hidden = !topKnown;
    bestButton.textContent = topKnown ? `Confirm ${materialById.get(top.id).name}` : "";
    bestButton.onclick = topKnown ? () => confirm(top.id) : null;
    byId("photo-result").hidden = !top;
    byId("checks-summary").textContent = top ? "Improve this result" : "Use manual checks";
    if (!top) {
      byId("predictions").replaceChildren();
      return;
    }

    const rows = predictions.slice(0, 3).map(({id, confidence}) => {
      const material = materialById.get(id);
      const name = material?.name ?? "Other";
      const label = `${name} — ${confidencePercent(confidence)} model confidence`;
      const row = element("li");
      const choice = element(material ? "button" : "span", label);
      if (material) {
        choice.type = "button";
        choice.setAttribute("aria-label", `Confirm ${label}`);
        choice.addEventListener("click", () => confirm(id));
      }
      const bar = element("meter");
      bar.max = 1;
      bar.value = confidence;
      bar.setAttribute("aria-hidden", "true");
      row.append(choice, bar);
      return row;
    });
    byId("predictions").replaceChildren(...rows);

    const advice = byId("photo-advice");
    advice.replaceChildren();
    if (!topKnown || top.confidence < 0.5 || top.confidence - second.confidence < 0.15) {
      advice.append(!topKnown
        ? "This does not look like one of the 12 materials ScrapSight knows. "
        : "Try the manual checks to narrow down this result. ");
      const action = element("button", "Improve this result");
      action.type = "button";
      action.addEventListener("click", openChecks);
      advice.append(action);
      if (!topKnown) {
        const choose = element("a", "Choose a material");
        choose.href = "#confirm-title";
        choose.addEventListener("click", event => {
          event.preventDefault();
          picker.focus();
        });
        advice.append(" ", choose);
      }
    }
    showAccuracy(top);
  }

  function showProgress({phase, loaded, total}) {
    progress.hidden = phase !== "download";
    if (phase === "download") {
      const first = progress.max !== total || progress.value === 0;
      const previousMB = Math.floor(progress.value / 1_000_000);
      progress.max = total;
      progress.value = loaded;
      if (first || Math.floor(loaded / 1_000_000) !== previousMB || loaded === total) {
        status.textContent = `Downloading model: ${megabytes(loaded)} of ${megabytes(total)} MB`;
      }
    } else {
      status.textContent = {runtime: "Downloading model runtime…", verify: "Checking file…", cached: "Opening saved model…", init: "Starting model…"}[phase] ?? "";
    }
  }

  function updateModelNotice() {
    modelStatus().then(({cached}) => { byId("model-notice").hidden = cached; }).catch(() => {});
  }

  function analyse() {
    const revision = ++request;
    const selected = file;
    status.textContent = "Preparing photo…";
    progress.value = 0;
    progress.hidden = true;
    byId("photo-error").hidden = true;
    byId("manual").hidden = false;
    queue = queue.then(async () => {
      if (revision !== request) return;
      try {
        embeddings ??= await read("model/text-embeddings.json");
        if (revision !== request) return;
        const result = await identifyPhoto(selected, embeddings, event => {
          if (revision === request) showProgress(event);
        });
        if (revision !== request) return;
        predictions = result;
        renderPhoto();
        renderChecks();
        invalidateExport();
        status.textContent = "Photo result ready.";
        updateModelNotice();
        if ([camera, library, byId("remove-photo"), document.body].includes(document.activeElement)) {
          byId("result-title").focus();
        }
      } catch (error) {
        if (revision !== request) return;
        status.textContent = `Could not identify this photo. ${error.message}`;
        byId("photo-error").hidden = false;
        byId("manual").hidden = true;
      } finally {
        if (revision === request) progress.hidden = true;
      }
    });
    return queue;
  }

  function clearPhoto() {
    request += 1;
    file = undefined;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = undefined;
    preview.removeAttribute("src");
    preview.hidden = byId("remove-photo").hidden = true;
    predictions = [];
    status.textContent = "";
    progress.hidden = byId("photo-error").hidden = true;
    byId("manual").hidden = false;
    checks.open = false;
    confirm(null);
    renderPhoto();
    resetChecks();
  }

  for (const input of [camera, library]) {
    input.addEventListener("change", () => {
      const selected = input.files[0];
      input.value = "";
      if (!selected) return;
      clearPhoto();
      file = selected;
      photoURL = URL.createObjectURL(file);
      preview.src = photoURL;
      preview.hidden = byId("remove-photo").hidden = false;
      return analyse();
    });
  }
  byId("retry-photo").addEventListener("click", () => {
    if (file) {
      byId("remove-photo").focus();
      return analyse();
    }
  });
  byId("remove-photo").addEventListener("click", () => { clearPhoto(); camera.focus(); });
  window.addEventListener("pagehide", event => {
    if (!event.persisted && photoURL) URL.revokeObjectURL(photoURL);
  });

  const record = () => buildRecord({
    datasetVersion: manifest.dataset_version, createdAt: new Date().toISOString(),
    answers, result: cueResult, predictions, confirmedMaterial: confirmed, province: province.value,
  });
  const copyBox = byId("copy-text");
  const copyLabel = byId("copy-label");
  const exportStatus = byId("export-status");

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

  renderChecks();
  byId("tool").hidden = false;
  byId("app-loading").hidden = true;
  updateModelNotice();
}

loadDataset().then(start).catch(() => {
  byId("app-loading").textContent = "Material data could not load. Reopen this page while connected and try again.";
});
