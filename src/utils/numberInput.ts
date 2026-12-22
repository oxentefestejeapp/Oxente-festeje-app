/**
 * Sanitizes a user-typed money string so that comma (',') works identically to dot ('.').
 * - Typing "42,50" -> "42,50" (parses as 42.5)
 * - Typing "42.50" -> "42.50" (parses as 42.5)
 * - Pasting "1.250,50" -> "1250,50" (parses as 1250.5)
 * - Prevents duplicate decimal separators
 */
export function sanitizeMoneyInput(raw: string): string {
  const cleaned = (raw || '').replace(/[^0-9.,]/g, '');
  if (!cleaned) return '';

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      const withoutThousands = cleaned.replace(/\./g, '');
      const idx = withoutThousands.indexOf(',');
      return withoutThousands.slice(0, idx + 1) + withoutThousands.slice(idx + 1).replace(/,/g, '');
    } else {
      const withoutThousands = cleaned.replace(/,/g, '');
      const idx = withoutThousands.indexOf('.');
      return withoutThousands.slice(0, idx + 1) + withoutThousands.slice(idx + 1).replace(/\./g, '');
    }
  }

  const sepIndex = cleaned.search(/[.,]/);
  if (sepIndex === -1) return cleaned;
  return cleaned.slice(0, sepIndex + 1) + cleaned.slice(sepIndex + 1).replace(/[.,]/g, '');
}

/**
 * Parses a money string that may use either ',' or '.' as decimal separator.
 */
export function parseMoneyInput(val: string): number {
  if (!val || !val.trim()) return 0;
  const sanitized = sanitizeMoneyInput(val);
  const parsed = parseFloat(sanitized.replace(',', '.'));
  return isNaN(parsed) ? 0 : parsed;
}
