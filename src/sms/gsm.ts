/**
 * GSM 03.38 default alphabet plus the extension table. Characters outside this
 * set require the `"unicode"` SMS type.
 */
const GSM_ALPHABET =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ ÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?" +
  '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà' +
  '^{}\\[~]|€\f';

const GSM_CHARACTERS = new Set([...GSM_ALPHABET]);

/** SMS encodings supported by the API. */
export const SMS_TYPES = ['plain', 'unicode'] as const;

/** SMS encoding: `"plain"` (GSM 03.38) or `"unicode"` (UCS-2). */
export type SmsType = (typeof SMS_TYPES)[number];

/**
 * Detect whether a message needs the `"unicode"` type by checking for
 * characters outside the GSM 03.38 alphabet.
 *
 * ```ts
 * detectSmsType('Hello world');  // 'plain'
 * detectSmsType('Привет 😀');    // 'unicode'
 * ```
 */
export function detectSmsType(message: string): SmsType {
  // Spreading iterates by code point, so astral characters (emoji) stay intact.
  for (const character of message) {
    if (!GSM_CHARACTERS.has(character)) {
      return 'unicode';
    }
  }

  return 'plain';
}
