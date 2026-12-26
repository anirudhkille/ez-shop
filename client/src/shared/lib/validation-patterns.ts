/**
 * Shared input patterns for name, phone and postal code, so the checkout and
 * address forms reject the same characters.
 */

/** Letters plus the separators that legitimately appear in names. */
export const NAME_PATTERN = /^[\p{L}\p{M}'’.\- ]+$/u;

/** Digits with the punctuation dialling formats actually use. */
export const PHONE_PATTERN = /^\+?[\d\s\-().]+$/;

/** Strip characters that cannot appear in a phone number. */
export const sanitizePhoneInput = (value: string): string =>
  value.replace(/[^\d+\-() ]/g, "");

/** Digits only, e.g. 400001. */
export const ZIP_PATTERN = /^\d+$/;

/** Strip characters that cannot appear in a ZIP code. */
export const sanitizeZipInput = (value: string): string =>
  value.replace(/\D/g, "");
