import {loadDataset} from "./data.js";
import {addOption, downloadJSON, element, list, setupProvincePicker, showBuyers} from "./dom.js";

function cueTable(material, vocabulary) {
  const table = element("table");
  const header = table.createTHead().insertRow();
  for (const label of ["Check", "Expected answers", "Points", "Mismatch"]) {
    const cell = element("th", label);
    cell.scope = "col";
    header.append(cell);
  }
  const body = table.createTBody();
  for (const cue of vocabulary) {
    const profile = material.cues[cue.id];
    if (!profile) continue;
    const labels = ids => cue.values.filter(value => ids.includes(value.id)).map(value => value.label).join(", ");
    const row = body.insertRow();
    const heading = element("th", cue.question);
    heading.scope = "row";
    row.append(heading);
    row.insertCell().textContent = labels(profile.values) +
      (profile.neutral_values ? ` (unanswered: ${labels(profile.neutral_values)})` : "");
    row.insertCell().textContent = profile.weight;
    row.insertCell().textContent = profile.hard ? "Rules out" : "Subtracts points";
  }
  table.createCaption().textContent = `${material.name} checks`;
  return table;
}

function show(dataset) {
  const {manifest, cues, materials, buyers} = dataset;
  const byId = id => document.getElementById(id);
  const materialById = new Map(materials.map(material => [material.id, material]));
  for (const material of materials) {
    const section = element("details", undefined, "material-card");
    section.append(element("summary", `${material.name} · ${material.category}`),
      element("p", `Review status: ${material.review_status}`), element("p", material.notes),
      cueTable(material, cues), element("h3", "Handling notes"), list(material.handling_notes));
    if (material.subtypes) section.append(element("h3", "Subtypes"), list(material.subtypes));
    section.append(element("h3", "Common confusions"), list(material.common_confusions.map(({material_id, cue_id}) =>
      `${materialById.get(material_id).name} · ${cues.find(cue => cue.id === cue_id).question}`)));
    byId("materials").append(section);
  }
  for (const cue of cues) {
    const section = element("details", undefined, "material-card");
    section.append(element("summary", cue.question), element("p", cue.id), element("p", cue.hint),
      list(cue.values.map(({id, label, help}) => `${label} · ${id}${help ? ` · ${help}` : ""}`)));
    byId("cues").append(section);
  }
  byId("cues").prepend(element("p", "Every check can be skipped. Unreadable codes, untested checks and unsure weights add no evidence."));
  const materialFilter = byId("directory-material");
  const provinceFilter = byId("directory-province");
  byId("directory-label").textContent = buyers.label;

  function renderDirectory() {
    const local = buyers.entries.filter(buyer => !provinceFilter.value || buyer.province === provinceFilter.value);
    byId("buyer-counts").replaceChildren(...materials.map(material => {
      const count = local.filter(buyer => buyer.materials.includes(material.id)).length;
      return element("li", `${material.name} · ${count}`);
    }));
    const count = showBuyers(byId("directory"), local, materialFilter.value, provinceFilter.value);
    byId("directory-count").textContent = `${count} ${count === 1 ? "buyer" : "buyers"}`;
  }

  for (const material of materials) addOption(materialFilter, material.name, material.id);
  materialFilter.addEventListener("change", renderDirectory);
  setupProvincePicker(provinceFilter, "", renderDirectory);
  renderDirectory();
  byId("buyer-directory").hidden = false;
  byId("data-status").textContent = `Dataset version ${manifest.dataset_version}`;
  const download = byId("download-data");
  download.disabled = false;
  download.addEventListener("click", () => downloadJSON("scrapsight-data.json", dataset));
}

loadDataset().then(show).catch(() => {
  document.getElementById("data-status").textContent = "Could not load the dataset. Reopen this page while connected and try again.";
});
