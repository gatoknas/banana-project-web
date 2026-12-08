<template>
  <div class="min-h-screen bg-emerald text-cream selection:bg-goldenrod selection:text-crimson antialiased">
    <div
      v-if="initializing"
      class="min-h-screen flex flex-col items-center justify-center gap-3 font-outfit"
    >
      <div class="w-10 h-10 rounded-full border-4 border-golden-title border-t-transparent animate-spin" />
      <span class="text-sm font-black uppercase tracking-wider text-cream/90">
        Verificando sesión...
      </span>
    </div>

    <transition v-else name="page-fade" mode="out-in">
      <LoginView
        v-if="!session"
        @login-success="handleLoginSuccess"
      />
      <DashboardView
        v-else
        :session="session"
        @logout="handleLogout"
      />
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import type { Session } from './types';
import LoginView from './views/LoginView.vue';
import DashboardView from './views/DashboardView.vue';
import {
  ensureValidSession,
  saveStoredSession,
  clearStoredSession,
  SESSION_EXPIRED_EVENT,
  SESSION_UPDATED_EVENT
} from './services/api';

const session = ref<Session | null>(null);
const initializing = ref<boolean>(true);

const onSessionExpired = () => {
  session.value = null;
};

const onSessionUpdated = (event: Event) => {
  const custom = event as CustomEvent<Session>;
  if (custom.detail) {
    session.value = custom.detail;
  }
};

onMounted(async () => {
  window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  window.addEventListener(SESSION_UPDATED_EVENT, onSessionUpdated);

  try {
    session.value = await ensureValidSession();
  } finally {
    initializing.value = false;
  }
});

onUnmounted(() => {
  window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  window.removeEventListener(SESSION_UPDATED_EVENT, onSessionUpdated);
});

const handleLoginSuccess = (newSession: Session) => {
  // Always persist storage before mutating reactive state
  saveStoredSession(newSession);
  session.value = newSession;
};

const handleLogout = () => {
  clearStoredSession();
  session.value = null;
};
</script>

<style>
/* Page-level transitions */
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
  transform: scale(0.98);
}
</style>
