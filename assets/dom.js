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

export function buyerCard(buyer, materials) {
  const card = element("article", undefined, "buyer");
  card.append(
    element("h3", buyer.name),
    element("p", "SAMPLE / FICTIONAL", "badge sample"),
    element("p", buyer.area),
  );
  if (materials) card.append(element("p", "Accepts " + buyer.materials_accepted.map(id => materials.get(id).name).join(", ")));
  card.append(list(buyer.prep_notes), element("p", buyer.contact), element("p", buyer.price_info));
  return card;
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
