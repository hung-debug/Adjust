<script setup>
import { computed, nextTick, onUnmounted, ref, useId } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, required: true },
  label: { type: String, required: true },
  placeholder: { type: String, default: '' },
  editable: Boolean,
  required: Boolean,
  pattern: String,
})
const emit = defineEmits(['update:modelValue'])
const listId = useId()
const control = ref(null)
const field = ref(null)
const menu = ref(null)
const expanded = ref(false)
const query = ref('')
const active = ref(-1)
const items = computed(() => props.options.map(option => typeof option === 'object'
  ? option
  : { value: option, label: String(option) }))
const displayed = computed(() => {
  const search = query.value.trim().toLowerCase()
  return items.value.filter(option => option.label.toLowerCase().includes(search))
})
const selectedLabel = computed(() => items.value.find(option => option.value === props.modelValue)?.label ?? '')
const optionId = index => `${listId}-${index}`
const activeId = computed(() => expanded.value && active.value >= 0 ? optionId(active.value) : undefined)

function positionMenu() {
  const popup = menu.value
  const anchor = control.value.getBoundingClientRect()
  const { clientWidth, clientHeight } = document.documentElement
  const below = clientHeight - anchor.bottom - 12
  const above = anchor.top - 12
  const placeAbove = below < 216 && above > below
  popup.style.minWidth = `${Math.min(Math.max(anchor.width, 124), clientWidth - 16)}px`
  popup.style.maxHeight = `${Math.min(216, placeAbove ? above : below)}px`
  popup.style.top = placeAbove ? 'auto' : `${anchor.bottom + 5}px`
  popup.style.bottom = placeAbove ? `${clientHeight - anchor.top + 5}px` : 'auto'
  popup.style.left = `${Math.max(8, Math.min(anchor.left, clientWidth - popup.offsetWidth - 8))}px`
}

function revealActive() {
  nextTick(() => document.getElementById(optionId(active.value))?.scrollIntoView({ block: 'nearest' }))
}

function openMenu(search = '') {
  query.value = search
  active.value = displayed.value.findIndex(option => option.value === props.modelValue)
  if (!expanded.value) {
    menu.value.showPopover({ source: control.value })
    expanded.value = true
  }
  positionMenu()
  nextTick(() => {
    if (!expanded.value) return
    positionMenu()
    if (active.value >= 0) revealActive()
    else menu.value.scrollTop = 0
  })
}

function closeMenu() {
  if (menu.value?.matches(':popover-open')) menu.value.hidePopover()
  expanded.value = false
}

function toggleMenu() {
  if (expanded.value) closeMenu()
  else {
    field.value.focus()
    openMenu()
  }
}

function choose(option) {
  emit('update:modelValue', option.value)
  closeMenu()
  field.value.focus()
}

function onInput(event) {
  const text = event.target.value
  emit('update:modelValue', text)
  openMenu(text)
}

function onKeydown(event) {
  const { key } = event
  if (key === 'Tab') closeMenu()
  if (key === 'Escape' && expanded.value) {
    event.preventDefault()
    event.stopPropagation()
    closeMenu()
  }
  if (key === 'Enter' && expanded.value && active.value >= 0) {
    event.preventDefault()
    choose(displayed.value[active.value])
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault()
    if (!expanded.value) openMenu()
    const last = displayed.value.length - 1
    if (last < 0) return
    active.value = key === 'ArrowDown' ? Math.min(active.value + 1, last)
      : active.value < 0 ? last : Math.max(active.value - 1, 0)
    revealActive()
  }
}

function onViewportScroll(event) {
  if (!menu.value?.contains(event.target)) closeMenu()
}

function removeViewportListeners() {
  window.removeEventListener('scroll', onViewportScroll, true)
  window.removeEventListener('resize', closeMenu)
}

function onToggle(event) {
  expanded.value = event.newState === 'open'
  if (expanded.value) {
    window.addEventListener('scroll', onViewportScroll, true)
    window.addEventListener('resize', closeMenu)
  } else removeViewportListeners()
}

onUnmounted(removeViewportListeners)
</script>

<template>
  <div class="compact-dropdown">
    <div ref="control" class="dropdown-control" :class="{ 'dropdown-editable': editable }">
      <template v-if="editable">
        <input ref="field" type="text" role="combobox" :aria-label="label" :aria-controls="listId"
          :aria-expanded="expanded" :aria-activedescendant="activeId" aria-autocomplete="list"
          :value="modelValue" :placeholder="placeholder" :required="required" :pattern="pattern"
          autocomplete="off" @click="!expanded && openMenu()" @input="onInput" @keydown="onKeydown" />
        <button type="button" tabindex="-1" class="dropdown-arrow" :aria-label="`Toggle ${label} options`"
          @mousedown.prevent @click="toggleMenu"><Icon name="chevron" :size="12" /></button>
      </template>
      <button v-else ref="field" type="button" role="combobox" class="dropdown-trigger"
        :aria-label="selectedLabel ? `${label}: ${selectedLabel}` : label" :aria-controls="listId"
        :aria-expanded="expanded" :aria-activedescendant="activeId"
        @click="toggleMenu" @keydown="onKeydown">
        <span>{{ selectedLabel || placeholder }}</span><Icon name="chevron" :size="12" />
      </button>
    </div>
    <div ref="menu" class="dropdown-menu" popover @toggle="onToggle">
      <ul :id="listId" role="listbox" :aria-label="label">
        <li v-for="(option, index) in displayed" :id="optionId(index)" :key="option.value" role="option"
          :aria-selected="modelValue === option.value" :class="{ highlighted: index === active }"
          @mousedown.prevent @click="choose(option)">
          <span>{{ option.label }}</span>
          <Icon v-if="modelValue === option.value" name="check" :size="13" />
        </li>
      </ul>
      <div v-if="!displayed.length" class="dropdown-empty" role="status">No matches</div>
    </div>
  </div>
</template>

<style scoped>
.compact-dropdown { min-width: 0; font-size: inherit; }
.dropdown-control { display: flex; width: 100%; min-width: 0; min-height: var(--dropdown-height, 34px); background: var(--dropdown-bg, #fff); border: 1px solid var(--dropdown-border, #d5e2dd); border-radius: var(--dropdown-radius, 6px); color: #18322c; }
.dropdown-trigger, .dropdown-editable input, .dropdown-arrow { border: 0; background: transparent; color: inherit; font-size: inherit; }
.dropdown-trigger { display: flex; align-items: center; justify-content: space-between; gap: 5px; width: 100%; min-width: 0; padding: 0 5px; text-align: left; border-radius: inherit; }
.dropdown-trigger span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dropdown-trigger svg, .dropdown-arrow svg { flex: none; color: #526d64; }
.dropdown-editable input { width: 100%; min-width: 0; min-height: 0; padding: 2px 0 2px 6px; border-radius: 0; }
.dropdown-editable input::placeholder { color: #59706a; opacity: 1; }
.dropdown-editable:focus-within, .dropdown-trigger:focus-visible { outline: 2px solid #16a184; outline-offset: 1px; }
.dropdown-editable input:focus-visible { outline: none; }
.dropdown-arrow { display: grid; place-items: center; padding: 0 5px; }
.dropdown-menu { position: fixed; inset: auto; width: max-content; max-width: min(248px, calc(100vw - 16px)); max-height: 216px; margin: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #b5c9c1 transparent; border: 1px solid #d8e6e0; border-radius: 8px; padding: 3px; background: #fff; color: #18322c; box-shadow: 0 6px 18px #18322c24; }
.dropdown-menu ul { margin: 0; padding: 0; list-style: none; }
.dropdown-menu li, .dropdown-empty { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; padding: 4px 7px; border-radius: 4px; font-size: 13px; font-weight: 500; line-height: 1.25; overflow-wrap: anywhere; }
.dropdown-menu li { cursor: pointer; }
.dropdown-menu li[aria-selected="true"] { color: #065e4f; font-weight: 650; }
.dropdown-menu li.highlighted, .dropdown-menu li:hover { background: #e9f5ef; }
.dropdown-menu li svg { flex: none; }
.dropdown-empty { color: #59706a; }
@media (prefers-reduced-motion: no-preference) {
  .dropdown-menu:popover-open { animation: dropdown-in .13s ease-out; }
  .dropdown-menu li { transition: background-color .12s ease-out; }
}
@keyframes dropdown-in {
  from { opacity: 0; transform: translateY(-2px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
