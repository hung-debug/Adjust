<script setup>
import { onMounted, ref } from 'vue'
import CompactDropdown from './CompactDropdown.vue'
import Icon from './Icon.vue'
import { currencies, dimensions, metrics } from './report'

const props = defineProps({ initial: Object, options: Object, error: String })
const emit = defineEmits(['save', 'close'])
const dialog = ref()
const entry = ref({ ...props.initial })
onMounted(() => dialog.value.showModal())

function submit() {
  const row = { ...entry.value }
  for (const { key } of dimensions) row[key] = row[key].trim()
  for (const { key, computed } of metrics) {
    row[key] = computed && (row[key] === '' || row[key] == null) ? null : Number(row[key] || 0)
  }
  if (dimensions.some(({ key }) => !row[key])) return
  emit('save', row)
}
</script>

<template>
  <dialog ref="dialog" class="modal" aria-labelledby="entry-title" @cancel.prevent="emit('close')">
    <form @submit.prevent="submit">
      <header class="modal-head">
        <div>
          <h2 id="entry-title">{{ initial.id ? 'Edit record' : 'Add record' }}</h2>
          <p>Attribution details and performance metrics.</p>
        </div>
        <button type="button" class="icon-button" aria-label="Close" @click="emit('close')"><Icon name="cross" /></button>
      </header>
      <div class="modal-body">
        <fieldset>
          <legend>Record details</legend>
          <div class="form-grid">
            <div v-for="{ key, label } in dimensions" :key="key" class="form-field">{{ label }}
              <input v-if="key === 'date'" v-model="entry[key]" type="date" aria-label="Date" required />
              <CompactDropdown v-else v-model="entry[key]" :label="label" :options="options[key]" editable required pattern=".*\S.*" />
            </div>
            <div class="form-field">Currency
              <CompactDropdown v-model="entry.currency" label="Currency" :options="currencies" />
            </div>
          </div>
        </fieldset>
        <fieldset>
          <legend>Performance metrics</legend>
          <div class="form-grid">
            <label v-for="metric in metrics" :key="metric.key">{{ metric.label }}{{ metric.type === 'percent' ? ' (%)' : '' }}
              <input v-model="entry[metric.key]" type="number" :step="metric.type === 'count' ? 1 : 'any'"
                min="0" :placeholder="metric.computed ? 'Auto-calculated if blank' : '0'" />
            </label>
          </div>
        </fieldset>
      </div>
      <footer class="modal-foot">
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <button type="button" class="button" @click="emit('close')">Cancel</button>
        <button class="button primary" type="submit"><Icon name="check" :size="16" /> Save record</button>
      </footer>
    </form>
  </dialog>
</template>
