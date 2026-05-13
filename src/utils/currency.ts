export function formatEUR(amount: number): string {
  return `€${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatMXN(amount: number): string {
  return `MXN ${Math.round(amount).toLocaleString('en-US')}`;
}

export function toMXN(amountEUR: number, rate: number): number {
  return amountEUR * rate;
}
