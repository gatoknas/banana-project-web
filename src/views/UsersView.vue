<template>
  <div class="space-y-6">
    <!-- View Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-black pb-4">
      <div>
        <h2 class="text-3xl font-black text-golden-title tracking-wide uppercase">
          Directorio de Personal
        </h2>
        <p class="text-cream/80 font-bold">
          Consulta los usuarios sincronizados en Ayurami y gestiona contraseñas, roles y MFA en Authentik.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="retro-btn-emerald py-2.5 px-4 text-sm font-black uppercase border-2 shadow-retro-sm cursor-pointer"
          :disabled="isLoading"
          @click="fetchUsers"
        >
          Actualizar
        </button>
        <a
          :href="authentikAdminUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="retro-btn-yellow flex items-center justify-center gap-2"
        >
          <span>🔐</span>
          <span>Gestionar en Authentik</span>
        </a>
      </div>
    </div>

    <!-- Authentik Central IAM Notice -->
    <div class="retro-panel-cream border-4 border-black flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="text-black/85 font-bold text-sm leading-relaxed">
        <span class="font-black text-crimson uppercase mr-1">Gestión centralizada:</span>
        La creación de cuentas, invitaciones, recuperación de contraseñas, roles (<code class="font-black">ayurami-admin</code> / <code class="font-black">ayurami-salesperson</code>) y MFA se administran desde la consola de Authentik. Los cambios se sincronizan automáticamente al iniciar sesión.
      </div>
    </div>

    <!-- Filters and Search -->
    <div class="retro-panel-crimson">
      <div class="flex flex-col md:flex-row gap-4">
        <div class="flex-grow">
          <label for="search-user" class="block text-goldenrod font-extrabold text-sm mb-1">Buscar Usuario</label>
          <input
            id="search-user"
            v-model="searchQuery"
            type="text"
            placeholder="Filtrar por nombre, usuario o correo..."
            class="retro-input !bg-cream/90"
          />
        </div>
        <div class="w-full md:w-64">
          <label for="role-filter" class="block text-goldenrod font-extrabold text-sm mb-1">Rol</label>
          <select
            id="role-filter"
            v-model="selectedRole"
            class="retro-input !bg-cream/90"
          >
            <option value="Todos">Todos los Roles</option>
            <option value="Administrador">Administrador</option>
            <option value="Vendedor">Vendedor</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Error State -->
    <div v-if="errorMessage && !isLoading" class="bg-crimson text-cream border-4 border-black rounded-xl p-4 font-bold flex items-center justify-between gap-3 shadow-retro-sm">
      <span>⚠️ {{ errorMessage }}</span>
      <button
        type="button"
        class="retro-btn-yellow py-1.5 px-3 text-xs font-black uppercase border-2"
        @click="fetchUsers"
      >
        Reintentar
      </button>
    </div>

    <!-- Users Grid -->
    <div v-if="!isLoading && filteredUsers.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div
        v-for="user in filteredUsers"
        :key="user.id"
        class="retro-panel-cream flex flex-col justify-between"
      >
        <div>
          <!-- User header card with avatar -->
          <div class="flex items-center gap-4 mb-4">
            <img
              :src="user.avatar || 'https://api.dicebear.com/7.x/pixel-art/svg?seed=' + user.username"
              alt="User Avatar"
              class="h-16 w-16 rounded-full border-4 border-black bg-cream p-1 shrink-0"
            />
            <div class="min-w-0">
              <h3 class="text-xl font-black text-crimson uppercase tracking-wide truncate">
                {{ user.name }}
              </h3>
              <p class="text-black/70 font-semibold text-sm truncate">
                @{{ user.username }}
              </p>
              <p v-if="user.email" class="text-black/60 font-medium text-xs truncate">
                {{ user.email }}
              </p>
            </div>
          </div>

          <!-- Badges -->
          <div class="flex flex-wrap gap-2">
            <!-- Role badge -->
            <span
              class="border-2 border-black rounded-lg px-2.5 py-0.5 text-xs font-black uppercase"
              :class="{
                'bg-crimson text-cream': user.role === 'Administrador',
                'bg-goldenrod text-black': user.role === 'Vendedor'
              }"
            >
              {{ user.role }}
            </span>
            <!-- Status badge -->
            <span
              class="border-2 border-black rounded-lg px-2.5 py-0.5 text-xs font-black uppercase flex items-center gap-1.5"
              :class="user.status === 'Activo' ? 'bg-emerald text-cream' : 'bg-black/30 text-black/80'"
            >
              <span class="w-1.5 h-1.5 rounded-full inline-block" :class="user.status === 'Activo' ? 'bg-cream' : 'bg-black'"></span>
              {{ user.status }}
            </span>
            <!-- Authentik OIDC linkage badge -->
            <span
              class="border-2 border-black rounded-lg px-2.5 py-0.5 text-xs font-black uppercase"
              :class="user.externalSub ? 'bg-golden-title text-crimson' : 'bg-black/15 text-black/70'"
            >
              {{ user.externalSub ? 'Authentik OIDC' : 'Pendiente OIDC' }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="retro-panel-yellow text-center py-12 flex flex-col items-center justify-center gap-4">
      <div class="relative w-16 h-16">
        <div class="w-16 h-16 rounded-full border-8 border-crimson/20 border-t-8 border-t-crimson animate-spin"></div>
        <div class="absolute inset-0 m-auto w-4 h-4 bg-golden-title rounded-full border-2 border-black"></div>
      </div>
      <p class="text-2xl font-black text-crimson uppercase tracking-wider animate-pulse">Cargando...</p>
    </div>

    <!-- Empty State -->
    <div v-if="!isLoading && !errorMessage && filteredUsers.length === 0" class="retro-panel-yellow text-center py-12">
      <p class="text-2xl font-black text-crimson uppercase mb-2">No se encontraron usuarios</p>
      <p class="font-bold text-crimson/80">Intenta cambiando los términos de búsqueda o filtros de rol.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import type { User } from '../types';
import { api } from '../services/api';
import { getAuthentikAdminUrl } from '../services/oidc';
import { logger } from '../utils/logger';

interface ApiUserDTO {
  id: number;
  fullName: string;
  username: string;
  email?: string | null;
  externalSub?: string | null;
  role: string;
  isActive: boolean;
}

const authentikAdminUrl = getAuthentikAdminUrl();
const users = ref<User[]>([]);
const isLoading = ref(true);
const errorMessage = ref('');

// Controls
const searchQuery = ref('');
const selectedRole = ref('Todos');

const fetchUsers = async () => {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const rawUsers = await api.get<ApiUserDTO[]>('/api/v1/users');
    users.value = rawUsers.map((u) => ({
      id: String(u.id),
      name: u.fullName,
      email: u.email || '',
      username: u.username,
      externalSub: u.externalSub || undefined,
      role: u.role === 'ayurami-admin' ? 'Administrador' : 'Vendedor',
      status: u.isActive ? 'Activo' : 'Inactivo',
      avatar: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=' + encodeURIComponent(u.username)
    }));
  } catch (err: unknown) {
    logger.error('users_directory_fetch_failed', 'Error fetching users directory', err);
    errorMessage.value = err instanceof Error
      ? err.message
      : 'No se pudo cargar el directorio de usuarios.';
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => {
  fetchUsers();
});

const filteredUsers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  return users.value.filter((u) => {
    const matchesSearch =
      !query ||
      u.name.toLowerCase().includes(query) ||
      (u.username || '').toLowerCase().includes(query) ||
      (u.email || '').toLowerCase().includes(query);
    const matchesRole = selectedRole.value === 'Todos' || u.role === selectedRole.value;
    return matchesSearch && matchesRole;
  });
});
</script>
