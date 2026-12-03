<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/authStore.js';

const route = useRoute();
const authStore = useAuthStore();

const navItems = computed(() => {
  const items = [
    {
      to: '/',
      label: 'Studio',
      icon: 'bi-mic',
      activeIcon: 'bi-mic-fill',
      activeMatch: (p) => p === '/',
    },
    {
      to: '/library',
      label: 'Thư viện',
      icon: 'bi-collection-play',
      activeIcon: 'bi-collection-play-fill',
      activeMatch: (p) => p.startsWith('/library'),
    },
    {
      to: '/history',
      label: 'Lịch sử',
      icon: 'bi-clock-history',
      activeIcon: 'bi-clock-history',
      activeMatch: (p) => p.startsWith('/history'),
    },
    {
      to: '/settings',
      label: 'Cài đặt',
      icon: 'bi-gear',
      activeIcon: 'bi-gear-fill',
      activeMatch: (p) => p.startsWith('/settings'),
    },
  ];

  if (authStore.isAdmin) {
    items.push({
      to: '/admin/dashboard',
      label: 'Quản trị',
      icon: 'bi-shield-check',
      activeIcon: 'bi-shield-fill-check',
      activeMatch: (p) => p.startsWith('/admin'),
      isAdmin: true,
    });
  }

  return items;
});
</script>

<template>
  <nav class="mobile-bottom-nav d-lg-none" aria-label="Thanh điều hướng di động">
    <div class="bottom-nav-container">
      <router-link
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="bottom-nav-tab"
        :class="{
          'is-active': item.activeMatch(route.path),
          'is-admin': item.isAdmin,
        }"
      >
        <div class="tab-icon-wrapper">
          <i
            class="bi"
            :class="item.activeMatch(route.path) ? item.activeIcon : item.icon"
          ></i>
        </div>
        <span class="tab-label">{{ item.label }}</span>
      </router-link>
    </div>
  </nav>
</template>

<style scoped>
.mobile-bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1040;
  background: var(--surface);
  border-top: 1px solid var(--border);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  padding-bottom: max(6px, env(safe-area-inset-bottom, 6px));
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.06);
  user-select: none;
  -webkit-user-select: none;
}

[data-bs-theme="dark"] .mobile-bottom-nav {
  background: rgba(17, 20, 33, 0.95);
  border-top-color: rgba(255, 255, 255, 0.07);
  box-shadow: 0 -8px 28px rgba(0, 0, 0, 0.45);
}

.bottom-nav-container {
  display: flex;
  align-items: center;
  justify-content: space-around;
  height: 58px;
  max-width: 600px;
  margin: 0 auto;
  padding: 0 4px;
}

.bottom-nav-tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  color: var(--text-muted);
  padding: 6px 0;
  gap: 4px;
  border-radius: 12px;
  transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
  -webkit-tap-highlight-color: transparent;
  position: relative;
  overflow: visible;
}

.bottom-nav-tab:active {
  transform: scale(0.92);
  color: var(--primary);
}

.tab-icon-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 19px;
  line-height: 1;
  height: 24px;
  transition: transform 0.2s ease, filter 0.2s ease;
  z-index: 1;
}

.tab-label {
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.1px;
  transition: color 0.15s ease, font-weight 0.15s ease;
  z-index: 1;
}

/* Active State with Neon Radial Glow (matching reference) */
.bottom-nav-tab.is-active {
  color: #6ea8fe;
}

.bottom-nav-tab.is-active::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -48%);
  width: 62px;
  height: 46px;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    rgba(96, 165, 250, 0.34) 0%,
    rgba(124, 92, 255, 0.14) 48%,
    transparent 74%
  );
  pointer-events: none;
  z-index: 0;
}

.bottom-nav-tab.is-active .tab-icon-wrapper {
  transform: translateY(-1px);
  filter: drop-shadow(0 0 8px rgba(96, 165, 250, 0.65));
}

.bottom-nav-tab.is-active .tab-label {
  font-weight: 600;
  color: #8ab4ff;
}

/* Admin Tab Special Accent */
.bottom-nav-tab.is-admin.is-active {
  color: #a875ff;
}

.bottom-nav-tab.is-admin.is-active::before {
  background: radial-gradient(
    ellipse at center,
    rgba(168, 117, 255, 0.36) 0%,
    rgba(121, 80, 242, 0.14) 48%,
    transparent 74%
  );
}

.bottom-nav-tab.is-admin.is-active .tab-label {
  color: #c4a4ff;
}
</style>
