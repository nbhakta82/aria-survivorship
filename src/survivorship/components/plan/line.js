import { testName } from '../../engine/schedule.js'

/** The words of one test in one year, the same in the visit table and in the printed note. */
export function lineOf({ row, cell }) {
  const main = cell.main || (cell.entry || cell.entries[0]).item
  return {
    name: testName(row, cell),
    main,
    text: `${main.text}${cell.entry && cell.entry.item !== main && cell.label ? `. This year: ${cell.label.toLowerCase()}` : ''}`,
    missing: cell.check || [],
    note: cell.dateUnknown ? 'The timing is uncertain. Find out' : cell.unsettled ? 'It may be needed more often. Find out' : 'Find out'
  }
}
