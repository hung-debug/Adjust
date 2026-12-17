<script setup>
import { computed, reactive, ref, watch } from 'vue'
import CompactDropdown from './CompactDropdown.vue'
import EntryForm from './EntryForm.vue'
import Icon from './Icon.vue'
import { currencies, defaultFilters, dimensions, format, loadReportRows, matchesFilters, metrics, sampleRows, summarize } from './report'
import { encodeCsv, parseRecordsCsv, recordColumns } from './reportCsv'

const storageKey = 'ajusst.report.v1'
const brandLogo = `${import.meta.env.BASE_URL}assets/1327203.png`
const storageError = ref('')
const notice = ref('')
const csvInput = ref(null)
const importError = ref('')
const importing = ref(false)
let savedRows
try {
  savedRows = loadReportRows(localStorage.getItem(storageKey))
} catch {
  savedRows = []
  storageError.value = 'Could not read the data saved in this browser.'
}

const rows = ref(savedRows)
const filters = reactive({ ...defaultFilters })
const dateDraft = reactive({ from: filters.from, to: filters.to })
const dateMenu = ref(null)
const entry = ref(null)
const view = ref('report')
const page = ref(1)
const pageSize = ref(25)
const tableScroll = ref(null)
const sort = reactive({ key: 'installs', descending: true })
const chartMetric = ref('installs')

const options = computed(() => Object.fromEntries(['app', 'channel', 'country'].map(key => {
  const values = [...new Set(rows.value.map(row => row[key]))]
  if (key === 'app' && !values.includes(defaultFilters.app)) values.push(defaultFilters.app)
  return [key, values.sort((a, b) => a.localeCompare(b, 'en'))]
})))
const allOption = { label: 'All', value: '' }
const filterOptions = computed(() => Object.fromEntries(
  Object.entries(options.value).map(([key, values]) => [key, [allOption, ...values]]),
))
const dimensionOptions = dimensions.map(({ key, label }) => ({ value: key, label }))
const metricOptions = metrics.map(({ key, label }) => ({ value: key, label }))
const selectedCountry = computed(() => {
  const query = filters.country.trim().toLowerCase()
  return options.value.country.find(country => country.toLowerCase() === query)
})
const dimension = computed(() => dimensions.find(({ key }) => key === filters.dimension))
const filtered = computed(() => rows.value.filter(row => matchesFilters(row, filters, selectedCountry.value)))
const dataColumns = computed(() => [dimension.value, ...dimensions.filter(item => item !== dimension.value)])
const dataRows = computed(() => {
  const key = filters.dimension
  return filtered.value.toSorted((a, b) => a[key].localeCompare(b[key], 'en'))
})
const totals = computed(() => summarize(filtered.value))
const groups = computed(() => {
  const byDimension = new Map()
  for (const row of filtered.value) {
    const name = row[filters.dimension]
    if (!byDimension.has(name)) byDimension.set(name, [])
    byDimension.get(name).push(row)
  }
  return Array.from(byDimension, ([name, records]) => ({ name, records, totals: summarize(records) }))
})
const ordered = computed(() => groups.value.toSorted((a, b) => {
  const direction = sort.descending ? -1 : 1
  if (sort.key === 'name') return a.name.localeCompare(b.name, 'en') * direction
  const first = a.totals[sort.key]
  const second = b.totals[sort.key]
  if (first == null) return second == null ? 0 : 1
  if (second == null) return -1
  return (first - second) * direction
}))
const pages = computed(() => Math.max(1, Math.ceil(groups.value.length / pageSize.value)))
const pageRows = computed(() => ordered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch(pageRows, () => {
  if (tableScroll.value) tableScroll.value.scrollTop = 0
})
const charts = computed(() => groups.value
  .filter(group => group.totals[chartMetric.value] != null)
  .toSorted((a, b) => b.totals[chartMetric.value] - a.totals[chartMetric.value]))
const selectedMetric = computed(() => metrics.find(({ key }) => key === chartMetric.value))
const metricMap = Object.fromEntries(metrics.map(metric => [metric.key, metric]))

const countryFlags = Object.fromEntries(sampleRows.map(({ country, code }) => [
  country, String.fromCodePoint(...Array.from(code, letter => 0x1f1e6 + letter.charCodeAt(0) - 65)),
]))

function filterChanged() {
  page.value = 1
}

function positionDateMenu(event) {
  const anchor = event.currentTarget.getBoundingClientRect()
  const popover = dateMenu.value
  const width = Math.min(228, document.documentElement.clientWidth - 16)
  const left = Math.max(8, Math.min(anchor.left, document.documentElement.clientWidth - width - 8))
  popover.style.left = `${left}px`
  popover.style.top = `${anchor.bottom + 6}px`
  Object.assign(dateDraft, { from: filters.from, to: filters.to })
}

function applyDates() {
  Object.assign(filters, dateDraft)
  filterChanged()
  dateMenu.value.hidePopover()
}

function clearFilters() {
  Object.assign(filters, defaultFilters, { app: '', from: '', to: '' })
  Object.assign(dateDraft, { from: '', to: '' })
  filterChanged()
}

function sortBy(key) {
  sort.descending = sort.key === key ? !sort.descending : key !== 'name'
  sort.key = key
  page.value = 1
}

function sortStatus(key) {
  if (sort.key !== key) return 'none'
  return sort.descending ? 'descending' : 'ascending'
}

function reportEntryDate() {
  if (filters.to || filters.from) return filters.to || filters.from
  const today = new Date()
  return new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function openEntry(row) {
  notice.value = ''
  entry.value = row ?? {
    date: reportEntryDate(), app: filters.app,
    channel: filters.channel, country: selectedCountry.value ?? '', currency: filters.currency,
  }
}

function persist(next, message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ rows: next }))
    rows.value = next
    storageError.value = ''
    notice.value = message
    page.value = Math.min(page.value, pages.value)
    return true
  } catch {
    storageError.value = 'Could not save the data. Check your browser storage permissions and available space.'
    return false
  }
}

function newRecordId() {
  return crypto.getRandomValues(new Uint32Array(4)).join('-')
}

function saveEntry(row) {
  const id = row.id || newRecordId()
  const saved = { ...row, sample: false, id }
  const next = row.id ? rows.value.map(item => item.id === row.id ? saved : item) : [saved, ...rows.value]
  if (persist(next, 'Record saved.')) {
    if (!filtered.value.some(item => item.id === id)) notice.value = 'Record saved. Clear filters to see it.'
    entry.value = null
  }
}

function deleteEntry(row) {
  if (window.confirm(`Delete the record for ${row.country} · ${row.app}?`)) {
    persist(rows.value.filter(item => item.id !== row.id), 'Record deleted.')
  }
}

function deleteSamples() {
  if (window.confirm('Delete all sample records?')) {
    persist(rows.value.filter(row => !row.sample), 'Sample records deleted.')
  }
}

async function importCsv(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file || importing.value) return
  importing.value = true
  importError.value = ''
  notice.value = ''
  try {
    const defaults = {
      date: reportEntryDate(),
      app: filters.app || defaultFilters.app,
      channel: filters.channel || 'Unspecified',
      country: selectedCountry.value || 'Unspecified',
    }
    const result = parseRecordsCsv(await file.text(), defaults)
    const records = result.records.map(row => ({ ...row, id: newRecordId(), sample: false }))
    const suffix = records.length === 1 ? 'record imported.' : 'records imported.'
    if (persist([...records, ...rows.value], `${records.length} ${suffix}`)) {
      if (result.assignedFields.length) {
        const assignments = result.assignedFields.map(field => `${field.label} = ${display(field.value, field)}`)
        notice.value += ` Filled missing fields with ${assignments.join(', ')}.`
      }
      const importedIds = new Set(records.map(row => row.id))
      const visible = filtered.value.filter(row => importedIds.has(row.id)).length
      if (visible < records.length) notice.value += ' Clear filters to see all imported records.'
    }
  } catch (error) {
    importError.value = error instanceof Error ? error.message : 'Could not read the CSV file.'
  } finally {
    importing.value = false
  }
}

function downloadCsv() {
  const isData = view.value === 'data'
  const csvRows = isData ? [
    recordColumns.map(({ label }) => label),
    ...dataRows.value.map(row => recordColumns.map(({ key }) => row[key])),
  ] : [
    [dimension.value.label, 'Currency', ...metrics.map(({ label }) => label)],
    ...ordered.value.map(group => [group.name, filters.currency, ...metrics.map(({ key }) => group.totals[key])]),
    ['Total', filters.currency, ...metrics.map(({ key }) => totals.value[key])],
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF', encodeCsv(csvRows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = isData ? 'ajusst-records.csv' : 'ajusst-report.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function display(value, column) {
  return format(value, column, filters.currency)
}

const dateLabel = computed(() => {
  const start = filters.from && display(filters.from, dimensions[0])
  const end = filters.to && display(filters.to, dimensions[0])
  if (start && end) return `${start} – ${end}`
  if (start) return `From ${start}`
  if (end) return `Through ${end}`
  return 'All dates'
})
</script>

<template>
  <div class="shell">
    <aside class="rail">
      <button class="brand" title="ajusst" aria-label="ajusst · Report" @click="view = 'report'">
        <img :src="brandLogo" alt="" width="31" height="31" />
      </button>
      <nav aria-label="Report navigation">
        <button :class="{ active: view === 'report' }" :aria-current="view === 'report' ? 'page' : undefined"
          title="Report" aria-label="Report" @click="view = 'report'"><Icon name="grid" :size="19" /></button>
        <button :class="{ active: view === 'chart' }" :aria-current="view === 'chart' ? 'page' : undefined"
          title="Chart" aria-label="Chart" @click="view = 'chart'"><Icon name="chart" :size="21" /></button>
        <button :class="{ active: view === 'data' }" :aria-current="view === 'data' ? 'page' : undefined"
          title="Data" aria-label="Data" @click="view = 'data'"><Icon name="data" :size="19" /></button>
      </nav>
    </aside>

    <main class="workspace">
      <div class="content">
        <header class="page-head">
          <div>
            <div class="breadcrumbs"><strong>Adjust</strong><Icon name="right" :size="12" /> Attribution Reports</div>
            <h1>Performance Report</h1>
          </div>
          <div class="actions">
            <button class="button primary" :disabled="!filtered.length" @click="downloadCsv"><Icon name="download" :size="17" /> Export CSV</button>
            <template v-if="view === 'data'">
              <input ref="csvInput" type="file" accept=".csv,text/csv" hidden @change="importCsv" />
              <button class="button" :disabled="importing" @click="csvInput.click()"><Icon name="upload" :size="17" /> {{ importing ? 'Importing…' : 'Import CSV' }}</button>
            </template>
            <button v-if="view === 'data'" class="button primary" @click="openEntry()"><Icon name="plus" :size="18" /> Add Record</button>
          </div>
        </header>

        <p v-if="storageError" class="message error" role="alert">{{ storageError }}</p>
        <p v-if="view === 'data' && importError" class="message error" role="alert">{{ importError }}
          <button class="icon-button" aria-label="Dismiss import error" @click="importError = ''"><Icon name="cross" :size="15" /></button>
        </p>
        <p v-if="notice" class="message" role="status">{{ notice }} <button class="icon-button" aria-label="Dismiss notification" @click="notice = ''"><Icon name="cross" :size="15" /></button></p>

        <section class="report-panel" aria-label="Performance report">
          <div class="report-head">
            <p>{{ view === 'data' ? `${filtered.length} of ${rows.length} records` : `By ${dimension.label.toLowerCase()} · ${filtered.length} records` }}</p>
            <div class="report-actions">
              <button v-if="view === 'data' && rows.some(row => row.sample)" class="text-button danger" @click="deleteSamples">Delete samples</button>
              <div class="segments" aria-label="Report view">
                <button :aria-pressed="view === 'report'" @click="view = 'report'"><Icon name="table" :size="15" /> Table</button>
                <button :aria-pressed="view === 'chart'" @click="view = 'chart'"><Icon name="chart" :size="15" /> Chart</button>
                <button :aria-pressed="view === 'data'" @click="view = 'data'"><Icon name="data" :size="14" /> Data</button>
              </div>
            </div>
          </div>

          <div class="filter-scroll" role="region" aria-label="Report filters" tabindex="0" @scroll="dateMenu?.hidePopover()">
            <div class="filter-row">
              <div class="filter-field">App
                <CompactDropdown v-model="filters.app" label="App" :options="filterOptions.app" @update:model-value="filterChanged" />
              </div>
              <div class="date-field">
                <span id="date-label">Date Range</span>
                <button class="date-trigger" type="button" popovertarget="date-popover" aria-labelledby="date-label date-value" @click="positionDateMenu">
                  <Icon name="calendar" :size="14" /><span id="date-value">{{ dateLabel }}</span><Icon name="chevron" :size="12" />
                </button>
              </div>
              <div class="filter-field">Dimension
                <CompactDropdown v-model="filters.dimension" label="Dimension" :options="dimensionOptions" @update:model-value="filterChanged" />
              </div>
              <div class="filter-field">Country
                <CompactDropdown v-model="filters.country" class="country-dropdown" label="Country" :options="filterOptions.country"
                  placeholder="All" editable @update:model-value="filterChanged" />
              </div>
              <div class="filter-field">Channel
                <CompactDropdown v-model="filters.channel" label="Channel" :options="filterOptions.channel" @update:model-value="filterChanged" />
              </div>
              <div class="filter-field">Currency
                <CompactDropdown v-model="filters.currency" label="Currency" :options="currencies" @update:model-value="filterChanged" />
              </div>
              <button class="text-button reset-filters" @click="clearFilters">Clear filters</button>
            </div>
          </div>
          <form id="date-popover" ref="dateMenu" class="date-popover" popover @submit.prevent="applyDates">
            <label>Start date<input v-model="dateDraft.from" type="date" :max="dateDraft.to || undefined" /></label>
            <label>End date<input v-model="dateDraft.to" type="date" :min="dateDraft.from || undefined" /></label>
            <button class="button primary" type="submit">Apply</button>
          </form>

          <template v-if="view === 'report'">
            <div v-if="groups.length" ref="tableScroll" class="table-scroll" tabindex="0" aria-label="Scrollable report table">
              <table class="report-table">
                <thead><tr>
                  <th class="dimension" scope="col" :aria-sort="sortStatus('name')"><button @click="sortBy('name')">{{ dimension.label }}<span v-if="sort.key === 'name'">{{ sort.descending ? '↓' : '↑' }}</span><Icon v-else name="sort" :size="14" /></button></th>
                  <th v-for="metric in metrics" :key="metric.key" scope="col" :aria-sort="sortStatus(metric.key)">
                    <button @click="sortBy(metric.key)"><span>{{ metric.label }}</span><span v-if="sort.key === metric.key">{{ sort.descending ? '↓' : '↑' }}</span><Icon v-else name="sort" :size="14" /></button>
                  </th>
                </tr></thead>
                <tbody>
                  <tr v-for="group in pageRows" :key="group.name">
                    <th scope="row" class="dimension"><span v-if="filters.dimension === 'country'" class="flag" aria-hidden="true">{{ countryFlags[group.name] || '•' }}</span>{{ display(group.name, dimension) }}</th>
                    <td v-for="metric in metrics" :key="metric.key"><span :class="{ 'install-value': metric.key === 'installs' }">{{ display(group.totals[metric.key], metric) }}</span></td>
                  </tr>
                </tbody>
                <tfoot><tr><th scope="row" class="dimension">Total</th><td v-for="metric in metrics" :key="metric.key">{{ display(totals[metric.key], metric) }}</td></tr></tfoot>
              </table>
            </div>
            <div v-else class="empty"><Icon name="table" :size="30" /><strong>No matching records</strong><span>Adjust the filters or add a record.</span></div>
            <footer v-if="groups.length" class="table-foot">
              <span>{{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, groups.length) }} of {{ groups.length }} groups</span>
              <div class="pagination">
                <div class="page-size">Rows per page
                  <CompactDropdown v-model="pageSize" label="Rows per page" :options="[25, 50, 100]" @update:model-value="filterChanged" />
                </div>
                <button class="icon-button" aria-label="Previous page" :disabled="page <= 1" @click="page--"><Icon name="left" :size="16" /></button>
                <span>{{ page }} / {{ pages }}</span>
                <button class="icon-button" aria-label="Next page" :disabled="page >= pages" @click="page++"><Icon name="right" :size="16" /></button>
              </div>
            </footer>
          </template>

          <div v-else-if="view === 'chart'" class="chart-view">
            <div class="form-field chart-metric">Chart metric
              <CompactDropdown v-model="chartMetric" label="Chart metric" :options="metricOptions" />
            </div>
            <div v-if="!charts.length" class="empty"><Icon name="chart" :size="30" /><strong>No data for this metric</strong></div>
            <div v-for="group in charts" :key="group.name" class="bar-row">
              <span>{{ display(group.name, dimension) }}</span>
              <div class="bar-track"><div :style="{ width: (charts[0].totals[chartMetric] ? group.totals[chartMetric] / charts[0].totals[chartMetric] * 100 : 0) + '%' }"></div></div>
              <strong>{{ display(group.totals[chartMetric], selectedMetric) }}</strong>
            </div>
          </div>

          <div v-else class="record-view">
            <div v-if="dataRows.length" ref="tableScroll" class="table-scroll" tabindex="0" aria-label="Record list">
              <table class="records-table">
                <thead><tr><th v-for="column in dataColumns" :key="column.key" scope="col">{{ column.label }}</th><th scope="col">Currency</th><th scope="col">Installs</th><th scope="col">Actions</th></tr></thead>
                <tbody><tr v-for="row in dataRows" :key="row.id">
                  <td v-for="column in dataColumns" :key="column.key">{{ display(row[column.key], column) }}</td>
                  <td>{{ row.currency }}</td><td>{{ display(row.installs, metricMap.installs) }}</td>
                  <td class="row-actions">
                    <span v-if="row.sample" class="sample-label">Sample</span>
                    <button class="icon-button" :aria-label="`Edit record for ${row.country}`" @click="openEntry(row)"><Icon name="edit" :size="16" /></button>
                    <button class="icon-button danger" :aria-label="`Delete record for ${row.country}`" @click="deleteEntry(row)"><Icon name="trash" :size="16" /></button>
                  </td>
                </tr></tbody>
              </table>
            </div>
            <div v-else class="empty">
              <Icon name="data" :size="30" />
              <strong>{{ rows.length ? 'No matching records' : 'No records yet' }}</strong>
              <span v-if="rows.length">Adjust the filters or add a record.</span>
            </div>
          </div>
        </section>
        <footer v-if="rows.some(row => row.sample)" class="sample-note">Sample records are included. Manage them in the <button class="text-button" @click="view = 'data'">Data</button> tab.</footer>
      </div>
    </main>
    <EntryForm v-if="entry" :initial="entry" :options="options" :error="storageError" @close="entry = null" @save="saveEntry" />
  </div>
</template>
