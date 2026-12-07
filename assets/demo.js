import { loadAll, h, showError, sourceLabel, rawUrl } from "./data.js";
import { evaluate, buildTrace, STATUS } from "../engine/engine.mjs";

const $ = (id) => document.getElementById(id);
const state = { ds: null, answers: {}, scenario: null };

const STATUS_UI = {
  [STATUS.MET]: { cls: "met", badge: "b-met", label: "\u2713 Conditions met" },
  [STATUS.NOT_MET]: { cls: "no", badge: "b-no", label: "\u2717 Conditions not met" },
  [STATUS.ABSTAIN]: { cls: "ab", badge: "b-ab", label: "? Cannot decide" },
};
const prettyAction = (s) => String(s).replace(/_/g, " ");
const VERIFY = { "transcribed-unreviewed": "Transcribed, not legally reviewed", "source-checked": "Source checked", "expert-reviewed": "Expert reviewed", superseded: "Superseded" };

function effectText(o) {
  if (o.effect) return o.effect;
  const parts = [prettyAction(o.action || o.type)];
  if (o.deadline) parts.push(`within ${o.deadline.amount} ${o.deadline.unit} from ${o.deadline.from}`);
  if (o.decision_maker) parts.push(`decision maker: ${o.decision_maker}`);
  return parts.join(", ");
}
const fmt = (v) => (v === null || v === undefined ? "not answered" : v === true ? "Yes" : v === false ? "No" : String(v));
const promptOf = (f) => state.ds.facts.facts[f]?.prompt || f;

function buildForm() {
  const { facts } = state.ds;
  const form = $("answers-form");
  const groups = facts.groups.map((g) => {
    const names = Object.keys(facts.facts).filter((n) => facts.facts[n].group === g.id);
    return h("fieldset", { class: "group" }, h("legend", {}, g.title), names.map((n) => {
      const f = facts.facts[n];
      const hintId = "hint-" + n.replace(/\./g, "-");
      return h("fieldset", { class: "q", "aria-describedby": f.hint ? hintId : false },
        h("legend", {}, f.prompt), f.hint ? h("p", { class: "hint", id: hintId }, f.hint) : null,
        h("div", { class: "opts" }, [["true", "Yes"], ["false", "No"], ["unknown", "Not sure"]].map(([v, label]) =>
          h("label", {}, h("input", { type: "radio", name: n, value: v, checked: v === "unknown" }), label))));
    }));
  });
  form.replaceChildren(...groups);
  form.addEventListener("change", () => {
    if (state.scenario) history.replaceState(null, "", location.pathname);
    state.scenario = null;
    syncScenarioButtons();
    readForm();
    render();
  });
}

function readForm() {
  const a = {};
  for (const el of document.querySelectorAll("#answers-form input[type=radio]:checked")) {
    if (el.value !== "unknown") a[el.name] = el.value === "true";
  }
  state.answers = a;
}
function writeForm(answers) {
  for (const el of document.querySelectorAll("#answers-form input[type=radio]")) {
    const v = Object.prototype.hasOwnProperty.call(answers, el.name) ? String(answers[el.name]) : "unknown";
    el.checked = el.value === v;
  }
  readForm();
}
function syncScenarioButtons() {
  for (const b of document.querySelectorAll(".scen button")) b.setAttribute("aria-pressed", String(b.dataset.id === state.scenario?.id));
}
function loadScenario(scenario) {
  state.scenario = scenario;
  writeForm(scenario.facts);
  syncScenarioButtons();
  render();
}
function buildScenarios() {
  const box = $("scenarios");
  box.replaceChildren(...state.ds.scenarios.map((s) => {
    const b = h("button", { type: "button", "data-id": s.id, "aria-pressed": "false" }, h("strong", {}, s.title), h("span", {}, s.blurb));
    b.addEventListener("click", () => {
      loadScenario(s);
      history.replaceState(null, "", "#scenario=" + s.id);
    });
    return b;
  }));
  $("reset").addEventListener("click", () => { state.scenario = null; writeForm({}); syncScenarioButtons(); render(); history.replaceState(null, "", location.pathname); });
}

function ruleCard(r, rec) {
  const ui = STATUS_UI[r.status];
  const tests = h("div", { class: "table-scroll" }, h("table", {},
    h("caption", { class: "sr" }, "Conditions tested"),
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Condition"), h("th", { scope: "col" }, "Rule needs"), h("th", { scope: "col" }, "Your answer"))),
    h("tbody", {}, r.tests.map((t) => h("tr", {}, h("td", {}, promptOf(t.fact)), h("td", {}, `${t.op === "==" ? "" : t.op + " "}${fmt(t.expected)}`), h("td", {}, fmt(t.actual)))))));
  return h("article", { class: `rule ${ui.cls}` },
    h("header", {}, h("h3", {}, sourceLabel(rec)), h("span", { class: `badge ${ui.badge}` }, ui.label)),
    h("p", { class: "meta" }, h("code", {}, r.id), ` \u00b7 ${r.kind.replace(/_/g, " ")} \u00b7 `, VERIFY[r.verification_status] || r.verification_status),
    r.status === STATUS.MET ? h("p", { class: "effect" }, h("strong", {}, "What the rule records: "), effectText(r.outcome)) : null,
    r.status === STATUS.ABSTAIN ? h("div", { class: "need" }, "The tool will not guess. It needs an answer to:", h("ul", {}, r.missing_facts.map((f) => h("li", {}, promptOf(f))))) : null,
    h("details", {}, h("summary", {}, "Show the working and the exact legal text"),
      tests,
      h("p", { class: "meta" }, "Verbatim text from the Gazette (this is the authoritative text):"),
      h("blockquote", { class: "verbatim" }, r.verbatim_text),
      h("p", { class: "plain" }, h("strong", {}, "Plain-language reading (not authoritative): "), r.plain_language),
      h("p", { class: "meta" }, "SHA-256 of the text: ", h("span", { class: "hash" }, r.text_sha256)),
      h("p", { class: "meta" }, h("a", { href: r.source_url, rel: "noopener" }, "Official Gazette PDF (gov.za)"), " \u00b7 ", h("a", { href: rawUrl(rec), rel: "noopener" }, "Record on GitHub"))));
}

function render() {
  const { ds } = state;
  const ev = evaluate(ds.records, state.answers);
  const byId = Object.fromEntries(ds.records.map((r) => [r.id, r]));
  const answered = Object.keys(state.answers).length;
  $("summary").replaceChildren(
    ...(state.scenario ? [h("p", { class: "print-context" }, `Loaded synthetic scenario: ${state.scenario.title}`)] : []),
    h("p", {}, h("strong", {}, answered ? `${answered} answer${answered === 1 ? "" : "s"} given. ` : "No answers yet, so every rule abstains. "), "Each rule is checked only against what you have answered."),
    h("div", { class: "counts" },
      h("span", { class: "badge b-met" }, `${ev.summary.met} conditions met`),
      h("span", { class: "badge b-no" }, `${ev.summary.not_met} not met`),
      h("span", { class: "badge b-ab" }, `${ev.summary.cannot_decide} cannot decide`)));
  const sections = [
    [STATUS.MET, "Conditions met on these answers"],
    [STATUS.ABSTAIN, "Cannot decide: more answers needed"],
    [STATUS.NOT_MET, "Conditions not met on these answers"],
  ];
  $("results").replaceChildren(...sections.flatMap(([s, title]) => {
    const items = ev.results.filter((r) => r.status === s);
    return items.length ? [h("h2", {}, `${title} (${items.length})`), ...items.map((r) => ruleCard(r, byId[r.id]))] : [];
  }));
  const trace = buildTrace(ds.records, state.answers, { createdAt: new Date().toISOString(), datasetVersion: ds.manifest.dataset_version, datasetDigest: ds.digest, notDecided: ds.facts.not_decided_by_this_tool,
    notice: state.scenario ? `Exported from the early-prototype browser demo using SYNTHETIC scenario '${state.scenario.id}'. Not advice.` : "Exported from the early-prototype browser demo. Answers are whatever the user chose. Not advice." });
  const json = JSON.stringify(trace, null, 2);
  $("trace-json").textContent = json;
  state.traceJson = json;
  $("copy-status").textContent = "";
}

function wireResultActions() {
  $("download").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([state.traceJson], { type: "application/json" }));
    const a = h("a", { href: url, download: "open-waste-rules-decision-trace.json" });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("copy").addEventListener("click", async () => {
    const json = state.traceJson;
    $("copy-status").textContent = "";
    try {
      await navigator.clipboard.writeText(json);
      if (state.traceJson === json) $("copy-status").textContent = "Decision trace copied.";
    } catch {
      if (state.traceJson !== json) return;
      $("trace-details").open = true;
      $("copy-status").textContent = "Clipboard unavailable. Copy the JSON below or use Download decision trace.";
    }
  });

  let expandedForPrint = [];
  window.addEventListener("beforeprint", () => {
    expandedForPrint = [...$("results").querySelectorAll("details:not([open])")];
    for (const details of expandedForPrint) details.open = true;
  });
  window.addEventListener("afterprint", () => {
    for (const details of expandedForPrint) details.open = false;
    expandedForPrint = [];
  });
  $("print").addEventListener("click", () => window.print());
  for (const id of ["download", "copy", "print"]) $(id).disabled = false;
}

async function main() {
  try {
    state.ds = await loadAll();
  } catch (err) { showError($("results"), err); return; }
  $("scope-list").replaceChildren(...state.ds.facts.not_decided_by_this_tool.map((n) => h("li", {}, h("strong", {}, n.topic + ". "), n.reason)));
  $("dataset-info").textContent = `Dataset ${state.ds.manifest.dataset_version}, ${state.ds.records.length} records, fingerprint ${state.ds.digest.slice(0, 16)}\u2026`;
  buildForm(); buildScenarios();
  const m = /scenario=([\w-]+)/.exec(location.hash);
  const s = m && state.ds.scenarios.find((x) => x.id === m[1]);
  if (s) loadScenario(s);
  else render();
  wireResultActions();
}
main();
