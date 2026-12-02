<script setup lang="ts">
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import type { PriceSeries } from '@/types/api'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend)

// One line per supplier item; x = purchase dates (union across series), y = price per unit.
const props = defineProps<{ series: PriceSeries[]; unitLabel: string; currency?: string }>()

const COLORS = ['#1f6f5c', '#d9822b', '#3b6fb6', '#a23b72', '#6b8f23', '#7a5c3e']

const data = computed<ChartData<'line', (number | null)[], string>>(() => {
  const dates = [...new Set(props.series.flatMap((s) => s.points.map((p) => p.date)))].sort()
  return {
    labels: dates,
    datasets: props.series.map((s, i) => {
      const byDate = new Map(s.points.map((p) => [p.date, Number(p.norm_unit_price)]))
      const color = COLORS[i % COLORS.length]!
      return {
        label: `${s.vendor_name} · ${s.raw_desc}`,
        data: dates.map((d) => byDate.get(d) ?? null),
        borderColor: color,
        backgroundColor: color,
        spanGaps: true,
        tension: 0.2,
        pointRadius: 4,
      }
    }),
  }
})

const options = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'nearest', intersect: false },
  plugins: {
    legend: { position: 'bottom' },
    tooltip: {
      callbacks: {
        label: (ctx) =>
          `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(2)} ${props.currency ?? ''}/${props.unitLabel}`,
      },
    },
  },
  scales: {
    y: {
      beginAtZero: false,
      title: { display: true, text: `${props.currency ?? ''}/${props.unitLabel}` },
    },
  },
}))
</script>

<template>
  <div class="chart-box" data-test="price-chart">
    <Line :data="data" :options="options" />
  </div>
</template>

<style scoped>
.chart-box {
  position: relative;
  height: 18rem;
}
</style>
