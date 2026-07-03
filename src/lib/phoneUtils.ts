// Phone utility functions

/**
 * Format phone number for display
 * @param phone Raw phone string
 * @returns Formatted phone string (XX) XXXXX-XXXX
 */
export function formatPhone(phone: string): string {
  let digits = (phone || "").replace(/\D/g, "");

  // Strip Brazilian country code (55) for display when length suggests BR number with DDI.
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }

  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  // Fallback for other lengths
  if (digits.length <= 7) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Normalize phone number (digits only)
 * @param phone Raw phone string
 * @returns Normalized phone string (digits only)
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Validate phone number
 * @param phone Phone string to validate
 * @returns True if phone has valid Brazilian format (10-11 digits)
 */
export function isValidPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 10 && digits.length <= 11;
}

/**
 * Standardize Brazilian phone to format 5583999999999 (12 or 13 digits with country code).
 * Accepts inputs with or without country code, with/without formatting.
 * Returns null if invalid.
 *
 * Rules:
 * - Strip all non-digits.
 * - Drop a leading "0" (national trunk prefix), if present.
 * - If starts with "55" and length is 12 or 13, keep as is.
 * - If length is 10 (DDD + 8-digit landline) or 11 (DDD + 9-digit mobile), prepend "55".
 * - DDD must be between 11 and 99.
 * - Mobile (11 digits without 55) must start the subscriber part with "9".
 */
export function standardizeBrazilianPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = String(phone).replace(/\D/g, "");
  if (!d) return null;

  // Drop leading zeros
  d = d.replace(/^0+/, "");

  // Already with country code
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    const ddd = parseInt(d.slice(2, 4), 10);
    if (ddd < 11 || ddd > 99) return null;
    // 13 digits → mobile: subscriber must start with 9
    if (d.length === 13 && d[4] !== "9") return null;
    return d;
  }

  // Without country code: 10 (landline) or 11 (mobile) digits
  if (d.length === 10 || d.length === 11) {
    const ddd = parseInt(d.slice(0, 2), 10);
    if (ddd < 11 || ddd > 99) return null;
    if (d.length === 11 && d[2] !== "9") return null;
    return "55" + d;
  }

  return null;
}
