/** True when a PIN is too easy to guess: all the same digit, or a straight run up or down. */
export function isWeakPin(pin: string): boolean {
  if (!/^\d+$/.test(pin) || pin.length < 2) return false;
  if (/^(\d)\1+$/.test(pin)) return true;
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((d, i) => d - digits[i]);
  return steps.every((s) => s === 1) || steps.every((s) => s === -1);
}
