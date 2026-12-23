/* The standard PDF fonts only hold the WinAnsi characters; anything else would make pdf-lib throw. */
const EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ•–—˜™š›œžŸ')
const SAFE = {
  '≥': '>=', '≤': '<=', '≠': '!=', '≈': 'approx. ', '→': '->', '←': '<-', '↑': 'up', '↓': 'down',
  '−': '-', '‐': '-', '‑': '-', '‒': '-', '―': '-', '⁄': '/',
  '“': '"', '”': '"', '‘': "'", '’': "'", '′': "'", '″': '"',
  '●': '*', '○': 'o', '■': '*', '□': '[ ]', '✓': 'yes', '✔': 'yes', '✗': 'no', '✘': 'no'
}
'₀₁₂₃₄₅₆₇₈₉'.split('').forEach((c, i) => { SAFE[c] = String(i) })

const inFont = (ch) => {
  const code = ch.codePointAt(0)
  return (code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff && code !== 0xad) || EXTRA.has(ch)
}

export function clean(value) {
  let out = ''
  for (const ch of String(value ?? '')) {
    if (SAFE[ch] !== undefined) out += SAFE[ch]
    else if (ch === '\n') out += ch
    else if (/\s/.test(ch)) out += ' '
    else if (inFont(ch)) out += ch
    else if (/[\p{Cc}\p{Cf}\p{M}]/u.test(ch)) continue
    else {
      const plain = ch.normalize('NFKD').replace(/\p{M}/gu, '')
      out += plain !== ch && [...plain].every((c) => SAFE[c] !== undefined || inFont(c)) ? clean(plain) : '?'
    }
  }
  return out
}

/** Breaks text into lines that fit the width; words longer than a line are broken. */
export function wrap(value, font, size, width) {
  const measure = (s) => font.widthOfTextAtSize(s, size)
  const lines = []
  for (const paragraph of clean(value).split('\n')) {
    let line = ''
    for (let word of paragraph.split(' ').filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (measure(next) <= width) { line = next; continue }
      if (line) lines.push(line)
      while (measure(word) > width && word.length > 1) {
        let cut = word.length - 1
        while (cut > 1 && measure(word.slice(0, cut)) > width) cut--
        lines.push(word.slice(0, cut))
        word = word.slice(cut)
      }
      line = word
    }
    lines.push(line)
  }
  return lines
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const formatDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
export const number = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 10 })
