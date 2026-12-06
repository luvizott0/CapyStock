<template>
  <div class="app-shell">
    <main class="app-main">
      <router-view v-slot="{ Component, route: currentRoute }">
        <component :is="Component" :key="`${currentRoute.fullPath}-${refreshTick}`" />
      </router-view>
    </main>

    <BottomNav v-if="authStore.isAuthenticated && route.name !== 'login'" />

    <QuickActionSheet
      v-if="authStore.isAuthenticated && route.name !== 'login'"
      @saved="refreshTick++"
    />

    <ReceiptCheckoutModal
      v-if="authStore.isAuthenticated && route.name !== 'login'"
      @saved="refreshTick++"
    />

    <transition name="toast">
      <div v-if="stockStore.toastMessage" class="toast-pill" role="status">
        {{ stockStore.toastMessage }}
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useStockStore } from '@/stores/stock'
import BottomNav from '@/components/BottomNav.vue'
import QuickActionSheet from '@/components/QuickActionSheet.vue'
import ReceiptCheckoutModal from '@/components/ReceiptCheckoutModal.vue'

const route = useRoute()
const authStore = useAuthStore()
const stockStore = useStockStore()
const refreshTick = ref(0)
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  background: var(--bg-paper);
}

.app-main {
  min-height: 100vh;
}

.toast-pill {
  position: fixed;
  left: 50%;
  bottom: calc(96px + var(--safe-bottom));
  transform: translateX(-50%);
  background: var(--color-primary-900);
  color: #ffffff;
  font-size: 0.86rem;
  font-weight: 600;
  padding: 10px 18px;
  border-radius: 99px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  z-index: 1500;
  max-width: 90vw;
  text-align: center;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}
</style>
