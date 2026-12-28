/** A leading = + - or @ would run as a formula when the file is opened in a spreadsheet. */
export const cell = (s: string | null) => `"${(s ?? '').replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`
export const csv = (rows: (string | null)[][]) => rows.map((r) => r.map(cell).join()).join('\r\n') + '\r\n'
