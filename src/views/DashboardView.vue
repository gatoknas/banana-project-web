<template>
  <div class="min-h-screen bg-emerald font-outfit text-cream flex flex-col">
    <!-- Navbar -->
    <header class="border-b-6 border-golden-title bg-crimson px-4 py-3 sticky top-0 z-50 shadow-retro">
      <div class="max-w-7xl mx-auto grid grid-cols-3 items-center gap-2">
        <!-- Left: Brand Logo -->
        <div class="flex items-center justify-start">
          <button
            type="button"
            class="flex items-center gap-2 focus:outline-none group"
            title="Ir al Panel Ejecutivo"
            @click="selectTab('home')"
          >
            <img
              src="/ayurami-logo.png"
              alt="Ayurami Logo"
              class="h-10 md:h-12 object-contain transition-transform duration-150 group-hover:scale-105"
            />
          </button>
        </div>

        <!-- Center: Main Title -->
        <div class="flex items-center justify-center text-center">
          <span class="text-lg sm:text-2xl md:text-3xl font-black text-golden-title tracking-wider uppercase drop-shadow">
            Administración
          </span>
        </div>

        <!-- Right: User Profile, Logout & Right-Side Menu Toggle Button -->
        <div class="flex items-center justify-end gap-2 sm:gap-3">
          <div class="hidden md:flex flex-col text-right">
            <span class="font-black text-cream text-sm leading-tight">{{ session.user.name }}</span>
            <span class="text-xs text-goldenrod font-bold leading-tight">{{ session.user.role }}</span>
          </div>
          <img
            :src="session.user.avatar"
            alt="Avatar"
            class="hidden sm:block h-10 w-10 rounded-full border-2 border-black bg-cream p-0.5 shrink-0"
          />
          <button
            type="button"
            class="retro-btn-yellow py-1.5 px-3 text-sm border-2 font-black shadow-retro-sm cursor-pointer"
            @click="handleLogout"
          >
            Salir
          </button>

          <!-- Toggle Right-Side Navigation Menu Button -->
          <button
            type="button"
            class="retro-btn-yellow py-1.5 px-3 text-sm border-2 font-black shadow-retro-sm flex items-center gap-2 cursor-pointer"
            :aria-expanded="isMenuOpen"
            aria-controls="right-navigation-drawer"
            title="Abrir o cerrar menú de navegación"
            @click="toggleMenu"
          >
            <svg
              v-if="!isMenuOpen"
              class="w-5 h-5 text-crimson"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.75" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <svg
              v-else
              class="w-5 h-5 text-crimson"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.75" d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span class="hidden sm:inline">Menú</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Right-Side Collapsible Navigation Menu Bar -->
    <transition name="backdrop-fade">
      <div
        v-if="isMenuOpen"
        class="fixed inset-0 bg-black/60 backdrop-blur-xs z-40"
        aria-hidden="true"
        @click="closeMenu"
      />
    </transition>

    <transition name="drawer-slide-right">
      <aside
        v-if="isMenuOpen"
        id="right-navigation-drawer"
        class="fixed top-0 right-0 h-full w-72 sm:w-80 bg-crimson border-l-6 border-golden-title shadow-retro z-50 flex flex-col"
        aria-label="Menú principal de navegación"
      >
        <!-- Drawer Header -->
        <div class="flex items-center justify-between px-5 py-4 border-b-4 border-black bg-black/20">
          <span class="text-xl font-black text-golden-title uppercase tracking-wider">
            Navegación
          </span>
          <button
            type="button"
            class="retro-btn-yellow p-1.5 rounded-xl border-2 font-black shadow-retro-sm cursor-pointer"
            title="Cerrar menú"
            @click="closeMenu"
          >
            <svg class="w-4 h-4 text-crimson" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.75" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Ordered Navigation Links: Panel, Ventas, Compras, Productos, Proveedores, Usuarios -->
        <nav class="p-4 flex flex-col gap-2.5 overflow-y-auto">
          <button
            v-for="item in navItems"
            :key="item.id"
            type="button"
            :class="activeTab === item.id ? 'retro-nav-link-active w-full text-left flex items-center justify-between' : 'retro-nav-link w-full text-left flex items-center justify-between border-2 border-transparent hover:border-black'"
            :aria-current="activeTab === item.id ? 'page' : undefined"
            @click="selectTab(item.id)"
          >
            <span>{{ item.label }}</span>
            <span
              v-if="activeTab === item.id"
              class="text-xs font-black uppercase bg-crimson text-golden-title px-2 py-0.5 rounded-md border border-black"
            >
              Activo
            </span>
          </button>
        </nav>

        <!-- Account & Security Shortcut (Authentik Self-Service) -->
        <div class="mt-auto p-4 border-t-4 border-black bg-black/20">
          <a
            :href="authentikUserSettingsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="retro-btn-yellow w-full py-2.5 px-3 text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 border-2 shadow-retro-sm"
            @click="closeMenu"
          >
            <span>🔐</span>
            <span>Mi Cuenta / Seguridad</span>
          </a>
        </div>
      </aside>
    </transition>

    <!-- Main Content Area -->
    <main class="flex-grow max-w-7xl w-full mx-auto p-4 md:p-6">
      <transition name="fade" mode="out-in">
        <!-- Dashboard Overview Tab -->
        <div v-if="activeTab === 'home'" class="space-y-6">
          <!-- Top Title Bar & Global Period Selector -->
          <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b-4 border-black pb-4">
            <div>
              <h1 class="text-3xl md:text-4xl font-black text-golden-title tracking-wide uppercase drop-shadow">
                Panel Ejecutivo
              </h1>
              <p class="text-cream/90 font-bold text-sm">
                Métricas del negocio, evolución de ingresos e inventario en tiempo real
              </p>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <!-- Period Selector -->
              <div class="flex items-center space-x-1 bg-black/40 p-1.5 rounded-2xl border-2 border-black/50">
                <button
                  v-for="p in periodButtons"
                  :key="p.value"
                  class="px-3 py-1.5 text-xs font-black rounded-xl transition-all font-outfit"
                  :class="selectedPeriod === p.value ? 'bg-golden-title text-crimson shadow-retro-sm border-2 border-black scale-105' : 'text-cream/80 hover:text-cream'"
                  @click="changePeriod(p.value)"
                >
                  {{ p.label }}
                </button>
              </div>

              <!-- Reload Button -->
              <button
                class="retro-btn-yellow p-2 rounded-xl border-2 font-bold shadow-retro-sm flex items-center justify-center cursor-pointer"
                title="Recargar datos del dashboard"
                :disabled="loading"
                @click="reloadAllDashboardData"
              >
                <svg
                  class="w-4 h-4 text-crimson"
                  :class="{ 'animate-spin': loading }"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Hero: the revenue / "today" moment is the loudest element -->
          <RevenueCard ref="revenueCardRef" class="col-span-full" @synced="loadDashboardStats" />

          <!-- Error Alert if API Fails -->
          <div
            v-if="errorMessage"
            class="p-4 bg-crimson border-4 border-black rounded-2xl shadow-retro flex items-center justify-between text-cream font-bold text-sm"
          >
            <span>{{ errorMessage }}</span>
            <button
              class="retro-btn-yellow text-xs px-3 py-1"
              @click="loadDashboardStats"
            >
              Reintentar
            </button>
          </div>

          <!-- ROW 1: Real-Time Executive KPI Cards -->
          <KPICardsRow
            :kpis="stats?.kpis"
            :loading="loading"
            @navigate="selectTab($event as TabId)"
          />

          <!-- ROW 2: Revenue Trend (2/3) + Payment Method Distribution (1/3) -->
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div class="lg:col-span-2">
              <RevenueTrendChart
                v-model="selectedPeriod"
                :timeline="stats?.salesTimeline || []"
                :loading="loading"
              />
            </div>
            <div class="lg:col-span-1">
              <PaymentMethodChart
                :breakdown="stats?.paymentMethodBreakdown || []"
                :loading="loading"
              />
            </div>
          </div>

          <!-- ROW 3: Top Products (1/2) + Sales by Category (1/2) -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TopProductsChart
              :products="stats?.topProducts || []"
              :loading="loading"
            />
            <CategoryDistributionChart
              :categories="stats?.categoryBreakdown || []"
              :loading="loading"
            />
          </div>

          <!-- ROW 4: Purchases vs Sales Trend (2/3) + Inventory Stock Alerts (1/3) -->
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div class="lg:col-span-2">
              <PurchasesVsSalesChart
                :data="stats?.purchasesVsSales || []"
                :loading="loading"
              />
            </div>
            <div class="lg:col-span-1">
              <InventoryAlertsChart
                :alerts="stats?.inventoryAlerts || []"
                :loading="loading"
                @navigate="selectTab($event as TabId)"
              />
            </div>
          </div>

        </div>

        <!-- Products View Tab -->
        <div v-else-if="activeTab === 'products'">
          <ProductsView />
        </div>

        <!-- Suppliers View Tab -->
        <div v-else-if="activeTab === 'proveedores'">
          <SuppliersView />
        </div>

        <!-- Purchases View Tab -->
        <div v-else-if="activeTab === 'compras'">
          <PurchasesView />
        </div>

        <!-- Sales View Tab -->
        <div v-else-if="activeTab === 'ventas'">
          <SalesView />
        </div>

        <!-- Users View Tab -->
        <div v-else-if="activeTab === 'users'">
          <UsersView />
        </div>
      </transition>
    </main>

    <!-- Footer -->
    <footer class="border-t-4 border-black bg-crimson/80 text-cream/70 text-center py-4 text-xs font-bold tracking-wider mt-auto">
      Plataforma Ayurami Web. Todos los derechos reservados © 2026
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import type { Session, DashboardStats } from '../types';
import ProductsView from './ProductsView.vue';
import UsersView from './UsersView.vue';
import SuppliersView from './SuppliersView.vue';
import PurchasesView from './PurchasesView.vue';
import SalesView from './SalesView.vue';
import RevenueCard from '../components/RevenueCard.vue';

// New ECharts Dashboard Components
import KPICardsRow from '../components/dashboard/KPICardsRow.vue';
import RevenueTrendChart from '../components/dashboard/RevenueTrendChart.vue';
import PaymentMethodChart from '../components/dashboard/PaymentMethodChart.vue';
import TopProductsChart from '../components/dashboard/TopProductsChart.vue';
import CategoryDistributionChart from '../components/dashboard/CategoryDistributionChart.vue';
import PurchasesVsSalesChart from '../components/dashboard/PurchasesVsSalesChart.vue';
import InventoryAlertsChart from '../components/dashboard/InventoryAlertsChart.vue';

import { dashboardService } from '../services/dashboardService';
import { getAuthentikUserSettingsUrl } from '../services/oidc';

const props = defineProps<{
  session: Session;
}>();

const emit = defineEmits<{
  (e: 'logout'): void;
}>();

type TabId = 'home' | 'ventas' | 'compras' | 'products' | 'proveedores' | 'users';

const authentikUserSettingsUrl = getAuthentikUserSettingsUrl();
const activeTab = ref<TabId>('home');
const isMenuOpen = ref<boolean>(false);

const navItems = computed<Array<{ id: TabId; label: string }>>(() => {
  const items: Array<{ id: TabId; label: string }> = [
    { id: 'home', label: 'Panel' },
    { id: 'ventas', label: 'Ventas' },
    { id: 'compras', label: 'Compras' },
    { id: 'products', label: 'Productos' },
    { id: 'proveedores', label: 'Proveedores' }
  ];
  if (props.session.user.role === 'Administrador' || props.session.user.role === 'ayurami-admin') {
    items.push({ id: 'users', label: 'Usuarios' });
  }
  return items;
});

const toggleMenu = () => {
  isMenuOpen.value = !isMenuOpen.value;
};

const closeMenu = () => {
  isMenuOpen.value = false;
};

const selectTab = (tab: TabId) => {
  activeTab.value = tab;
  closeMenu();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isMenuOpen.value) {
    closeMenu();
  }
};

const selectedPeriod = ref<string>('30d');
const loading = ref<boolean>(false);
const errorMessage = ref<string>('');
const stats = ref<DashboardStats | null>(null);
const revenueCardRef = ref<{ refresh: () => Promise<void> } | null>(null);

const periodButtons = [
  { label: '7 Días', value: '7d' },
  { label: '30 Días', value: '30d' },
  { label: '90 Días', value: '90d' }
];

const computeDateRange = (period: string): { from: string; to: string } => {
  const today = new Date();
  const to = today.toISOString().split('T')[0];

  const fromDate = new Date(today);
  if (period === '7d') {
    fromDate.setDate(today.getDate() - 7);
  } else if (period === '90d') {
    fromDate.setDate(today.getDate() - 90);
  } else {
    // 30d default
    fromDate.setDate(today.getDate() - 30);
  }

  const from = fromDate.toISOString().split('T')[0];
  return { from, to };
};

const loadDashboardStats = async () => {
  loading.value = true;
  errorMessage.value = '';
  try {
    const { from, to } = computeDateRange(selectedPeriod.value);
    stats.value = await dashboardService.getDashboardStats(from, to);
  } catch (err: unknown) {
    errorMessage.value = (err as Error).message || 'Error al cargar las estadísticas del panel.';
  } finally {
    loading.value = false;
  }
};

const reloadAllDashboardData = async () => {
  await Promise.all([
    loadDashboardStats(),
    revenueCardRef.value ? revenueCardRef.value.refresh() : Promise.resolve()
  ]);
};

const changePeriod = (val: string) => {
  if (selectedPeriod.value === val) return;
  selectedPeriod.value = val;
  loadDashboardStats();
};

watch(selectedPeriod, () => {
  loadDashboardStats();
});

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  loadDashboardStats();
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});

const handleLogout = () => {
  closeMenu();
  emit('logout');
};
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.backdrop-fade-enter-active,
.backdrop-fade-leave-active {
  transition: opacity 0.25s ease;
}

.backdrop-fade-enter-from,
.backdrop-fade-leave-to {
  opacity: 0;
}

.drawer-slide-right-enter-active,
.drawer-slide-right-leave-active {
  transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.drawer-slide-right-enter-from,
.drawer-slide-right-leave-to {
  transform: translateX(100%);
}
</style>
