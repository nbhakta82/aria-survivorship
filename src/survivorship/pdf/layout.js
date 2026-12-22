import {
  PDFDocument, PDFName, PDFString, PDFHexString, StandardFonts, rgb,
  pushGraphicsState, popGraphicsState, rectangle, fill, setFillingRgbColor, translate, scale, drawObject
} from 'pdf-lib'
import { clean, wrap, formatDate } from './text.js'

const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))
export const COLOR = {
  purple: hex('#712d91'), dark: hex('#491367'), lilac: hex('#e3d5e9'), pale: hex('#f4eef7'),
  ink: hex('#1a1a1a'), grey: hex('#555555'), rule: hex('#b4b4b4'), shade: hex('#f2f2f2'),
  head: hex('#3f3f3f'), black: rgb(0, 0, 0), white: rgb(1, 1, 1)
}
const SIZES = { a4: [595.28, 841.89], letter: [612, 792] }
export const DISCLAIMER = 'Prototype for testing. Not for clinical use. Based on IGHG recommendations, July 2026, and ARIA guidelines; not yet reviewed by ARIA panels.'
const MARGIN = 36
const BOTTOM = 52
const PAD = 3

export class Doc {
  static async create({ pageSize, now, planId }) {
    const pdf = await PDFDocument.create()
    const doc = new Doc()
    Object.assign(doc, {
      pdf, form: pdf.getForm(), size: SIZES[pageSize] || SIZES.a4, now, planId,
      pages: [], fields: new Map(), current: null,
      font: {
        regular: await pdf.embedFont(StandardFonts.Helvetica),
        bold: await pdf.embedFont(StandardFonts.HelveticaBold),
        italic: await pdf.embedFont(StandardFonts.HelveticaOblique)
      }
    })
    const title = 'Survivorship care plan'
    pdf.setTitle(title, { showInWindowTitleBar: true })
    pdf.setAuthor('ARIA Guide survivorship prototype')
    pdf.setSubject('Childhood cancer survivorship care plan (prototype for testing)')
    pdf.setCreator('ARIA Guide survivorship prototype')
    pdf.setProducer('pdf-lib')
    pdf.setLanguage('en')
    pdf.setCreationDate(now)
    pdf.setModificationDate(now)
    return doc
  }

  /* ---------- pages ---------- */

  /** Starts a new section on a new page; `header` draws the top of every page in it and returns where content starts. */
  section({ landscape = false, header }) {
    this.current = { landscape, header, first: this.pages.length }
    this.addPage()
    return this.cursor()
  }

  addPage() {
    const { landscape, header, first } = this.current
    const [w, h] = landscape ? [this.size[1], this.size[0]] : this.size
    const page = this.pdf.addPage([w, h])
    const info = { page, width: w, height: h, left: MARGIN, right: w - MARGIN, content: w - 2 * MARGIN, bottom: BOTTOM }
    this.pages.push(info)
    info.top = header(info, this.pages.length - 1 > first)
    return info
  }

  cursor(x, w, n = this.pages.length - 1, y) {
    const doc = this
    const start = doc.pages[n]
    return {
      x: x ?? start.left, w: w ?? start.content, n, y: y ?? start.top,
      get info() { return doc.pages[this.n] },
      get page() { return doc.pages[this.n].page },
      get room() { return this.y - this.info.bottom },
      get fullRoom() { return this.info.top - this.info.bottom },
      next() {
        this.n++
        if (this.n >= doc.pages.length) doc.addPage()
        this.y = this.info.top
      },
      ensure(h) {
        if (h <= this.room || this.y >= this.info.top - 0.5) return false
        this.next()
        return true
      },
      column(cx, cw) { return doc.cursor(cx, cw, this.n, this.y) },
      /** Moves below the furthest of several columns. */
      join(...columns) {
        for (const c of columns) if (c.n > this.n || (c.n === this.n && c.y < this.y)) { this.n = c.n; this.y = c.y }
      }
    }
  }

  /* ---------- drawing ---------- */

  text(page, value, x, baseline, { size = 9, font = 'regular', color = COLOR.ink, align, width } = {}) {
    const s = clean(value)
    const f = this.font[font]
    const w = f.widthOfTextAtSize(s, size)
    const dx = align === 'center' ? (width - w) / 2 : align === 'right' ? width - w : 0
    page.drawText(s, { x: x + dx, y: baseline, size, font: f, color })
    return w
  }

  widthOf(value, size = 9, font = 'regular') { return this.font[font].widthOfTextAtSize(clean(value), size) }

  rect(page, x, yTop, w, h, { fill: color, border, borderWidth = 0.6 } = {}) {
    page.drawRectangle({ x, y: yTop - h, width: w, height: h, color, borderColor: border, borderWidth: border ? borderWidth : 0 })
  }

  round(page, x, yTop, w, h, r, { fill: color, border, borderWidth = 1 } = {}) {
    const path = `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`
    page.drawSvgPath(path, { x, y: yTop, color, borderColor: border, borderWidth: border ? borderWidth : 0 })
  }

  line(page, x1, y1, x2, y2, color = COLOR.rule, thickness = 0.6) {
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, color, thickness })
  }

  circle(page, x, y, r, filled = true, color = COLOR.ink) {
    page.drawCircle({ x, y, size: r, color: filled ? color : COLOR.white, borderColor: color, borderWidth: 0.7 })
  }

  link(page, x, yTop, w, h, url) {
    const context = this.pdf.context
    const ref = context.register(context.obj({
      Type: 'Annot', Subtype: 'Link', Rect: [x, yTop - h, x + w, yTop], Border: [0, 0, 0],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of(url.replace(/[\\()]/g, '\\$&')) }
    }))
    page.node.addAnnot(ref)
  }

  /** A QR code is stored once and placed wherever it is needed. */
  qr(page, code, x, yTop, size) {
    const n = code.getModuleCount()
    if (!this.qrRef) {
      const ops = [pushGraphicsState(), setFillingRgbColor(0, 0, 0)]
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code.isDark(r, c)) ops.push(rectangle(c, n - r - 1, 1.02, 1.02))
      ops.push(fill(), popGraphicsState())
      const stream = this.pdf.context.formXObject(ops, { BBox: this.pdf.context.obj([0, 0, n, n]) })
      this.qrRef = this.pdf.context.register(stream)
    }
    const name = page.node.newXObject('QR', this.qrRef)
    page.pushOperators(pushGraphicsState(), translate(x, yTop - size), scale(size / n, size / n), drawObject(name), popGraphicsState())
  }

  /* ---------- form fields (always empty) ---------- */

  textField(page, name, x, yTop, w, h, { multiline = false, size = 9, label } = {}) {
    let field = this.fields.get(name)
    const fresh = !field
    if (fresh) {
      field = this.form.createTextField(name)
      if (multiline) field.enableMultiline()
      this.describeField(field, label)
      this.fields.set(name, field)
    }
    field.addToPage(page, { x, y: yTop - h, width: w, height: h, borderWidth: 0, backgroundColor: undefined, borderColor: undefined, font: this.font.regular })
    if (fresh) field.setFontSize(size)
    return field
  }

  checkBox(page, name, x, yTop, size = 8, label) {
    const field = this.form.createCheckBox(name)
    this.describeField(field, label)
    field.addToPage(page, { x, y: yTop - size, width: size, height: size, borderWidth: 0.7, borderColor: COLOR.grey, backgroundColor: COLOR.white })
  }

  describeField(field, label) {
    if (label) field.acroField.dict.set(PDFName.of('TU'), PDFHexString.fromText(label))
  }

  /** "Label: ______" with a field on the line. Returns the x position after it. */
  blank(page, label, name, x, baseline, width, { size = 9, font = 'bold' } = {}) {
    const used = label ? this.text(page, label, x, baseline, { size, font }) + 4 : 0
    this.line(page, x + used, baseline - 2, x + used + width, baseline - 2, COLOR.grey)
    this.textField(page, name, x + used, baseline + size + 3, width, size + 5, { size, label: label?.replace(/:$/, '') || name })
    return x + used + width
  }

  /* ---------- flowing content: every item is { h, draw(page, x, yTop, w) } ---------- */

  space(h) { return { h, draw() {} } }

  item(h, draw) { return { h, draw } }

  para(value, width, { size = 8, font = 'regular', color = COLOR.ink, indent = 0, bullet, box, leading = 1.25, before = 0 } = {}) {
    const offset = indent + (bullet ? size : 0) + (box ? size + 3 : 0)
    const items = wrap(value, this.font[font], size, width - offset).map((line, i) => ({
      h: size * leading,
      draw: (page, x, yTop) => {
        const base = yTop - size * 0.92
        if (i === 0 && bullet) page.drawCircle({ x: x + indent + size * 0.35, y: base + size * 0.3, size: size * 0.16, color })
        if (i === 0 && box) this.rect(page, x + indent, base + size * 0.72, size * 0.75, size * 0.75, { border: COLOR.grey })
        this.text(page, line, x + offset, base, { size, font, color })
      }
    }))
    if (before) items.unshift(this.space(before))
    return items
  }

  flow(cursor, items) {
    for (const it of items) {
      cursor.ensure(it.h)
      it.draw(cursor.page, cursor.x, cursor.y, cursor.w)
      cursor.y -= it.h
    }
  }

  /** Keeps the items on one page when they fit on one. */
  block(cursor, items) {
    const h = height(items)
    if (h <= cursor.fullRoom) cursor.ensure(h)
    this.flow(cursor, items)
  }

  heading(cursor, value, { size = 12, color = COLOR.ink, keep = 40, note, noteBelow } = {}) {
    cursor.ensure(size * 1.6 + keep + (noteBelow ? 12 : 0))
    const w = this.text(cursor.page, value, cursor.x, cursor.y - size, { size, font: 'bold', color })
    if (note) {
      const nw = this.widthOf(note, 8, 'italic')
      this.round(cursor.page, cursor.x + w + 10, cursor.y - 1, nw + 14, 14, 7, { fill: COLOR.shade })
      this.text(cursor.page, note, cursor.x + w + 17, cursor.y - 11, { size: 8, font: 'italic' })
    }
    cursor.y -= size * 1.5
    if (noteBelow) this.flow(cursor, [...this.para(noteBelow, cursor.w, { size: 8, color: COLOR.grey }), this.space(3)])
  }

  /** The black section bar of the printed templates. */
  bar(cursor, value, { keep = 30, sub } = {}) {
    const h = sub ? 24 : 16
    cursor.ensure(h + keep)
    this.rect(cursor.page, cursor.x, cursor.y, cursor.w, h, { fill: COLOR.black })
    this.text(cursor.page, value, cursor.x + 4, cursor.y - 12, { size: 10, font: 'bold', color: COLOR.white })
    if (sub) this.text(cursor.page, sub, cursor.x + 4, cursor.y - 21, { size: 7, color: COLOR.white })
    cursor.y -= h + 3
  }

  /**
   * A table whose rows grow with their content. Rows are never split between pages
   * (unless one row is taller than a whole page) and the header repeats on each page.
   * Row: { cells: [items[] | { items, fill(page, x, yTop, w, h) }], minHeight, shade } or { group: 'title' }.
   */
  table(cursor, { cols, rows, title, size = 8, headFill = COLOR.head, headColor = COLOR.white, pad: PAD = 3 }) {
    const scale = cursor.w / cols.reduce((s, c) => s + c.w, 0)
    const widths = cols.map((c) => c.w * scale)
    const xs = widths.map((_, i) => cursor.x + widths.slice(0, i).reduce((a, b) => a + b, 0))
    const headCells = cols.map((c, i) => c.title ? this.para(c.title, widths[i] - 2 * PAD, { size: size - 0.5, font: 'bold', color: headColor }) : [])
    const headH = cols.some((c) => c.title) ? Math.max(...headCells.map(height)) + 2 * PAD : 0
    const normal = rows.map((r) => {
      if (r.group !== undefined) return { ...r, items: this.para(r.group, cursor.w - 2 * PAD, { size: size + 1, font: 'bold', color: COLOR.dark }) }
      return { ...r, cells: r.cells.map((c) => (Array.isArray(c) ? { items: c } : c || { items: [] })) }
    })
    const rowHeight = (r) => r.group !== undefined ? height(r.items) + 2 * PAD : Math.max(r.minHeight || 0, ...r.cells.map((c) => height(c.items) + 2 * PAD))
    const drawHead = () => {
      if (!headH) return
      this.rect(cursor.page, cursor.x, cursor.y, cursor.w, headH, { fill: headFill })
      headCells.forEach((items, i) => this.stack(cursor.page, items, xs[i] + PAD, cursor.y - PAD, widths[i] - 2 * PAD))
      cursor.y -= headH
    }
    const newPage = () => { cursor.next(); drawHead() }
    const fits = (h) => h <= cursor.room

    const drawRow = (r, h) => {
      const top = cursor.y
      const page = cursor.page
      if (r.group !== undefined) {
        this.rect(page, cursor.x, top, cursor.w, h, { fill: COLOR.lilac })
        this.stack(page, r.items, cursor.x + PAD, top - PAD, cursor.w - 2 * PAD)
      } else {
        if (r.shade) this.rect(page, cursor.x, top, cursor.w, h, { fill: COLOR.shade })
        r.cells.forEach((c, i) => {
          c.fill?.(page, xs[i], top, widths[i], h)
          this.stack(page, c.items, xs[i] + PAD, top - PAD, widths[i] - 2 * PAD)
        })
      }
      this.line(page, cursor.x, top - h, cursor.x + cursor.w, top - h)
      const verticals = r.group !== undefined ? [cursor.x, cursor.x + cursor.w] : [...xs, cursor.x + cursor.w]
      for (const x of verticals) this.line(page, x, top, x, top - h)
      cursor.y -= h
    }

    const firstNeed = (i) => {
      let need = 0
      for (let j = i; j < normal.length; j++) {
        const h = rowHeight(normal[j])
        need += Math.min(h, cursor.fullRoom - headH)
        if (normal[j].group === undefined) break
      }
      return need
    }

    const titleH = title ? 17 : 0
    cursor.ensure(titleH + headH + Math.min(firstNeed(0), cursor.fullRoom - headH - titleH))
    if (title) {
      this.text(cursor.page, title, cursor.x, cursor.y - 11, { size: 11, font: 'bold', color: COLOR.dark })
      cursor.y -= titleH
    }
    drawHead()
    normal.forEach((row, i) => {
      const h = rowHeight(row)
      const body = cursor.fullRoom - headH - (i === 0 ? titleH : 0)
      if (row.group !== undefined) {
        if (!fits(firstNeed(i))) newPage()
        return drawRow(row, h)
      }
      if (h <= body) {
        if (!fits(h)) newPage()
        return drawRow(row, h)
      }
      let rest = row
      if (cursor.room < body * 0.5) newPage()
      while (rowHeight(rest) > cursor.room) {
        const room = cursor.room - 2 * PAD
        const parts = rest.cells.map((c) => {
          let used = 0
          let k = 0
          while (k < c.items.length && used + c.items[k].h <= room) used += c.items[k++].h
          return [{ ...c, items: c.items.slice(0, k) }, { ...c, items: c.items.slice(k) }]
        })
        drawRow({ ...rest, minHeight: 0, cells: parts.map((p) => p[0]) }, cursor.room)
        rest = { ...rest, minHeight: 0, cells: parts.map((p) => p[1]) }
        if (row.again) rest.cells[0] = { ...rest.cells[0], items: [...row.again, ...rest.cells[0].items] }
        newPage()
      }
      drawRow(rest, rowHeight(rest))
    })
  }

  stack(page, items, x, yTop, w) {
    let y = yTop
    for (const it of items) { it.draw(page, x, y, w); y -= it.h }
    return y
  }

  /* ---------- finish ---------- */

  async save() {
    const total = this.pages.length
    const source = `Data source: treatment history entered in the ARIA Guide survivorship prototype${this.planId ? `, prefilled from ARIA treatment plan ${this.planId}` : ''}. Created ${formatDate(this.now)}.`
    this.pages.forEach(({ page, left, content, right, height: h }, i) => {
      this.text(page, `Page ${i + 1} of ${total}`, left, h - 24, { size: 8, color: COLOR.grey })
      this.line(page, left, 42, right, 42)
      this.text(page, DISCLAIMER, left, 31, { size: 7, font: 'bold', width: content, align: 'center' })
      wrap(source, this.font.regular, 7, content).slice(0, 2).forEach((l, j) => this.text(page, l, left, 21 - j * 8.5, { size: 7, color: COLOR.grey, width: content, align: 'center' }))
    })
    this.form.updateFieldAppearances(this.font.regular)
    return this.pdf.save({ updateFieldAppearances: false })
  }
}

export const height = (items) => items.reduce((s, i) => s + i.h, 0)
