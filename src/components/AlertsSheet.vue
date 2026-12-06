<template>
  <div v-if="open" class="sheet-backdrop" @click.self="emit('close')">
    <div class="sheet-panel">
      <div class="sheet-handle" />
      <div class="sheet-header">
        <div>
          <h3>Alertas da Casa</h3>
          <p class="sheet-sub">Avisos antes de seus produtos acabarem</p>
        </div>
        <div class="header-actions">
          <button
            v-if="alerts.some(a => !a.read_at)"
            type="button"
            class="btn-link"
            @click="markAllRead"
          >
            Ler tudo
          </button>
          <button type="button" class="close-btn" @click="emit('close')">
            <X :size="20" />
          </button>
        </div>
      </div>

      <div v-if="loading" class="empty-box">Carregando alertas...</div>
      <div v-else-if="alerts.length === 0" class="empty-box">
        <BellOff :size="28" class="empty-icon" />
        <p>Nenhum alerta de estoque por enquanto.</p>
      </div>

      <div v-else class="alerts-list">
        <div
          v-for="alert in alerts"
          :key="alert.id"
          class="alert-card"
          :class="{ unread: !alert.read_at, critical: alert.type === 'out_of_stock' }"
        >
          <div class="alert-top">
            <span class="alert-pill" :class="alert.type">
              {{ alert.type === 'out_of_stock' ? 'Acabou' : 'Acabando' }}
            </span>
            <span class="alert-date">{{ formatRelativeDate(alert.created_at) }}</span>
          </div>
          <h4>{{ alert.title }}</h4>
          <p>{{ alert.message }}</p>
          <div class="alert-actions">
            <button
              v-if="alert.item"
              type="button"
              class="btn-primary btn-xs"
              @click="addToShopping(alert)"
            >
              <Plus :size="14" /> Lista de Compras
            </button>
            <button
              v-if="!alert.read_at"
              type="button"
              class="btn-soft btn-xs"
              @click="markOneRead(alert)"
            >
              Marcar lido
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { BellOff, Plus, X } from 'lucide-vue-next'
import { capyStockApi } from '@/api/capystock'
import { useStockStore } from '@/stores/stock'
import { formatRelativeDate } from '@/utils/format'
import type { PantryAlert } from '@/types/capystock'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const stockStore = useStockStore()
const alerts = ref<PantryAlert[]>([])
const loading = ref(false)

async function fetchAlerts() {
  loading.value = true
  try {
    const { data } = await capyStockApi.getAlerts()
    alerts.value = data.alerts
    stockStore.unreadAlertsCount = data.unread_count
  } finally {
    loading.value = false
  }
}

async function markOneRead(alert: PantryAlert) {
  await capyStockApi.markAlertRead(alert.id)
  alert.read_at = new Date().toISOString()
  stockStore.unreadAlertsCount = Math.max(0, stockStore.unreadAlertsCount - 1)
}

async function markAllRead() {
  await capyStockApi.markAllAlertsRead()
  alerts.value.forEach((a) => {
    if (!a.read_at) a.read_at = new Date().toISOString()
  })
  stockStore.unreadAlertsCount = 0
}

async function addToShopping(alert: PantryAlert) {
  if (!alert.item) return
  await capyStockApi.addShoppingItem({
    product_id: alert.item.product_id,
    pantry_item_id: alert.item.id,
    quantity: Math.max(1, alert.item.min_quantity || 1),
    unit: alert.item.stock_unit || 'un'
  })
  if (!alert.read_at) {
    await markOneRead(alert)
  }
  stockStore.showToast(`${alert.item.product?.name || 'Item'} adicionado à lista!`)
  await stockStore.loadDashboard()
}

watch(() => props.open, (isOpen) => {
  if (isOpen) fetchAlerts()
})
</script>

<style scoped>
.sheet-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}

.sheet-header h3 {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.sheet-sub {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-link {
  color: var(--color-primary);
  font-size: 0.84rem;
  font-weight: 600;
}

.close-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--bg-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.empty-box {
  text-align: center;
  padding: 36px 16px;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.alerts-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.alert-card {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 14px;
}

.alert-card.unread {
  border-color: var(--color-primary-300);
  background: var(--color-primary-100);
}

.alert-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.alert-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 99px;
}

.alert-pill.out_of_stock {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.alert-pill.running_low {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

.alert-date {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.alert-card h4 {
  font-size: 0.96rem;
  font-weight: 700;
  margin-bottom: 4px;
}

.alert-card p {
  font-size: 0.85rem;
  color: var(--text-secondary);
  margin-bottom: 10px;
}

.alert-actions {
  display: flex;
  gap: 8px;
}

.btn-xs {
  padding: 7px 12px;
  font-size: 0.8rem;
}
</style>
