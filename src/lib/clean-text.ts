/** Characters that draw nothing or flip the text around them, used to fake a blank name or copy somebody else's. */
const HIDDEN =
  /[\p{Cc}\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]/gu
/** Joins emoji together. Anywhere else it is one more invisible character. */
const STRAY_JOINER =
  /(?<![\p{Extended_Pictographic}\uFE0F\p{Emoji_Modifier}])\u200D|\u200D(?!\p{Extended_Pictographic})/gu
/** One line of plain text, as a person would read it. Joined emoji keep working. */
export const cleanLine = (raw: unknown) =>
  String(raw ?? '')
    .normalize('NFC')
    .replace(/[\t\r\n]/g, ' ')
    .replace(HIDDEN, '')
    .replace(STRAY_JOINER, '')
    .replace(/\s+/g, ' ')
    .trim()
export const readable = (s: string) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(s)
