import { loadAll, sha256Hex, h, showError, sourceLabel, rawUrl } from "./data.js";

const $ = (id) => document.getElementById(id);
const VERIFY = { "transcribed-unreviewed": "Transcribed, not legally reviewed", "source-checked": "Source checked", "expert-reviewed": "Expert reviewed", superseded: "Superseded" };

async function main() {
  let ds;
  try { ds = await loadAll(); } catch (err) { showError($("records-body"), err); return; }
  $("dataset-info").replaceChildren(
    h("p", {}, `Dataset version ${ds.manifest.dataset_version}. ${ds.records.length} records. `),
    h("p", {}, "Dataset fingerprint (SHA-256 of every record's id and text hash): ", h("span", { class: "hash" }, ds.digest)));
  const rows = await Promise.all(ds.records.map(async (r) => {
    const computed = await sha256Hex(r.verbatim_text);
    const ok = computed === r.text_sha256;
    return h("tr", {},
      h("td", {}, h("strong", {}, sourceLabel(r)), h("br"), h("code", {}, r.id)),
      h("td", {}, r.kind.replace(/_/g, " ")),
      h("td", {}, h("span", { class: "badge b-warn" }, VERIFY[r.verification.status] || r.verification.status)),
      h("td", {}, h("span", { class: "hash" }, r.text_sha256), h("br"),
        ok ? h("span", { class: "ok" }, "\u2713 recomputed in your browser: matches") : h("span", { class: "bad" }, "\u2717 MISMATCH: do not use this record")),
      h("td", {}, h("a", { href: r.source.url, rel: "noopener" }, "Gazette PDF"), h("br"), h("a", { href: rawUrl(r), rel: "noopener" }, "JSON on GitHub"), h("br"),
        r.source.retrieved_on ? h("span", { class: "meta" }, "retrieved " + r.source.retrieved_on) : null));
  }));
  const details = ds.records.map((r) => h("details", {},
    h("summary", {}, `${sourceLabel(r)}: verbatim text`),
    h("blockquote", { class: "verbatim" }, r.verbatim_text),
    h("p", { class: "plain" }, h("strong", {}, "Plain-language reading (not authoritative): "), r.plain_language),
    h("p", { class: "meta" }, r.source.retrieval_note)));
  $("records-body").replaceChildren(
    h("div", { class: "table-scroll" }, h("table", {},
      h("caption", { class: "sr" }, "Rule records"),
      h("thead", {}, h("tr", {}, ["Rule", "Kind", "Review status", "Text hash (SHA-256)", "Sources"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, rows))),
    h("h2", {}, "Verbatim texts"), ...details);
}
main();
