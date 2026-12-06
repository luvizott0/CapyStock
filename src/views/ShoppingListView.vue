<template>
  <div class="page-container">
    <header class="page-head">
      <div>
        <h1>Lista de Compras</h1>
        <p class="page-sub">
          <template v-if="pendingItems.length > 0">
            {{ pendingItems.length }} {{ pendingItems.length === 1 ? 'item pendente' : 'itens pendentes' }}
            <span v-if="estimatedTotal > 0"> · est. {{ formatBRL(estimatedTotal) }}</span>
          </template>
          <template v-else>Sua lista compartilhada da casa</template>
        </p>
      </div>
      <div class="head-btns">
        <button type="button" class="btn-outline btn-sm" @click="stockStore.openReceiptModal()">
          <Camera :size="15" /> Foto da Nota
        </button>
        <button type="button" class="btn-primary btn-sm" @click="stockStore.openQuickAction('shopping')">
          <Plus :size="16" /> Item
        </button>
      </div>
    </header>

    <!-- Barra de finalização quando houver itens marcados no carrinho -->
    <div v-if="checkedItems.length > 0" class="checkout-banner">
      <div>
        <strong>{{ checkedItems.length }} {{ checkedItems.length === 1 ? 'item no carrinho' : 'itens no carrinho' }}</strong>
        <span>Finalize manualmente ou envie a foto da nota fiscal</span>
      </div>
      <div class="checkout-btns">
        <button type="button" class="btn-soft btn-sm" @click="startCheckout">Manual</button>
        <button type="button" class="btn-primary btn-sm" @click="stockStore.openReceiptModal()">
          <Camera :size="15" /> Foto
        </button>
      </div>
    </div>

    <div v-if="loading" class="cs-card empty-box">Carregando lista...</div>

    <div v-else-if="items.length === 0" class="cs-card empty-box">
      <ShoppingCart :size="30" class="empty-ico" />
      <strong>Sua lista está vazia</strong>
      <p>Adicione itens pelo botão + ou direto pelos avisos de "Acabando em breve".</p>
    </div>

    <template v-else>
      <!-- Pendentes -->
      <section v-if="pendingItems.length > 0" class="list-group">
        <article v-for="item in pendingItems" :key="item.id" class="cs-card list-row">
          <button
            type="button"
            class="check-circle"
            aria-label="Marcar como pego"
            @click="toggleCheck(item)"
          />

          <div class="row-body">
            <strong>{{ item.product?.name || item.custom_name }}</strong>
            <div class="row-meta">
              <span>{{ item.quantity }} {{ item.unit }}</span>
              <span v-if="item.best_deal" class="deal-hint">
                · Melhor: {{ item.best_deal.store_name }} ({{ formatBRL(item.best_deal.best_price) }}/{{ item.best_deal.price_unit }})
              </span>
            </div>
          </div>

          <div class="row-right">
            <button type="button" class="qty-mini" @click="changeQty(item, -1)">-</button>
            <button type="button" class="qty-mini" @click="changeQty(item, 1)">+</button>
            <button type="button" class="del-ico" @click="removeItem(item)">
              <Trash2 :size="16" />
            </button>
          </div>
        </article>
      </section>

      <!-- No Carrinho (Marcados) -->
      <section v-if="checkedItems.length > 0" class="list-group mt-18">
        <h2 class="group-title">No carrinho ({{ checkedItems.length }})</h2>
        <article v-for="item in checkedItems" :key="item.id" class="cs-card list-row checked">
          <button
            type="button"
            class="check-circle done"
            aria-label="Desmarcar item"
            @click="toggleCheck(item)"
          >
            <Check :size="14" />
          </button>

          <div class="row-body">
            <strong class="strike">{{ item.product?.name || item.custom_name }}</strong>
            <span class="row-meta">{{ item.quantity }} {{ item.unit }}</span>
          </div>

          <button type="button" class="del-ico" @click="removeItem(item)">
            <Trash2 :size="16" />
          </button>
        </article>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Camera, Check, Plus, ShoppingCart, Trash2 } from 'lucide-vue-next'
import { capyStockApi } from '@/api/capystock'
import { useStockStore } from '@/stores/stock'
import { formatBRL } from '@/utils/format'
import type { PantryShoppingItem } from '@/types/capystock'

const stockStore = useStockStore()

const items = ref<PantryShoppingItem[]>([])
const estimatedTotal = ref(0)
const loading = ref(false)

const pendingItems = computed(() => items.value.filter((i) => !i.is_checked))
const checkedItems = computed(() => items.value.filter((i) => i.is_checked))

async function fetchList() {
  loading.value = true
  try {
    const data = await stockStore.loadShoppingList()
    items.value = data.items
    estimatedTotal.value = data.estimated_total
  } finally {
    loading.value = false
  }
}

async function toggleCheck(item: PantryShoppingItem) {
  const next = !item.is_checked
  item.is_checked = next
  await capyStockApi.updateShoppingItem(item.id, { is_checked: next })
  stockStore.shoppingPendingCount = pendingItems.value.length
}

async function changeQty(item: PantryShoppingItem, delta: number) {
  const nextQty = Math.max(0.5, Number((item.quantity + delta).toFixed(2)))
  item.quantity = nextQty
  await capyStockApi.updateShoppingItem(item.id, { quantity: nextQty })
}

async function removeItem(item: PantryShoppingItem) {
  await capyStockApi.deleteShoppingItem(item.id)
  items.value = items.value.filter((i) => i.id !== item.id)
  stockStore.shoppingPendingCount = pendingItems.value.length
}

function startCheckout() {
  const withProducts = checkedItems.value.filter((i) => !!i.product)
  if (withProducts.length === 0) {
    stockStore.showToast('Itens avulsos sem produto vinculado não podem ser convertidos em estoque automático.')
    return
  }
  stockStore.openQuickAction('purchase', withProducts)
}

onMounted(fetchList)
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-head h1 {
  font-size: 1.55rem;
  font-weight: 800;
  color: var(--color-primary-900);
}

.page-sub {
  font-size: 0.84rem;
  color: var(--text-muted);
}

.btn-sm {
  padding: 9px 13px;
  font-size: 0.84rem;
}

.head-btns,
.checkout-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.checkout-banner {
  background: var(--color-primary-100);
  border: 1.5px solid var(--color-primary-300);
  border-radius: 18px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.checkout-banner strong {
  display: block;
  font-size: 0.94rem;
  color: var(--color-primary-900);
}

.checkout-banner span {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.empty-box {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.empty-ico {
  color: var(--color-primary);
}

.list-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mt-18 {
  margin-top: 20px;
}

.group-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text-muted);
}

.list-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 14px;
}

.list-row.checked {
  opacity: 0.72;
  background: var(--bg-subtle);
}

.check-circle {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid var(--color-primary-300);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.check-circle.done {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.row-body {
  flex: 1;
  min-width: 0;
}

.row-body strong {
  display: block;
  font-size: 0.95rem;
}

.strike {
  text-decoration: line-through;
}

.row-meta {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.deal-hint {
  color: var(--color-primary-700);
  font-weight: 600;
}

.row-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qty-mini {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--bg-paper);
  border: 1px solid var(--color-border);
  font-weight: 700;
  color: var(--color-primary-800);
}

.del-ico {
  color: var(--text-muted);
  padding: 4px;
}

.del-ico:hover {
  color: var(--color-danger);
}
</style>
