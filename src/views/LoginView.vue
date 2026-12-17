<template>
  <div class="min-h-screen flex flex-col items-center justify-center bg-emerald p-4 font-outfit">
    <!-- Header/Logo container -->
    <div class="mb-8">
      <img src="/ayurami-logo.png" alt="Ayurami Logo" class="h-32 md:h-44 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.3)]" />
    </div>

    <!-- Retro Login Card -->
    <div class="retro-panel-cream w-full max-w-md">
      <h2 class="text-3xl font-black text-crimson text-center mb-6 tracking-wide uppercase">
        Acceso al Sistema
      </h2>

      <!-- Alert messages -->
      <transition enter-active-class="transition duration-200 ease-out"
                  enter-from-class="transform -translate-y-2 opacity-0"
                  enter-to-class="transform translate-y-0 opacity-100"
                  leave-active-class="transition duration-150 ease-in"
                  leave-from-class="transform translate-y-0 opacity-100"
                  leave-to-class="transform -translate-y-2 opacity-0">
        <div v-if="errorMessage" class="bg-crimson text-cream border-4 border-black rounded-xl p-3 mb-5 font-bold flex items-center shadow-retro-sm">
          <span class="mr-2 text-xl">⚠️</span>
          <span>{{ errorMessage }}</span>
        </div>
      </transition>

      <!-- Primary Authentik OIDC PKCE Sign-In -->
      <div v-if="oidcEnabled" class="space-y-4">
        <button
          type="button"
          class="retro-btn-yellow w-full block text-xl py-4 uppercase tracking-wider"
          :disabled="isLoading"
          @click="handleOidcLogin"
        >
          <span v-if="isLoading && authFlow === 'oidc'" class="flex items-center justify-center">
            <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-crimson" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Redirigiendo a Authentik...
          </span>
          <span v-else>Iniciar Sesión con Authentik</span>
        </button>

        <p class="text-center text-xs font-bold text-black/70 leading-relaxed">
          Acceso seguro con recuperación de contraseña y autenticación en dos pasos (MFA).
        </p>

        <div v-if="legacyAllowed" class="pt-3 border-t-2 border-black/15 text-center">
          <button
            type="button"
            class="text-xs font-extrabold uppercase tracking-wider text-crimson/80 hover:text-crimson underline cursor-pointer"
            @click="showLegacyForm = !showLegacyForm"
          >
            {{ showLegacyForm ? 'Ocultar acceso local' : 'Usar acceso local (transición)' }}
          </button>
        </div>
      </div>

      <!-- Legacy Username/Password Form (Dual-Auth Transition / Local Dev Fallback) -->
      <form v-if="!oidcEnabled || (legacyAllowed && showLegacyForm)" @submit.prevent="handleLogin" class="space-y-5" :class="{ 'mt-5 pt-5 border-t-2 border-black/15': oidcEnabled }">
        <div>
          <label for="email" class="block text-crimson font-extrabold text-lg mb-2">
            Usuario
          </label>
          <input
            id="email"
            v-model="email"
            type="text"
            placeholder="ej. admin"
            class="retro-input"
            :disabled="isLoading"
            required
          />
        </div>

        <div>
          <label for="password" class="block text-crimson font-extrabold text-lg mb-2">
            Contraseña
          </label>
          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="••••••••"
            class="retro-input"
            :disabled="isLoading"
            required
          />
        </div>

        <!-- Submit Button -->
        <button
          type="submit"
          class="retro-btn-yellow w-full block text-xl py-4 mt-6 uppercase tracking-wider"
          :disabled="isLoading"
        >
          <span v-if="isLoading && authFlow === 'legacy'" class="flex items-center justify-center">
            <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-crimson" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Iniciando sesión...
          </span>
          <span v-else>Iniciar Sesión</span>
        </button>
      </form>
    </div>

    <!-- Footer credit -->
    <div class="mt-8 text-cream/70 font-semibold text-sm tracking-wide">
      © 2026 Ayurami Web App
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, defineProps, defineEmits } from 'vue';
import type { Session } from '../types';
import { api, saveStoredSession } from '../services/api';
import { isOidcConfigured, isLegacyLoginAllowed, startOidcLogin } from '../services/oidc';
import { parseJwt, buildUserFromClaims } from '../utils/jwt';
import { logger } from '../utils/logger';

const props = defineProps<{
  initialError?: string;
}>();

const emit = defineEmits<{
  (e: 'login-success', session: Session): void;
}>();

const oidcEnabled = isOidcConfigured();
const legacyAllowed = isLegacyLoginAllowed();
const showLegacyForm = ref(false);

const email = ref('');
const password = ref('');
const isLoading = ref(false);
const authFlow = ref<'oidc' | 'legacy'>('oidc');
const errorMessage = ref(props.initialError || '');

watch(
  () => props.initialError,
  (val) => {
    if (val) {
      errorMessage.value = val;
    }
  }
);

const handleOidcLogin = async () => {
  isLoading.value = true;
  authFlow.value = 'oidc';
  errorMessage.value = '';
  try {
    await startOidcLogin();
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error
      ? err.message
      : 'No se pudo iniciar la redirección a Authentik.';
    isLoading.value = false;
  }
};

const handleLogin = async () => {
  isLoading.value = true;
  authFlow.value = 'legacy';
  errorMessage.value = '';

  try {
    const response = await api.post<{ token: string; refreshToken?: string }>('/login', {
      username: email.value,
      password: password.value
    });

    const token = response.token;
    const claims = parseJwt(token);
    if (!claims) {
      throw new Error('El token recibido del servidor no es válido.');
    }

    const session: Session = {
      token,
      refreshToken: response.refreshToken,
      authProvider: 'legacy',
      user: buildUserFromClaims(claims)
    };

    // Persist session before notifying parent so child onMounted hooks always read a valid token
    saveStoredSession(session);
    emit('login-success', session);
  } catch (err: unknown) {
    logger.error('legacy_login_failed', 'Error logging in with legacy credentials', err);
    errorMessage.value = (err as Error).message || 'El usuario o la contraseña son incorrectos.';
  } finally {
    isLoading.value = false;
  }
};
</script>
