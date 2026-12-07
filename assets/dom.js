import {buyersFor, mailHref, PROVINCES, telHref} from "../engine/buyers.mjs";

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function list(lines) {
  const ul = element("ul");
  ul.append(...lines.map(line => element("li", line)));
  return ul;
}

export function addOption(select, label, value) {
  const option = element("option", label);
  option.value = value;
  select.append(option);
}

function link(text, href, className, buyerName, external = false) {
  const anchor = element("a", text, className);
  anchor.href = href;
  anchor.setAttribute("aria-label", `${text} · ${buyerName}`);
  if (external) {
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
  }
  return anchor;
}

function buyerCard(buyer) {
  const card = element("article", undefined, "buyer");
  card.append(element("h4", buyer.name), element("p", `${buyer.town} · ${buyer.province}`),
    element("p", `Listed: ${buyer.materials_as_listed}`));
  if (buyer.note) card.append(element("p", buyer.note));
  if (buyer.phone) card.append(element("p", buyer.phone));
  const actions = element("div", undefined, "actions");
  if (buyer.phone) actions.append(link("Call", telHref(buyer.phone), "button", buyer.name));
  if (buyer.email) actions.append(link("Email", mailHref(buyer.email), "button", buyer.name));
  if (buyer.website) actions.append(link("Website", buyer.website, "button", buyer.name, true));
  if (actions.children.length) card.append(actions);
  card.append(link(`Source · checked ${buyer.checked}`, buyer.source_url, "source-link", buyer.name, true));
  return card;
}

export function showBuyers(container, entries, materialId, province) {
  const {inProvince, other} = buyersFor(entries, materialId, province);
  container.replaceChildren();
  if (province) {
    container.append(element("h3", province));
    if (!inProvince.length) container.append(element("p", "No listings for this selection in this province."));
    container.append(...inProvince.map(buyerCard));
  }
  if (other.length) {
    container.append(element("h3", province ? "Other provinces" : "All provinces"), ...other.map(buyerCard));
  }
  return inProvince.length + other.length;
}

const provinceKey = "scrapsight-province";

export function setupProvincePicker(select, fallback, onChange) {
  for (const province of PROVINCES) addOption(select, province, province);
  let saved;
  try { saved = localStorage.getItem(provinceKey); } catch { /* storage unavailable */ }
  select.value = PROVINCES.includes(saved) ? saved : fallback;
  select.addEventListener("change", () => {
    try { localStorage.setItem(provinceKey, select.value); } catch { /* storage unavailable */ }
    onChange();
  });
}

export function downloadJSON(filename, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], {type: "application/json"}));
  const anchor = element("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
