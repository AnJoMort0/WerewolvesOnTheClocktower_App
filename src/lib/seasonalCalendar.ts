/** Local calendar shared by artwork and character availability; neither selects the other. */
export function getAdventStart(year: number): Date {
  const christmasEve = new Date(year, 11, 24);
  christmasEve.setDate(christmasEve.getDate() - christmasEve.getDay() - 21);
  return christmasEve;
}

export function isChristmasSeason(date: Date): boolean {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (day.getMonth() === 0) return day.getDate() <= 6;
  return day >= getAdventStart(day.getFullYear());
}

/** Recurring inclusive local-calendar window, independent of artwork availability. */
export function isValentinesSeason(date: Date): boolean {
  return date.getMonth() === 1 && date.getDate() >= 7 && date.getDate() <= 21;
}
