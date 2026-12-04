// Estonian month names in genitive case (for "on 11th of October")
const estonianMonthsGenitive = [
  "jaanuaril",
  "veebruaril",
  "märtsil",
  "aprillil",
  "mail",
  "juunil",
  "juulil",
  "augustil",
  "septembril",
  "oktoobril",
  "novembril",
  "detsembril"
];

export function formatEstonianDate(date: Date): string {
  const day = date.getDate();
  const month = estonianMonthsGenitive[date.getMonth()];
  const year = date.getFullYear();
  
  return `${day}. ${month} ${year}`;
}
