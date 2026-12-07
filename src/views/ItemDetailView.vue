<template>
  <div class="page-container">
    <div class="top-bar">
      <button type="button" class="back-pill" @click="router.back()">
        <ArrowLeft :size="18" /> Voltar
      </button>
      <button v-if="item" type="button" class="btn-danger-soft" @click="removeItem">
        <Trash2 :size="15" /> Excluir
      </button>
    </div>

    <div v-if="loading" class="cs-card center-pad">Carregando detalhes...</div>

    <template v-else-if="item">
      <section class="cs-card hero-card">
        <div class="hero-top">
          <div class="hero-icon">
            <CategoryIcon :name="item.product?.category?.icon" :size="26" />
          </div>
          <div>
            <h1>
              {{ item.product?.name }}
              <span v-if="item.product?.package_label" class="pkg-inline">{{ item.product.package_label }}</span>
            </h1>
            <p class="hero-sub">
              {{ item.product?.category?.name || 'Geral' }} · {{ item.location }}
              <span v-if="item.product?.pricing_mode === 'weight'"> · Comprado por peso (kg)</span>
            </p>
            <div v-if="item.product?.known_brands && item.product.known_brands.length" class="brand-tags">
              <span v-for="b in item.product.known_brands" :key="b" class="brand-tag">{{ b }}</span>
            </div>
          </div>
        </div>

        <div class="hero-stats">
          <div class="stat-pill">
            <span>Em casa</span>
            <strong class="tabular-nums">{{ formatQty(item.current_quantity, item.stock_unit, item.portion_size_grams) }}</strong>
          </div>
          <div class="stat-pill">
            <span>Duração média</span>
            <strong>
              {{ item.avg_duration_days ? `~${item.avg_duration_days}d / ${item.stock_unit}` : (item.manual_duration_days ? `~${item.manual_duration_days}d (manual)` : 'Aprendendo...') }}
            </strong>
          </div>
          <div class="stat-pill">
            <span>Previsão</span>
            <strong :class="item.stock_status">
              <template v-if="item.stock_status === 'out'">Acabou</template>
              <template v-else-if="item.estimated_days_remaining !== null">~{{ Math.max(1, item.estimated_days_remaining) }} dias</template>
              <template v-else>—</template>
            </strong>
          </div>
        </div>

        <div class="hero-actions">
          <button type="button" class="btn-outline" :disabled="item.current_quantity <= 0" @click="consume(1, false)">
            -1 {{ item.stock_unit }}
          </button>
          <button type="button" class="btn-soft" :disabled="item.current_quantity <= 0" @click="consume(1, true)">
            Marcar Acabou
          </button>
          <button
            v-if="!item.in_shopping_list"
            type="button"
            class="btn-primary"
            @click="stockStore.quickAddItemToShoppingList(item)"
          >
            + Lista
          </button>
        </div>
      </section>

      <!-- Configurações do item & Produto -->
      <section class="cs-card section-card">
        <h2>Editar Produto & Estoque</h2>

        <div class="product-edit-block">
          <div>
            <label class="field-label">Nome do produto</label>
            <input v-model="productForm.name" class="field-input" placeholder="Ex: Café Torrado" />
          </div>

          <div class="two-col">
            <div>
              <label class="field-label">Categoria</label>
              <select v-model="productForm.category_id" class="field-select">
                <option v-for="c in stockStore.categories" :key="c.id" :value="c.id">
                  {{ c.name }}
                </option>
              </select>
            </div>
            <div>
              <label class="field-label">Modo de compra</label>
              <select v-model="productForm.pricing_mode" class="field-select">
                <option value="unit">Unidade / Embalagem</option>
                <option value="weight">Por peso (kg)</option>
              </select>
            </div>
          </div>

          <div class="three-col-prod">
            <div>
              <label class="field-label">Marca padrão</label>
              <input v-model="productForm.brand" class="field-input" placeholder="Opcional" />
            </div>
            <div>
              <label class="field-label">Tamanho</label>
              <input v-model.number="productForm.package_size" type="number" step="any" min="0" class="field-input" placeholder="Ex: 500" />
            </div>
            <div>
              <label class="field-label">Unid.</label>
              <select v-model="productForm.package_unit" class="field-select">
                <option value="">—</option>
                <option value="g">g</option>
                <option value="kg">kg</option>
                <option value="ml">ml</option>
                <option value="L">L</option>
                <option value="un">un</option>
              </select>
            </div>
          </div>
        </div>

        <hr class="section-divider" />

        <div class="two-col">
          <div>
            <label class="field-label">Local</label>
            <select v-model="editForm.location" class="field-select" @change="onLocationChange">
              <option v-for="loc in stockStore.locations" :key="loc.id" :value="loc.name">
                {{ loc.name }}
              </option>
              <option value="__new__">+ Criar novo local...</option>
            </select>
          </div>
          <div>
            <label class="field-label">Unidade no estoque</label>
            <select v-model="editForm.stock_unit" class="field-select">
              <option value="un">un</option>
              <option value="porção">porção</option>
              <option value="pct">pct</option>
              <option value="cx">cx</option>
              <option value="L">L</option>
              <option value="g">g</option>
              <option value="kg">kg</option>
            </select>
          </div>
          <div v-if="editForm.stock_unit === 'porção'">
            <label class="field-label">Peso por porção (g)</label>
            <input v-model.number="editForm.portion_size_grams" type="number" step="50" class="field-input" />
          </div>
          <div>
            <label class="field-label">Qtd mínima alerta</label>
            <input v-model.number="editForm.min_quantity" type="number" step="0.5" min="0" class="field-input" />
          </div>
          <div>
            <label class="field-label">Avisar dias antes</label>
            <input v-model.number="editForm.alert_days_before" type="number" min="1" max="60" class="field-input" />
          </div>
          <div>
            <label class="field-label">Duração manual (dias/un)</label>
            <input v-model.number="editForm.manual_duration_days" type="number" min="1" class="field-input" placeholder="Automático" />
          </div>
        </div>
        <div v-if="creatingLocation" class="inline-loc-row">
          <input
            v-model="newLocationName"
            class="field-input"
            placeholder="Nome do novo local (ex: Freezer, Farmacinha...)"
            @keyup.enter="confirmNewLocation"
          />
          <button type="button" class="btn-soft" :disabled="!newLocationName.trim()" @click="confirmNewLocation">
            Criar
          </button>
        </div>

        <button type="button" class="btn-primary mt-12" :disabled="saving" @click="saveConfig">
          {{ saving ? 'Salvando...' : 'Salvar Ajustes' }}
        </button>
      </section>

      <!-- Histórico de Preços (com dados de peso/kg e valor gasto!) -->
      <section class="cs-card section-card">
        <div class="sec-row">
          <h2>Histórico de Preços</h2>
          <router-link :to="`/prices?product=${item.product_id}`" class="sec-link">Ver comparativo</router-link>
        </div>

        <div v-if="!priceStats || priceStats.history.length === 0" class="empty-txt">
          Nenhuma compra registrada para este produto ainda.
        </div>

        <div v-else class="history-list">
          <div v-for="entry in [...priceStats.history].reverse().slice(0, 8)" :key="entry.id" class="hist-row">
            <div>
              <strong>
                {{ entry.store_name }}
                <span v-if="entry.brand" class="brand-tag">{{ entry.brand }}</span>
              </strong>
              <span class="hist-meta">
                {{ formatShortDate(entry.date) }}
                <template v-if="entry.city"> · {{ entry.city }}</template>
                <template v-if="entry.pricing_mode === 'weight' && entry.purchased_weight_grams">
                  · Pegou {{ formatWeight(entry.purchased_weight_grams) }} ({{ formatBRL(entry.total_price) }})
                </template>
                <template v-else>
                  · {{ entry.quantity }} {{ entry.stock_unit }} ({{ formatBRL(entry.total_price) }})
                </template>
              </span>
            </div>
            <div class="hist-price tabular-nums">
              <strong>{{ formatBRL(entry.price) }}</strong>
              <small>/{{ entry.price_unit }}</small>
            </div>
          </div>
        </div>
      </section>

      <!-- Movimentações recentes -->
      <section class="cs-card section-card">
        <h2>Últimas Movimentações</h2>
        <div v-if="movements.length === 0" class="empty-txt">Sem movimentações registradas.</div>
        <div v-else class="history-list">
          <div v-for="m in movements.slice(0, 10)" :key="m.id" class="hist-row">
            <div>
              <strong>{{ movementLabel(m.type) }}</strong>
              <span class="hist-meta">
                {{ formatShortDate(m.occurred_at) }}
                <template v-if="m.user"> · {{ m.user.name }}</template>
                <template v-if="m.notes"> · {{ m.notes }}</template>
              </span>
            </div>
            <span class="delta-badge tabular-nums" :class="m.quantity_delta >= 0 ? 'pos' : 'neg'">
              {{ m.quantity_delta > 0 ? '+' : '' }}{{ m.quantity_delta }}
            </span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Trash2 } from 'lucide-vue-next'
import CategoryIcon from '@/components/CategoryIcon.vue'
import { capyStockApi } from '@/api/capystock'
import { useStockStore } from '@/stores/stock'
import { formatBRL, formatQty, formatShortDate, formatWeight } from '@/utils/format'
import type { PantryItem, PantryStockMovement, ProductPriceStats } from '@/types/capystock'

const route = useRoute()
const router = useRouter()
const stockStore = useStockStore()

const item = ref<PantryItem | null>(null)
const movements = ref<PantryStockMovement[]>([])
const priceStats = ref<ProductPriceStats | null>(null)
const loading = ref(true)
const saving = ref(false)
const creatingLocation = ref(false)
const newLocationName = ref('')

const productForm = reactive({
  name: '',
  brand: '',
  category_id: null as number | null,
  pricing_mode: 'unit' as 'unit' | 'weight',
  package_size: null as number | null,
  package_unit: ''
})

const editForm = reactive({
  location: 'Despensa',
  stock_unit: 'un',
  portion_size_grams: null as number | null,
  min_quantity: 1,
  alert_days_before: 3,
  manual_duration_days: null as number | null
})

async function loadDetail() {
  loading.value = true
  try {
    const id = Number(route.params.id)
    const [{ data }] = await Promise.all([
      capyStockApi.getItemDetail(id),
      stockStore.loadLocations(),
      stockStore.loadCategories()
    ])
    item.value = data.item
    movements.value = data.movements
    priceStats.value = data.price_stats

    if (data.item.product) {
      productForm.name = data.item.product.name
      productForm.brand = data.item.product.brand || ''
      productForm.category_id = data.item.product.category_id
      productForm.pricing_mode = data.item.product.pricing_mode || 'unit'
      productForm.package_size = data.item.product.package_size
      productForm.package_unit = data.item.product.package_unit || ''
    }

    editForm.location = data.item.location
    editForm.stock_unit = data.item.stock_unit
    editForm.portion_size_grams = data.item.portion_size_grams
    editForm.min_quantity = data.item.min_quantity
    editForm.alert_days_before = data.item.alert_days_before
    editForm.manual_duration_days = data.item.manual_duration_days
  } finally {
    loading.value = false
  }
}

async function consume(amount: number, markFinished: boolean) {
  if (!item.value) return
  await capyStockApi.consumeItem(item.value.id, { amount, mark_finished: markFinished })
  await loadDetail()
  stockStore.loadDashboard()
}

function onLocationChange() {
  if (editForm.location === '__new__') {
    creatingLocation.value = true
    newLocationName.value = ''
  } else {
    creatingLocation.value = false
  }
}

async function confirmNewLocation() {
  if (!newLocationName.value.trim()) return
  const created = await stockStore.createLocation(newLocationName.value.trim())
  editForm.location = created.name
  creatingLocation.value = false
  newLocationName.value = ''
  stockStore.showToast(`Local "${created.name}" criado para a casa!`)
}

async function saveConfig() {
  if (!item.value) return
  if (editForm.location === '__new__') {
    stockStore.showToast('Finalize a criação ou selecione um local.')
    return
  }
  if (!productForm.name.trim()) {
    stockStore.showToast('Informe o nome do produto.')
    return
  }
  saving.value = true
  try {
    await capyStockApi.updateProduct(item.value.product_id, {
      name: productForm.name.trim(),
      brand: productForm.brand.trim() || null,
      category_id: productForm.category_id,
      pricing_mode: productForm.pricing_mode,
      package_size: productForm.package_size || null,
      package_unit: productForm.package_size && productForm.package_unit ? productForm.package_unit : null
    })

    await capyStockApi.updateItem(item.value.id, {
      location: editForm.location,
      stock_unit: editForm.stock_unit,
      portion_size_grams: editForm.stock_unit === 'porção' ? editForm.portion_size_grams : null,
      min_quantity: editForm.min_quantity,
      alert_days_before: editForm.alert_days_before,
      manual_duration_days: editForm.manual_duration_days || null
    })
    stockStore.showToast('Produto e ajustes salvos!')
    await loadDetail()
  } catch (err: any) {
    stockStore.showToast(err.response?.data?.message || 'Erro ao salvar alterações.')
  } finally {
    saving.value = false
  }
}

async function removeItem() {
  if (!item.value) return
  if (!confirm(`Remover "${item.value.product?.name}" da Minha Casa?`)) return
  await capyStockApi.deleteItem(item.value.id)
  stockStore.showToast('Item removido do estoque.')
  router.replace({ name: 'house' })
}

function movementLabel(type: string) {
  const map: Record<string, string> = {
    purchase: 'Compra / Reposição',
    consume: 'Consumo',
    finished: 'Marcado como Acabou',
    adjustment: 'Ajuste de Estoque',
    expired: 'Vencido / Descarte'
  }
  return map[type] || type
}

onMounted(loadDetail)
</script>

<style scoped>
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.back-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  color: var(--color-primary-800);
}

.center-pad {
  text-align: center;
  padding: 36px;
  color: var(--text-muted);
}

.hero-card {
  margin-bottom: 14px;
}

.hero-top {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
}

.hero-icon {
  width: 54px;
  height: 54px;
  border-radius: 18px;
  background: var(--color-primary-150);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hero-top h1 {
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--color-primary-900);
}

.hero-sub {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.pkg-inline {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--color-primary-800);
  background: var(--bg-subtle);
  padding: 2px 8px;
  border-radius: 99px;
  margin-left: 6px;
}

.brand-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}

.brand-tag {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-primary-800);
  background: var(--color-primary-150);
  padding: 1px 8px;
  border-radius: 99px;
  margin-left: 4px;
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.stat-pill {
  background: var(--bg-paper);
  border-radius: 14px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-pill span {
  font-size: 0.72rem;
  color: var(--text-muted);
}

.stat-pill strong {
  font-size: 0.9rem;
  color: var(--text-main);
}

.stat-pill strong.out { color: var(--color-danger); }
.stat-pill strong.low { color: var(--color-warning); }

.hero-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.section-card {
  margin-bottom: 14px;
}

.section-card h2 {
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--color-primary-900);
  margin-bottom: 12px;
}

.sec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.sec-row h2 {
  margin-bottom: 0;
}

.sec-link {
  font-size: 0.82rem;
  font-weight: 700;
}

.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}

.product-edit-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.three-col-prod {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.9fr) 74px;
  gap: 8px;
}

.section-divider {
  border: none;
  border-top: 1px solid var(--color-border);
  margin: 14px 0;
}

.mt-12 {
  margin-top: 12px;
}

.inline-loc-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.empty-txt {
  font-size: 0.86rem;
  color: var(--text-muted);
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hist-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--color-border);
}

.hist-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.hist-row strong {
  display: block;
  font-size: 0.9rem;
}

.hist-meta {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.hist-price {
  text-align: right;
  flex-shrink: 0;
  color: var(--color-primary-900);
}

.hist-price small {
  color: var(--text-muted);
}

.delta-badge {
  font-size: 0.84rem;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 99px;
}

.delta-badge.pos {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.delta-badge.neg {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}
</style>
