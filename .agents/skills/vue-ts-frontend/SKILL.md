---
name: vue-ts-frontend
description: Project-specific Vue 3 + TypeScript + Tailwind + ECharts frontend standards for banana-project-web. Use when creating, refactoring, or fixing Vue components, views, composables, typed API services, or dashboard charts.
---

# Vue 3 + TypeScript Frontend Standards (`banana-project-web`)

Project-specific conventions for `src/` (Vue 3.5, TypeScript, `vue-cli-service`, Tailwind CSS 3, ECharts 6). Load the `frontend-design` skill when making deliberate visual/layout design decisions on new or redesigned screens.

## 1. Architecture & File Layout

- **Views & Components:** Use `<script setup lang="ts">` exclusively (never Options API). Place screens in `src/views/`, reusable components in `src/components/`, and dashboard widgets under `src/components/dashboard/`.
- **Data & Logic Separation:** Keep HTTP calls and DTO mapping in `src/services/` (reusing `src/services/api.ts` auth/session handling), shared types in `src/types.ts`, formatters/helpers in `src/utils/`, and reusable reactive logic in `src/composables/`.
- **Strict TypeScript:** Avoid `any`; explicitly type component props (`defineProps<...>()`), emits (`defineEmits<...>()`), and API payloads.

## 2. Styling, Charts & Runtime Safety

- **Design Tokens:** Reuse the palette and theme tokens in `src/ui/theme/color-palette.ts` and `src/ui/theme/main.css` with mobile-first Tailwind responsive utilities (`sm:`, `md:`, `lg:`).
- **ECharts Widgets:** Wrap charts through `src/components/charts/EChart.vue` and `src/composables/useChart.ts`, using types in `src/components/dashboard/echarts-types.ts`.
- **Async UX:** Handle loading, empty, and error states explicitly on every API-backed view or card.
- **Cleanup:** Dispose event listeners, timers, observers, and chart instances in `onUnmounted()`. Always assign stable primitive `:key` values in `v-for`.

## 3. Verification (Matches `.github/workflows/web-ci.yml`)

Run before finishing any frontend change:

```bash
npm run lint
npm run build
```
