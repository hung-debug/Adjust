import { currencies, defaultFilters, dimensions, metrics } from './report.js'

const currencyColumn = { key: 'currency', label: 'Currency' }
export const recordColumns = [...dimensions, currencyColumn, ...metrics]
const normalize = header => header.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
const headers = new Map(recordColumns.flatMap(({ key, label }) => [[normalize(key), key], [normalize(label), key]]))
for (const [header, key] of Object.entries({
  application: 'app', applicationname: 'app', appname: 'app',
  countryname: 'country', source: 'channel', network: 'channel',
  totalrevenue: 'allRevenue', totalrevenueaverage: 'averageRevenue',
  ctrpercent: 'ctr', ecpiall: 'ecpi',
})) headers.set(normalize(header), key)

function readCsv(source) {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  const firstLine = text.split('\n', 1)[0]
  const delimiter = firstLine.includes('\t') ? '\t'
    : firstLine.split(';').length > firstLine.split(',').length ? ';' : ','
  const rows = []
  let cells = []
  let cell = ''
  let quoted = false
  let closedQuote = false
  let line = 1
  let startLine = line

  for (let index = 0; index <= text.length; index++) {
    const character = text[index] ?? '\n'
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"'
        index++
      } else if (character === '"') {
        quoted = false
        closedQuote = true
      } else cell += character
    } else if (character === delimiter || character === '\n') {
      cells.push(cell.trim())
      cell = ''
      closedQuote = false
      if (character === '\n') {
        if (cells.some(Boolean)) rows.push({ cells, line: startLine })
        cells = []
        startLine = line + 1
      }
    } else if (character === '"' && !closedQuote && cell.trim() === '') {
      cell = ''
      quoted = true
    } else if (character === '"' || closedQuote && character.trim()) {
      throw new Error(`Line ${line}: invalid quotation marks.`)
    } else cell += character
    if (character === '\n') line++
  }
  if (quoted) throw new Error(`Line ${startLine}: an opening quotation mark has no closing match.`)
  return rows
}

function parseDate(value, line) {
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
  const iso = local
    ? `${local[3]}-${local[2].padStart(2, '0')}-${local[1].padStart(2, '0')}`
    : value
  const date = new Date(iso)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Line ${line}: enter Date as YYYY-MM-DD or DD/MM/YYYY.`)
  }
  return iso
}

function parseMetric(value, metric, line) {
  if (!value) return metric.computed ? null : 0
  const cleaned = value.replace(/^[$€£¥₫]\s*/, '').replace(/\s*%$/, '').trim()
  const decimal = /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i
  const amount = Number(cleaned.replaceAll(',', ''))
  if (!decimal.test(cleaned) || !Number.isFinite(amount) || metric.type === 'count' && !Number.isSafeInteger(amount)) {
    throw new Error(`Line ${line}: invalid number in "${metric.label}".`)
  }
  return amount
}

export function parseRecordsCsv(source, reportDefaults) {
  const [header, ...rows] = readCsv(source)
  if (!header) throw new Error('The CSV file is empty.')
  const keys = header.cells.map(cell => headers.get(normalize(cell)))
  const known = keys.filter(Boolean)
  if (known.length !== new Set(known).size) throw new Error('The CSV has duplicate column headers.')
  const missing = dimensions.filter(({ key }) => !keys.includes(key))
  const isReport = keys.length === metrics.length + 2 &&
    dimensions.some(({ key }) => key === keys[0]) &&
    keys[1] === currencyColumn.key &&
    metrics.every(({ key }, index) => keys[index + 2] === key) &&
    rows.at(-1)?.cells[0].toLowerCase() === 'total'
  if (missing.length && (!isReport || !reportDefaults)) {
    throw new Error(`Missing required CSV columns: ${missing.map(({ label }) => label).join(', ')}.`)
  }
  if (isReport) rows.pop()
  if (!rows.length) throw new Error('The CSV has no data rows.')

  const assignedFields = isReport ? missing.map(({ key, label }) => ({ key, label, value: reportDefaults[key] })) : []
  const defaults = Object.fromEntries(assignedFields.map(({ key, value }) => [key, value]))
  const records = rows.map(({ cells, line }) => {
    if (cells.length > keys.length) throw new Error(`Line ${line}: more values than column headers.`)
    const fields = { ...defaults, ...Object.fromEntries(keys.flatMap((key, index) => key ? [[key, cells[index] ?? '']] : [])) }
    for (const { key, label } of dimensions) {
      if (!fields[key]) throw new Error(`Line ${line}: ${label} is required.`)
    }
    fields.date = parseDate(fields.date, line)
    fields.currency = (fields.currency || defaultFilters.currency).toUpperCase()
    if (!currencies.includes(fields.currency)) throw new Error(`Line ${line}: unsupported currency "${fields.currency}".`)
    for (const metric of metrics) fields[metric.key] = parseMetric(fields[metric.key], metric, line)
    return fields
  })
  return { records, assignedFields }
}

export function encodeCsv(rows) {
  return rows.map(row => row.map(value => {
    const text = String(value ?? '')
    const safe = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? `'${text}` : text
    return `"${safe.replaceAll('"', '""')}"`
  }).join(',')).join('\r\n')
}
