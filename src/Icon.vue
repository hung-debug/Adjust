<script setup>
defineProps({ name: String, size: { type: Number, default: 18 } })

const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  table: 'M3 5h18v14H3z M3 10h18 M9 10v9',
  chart: 'M4 4v16h16 M8 15v2 M12 11v6 M16 7v10 M20 4v13',
  data: 'M4 6c0-2 3.6-3 8-3s8 1 8 3-3.6 3-8 3-8-1-8-3z M4 6v6c0 2 3.6 3 8 3s8-1 8-3V6 M4 12v6c0 2 3.6 3 8 3s8-1 8-3v-6',
  plus: 'M12 5v14M5 12h14',
  download: 'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  upload: 'M12 15V3m-4 4 4-4 4 4M4 16v4h16v-4',
  sliders: 'M4 7h7m4 0h5M4 17h3m4 0h9 M11 4v6 M7 14v6',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
  chevron: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  search: 'M15.5 15.5 21 21 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  sort: 'm9 9 3-3 3 3m-6 6 3 3 3-3',
  filter: 'M3 5h18l-7 8v5l-4 2v-7z',
  check: 'm5 12 4 4L19 6',
  cross: 'm6 6 12 12M18 6 6 18',
  edit: 'm4 16 12-12 4 4L8 20H4z M13 7l4 4',
  trash: 'M4 7h16m-14 0 1 13h10l1-13M9 7V4h6v3m-5 4v5m4-5v5',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  coin: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v10m3-8h-4a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9',
  mouse: 'm5 4 14 9-7 1-3 6L5 4z',
  columns: 'M3 5h18v14H3z M9 5v14 M15 5v14',
}
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
