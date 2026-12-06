<template>
  <div class="page-container">
    <header class="page-head">
      <div>
        <h1>Estoque</h1>
        <p class="page-sub">Controle o que tem em casa e dê baixa em 1 toque</p>
      </div>
      <button type="button" class="btn-primary btn-sm" @click="stockStore.openQuickAction('stock')">
        <Plus :size="16" /> Item
      </button>
    </header>

    <!-- Barra de pesquisa + Botão de Filtros ao lado -->
    <div class="search-filter-row">
      <div class="search-wrap">
        <Search :size="17" class="search-ico" />
        <input
          v-model="search"
          type="search"
          class="field-input with-ico"
          placeholder="Buscar por produto ou marca..."
          @input="debouncedFetch"
        />
      </div>

      <button
        type="button"
        class="filter-trigger-btn"
        :class="{ active: activeFiltersCount > 0 }"
        aria-label="Abrir filtros avançados"
        @click="openFilterModal"
      >
        <SlidersHorizontal :size="18" />
        <span class="filter-trigger-lbl">Filtros</span>
        <span v-if="activeFiltersCount > 0" class="filter-count-badge tabular-nums">
          {{ activeFiltersCount }}
        </span>
      </button>
    </div>

    <!-- Apenas filtros de status abaixo da busca -->
    <div class="chip-row mt-10">
      <button
        v-for="st in statusTabs"
        :key="st.value"
        type="button"
        class="chip"
        :class="{ active: statusFilter === st.value }"
        @click="statusFilter = st.value; fetchItems()"
      >
        {{ st.label }}
      </button>
    </div>

    <!-- Resumo sutil caso existam filtros avançados aplicados -->
    <div v-if="activeFiltersCount > 0" class="active-filters-bar mt-8">
      <span v-if="locationFilter !== 'Todos'" class="active-tag">
        Local: {{ locationFilter }}
      </span>
      <span v-if="categoryFilter" class="active-tag">
        {{ selectedCategoryName }}
      </span>
      <span v-if="pricingModeFilter !== 'all'" class="active-tag">
        {{ pricingModeFilter === 'weight' ? 'Por peso (kg)' : 'Unidade' }}
      </span>
      <span v-if="shoppingListFilter !== 'all'" class="active-tag">
        {{ shoppingListFilter === 'yes' ? 'Na lista' : 'Fora da lista' }}
      </span>
      <button type="button" class="clear-inline-btn" @click="clearAdvancedFilters">
        Limpar
      </button>
    </div>

    <!-- Lista de Itens -->
    <div v-if="loading" class="empty-box">Carregando estoque...</div>

    <div v-else-if="items.length === 0" class="cs-card empty-box mt-16">
      <Boxes :size="30" class="empty-ico" />
      <strong>Nenhum item encontrado</strong>
      <p>Registre uma compra, ajuste os filtros ou adicione o que você tem em casa agora.</p>
      <button type="button" class="btn-primary mt-8" @click="stockStore.openQuickAction('purchase')">
        <Plus :size="16" /> Registrar Compra
      </button>
    </div>

    <div v-else class="items-grid mt-14">
      <article v-for="item in items" :key="item.id" class="cs-card item-card">
        <div class="item-top">
          <router-link :to="`/house/${item.id}`" class="item-link">
            <div class="item-icon" :class="item.stock_status">
              <CategoryIcon :name="item.product?.category?.icon" :size="20" />
            </div>
            <div class="item-meta">
              <h3>
                {{ item.product?.name }}
                <span v-if="item.product?.package_label" class="pkg-pill">
                  {{ item.product.package_label }}
                </span>
              </h3>
              <div class="item-sub">
                <span>{{ item.location }}</span>
                <span v-if="item.product?.known_brands && item.product.known_brands.length > 0">
                  · {{ item.product.known_brands.slice(0, 2).join(', ') }}
                </span>
                <span v-if="item.portion_size_grams && item.stock_unit === 'porção'">
                  · {{ formatWeight(item.current_quantity * item.portion_size_grams) }} total
                </span>
                <span v-if="item.avg_duration_days || item.manual_duration_days">
                  · ~{{ Math.round(item.avg_duration_days || item.manual_duration_days || 0) }}d/{{ item.stock_unit }}
                </span>
              </div>
            </div>
          </router-link>

          <span class="status-pill" :class="item.stock_status">
            <template v-if="item.stock_status === 'out'">Acabou</template>
            <template v-else-if="item.stock_status === 'low'">
              {{ item.estimated_days_remaining !== null ? `~${Math.max(1, item.estimated_days_remaining)}d` : 'Baixo' }}
            </template>
            <template v-else>
              {{ item.estimated_days_remaining !== null ? `~${item.estimated_days_remaining}d` : 'OK' }}
            </template>
          </span>
        </div>

        <div class="item-bottom">
          <div class="qty-stepper">
            <button
              type="button"
              class="step-btn"
              :disabled="item.current_quantity <= 0"
              title="Consumir 1"
              @click="consumeOne(item)"
            >
              <Minus :size="15" />
            </button>
            <span class="qty-display tabular-nums">
              {{ formatQty(item.current_quantity, item.stock_unit, item.portion_size_grams) }}
            </span>
            <button
              type="button"
              class="step-btn"
              title="Adicionar 1"
              @click="incrementOne(item)"
            >
              <Plus :size="15" />
            </button>
          </div>

          <div class="item-actions">
            <button
              v-if="item.current_quantity > 0"
              type="button"
              class="btn-soft mini-btn"
              @click="markFinished(item)"
            >
              Acabou
            </button>
            <button
              v-if="!item.in_shopping_list"
              type="button"
              class="btn-outline mini-btn"
              @click="stockStore.quickAddItemToShoppingList(item)"
            >
              <ShoppingCart :size="14" /> + Lista
            </button>
            <span v-else class="in-list-tag">
              <Check :size="13" /> Na lista
            </span>
          </div>
        </div>
      </article>
    </div>

    <!-- Modal de Filtros Avançados -->
    <div v-if="showFiltersModal" class="sheet-backdrop" @click.self="showFiltersModal = false">
      <div class="sheet-panel">
        <div class="sheet-handle" />
        <div class="modal-head">
          <div>
            <h3>Filtrar Estoque</h3>
            <p class="modal-sub">Refine por local de armazenamento, categoria e tipo</p>
          </div>
          <button type="button" class="close-btn" @click="showFiltersModal = false">
            <X :size="20" />
          </button>
        </div>

        <div class="filter-section">
          <div class="filter-label-row">
            <label class="field-label">Local onde é armazenado</label>
            <button type="button" class="mini-link" @click="showNewLocInFilter = !showNewLocInFilter">
              {{ showNewLocInFilter ? 'Cancelar' : '+ Novo local' }}
            </button>
          </div>
          <div v-if="showNewLocInFilter" class="inline-add-loc">
            <input
              v-model="newLocName"
              class="field-input compact-in"
              placeholder="Ex: Freezer, Farmacinha, Lavanderia..."
              @keyup.enter="addLocationInFilter"
            />
            <button
              type="button"
              class="btn-primary compact-btn"
              :disabled="!newLocName.trim() || creatingLoc"
              @click="addLocationInFilter"
            >
              Criar
            </button>
          </div>
          <div class="wrap-chips">
            <button
              v-for="loc in ['Todos', ...locations]"
              :key="loc"
              type="button"
              class="chip"
              :class="{ active: draftFilters.location === loc }"
              @click="draftFilters.location = loc"
            >
              {{ loc }}
            </button>
          </div>
        </div>

        <div class="filter-section">
          <label class="field-label">Categoria</label>
          <div class="wrap-chips">
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.categoryId === null }"
              @click="draftFilters.categoryId = null"
            >
              Todas
            </button>
            <button
              v-for="cat in stockStore.categories"
              :key="cat.id"
              type="button"
              class="chip"
              :class="{ active: draftFilters.categoryId === cat.id }"
              @click="draftFilters.categoryId = cat.id"
            >
              <CategoryIcon :name="cat.icon" :size="14" />
              {{ cat.name }}
            </button>
          </div>
        </div>

        <div class="filter-section">
          <label class="field-label">Forma de compra</label>
          <div class="wrap-chips">
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.pricingMode === 'all' }"
              @click="draftFilters.pricingMode = 'all'"
            >
              Todos
            </button>
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.pricingMode === 'unit' }"
              @click="draftFilters.pricingMode = 'unit'"
            >
              Unidade / Embalagem
            </button>
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.pricingMode === 'weight' }"
              @click="draftFilters.pricingMode = 'weight'"
            >
              Por peso (kg)
            </button>
          </div>
        </div>

        <div class="filter-section">
          <label class="field-label">Lista de compras</label>
          <div class="wrap-chips">
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.inShoppingList === 'all' }"
              @click="draftFilters.inShoppingList = 'all'"
            >
              Todos
            </button>
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.inShoppingList === 'yes' }"
              @click="draftFilters.inShoppingList = 'yes'"
            >
              Já está na lista
            </button>
            <button
              type="button"
              class="chip"
              :class="{ active: draftFilters.inShoppingList === 'no' }"
              @click="draftFilters.inShoppingList = 'no'"
            >
              Fora da lista
            </button>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-soft" @click="resetDraftFilters">Limpar tudo</button>
          <button type="button" class="btn-primary" @click="applyFilters">Aplicar Filtros</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Boxes, Check, Minus, Plus, Search, ShoppingCart, SlidersHorizontal, X } from 'lucide-vue-next'
import CategoryIcon from '@/components/CategoryIcon.vue'
import { capyStockApi } from '@/api/capystock'
import { useStockStore } from '@/stores/stock'
import { formatQty, formatWeight } from '@/utils/format'
import type { PantryItem } from '@/types/capystock'

const route = useRoute()
const stockStore = useStockStore()

const items = ref<PantryItem[]>([])
const locations = ref<string[]>(['Despensa', 'Geladeira'])
const search = ref((route.query.q as string) || '')
const statusFilter = ref((route.query.status as string) || 'all')

// Filtros avançados (via modal)
const locationFilter = ref('Todos')
const categoryFilter = ref<number | null>(null)
const pricingModeFilter = ref<'all' | 'unit' | 'weight'>('all')
const shoppingListFilter = ref<'all' | 'yes' | 'no'>('all')

const showFiltersModal = ref(false)
const showNewLocInFilter = ref(false)
const newLocName = ref('')
const creatingLoc = ref(false)
const draftFilters = reactive({
  location: 'Todos',
  categoryId: null as number | null,
  pricingMode: 'all' as 'all' | 'unit' | 'weight',
  inShoppingList: 'all' as 'all' | 'yes' | 'no'
})

const loading = ref(false)
let debounceTimer: number | null = null

const statusTabs = [
  { value: 'all', label: 'Todos' },
  { value: 'low', label: 'Acabando' },
  { value: 'out', label: 'Em falta' },
  { value: 'ok', label: 'Abastecidos' }
]

const activeFiltersCount = computed(() => {
  let count = 0
  if (locationFilter.value !== 'Todos') count++
  if (categoryFilter.value !== null) count++
  if (pricingModeFilter.value !== 'all') count++
  if (shoppingListFilter.value !== 'all') count++
  return count
})

const selectedCategoryName = computed(() => {
  if (!categoryFilter.value) return ''
  return stockStore.categories.find((c) => c.id === categoryFilter.value)?.name || 'Categoria'
})

async function openFilterModal() {
  await Promise.all([stockStore.loadCategories(), stockStore.loadLocations()])
  locations.value = stockStore.locations.map((l) => l.name)
  draftFilters.location = locationFilter.value
  draftFilters.categoryId = categoryFilter.value
  draftFilters.pricingMode = pricingModeFilter.value
  draftFilters.inShoppingList = shoppingListFilter.value
  showNewLocInFilter.value = false
  newLocName.value = ''
  showFiltersModal.value = true
}

async function addLocationInFilter() {
  if (!newLocName.value.trim()) return
  creatingLoc.value = true
  try {
    const created = await stockStore.createLocation(newLocName.value.trim())
    locations.value = stockStore.locations.map((l) => l.name)
    draftFilters.location = created.name
    newLocName.value = ''
    showNewLocInFilter.value = false
    stockStore.showToast(`Local "${created.name}" criado para a casa!`)
  } finally {
    creatingLoc.value = false
  }
}

function resetDraftFilters() {
  draftFilters.location = 'Todos'
  draftFilters.categoryId = null
  draftFilters.pricingMode = 'all'
  draftFilters.inShoppingList = 'all'
}

function applyFilters() {
  locationFilter.value = draftFilters.location
  categoryFilter.value = draftFilters.categoryId
  pricingModeFilter.value = draftFilters.pricingMode
  shoppingListFilter.value = draftFilters.inShoppingList
  showFiltersModal.value = false
  fetchItems()
}

function clearAdvancedFilters() {
  locationFilter.value = 'Todos'
  categoryFilter.value = null
  pricingModeFilter.value = 'all'
  shoppingListFilter.value = 'all'
  fetchItems()
}

async function fetchItems() {
  loading.value = true
  try {
    const { data } = await capyStockApi.getItems({
      search: search.value.trim() || undefined,
      status: statusFilter.value === 'all' ? undefined : statusFilter.value,
      location: locationFilter.value === 'Todos' ? undefined : locationFilter.value,
      category_id: categoryFilter.value || undefined,
      pricing_mode: pricingModeFilter.value === 'all' ? undefined : pricingModeFilter.value,
      in_shopping_list: shoppingListFilter.value === 'all' ? undefined : shoppingListFilter.value
    })
    items.value = data.items
    if (data.locations?.length) locations.value = data.locations
  } finally {
    loading.value = false
  }
}

function debouncedFetch() {
  if (debounceTimer) window.clearTimeout(debounceTimer)
  debounceTimer = window.setTimeout(fetchItems, 220)
}

async function consumeOne(item: PantryItem) {
  const step = item.stock_unit === 'g' ? 100 : 1
  const { data } = await capyStockApi.consumeItem(item.id, { amount: step })
  Object.assign(item, data.item)
  stockStore.loadDashboard()
}

async function incrementOne(item: PantryItem) {
  const step = item.stock_unit === 'g' ? 100 : 1
  const { data } = await capyStockApi.updateItem(item.id, {
    current_quantity: Number((item.current_quantity + step).toFixed(2))
  })
  Object.assign(item, data.item)
  stockStore.loadDashboard()
}

async function markFinished(item: PantryItem) {
  const { data } = await capyStockApi.consumeItem(item.id, { mark_finished: true })
  Object.assign(item, data.item)
  stockStore.showToast(`${item.product?.name} marcado como acabado!`)
  stockStore.loadDashboard()
}

onMounted(async () => {
  await Promise.all([stockStore.loadCategories(), fetchItems()])
})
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
  padding: 9px 14px;
  font-size: 0.86rem;
}

.search-filter-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.search-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.search-ico {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
}

.with-ico {
  padding-left: 40px;
}

.filter-trigger-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--bg-white);
  border: 1.5px solid var(--color-border);
  color: var(--text-secondary);
  font-size: 0.86rem;
  font-weight: 600;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.filter-trigger-btn.active {
  border-color: var(--color-primary);
  background: var(--color-primary-100);
  color: var(--color-primary);
}

.filter-count-badge {
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.active-filters-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.active-tag {
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--color-primary-150);
  color: var(--color-primary-800);
  padding: 4px 10px;
  border-radius: 99px;
}

.clear-inline-btn {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-primary);
  padding: 2px 6px;
}

.mt-8 { margin-top: 8px; }
.mt-10 { margin-top: 10px; }
.mt-14 { margin-top: 14px; }
.mt-16 { margin-top: 16px; }

.empty-box {
  text-align: center;
  padding: 36px 20px;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.empty-ico {
  color: var(--color-primary);
}

.items-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.item-card {
  padding: 15px;
}

.item-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.item-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  color: inherit;
  flex: 1;
}

.item-icon {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--color-primary-150);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.item-icon.out {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.item-icon.low {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

.item-meta {
  min-width: 0;
}

.item-meta h3 {
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--text-main);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.pkg-pill {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-primary-800);
  background: var(--bg-subtle);
  padding: 1px 7px;
  border-radius: 99px;
}

.item-sub {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.status-pill {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  flex-shrink: 0;
}

.status-pill.out {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.status-pill.low {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

.status-pill.ok {
  background: var(--color-primary-150);
  color: var(--color-primary-800);
}

.item-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.qty-stepper {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-paper);
  border: 1px solid var(--color-border);
  border-radius: 99px;
  padding: 3px 6px;
}

.step-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--bg-white);
  color: var(--color-primary-800);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
}

.step-btn:disabled {
  opacity: 0.4;
}

.qty-display {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-main);
  padding: 0 4px;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mini-btn {
  padding: 6px 11px;
  font-size: 0.78rem;
}

.in-list-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-primary-800);
  background: var(--bg-subtle);
  padding: 6px 10px;
  border-radius: 99px;
}

/* Modal de filtros */
.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 18px;
}

.modal-head h3 {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.modal-sub {
  font-size: 0.82rem;
  color: var(--text-muted);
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

.filter-section {
  margin-bottom: 16px;
}

.filter-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.mini-link {
  color: var(--color-primary);
  font-size: 0.8rem;
  font-weight: 700;
}

.inline-add-loc {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.compact-in {
  padding: 8px 12px;
  font-size: 0.88rem;
}

.compact-btn {
  padding: 8px 14px;
  font-size: 0.85rem;
}

.wrap-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.modal-footer {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 10px;
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}
</style>
