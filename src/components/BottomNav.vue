<template>
  <nav class="bottom-nav" role="navigation" aria-label="Navegação principal">
    <div class="bottom-nav-inner">
      <router-link to="/" class="nav-item" :class="{ active: route.name === 'home' }">
        <Home :size="22" :stroke-width="route.name === 'home' ? 2.4 : 1.9" />
        <span>Início</span>
      </router-link>

      <router-link to="/house" class="nav-item" :class="{ active: route.name === 'house' || route.name === 'item-detail' }">
        <Boxes :size="22" :stroke-width="route.name === 'house' || route.name === 'item-detail' ? 2.4 : 1.9" />
        <span>Estoque</span>
      </router-link>

      <div class="fab-slot">
        <button
          type="button"
          class="fab-btn"
          aria-label="Registrar compra ou adicionar item"
          @click="stockStore.openQuickAction('menu')"
        >
          <Plus :size="28" :stroke-width="2.6" />
        </button>
      </div>

      <router-link to="/list" class="nav-item" :class="{ active: route.name === 'list' }">
        <span class="icon-badge-wrap">
          <ShoppingCart :size="22" :stroke-width="route.name === 'list' ? 2.4 : 1.9" />
          <span v-if="stockStore.shoppingPendingCount > 0" class="cart-badge tabular-nums">
            {{ stockStore.shoppingPendingCount > 99 ? '99+' : stockStore.shoppingPendingCount }}
          </span>
        </span>
        <span>Lista</span>
      </router-link>

      <router-link to="/prices" class="nav-item" :class="{ active: route.name === 'prices' }">
        <TrendingUp :size="22" :stroke-width="route.name === 'prices' ? 2.4 : 1.9" />
        <span>Preços</span>
      </router-link>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { Boxes, Home, Plus, ShoppingCart, TrendingUp } from 'lucide-vue-next'
import { useStockStore } from '@/stores/stock'

const route = useRoute()
const stockStore = useStockStore()
</script>

<style scoped>
.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--color-border);
  box-shadow: 0 -4px 20px rgba(66, 45, 22, 0.06);
  z-index: 1000;
  padding-bottom: var(--safe-bottom);
}

.bottom-nav-inner {
  max-width: 560px;
  margin: 0 auto;
  height: 68px;
  display: grid;
  grid-template-columns: 1fr 1fr 78px 1fr 1fr;
  align-items: center;
  padding: 0 6px;
}

.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--text-muted);
  font-size: 0.72rem;
  font-weight: 600;
  height: 100%;
  transition: color 0.15s ease;
  user-select: none;
}

.nav-item.active {
  color: var(--color-primary);
}

.icon-badge-wrap {
  position: relative;
  display: inline-flex;
}

.cart-badge {
  position: absolute;
  top: -7px;
  right: -11px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #ffffff;
}

.fab-slot {
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
}

.fab-btn {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-fab);
  transform: translateY(-16px);
  border: 4px solid var(--bg-paper);
  transition: transform 0.16s ease, background-color 0.15s ease;
}

.fab-btn:hover {
  background: var(--color-primary-700);
}

.fab-btn:active {
  transform: translateY(-14px) scale(0.95);
}
</style>
