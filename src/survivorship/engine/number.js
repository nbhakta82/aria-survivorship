/**
 * Reads a dose as people write it in different countries. Browsers do not agree on this: Safari turned "37,5" into 375.
 * Returns the number, null when empty, or undefined when it could mean two things or nothing.
 */
export function readDose(text) {
  const s = String(text ?? '').replace(/[\s\u00a0\u202f'\u2019]/g, '')
  if (!s) return null
  if (/^\d*\.?\d+$|^\d+\.$/.test(s)) return Number(s)
  // 1,200.5 and 1,200,000 can only be thousands
  if (/^\d{1,3}(,\d{3})+\.\d+$|^\d{1,3}(,\d{3}){2,}$/.test(s)) return Number(s.replace(/,/g, ''))
  // 37,5 and 0,125 can only be decimals; 1,200 can be both
  if (/^0,\d+$|^\d+,(\d{1,2}|\d{4,})$/.test(s)) return Number(s.replace(',', '.'))
  return undefined
}
