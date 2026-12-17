<template>
  <div class="retro-panel-white flex flex-col justify-between h-full">
    <div class="pb-4 border-b-2 border-gray-100">
      <h3 class="text-base font-black text-ink font-outfit tracking-wide">Compras vs Ventas Mensuales</h3>
      <p class="text-xs text-gray-500 font-medium">Comparativo mensual de gastos en insumos vs ingresos generados</p>
    </div>

    <div class="mt-4 flex-1 min-h-[300px]">
      <EChart :option="chartOption" :loading="loading" :empty="isEmpty" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import type { EChartsCallbackDataParams } from './echarts-types';
import EChart from '../charts/EChart.vue';
import type { PurchasesVsSalesEntry } from '../../types';
import { useRetroChartTheme } from '../../composables/useChart';

const SPANISH_MONTHS_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
] as const;

const SPANISH_MONTHS_LONG = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
] as const;

function formatSpanishMonth(monthStr: string, long = false): string {
  const parts = monthStr.split('-');
  if (parts.length < 2) return monthStr;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(year) || Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthStr;
  }
  const names = long ? SPANISH_MONTHS_LONG : SPANISH_MONTHS_SHORT;
  return `${names[monthIdx]} ${year}`;
}

const props = defineProps<{
  data: PurchasesVsSalesEntry[];
  loading?: boolean;
}>();

const { baseTooltip, baseGrid, formatCOP, formatCompactCOP } = useRetroChartTheme();

const isEmpty = computed<boolean>(() => {
  if (!props.data || props.data.length === 0) return true;
  return props.data.every((d) => d.purchases === 0 && d.sales === 0);
});

const formatCompactValueLabel = (params: EChartsCallbackDataParams): string => {
  const raw = Array.isArray(params.value) ? params.value[1] : params.value;
  const val = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(val) || val <= 0) return '';
  return formatCompactCOP(val);
};

const chartOption = computed<EChartsOption>(() => {
  const entries = props.data || [];
  const shortMonths = entries.map((d) => formatSpanishMonth(d.month, false));
  const longMonths = entries.map((d) => formatSpanishMonth(d.month, true));
  const purchases = entries.map((d) => d.purchases);
  const sales = entries.map((d) => d.sales);

  return {
    tooltip: {
      ...baseTooltip,
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      formatter: (params: EChartsCallbackDataParams | EChartsCallbackDataParams[]) => {
        const first = Array.isArray(params) ? params[0] : params;
        if (!first) return '';
        const idx = first.dataIndex;
        const m = longMonths[idx] ?? '';
        const p = purchases[idx] ?? 0;
        const s = sales[idx] ?? 0;
        const margin = s - p;
        const marginPctLabel =
          s > 0
            ? ` (${((margin / s) * 100).toFixed(1)}%)`
            : p > 0
            ? ' (—)'
            : ' (0.0%)';

        return `
          <div class="p-1">
            <div class="font-bold text-xs text-[#2d3748] mb-1">Mes: ${m}</div>
            <div class="text-xs text-[#1a6b52] font-bold">Ventas: ${formatCOP(s)}</div>
            <div class="text-xs text-[#c0392b] font-bold">Compras: ${formatCOP(p)}</div>
            <div class="mt-1 pt-1 border-t border-[#e2e8f0] text-xs font-black ${
              margin >= 0 ? 'text-[#1a6b52]' : 'text-[#c0392b]'
            }">
              Margen Bruto: ${formatCOP(margin)}${marginPctLabel}
            </div>
          </div>
        `;
      }
    },
    grid: {
      ...baseGrid,
      top: '18%',
      bottom: '12%'
    },
    legend: {
      orient: 'horizontal',
      bottom: '0%',
      icon: 'circle',
      textStyle: {
        fontFamily: 'Outfit, sans-serif',
        fontSize: 11,
        color: '#2d3748',
        fontWeight: 'bold'
      }
    },
    xAxis: {
      type: 'category',
      data: shortMonths,
      axisLine: { lineStyle: { color: '#2d3748', width: 2 } },
      axisTick: { show: false },
      axisLabel: {
        color: '#4a5568',
        fontFamily: 'Outfit, sans-serif',
        fontSize: 11,
        fontWeight: '600'
      }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
      axisLabel: {
        color: '#718096',
        fontFamily: 'Outfit, sans-serif',
        fontSize: 10,
        formatter: (val: number) => formatCompactCOP(val)
      }
    },
    series: [
      {
        name: 'Compras (Gasto)',
        type: 'bar',
        barMaxWidth: 52,
        data: purchases,
        itemStyle: {
          color: '#dd6b20',
          borderColor: '#2d3748',
          borderWidth: 1.5,
          borderRadius: [4, 4, 0, 0]
        },
        label: {
          show: true,
          position: 'top',
          distance: 6,
          color: '#9c4221',
          fontFamily: 'Outfit, sans-serif',
          fontSize: 11,
          fontWeight: 'bold',
          formatter: formatCompactValueLabel
        },
        labelLayout: {
          moveOverlap: 'shiftY'
        }
      },
      {
        name: 'Ventas (Ingresos)',
        type: 'line',
        data: sales,
        smooth: true,
        symbolSize: 8,
        itemStyle: {
          color: '#1a6b52',
          borderColor: '#2d3748',
          borderWidth: 2
        },
        lineStyle: {
          width: 3,
          color: '#1a6b52'
        },
        label: {
          show: true,
          position: 'top',
          distance: 10,
          color: '#1a6b52',
          backgroundColor: 'rgba(255, 252, 246, 0.92)',
          borderColor: '#1a6b52',
          borderWidth: 1,
          borderRadius: 4,
          padding: [2, 5],
          fontFamily: 'Outfit, sans-serif',
          fontSize: 11,
          fontWeight: 'bold',
          formatter: formatCompactValueLabel
        },
        labelLayout: {
          moveOverlap: 'shiftY'
        }
      }
    ]
  };
});
</script>
