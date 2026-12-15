/** 12.5 → "12,5"; 10 → "10" (coma decimal, es-CO). */
export function formatKg(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace('.', ',');
}

/** Redondea al múltiplo más cercano del incremento (evita 7.499999). */
export function roundToIncrement(value: number, increment: number): number {
  if (increment <= 0) return value;
  return fix(Math.round(value / increment) * increment);
}

/** Múltiplo del incremento más alto que no pasa de `value`. */
export function floorToIncrement(value: number, increment: number): number {
  if (increment <= 0) return value;
  return fix(Math.floor(fix(value / increment)) * increment);
}

function fix(n: number): number {
  return Math.round(n * 1000) / 1000;
}
