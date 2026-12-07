/* Open Waste Rules static demo. No build step. Serve from the repository root. */
(function () {
  "use strict";
  const ROOT = new URL("../", window.location.href);
  const RECORD_IDS = [
    "ZA-GNR634-r4-1", "ZA-GNR634-r4-2", "ZA-GNR634-r4-3", "ZA-GNR634-r4-4", "ZA-GNR634-r4-5",
    "ZA-GNR635-s3-1", "ZA-GNR715-r4", "ZA-GNR715-r5", "ZA-GNR715-r6-1", "ZA-GNR715-r7"
  ];
  const SERVING_HINT = "Serve this from the repository root, for example: python3 -m http.server 8000, then open /site/.";
  const state = { records: [], selectedId: null };
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function inlineMd(s) {
    let out = esc(s);
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, href) {
      const safe = /^(https?:\/\/[^\s"]+|#[\w-]*|[A-Za-z0-9_./-]+)$/.test(href) ? href : "#";
      return '<a href="' + safe + '">' + label + "</a>";
    });
    return out;
  }
  function renderMarkdown(src) {
    const lines = src.replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let i = 0, para = [];
    const flush = () => { if (para.length) { html.push("<p>" + inlineMd(para.join(" ").trim()) + "</p>"); para = []; } };
    while (i < lines.length) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        flush(); const fence = []; i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { fence.push(lines[i]); i++; }
        html.push("<pre><code>" + esc(fence.join("\n")) + "</code></pre>"); i++; continue;
      }
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*-/.test(lines[i + 1])) {
        flush(); const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
        const parse = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        let t = "<table><thead><tr>" + parse(rows[0]).map((c) => "<th>" + inlineMd(c) + "</th>").join("") + "</tr></thead><tbody>";
        rows.slice(2).map(parse).forEach((r) => { t += "<tr>" + r.map((c) => "<td>" + inlineMd(c) + "</td>").join("") + "</tr>"; });
        html.push(t + "</tbody></table>"); continue;
      }
      if (/^>\s?/.test(line)) {
        flush(); const q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, "")); i++; }
        html.push("<blockquote>" + inlineMd(q.join(" ")) + "</blockquote>"); continue;
      }
      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) { flush(); html.push("<h" + h[1].length + ">" + inlineMd(h[2]) + "</h" + h[1].length + ">"); i++; continue; }
      if (/^\s*[-*]\s+/.test(line)) {
        flush(); html.push("<ul>");
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { html.push("<li>" + inlineMd(lines[i].replace(/^\s*[-*]\s+/, "")) + "</li>"); i++; }
        html.push("</ul>"); continue;
      }
      if (/^\s*$/.test(line)) { flush(); i++; continue; }
      para.push(line.trim()); i++;
    }
    flush();
    return html.join("\n");
  }
  function showError(msg) { const el = $("load-error"); el.hidden = false; el.textContent = msg; }
  function setView(view, recordId) {
    state.selectedId = recordId || null;
    ["readme", "records", "trace"].forEach((n) => {
      const on = n === view;
      $("panel-" + n).hidden = !on;
      $("panel-" + n).classList.toggle("is-visible", on);
      $("tab-" + n).classList.toggle("is-active", on);
    });
    if (view === "records") renderRecords();
    const hash = recordId ? "#records/" + encodeURIComponent(recordId) : "#" + view;
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }
  function parseHash() {
    const raw = (location.hash || "#readme").replace(/^#/, "");
    if (raw.startsWith("records/")) return { view: "records", id: decodeURIComponent(raw.slice(8)) };
    if (raw === "records" || raw === "trace" || raw === "readme") return { view: raw, id: null };
    return { view: "readme", id: null };
  }
  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const recLink = (id) => "<a href='#records/" + encodeURIComponent(id) + "' data-record-id='" + esc(id) + "'>" + esc(id) + "</a>";

  function renderRecordList() {
    const unrev = state.records.filter((r) => r.verification && r.verification.status === "transcribed-unreviewed").length;
    $("record-count").textContent = String(state.records.length);
    let h = "<table class='record-table'><thead><tr><th>ID</th><th>Instrument</th><th>Pinpoint</th><th>Kind</th><th>Status</th></tr></thead><tbody>";
    state.records.forEach((r) => {
      const inst = (r.instrument && (r.instrument.short_name || r.instrument.title)) || "";
      h += "<tr><td>" + recLink(r.id) + "</td><td>" + esc(inst) + "</td><td>" + esc(r.pinpoint || "") + "</td><td class='kind'>" + esc(r.kind || "") +
        "</td><td><span class='status-pill'>" + esc((r.verification && r.verification.status) || "unknown") + "</span></td></tr>";
    });
    h += "</tbody></table><p class='lede' id='record-status-summary'>" + unrev + " of " + state.records.length + " records have status transcribed-unreviewed.</p>";
    $("record-list").innerHTML = h;
  }
  async function renderRecordDetail(r) {
    const el = $("record-detail");
    el.hidden = false; $("record-list-wrap").hidden = true;
    const inst = r.instrument || {};
    let hashNote;
    try {
      const ok = (await sha256Hex(r.verbatim_text || "")) === r.text_sha256;
      hashNote = ok ? "<p class='hash ok' id='hash-check'>SHA-256 matches the verbatim text.</p>" : "<p class='hash bad' id='hash-check'>SHA-256 does not match the verbatim text.</p>";
    } catch (e) { hashNote = "<p class='hash'>Could not check the text hash in this browser.</p>"; }
    const related = (r.related || []).map(recLink).join(", ");
    el.innerHTML =
      "<a class='back' href='#records' id='back-to-list'>← All records</a><h2 id='record-title'>" + esc(r.id) + "</h2>" +
      "<span class='status-pill'>" + esc((r.verification && r.verification.status) || "unknown") + "</span>" +
      "<dl class='meta-grid'><div><dt>Instrument</dt><dd>" + esc(inst.title || inst.short_name || "") + "</dd></div>" +
      "<div><dt>Pinpoint</dt><dd>" + esc(r.pinpoint || "") + "</dd></div><div><dt>Kind</dt><dd>" + esc(r.kind || "") + "</dd></div>" +
      "<div><dt>Jurisdiction</dt><dd>" + esc(r.jurisdiction || "") + "</dd></div></dl>" +
      "<p class='label'>Verbatim legal text</p><div class='verbatim' id='verbatim-text'>" + esc(r.verbatim_text || "") + "</div>" +
      "<p class='hash'>text_sha256: " + esc(r.text_sha256 || "") + "</p>" + hashNote +
      "<p class='label'>Plain-language reading (not authoritative)</p><div class='plain'>" + esc(r.plain_language || "") + "</div>" +
      "<p class='label'>Applies when</p><pre class='pred'>" + esc(JSON.stringify(r.applies_when || {}, null, 2)) + "</pre>" +
      "<p class='label'>Outcome</p><pre class='pred'>" + esc(JSON.stringify(r.outcome || {}, null, 2)) + "</pre>" +
      (related ? "<p class='label'>Related records</p><p>" + related + "</p>" : "") +
      "<p class='label'>Source</p><p>" + (r.source && /^https?:\/\//.test(r.source.url || "") ? "<a href=\"" + esc(r.source.url) + "\" rel=\"noopener noreferrer\">" + esc(r.source.url) + "</a>" : "No URL") + "</p>" +
      (r.source && r.source.retrieval_note ? "<p class='lede'>" + esc(r.source.retrieval_note) + "</p>" : "") +
      (r.notes ? "<p class='label'>Notes</p><p>" + esc(r.notes) + "</p>" : "");
  }
  function renderRecords() {
    renderRecordList();
    const rec = state.selectedId && state.records.find((r) => r.id === state.selectedId);
    if (rec) { renderRecordDetail(rec); return; }
    $("record-detail").hidden = true; $("record-detail").innerHTML = ""; $("record-list-wrap").hidden = false;
  }
  function renderTrace(t) {
    const steps = (t.steps || []).map((s) => {
      const rules = (s.rule_ids || []).map(recLink).join(", ");
      return "<div class='step'><h3>Step " + esc(s.step) + ": " + esc(s.question || "") + "</h3><p><strong>Result:</strong> " + esc(s.result || "") + "</p>" +
        "<p><strong>Rules:</strong> " + (rules || "none") + "</p>" +
        (s.verbatim_citation ? "<div class='verbatim'>" + esc(s.verbatim_citation) + "</div>" : "") +
        (s.tool_decision_basis ? "<p class='lede'>" + esc(s.tool_decision_basis) + "</p>" : "") + "</div>";
    }).join("");
    const open = (t.open_items || []).map((x) => "<li>" + esc(x) + "</li>").join("");
    const answers = "<ul class='answers'>" + Object.entries(t.operator_answers || {}).map(([k, v]) => "<li><code>" + esc(k) + "</code> = " + esc(JSON.stringify(v)) + "</li>").join("") + "</ul>";
    $("trace").innerHTML = "<div class='trace'><h2>Example decision trace</h2><p class='trace-notice' id='trace-notice'>" + esc(t._notice || "Synthetic example.") + "</p>" +
      "<p class='lede'>Version " + esc(t.trace_version || "") + " · dataset " + esc(t.dataset_version || "") + "</p>" +
      "<p class='label'>Operator answers (synthetic)</p>" + answers + "<p class='label'>Steps</p>" + steps +
      (open ? "<p class='label'>Open items</p><ul>" + open + "</ul>" : "") + "<p class='lede'>" + esc(t.disclaimer || "") + "</p></div>";
  }
  async function loadJson(rel) {
    const url = new URL(rel, ROOT);
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to load " + url.pathname + " (" + res.status + ")");
    return res.json();
  }
  async function init() {
    document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", (e) => { e.preventDefault(); setView(tab.id.replace("tab-", ""), null); }));
    document.body.addEventListener("click", (e) => {
      const l = e.target.closest("a[data-record-id]");
      if (l) { e.preventDefault(); setView("records", l.getAttribute("data-record-id")); }
    });
    window.addEventListener("hashchange", () => { const p = parseHash(); setView(p.view, p.id); });
    try {
      const rr = await fetch(new URL("README.md", ROOT));
      if (!rr.ok) throw new Error("Failed to load README.md (" + rr.status + ")");
      $("readme").innerHTML = renderMarkdown(await rr.text());
      state.records = await Promise.all(RECORD_IDS.map((id) => loadJson("data/za/" + id + ".json")));
      renderRecordList();
      renderTrace(await loadJson("examples/decision-trace.example.json"));
      const p = parseHash(); setView(p.view, p.id);
    } catch (err) {
      console.error(err);
      showError((err && err.message ? err.message : "Could not load demo data.") + " " + SERVING_HINT);
    }
  }
  init();
})();
