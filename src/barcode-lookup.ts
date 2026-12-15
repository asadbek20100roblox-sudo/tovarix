function gtin12(code: string): string | null {
  const candidate = code.length === 13 && code.startsWith('0') ? code.slice(1) : code;
  if (!/^\d{12}$/.test(candidate)) return null;
  const digits = [...candidate].map(Number);
  const weighted = digits.slice(0, 11).reduce((sum, digit, index) => sum + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (weighted + digits[11]) % 10 === 0 ? candidate : null;
}

export function matchBarcode<T extends { barcode: string }>(products: T[], input: string) {
  const code = input.trim();
  if (!code) return { product: undefined, ambiguous: false };
  const alias = gtin12(code);
  const matches = products.filter(product => product.barcode === code || (alias !== null && gtin12(product.barcode) === alias));
  return { product: matches.length === 1 ? matches[0] : undefined, ambiguous: matches.length > 1 };
}
