import { COLOR } from './layout.js'
import { formatDate, wrap } from './text.js'

/** Top of every page: created date, plan ID, title and the blank identity fields. Returns where content starts. */
export const header = ({ doc, title, center = false, subtitle, visitField }) => (info, continued) => {
  const { page, left, right, content, height: h } = info
  doc.text(page, `Created ${formatDate(doc.now)}`, left, h - 24, { size: 8, color: COLOR.grey, width: content, align: 'right' })
  if (doc.planId) doc.text(page, `Plan ID: ${doc.planId}`, left, h - 33.5, { size: 8, color: COLOR.grey, width: content, align: 'right' })

  const heading = continued ? `${title} (continued)` : title
  let size = center && !continued ? 22 : 18
  while (size > 12 && doc.widthOf(heading, size, 'bold') > content) size -= 0.5
  let y = h - 55
  doc.text(page, heading, left, y, { size, font: 'bold', width: content, align: center ? 'center' : undefined })
  if (subtitle) {
    for (const line of wrap(subtitle, doc.font.regular, 9, content)) {
      y -= 12
      doc.text(page, line, left, y, { size: 9, color: COLOR.grey, width: content, align: center ? 'center' : undefined })
    }
  }
  y -= 22
  const wide = visitField ? content - 2 * 14 : content - 24
  const dobW = 72
  const nameW = visitField
    ? wide - doc.widthOf('Name:Date of birth:Date of visit:', 9, 'bold') - 12 - 2 * dobW
    : Math.min(260, wide - doc.widthOf('Name:Date of birth:', 9, 'bold') - 8 - 110)
  let x = doc.blank(page, 'Name:', 'patient_name', left, y, nameW) + (visitField ? 14 : 24)
  x = doc.blank(page, 'Date of birth:', 'patient_dob', x, y, visitField ? dobW : 110)
  if (visitField) doc.blank(page, 'Date of visit:', visitField, x + 14, y, right - x - 18 - doc.widthOf('Date of visit:', 9, 'bold'))
  return y - 12
}
