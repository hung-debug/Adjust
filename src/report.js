export const dimensions = [
  { key: 'date', label: 'Date' },
  { key: 'app', label: 'App' },
  { key: 'channel', label: 'Channel' },
  { key: 'country', label: 'Country' },
]

export const metrics = [
  { key: 'installs', label: 'Installs', type: 'count' },
  { key: 'inAppRevenue', label: 'In-app revenue', type: 'money' },
  { key: 'allRevenue', label: 'All revenue', type: 'money' },
  { key: 'averageRevenue', label: 'Avg. revenue', type: 'money' },
  { key: 'networkImpressions', label: 'Impressions (network)', type: 'count' },
  { key: 'impressions', label: 'Impressions', type: 'count' },
  { key: 'networkClicks', label: 'Clicks (network)', type: 'count' },
  { key: 'clicks', label: 'Clicks', type: 'count' },
  { key: 'ctr', label: 'CTR', type: 'percent', computed: true },
  { key: 'adSpend', label: 'Ad spend', type: 'money' },
  { key: 'ecpi', label: 'eCPI', type: 'rate', computed: true },
  { key: 'reattributions', label: 'Reattributions', type: 'count' },
]

export const currencies = ['USD', 'VND', 'EUR', 'BRL', 'JPY', 'GBP', 'KRW', 'IDR', 'THB']
export const defaultFilters = {
  app: 'Master Hole', from: '2026-01-01', to: '2026-10-31',
  dimension: 'country', country: '', channel: '', currency: 'USD',
}

const number = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
const currencyFormats = new Map()
const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' })

export function format(value, column, currency = 'USD') {
  if (value == null || value === '') return '—'
  if (column.key === 'date') return dateFormat.format(new Date(value))
  if (column.type === 'money' || column.type === 'rate') {
    const key = `${currency}-${column.type}`
    if (!currencyFormats.has(key)) {
      currencyFormats.set(key, new Intl.NumberFormat('en-US', {
        style: 'currency', currency, minimumFractionDigits: column.type === 'rate' ? 4 : 2,
      }))
    }
    return currencyFormats.get(key).format(value)
  }
  if (column.type === 'percent') return `${percent.format(value)}%`
  if (column.type === 'count') return number.format(value)
  return value
}

export function valueFor(row, key) {
  if (key === 'ctr') return row.ctr ?? (row.impressions ? row.clicks / row.impressions * 100 : null)
  if (key === 'ecpi') return row.ecpi ?? (row.installs ? row.adSpend / row.installs : null)
  return row[key]
}

export function summarize(rows) {
  const totals = Object.fromEntries(metrics.filter(metric => !metric.computed).map(({ key }) =>
    [key, rows.reduce((sum, row) => sum + row[key], 0)],
  ))
  totals.averageRevenue = rows.length ? totals.averageRevenue / rows.length : null
  for (const [key, weightKey] of [['ctr', 'impressions'], ['ecpi', 'installs']]) {
    const values = rows.filter(row => valueFor(row, key) != null)
    const weight = values.reduce((sum, row) => sum + row[weightKey], 0)
    totals[key] = weight
      ? values.reduce((sum, row) => sum + valueFor(row, key) * row[weightKey], 0) / weight
      : values.length === 1 ? valueFor(values[0], key) : null
  }
  return totals
}

export function matchesFilters(row, filters, selectedCountry) {
  if (filters.from && row.date < filters.from || filters.to && row.date > filters.to) return false
  if (!['app', 'channel', 'currency'].every(key => !filters[key] || row[key] === filters[key])) return false
  if (selectedCountry) return row.country === selectedCountry
  return row.country.toLowerCase().includes(filters.country.trim().toLowerCase())
}

const originalSamples = [
  ['Brazil', 'BR', 'Orbit', 'Google Ads', '2026-10-31', 18867, 0, 3843.06, 414459, 412119, 44357, 45026, 760.86, 825],
  ['United States', 'US', 'Orbit', 'Meta Ads', '2026-10-30', 14382, 621.45, 5184.20, 360250, 348087, 27128, 28402, 902.56, 526],
  ['Vietnam', 'VN', 'Pulse', 'TikTok Ads', '2026-10-29', 9240, 247.80, 1983.70, 214376, 208120, 18563, 19124, 320.41, 309],
  ['Germany', 'DE', 'Orbit', 'Google Ads', '2026-10-28', 6815, 314.20, 2416.35, 174385, 169625, 12312, 12965, 416.28, 204],
  ['Indonesia', 'ID', 'Pulse', 'TikTok Ads', '2026-10-27', 5293, 129.65, 1048.44, 140825, 135480, 10946, 11294, 213.57, 187],
  ['Japan', 'JP', 'Pulse', 'Meta Ads', '2026-10-26', 4106, 402.05, 1728.63, 122476, 118720, 8042, 8319, 381.70, 139],
  ['Thailand', 'TH', 'Orbit', 'Google Ads', '2026-10-25', 3249, 95.30, 698.28, 89795, 87223, 6894, 7178, 158.42, 108],
  ['South Korea', 'KR', 'Pulse', 'Meta Ads', '2026-10-24', 2863, 176.61, 1009.72, 74014, 71568, 5015, 5262, 209.36, 94],
].map(([country, code, , channel, date, installs, inAppRevenue, allRevenue, networkImpressions,
  impressions, networkClicks, clicks, adSpend, reattributions]) => ({
  id: `sample-${code}`, sample: true, country, code, app: 'Master Hole', currency: 'USD', channel, date, installs, inAppRevenue,
  allRevenue, averageRevenue: 0, networkImpressions, impressions, networkClicks, clicks,
  adSpend, reattributions, ctr: null, ecpi: null,
}))

const sampleMarkets = [
  ['GB', 8214], ['IN', 7853], ['MX', 7048], ['FR', 6125], ['CA', 5873],
  ['AU', 5492], ['ES', 4826], ['IT', 4518], ['PH', 4396], ['TR', 4172],
  ['SA', 3861], ['MY', 3640], ['PL', 3497], ['AR', 3282], ['NL', 3028],
  ['TW', 2965], ['CO', 2749], ['AE', 2583], ['EG', 2471], ['SG', 2367],
  ['CL', 2195], ['SE', 2089], ['ZA', 1961], ['PK', 1844], ['PT', 1752],
  ['RO', 1668], ['PE', 1581], ['HK', 1492], ['GR', 1426], ['BE', 1374],
  ['CZ', 1286], ['CH', 1231], ['NO', 1148], ['DK', 1092], ['NZ', 1037],
  ['AT', 978], ['FI', 941], ['IE', 885], ['HU', 824], ['IL', 769],
  ['MA', 732], ['NG', 678], ['KE', 623], ['UA', 577], ['BD', 531],
  ['QA', 482], ['KW', 419], ['EC', 373], ['CR', 308], ['UY', 254],
]
const sampleChannels = [
  'Google Ads', 'Meta Ads', 'TikTok Ads', 'Apple Ads', 'Unity Ads',
  'AppLovin', 'Snapchat Ads', 'Organic',
]
const countryNames = new Intl.DisplayNames('en', { type: 'region' })
const roundMoney = amount => Math.round(amount * 100) / 100

const extraSamples = sampleMarkets.map(([code, installs], index) => {
  const channel = sampleChannels[index % sampleChannels.length]
  const month = String(10 - Math.floor(index / 7)).padStart(2, '0')
  const day = String(28 - index * 3 % 24).padStart(2, '0')
  const impressions = installs * (24 + index % 11 * 3)
  const clicks = Math.round(impressions * (0.045 + index % 12 * 0.0047))
  const allRevenue = roundMoney(installs * (0.09 + index % 13 * 0.024))
  return {
    id: `sample-${code}`,
    sample: true,
    country: countryNames.of(code),
    code,
    app: defaultFilters.app,
    currency: defaultFilters.currency,
    channel,
    date: `2026-${month}-${day}`,
    installs,
    inAppRevenue: roundMoney(allRevenue * (0.08 + index % 6 * 0.05)),
    allRevenue,
    averageRevenue: roundMoney(allRevenue / installs),
    networkImpressions: Math.round(impressions * (1.01 + index % 7 * 0.007)),
    impressions,
    networkClicks: Math.round(clicks * (0.94 + index % 6 * 0.013)),
    clicks,
    adSpend: channel === 'Organic' ? 0 : roundMoney(installs * (0.04 + index % 10 * 0.014)),
    reattributions: Math.round(installs * (0.017 + index % 7 * 0.005)),
    ctr: null,
    ecpi: null,
  }
})

export const sampleRows = [...originalSamples, ...extraSamples]

export function loadReportRows(stored) {
  if (stored === null) return sampleRows
  const parsed = JSON.parse(stored)
  if (!Array.isArray(parsed)) {
    if (!Array.isArray(parsed?.rows)) throw new Error('Invalid report data')
    return parsed.rows
  }
  // Older reports stored an array. Add only the new batch and keep edits and deletions.
  const originalCountries = new Map(originalSamples.map(({ id, country }) => [id, country]))
  const existingIds = new Set(parsed.map(row => row.id))
  const existingRows = parsed.map(row => row.sample && originalCountries.has(row.id)
    ? { ...row, country: originalCountries.get(row.id) }
    : row)
  return [...existingRows, ...extraSamples.filter(row => !existingIds.has(row.id))]
}
