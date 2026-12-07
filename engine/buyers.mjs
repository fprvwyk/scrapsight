export const PROVINCES = [
  "Eastern Cape", "Free State", "Gauteng", "KwaZulu-Natal", "Limpopo",
  "Mpumalanga", "North West", "Northern Cape", "Western Cape",
];

export function telHref(phone) {
  const number = phone.trim();
  let digits = number.replace(/\D/g, "");
  if (!digits) return "";
  if (number.startsWith("+")) {
    if (digits.startsWith("270")) digits = "27" + digits.slice(3);
    return "tel:+" + digits;
  }
  return digits.startsWith("0") ? "tel:+27" + digits.slice(1) : "tel:" + digits;
}

export function mailHref(email) {
  return email.trim() ? "mailto:" + encodeURIComponent(email.trim()).replace("%40", "@") : "";
}

const collator = new Intl.Collator("en-ZA");
const byName = (a, b) => collator.compare(a.name, b.name);

export function buyersFor(entries, materialId, province) {
  const matches = entries.filter(buyer => !materialId || buyer.materials.includes(materialId));
  return {
    inProvince: matches.filter(buyer => buyer.province === province).sort(byName),
    other: matches.filter(buyer => buyer.province !== province)
      .sort((a, b) => collator.compare(a.province, b.province) || byName(a, b)),
  };
}
