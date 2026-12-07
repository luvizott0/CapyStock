<template>
  <div class="page-container">
    <header class="page-head">
      <div>
        <h1>Preços & Estatísticas</h1>
        <p class="page-sub">Compare estabelecimentos na sua região e acompanhe seus gastos</p>
      </div>
    </header>

    <!-- Abas -->
    <div class="tab-bar three-tabs">
      <button type="button" class="tab-btn" :class="{ active: tab === 'community' }" @click="tab = 'community'">
        Preços
      </button>
      <button type="button" class="tab-btn" :class="{ active: tab === 'spending' }" @click="tab = 'spending'; loadSpending()">
        Gastos
      </button>
      <button type="button" class="tab-btn" :class="{ active: tab === 'stores' }" @click="tab = 'stores'; loadAllStores()">
        Locais
      </button>
    </div>

    <!-- ABA 1: PREÇOS DA COMUNIDADE COM PRIORIDADE REGIONAL -->
    <template v-if="tab === 'community'">
      <!-- Seletor Regional (Prioridade Minha Cidade + Opção Outras Cidades) -->
      <div class="region-bar">
        <button
          type="button"
          class="chip"
          :class="{ active: stockStore.regionMode === 'local' }"
          @click="setRegion('local')"
        >
          <MapPin :size="14" />
          {{ homeCityLabel }}
        </button>

        <button
          type="button"
          class="chip"
          :class="{ active: stockStore.regionMode === 'all' }"
          @click="setRegion('all')"
        >
          Todas as cidades
        </button>

        <select
          v-if="availableCities.length > 0"
          :value="stockStore.regionMode === 'city' ? stockStore.selectedCity : ''"
          class="city-select"
          @change="onCitySelect"
        >
          <option value="">Outra cidade...</option>
          <option v-for="c in availableCities" :key="c.label" :value="c.city">
            {{ c.label }} ({{ c.stores_count }})
          </option>
        </select>
      </div>

      <!-- Busca de produto para histórico e comparação -->
      <div class="search-wrap mt-12">
        <Search :size="17" class="search-ico" />
        <input
          v-model="productQuery"
          type="search"
          class="field-input with-ico"
          placeholder="Pesquisar produto para ver histórico de preços..."
          @input="onSearchProducts"
        />
      </div>

      <div v-if="productMatches.length > 0" class="dropdown-box">
        <button
          v-for="p in productMatches"
          :key="p.id"
          type="button"
          class="dropdown-item"
          @click="selectProduct(p.id)"
        >
          <div>
            <strong>
              {{ p.name }}
              <span v-if="p.package_label" class="pkg-pill">{{ p.package_label }}</span>
            </strong>
            <span class="dropdown-meta">
              {{ p.category?.name || 'Geral' }} · {{ p.pricing_mode === 'weight' ? 'R$/kg' : 'Por unidade' }}
            </span>
          </div>
          <ChevronRight :size="16" />
        </button>
      </div>

      <!-- DETALHE DE PREÇOS DO PRODUTO SELECIONADO -->
      <template v-if="selectedStats">
        <section class="cs-card stats-hero mt-14">
          <div class="stats-top">
            <div>
              <span class="badge-mode">
                {{ selectedStats.product.pricing_mode === 'weight' ? 'Preço por kg' : `Preço por ${selectedStats.price_unit}` }}
              </span>
              <h2>
                {{ selectedStats.product.name }}
                <span v-if="selectedStats.product.package_label" class="pkg-pill">{{ selectedStats.product.package_label }}</span>
              </h2>
            </div>
            <button type="button" class="mini-clear" @click="selectedStats = null">Fechar</button>
          </div>

          <div v-if="selectedStats.is_local_fallback" class="fallback-banner">
            Ainda não há registros em <strong>{{ selectedStats.home_city }}</strong> — mostrando dados de amigos em outras cidades.
          </div>
          <div v-else-if="stockStore.regionMode === 'local' && selectedStats.other_cities_reports_count > 0" class="info-banner">
            Exibindo preços de <strong>{{ selectedStats.home_city }}</strong>.
            <button type="button" class="inline-btn" @click="setRegion('all')">
              Ver também {{ selectedStats.other_cities_reports_count }} reg. em outras cidades
            </button>
          </div>

          <div v-if="selectedStats.sample_count === 0" class="empty-txt">
            Nenhum preço registrado para este produto no filtro atual.
          </div>

          <template v-else>
            <div class="price-kpis">
              <div class="pkpi">
                <span>Menor preço</span>
                <strong class="best tabular-nums">{{ formatBRL(selectedStats.min_price) }}</strong>
              </div>
              <div class="pkpi">
                <span>Média</span>
                <strong class="tabular-nums">{{ formatBRL(selectedStats.avg_price) }}</strong>
              </div>
              <div class="pkpi">
                <span>Último</span>
                <strong class="tabular-nums">{{ formatBRL(selectedStats.last_price) }}</strong>
              </div>
            </div>

            <!-- Gráfico SVG de Histórico de Preços -->
            <div v-if="selectedStats.history.length >= 2" class="chart-box">
              <div class="chart-title">
                <span>Evolução de preço (R$/{{ selectedStats.price_unit }})</span>
                <span v-if="selectedStats.trend_percent !== null" class="trend-chip" :class="selectedStats.trend_percent <= 0 ? 'down' : 'up'">
                  {{ selectedStats.trend_percent > 0 ? '+' : '' }}{{ selectedStats.trend_percent }}%
                </span>
              </div>
              <svg viewBox="0 0 320 110" class="line-chart" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="csArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#a66130" stop-opacity="0.28" />
                    <stop offset="100%" stop-color="#a66130" stop-opacity="0.02" />
                  </linearGradient>
                </defs>
                <polygon :points="chartAreaPoints" fill="url(#csArea)" />
                <polyline :points="chartLinePoints" fill="none" stroke="#a66130" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
                <circle
                  v-for="(pt, i) in chartPoints"
                  :key="i"
                  :cx="pt.x"
                  :cy="pt.y"
                  r="3.8"
                  fill="#a66130"
                  stroke="#ffffff"
                  stroke-width="1.5"
                />
              </svg>
              <div class="chart-axis">
                <span>{{ formatShortDate(selectedStats.history[0].date) }}</span>
                <span>{{ formatShortDate(selectedStats.history[selectedStats.history.length - 1].date) }}</span>
              </div>
            </div>

            <!-- Ranking por Estabelecimento -->
            <h3 class="sub-heading">Comparativo por Estabelecimento</h3>
            <div class="stores-list">
              <div v-for="st in selectedStats.stores" :key="st.store_id" class="store-row">
                <div>
                  <strong>{{ st.store_name }}</strong>
                  <span class="store-meta">
                    {{ st.neighborhood ? `${st.neighborhood} · ` : '' }}{{ st.city || 'Cidade não informada' }}
                    · {{ st.reports_count }} {{ st.reports_count === 1 ? 'registro' : 'registros' }}
                    · {{ formatRelativeDate(st.last_seen_at) }}
                  </span>
                </div>
                <div class="store-price tabular-nums">
                  <strong>{{ formatBRL(st.avg_price) }}<small>/{{ st.price_unit }}</small></strong>
                  <span>Mín: {{ formatBRL(st.min_price) }}</span>
                </div>
              </div>
            </div>
          </template>
        </section>
      </template>

      <!-- RANKING GERAL: ONDE COMPRAR MAIS BARATO -->
      <section class="mt-16">
        <h2 class="section-title">Melhores preços para sua casa</h2>
        <div v-if="!cheapest || cheapest.deals.length === 0" class="cs-card empty-txt">
          Registre compras com estabelecimento para visualizar o ranking de preços da sua cidade e amigos.
        </div>
        <div v-else class="deals-grid">
          <button
            v-for="deal in cheapest.deals"
            :key="`${deal.product_id}-${deal.store_id}`"
            type="button"
            class="cs-card cs-card-interactive deal-btn"
            @click="selectProduct(deal.product_id)"
          >
            <div class="deal-left">
              <div class="deal-ico">
                <CategoryIcon :name="deal.category_icon" :size="18" />
              </div>
              <div>
                <strong>{{ deal.product_name }}</strong>
                <span class="store-meta">
                  {{ deal.store_name }}
                  <template v-if="deal.city"> · {{ deal.city }}</template>
                </span>
              </div>
            </div>
            <div class="deal-right tabular-nums">
              <strong>{{ formatBRL(deal.best_price) }}<small>/{{ deal.price_unit }}</small></strong>
              <span v-if="deal.savings_percent > 0" class="save-badge">-{{ deal.savings_percent }}%</span>
            </div>
          </button>
        </div>
      </section>
    </template>

    <!-- ABA 2: MEUS GASTOS -->
    <template v-else-if="tab === 'spending'">
      <div v-if="!spending" class="cs-card empty-txt mt-14">Carregando estatísticas de gastos...</div>
      <template v-else>
        <div class="two-kpis mt-14">
          <div class="cs-card">
            <span class="kpi-lbl">Previsto no mês</span>
            <strong class="kpi-val tabular-nums">{{ formatBRL(spending.predicted_month_spend) }}</strong>
          </div>
          <div class="cs-card">
            <span class="kpi-lbl">Gasto até agora</span>
            <strong class="kpi-val tabular-nums">{{ formatBRL(spending.current_month_spend) }}</strong>
          </div>
        </div>

        <!-- Gráfico de barras mensal -->
        <section class="cs-card mt-14">
          <h3 class="sub-heading no-mt">Evolução Mensal (últimos 6 meses)</h3>
          <div class="bars-grid">
            <div v-for="m in spending.monthly_series" :key="m.month" class="bar-col">
              <span class="bar-val tabular-nums">{{ m.total > 0 ? Math.round(m.total) : '' }}</span>
              <div class="bar-track">
                <div class="bar-fill" :style="{ height: `${barHeight(m.total)}%` }" />
              </div>
              <span class="bar-lbl">{{ m.label }}</span>
            </div>
          </div>
        </section>

        <!-- Por categoria -->
        <section class="cs-card mt-14">
          <h3 class="sub-heading no-mt">Gastos por Categoria (90 dias)</h3>
          <div v-if="spending.by_category.length === 0" class="empty-txt">Sem compras registradas nos últimos 90 dias.</div>
          <div v-else class="stores-list">
            <div v-for="cat in spending.by_category" :key="cat.name" class="store-row">
              <div class="deal-left">
                <div class="deal-ico"><CategoryIcon :name="cat.icon" :size="16" /></div>
                <div>
                  <strong>{{ cat.name }}</strong>
                  <span class="store-meta">{{ cat.items_count }} itens comprados</span>
                </div>
              </div>
              <strong class="tabular-nums">{{ formatBRL(cat.total) }}</strong>
            </div>
          </div>
        </section>

        <!-- Por estabelecimento -->
        <section class="cs-card mt-14">
          <h3 class="sub-heading no-mt">Onde você mais gastou (90 dias)</h3>
          <div v-if="spending.by_store.length === 0" class="empty-txt">Sem compras registradas.</div>
          <div v-else class="stores-list">
            <div v-for="st in spending.by_store" :key="st.name" class="store-row">
              <div>
                <strong>{{ st.name }}</strong>
                <span class="store-meta">
                  {{ st.visits }} {{ st.visits === 1 ? 'compra' : 'compras' }}
                  <template v-if="st.city"> · {{ st.city }}</template>
                </span>
              </div>
              <strong class="tabular-nums">{{ formatBRL(st.total) }}</strong>
            </div>
          </div>
        </section>
      </template>
    </template>

    <!-- ABA 3: ESTABELECIMENTOS (EDITAR NOME, TIPO, CIDADE OU EXCLUIR) -->
    <template v-else>
      <div class="stores-mgmt-head mt-12">
        <div class="search-wrap flex-1">
          <Search :size="17" class="search-ico" />
          <input v-model="storeSearch" class="field-input with-ico" placeholder="Buscar mercado, farmácia..." />
        </div>
        <button type="button" class="btn-primary btn-sm" @click="openNewStoreModal">
          <Plus :size="16" /> Novo
        </button>
      </div>

      <div v-if="filteredManagedStores.length === 0" class="cs-card empty-txt mt-14">
        Nenhum estabelecimento cadastrado encontrado.
      </div>

      <div v-else class="stores-mgmt-list mt-14">
        <article v-for="st in filteredManagedStores" :key="st.id" class="cs-card store-mgmt-card">
          <div class="min-w-0">
            <strong>{{ st.name }}</strong>
            <span class="store-meta">
              {{ storeTypeLabel(st.type) }}
              <template v-if="st.neighborhood"> · {{ st.neighborhood }}</template>
              <template v-if="st.city"> · {{ st.city }}{{ st.state ? `-${st.state}` : '' }}</template>
            </span>
          </div>
          <div class="store-mgmt-actions">
            <button type="button" class="icon-act-btn" title="Editar estabelecimento" @click="openEditStoreModal(st)">
              <Pencil :size="16" />
            </button>
            <button type="button" class="icon-act-btn danger" title="Excluir estabelecimento" @click="deleteStore(st)">
              <Trash2 :size="16" />
            </button>
          </div>
        </article>
      </div>

      <!-- Modal Criar / Editar Estabelecimento -->
      <div v-if="showStoreModal" class="sheet-backdrop" @click.self="showStoreModal = false">
        <div class="sheet-panel">
          <div class="sheet-handle" />
          <div class="modal-head">
            <h3>{{ editingStoreId ? 'Editar Estabelecimento' : 'Novo Estabelecimento' }}</h3>
            <button type="button" class="icon-close" @click="showStoreModal = false"><X :size="20" /></button>
          </div>

          <div class="store-form-stack">
            <div>
              <label class="field-label">Nome</label>
              <input v-model="storeForm.name" class="field-input" placeholder="Ex: Supermercado Molinis, Drogasil..." />
            </div>

            <div class="two-kpis">
              <div>
                <label class="field-label">Tipo</label>
                <select v-model="storeForm.type" class="field-select">
                  <option value="mercado">Mercado</option>
                  <option value="atacarejo">Atacarejo</option>
                  <option value="farmacia">Farmácia</option>
                  <option value="hortifruti">Hortifruti</option>
                  <option value="acougue">Açougue</option>
                  <option value="padaria">Padaria</option>
                  <option value="petshop">Petshop</option>
                  <option value="online">Online</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
              <div>
                <label class="field-label">Bairro (opcional)</label>
                <input v-model="storeForm.neighborhood" class="field-input" placeholder="Centro" />
              </div>
            </div>

            <div>
              <label class="field-label">Cidade</label>
              <select v-model="storeFormCityPreset" class="field-select" @change="onManagedStoreCityChange">
                <option value="">Selecione a cidade...</option>
                <option v-for="c in availableCities" :key="c.label" :value="c.label">
                  {{ c.label }}
                </option>
                <option value="__custom__">+ Cadastrar outra cidade...</option>
              </select>
            </div>

            <div v-if="storeFormCityPreset === '__custom__'" class="city-uf-edit">
              <input v-model="storeForm.city" class="field-input" placeholder="Nome da cidade" />
              <input v-model="storeForm.state" maxlength="2" class="field-input" placeholder="UF" />
            </div>

            <button type="button" class="btn-primary full-w" :disabled="!storeForm.name.trim() || savingStore" @click="saveManagedStore">
              {{ savingStore ? 'Salvando...' : (editingStoreId ? 'Salvar Alterações' : 'Criar Estabelecimento') }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-vue-next'
import CategoryIcon from '@/components/CategoryIcon.vue'
import { capyStockApi } from '@/api/capystock'
import { useStockStore } from '@/stores/stock'
import { formatBRL, formatRelativeDate, formatShortDate } from '@/utils/format'
import type {
  AvailableCity,
  CheapestStoresResponse,
  PantryProduct,
  PantryStore,
  ProductPriceStats,
  SpendingStatsPayload
} from '@/types/capystock'

const route = useRoute()
const stockStore = useStockStore()

const tab = ref<'community' | 'spending' | 'stores'>('community')
const productQuery = ref('')
const productMatches = ref<PantryProduct[]>([])
const selectedStats = ref<ProductPriceStats | null>(null)
const cheapest = ref<CheapestStoresResponse | null>(null)
const availableCities = ref<AvailableCity[]>([])
const spending = ref<SpendingStatsPayload | null>(null)

// Gestão de estabelecimentos
const managedStores = ref<PantryStore[]>([])
const storeSearch = ref('')
const showStoreModal = ref(false)
const editingStoreId = ref<number | null>(null)
const savingStore = ref(false)
const storeFormCityPreset = ref('')
const storeForm = reactive({
  name: '',
  type: 'mercado',
  neighborhood: '',
  city: '',
  state: ''
})

const filteredManagedStores = computed(() => {
  const q = storeSearch.value.trim().toLowerCase()
  if (!q) return managedStores.value
  return managedStores.value.filter((s) =>
    `${s.name} ${s.neighborhood || ''} ${s.city || ''} ${s.type}`.toLowerCase().includes(q)
  )
})

let searchTimer: number | null = null

const homeCityLabel = computed(() => {
  const city = stockStore.household?.city
  return city ? `Minha cidade (${city})` : 'Minha cidade'
})

const chartPoints = computed(() => {
  const hist = selectedStats.value?.history || []
  if (hist.length < 2) return []
  const prices = hist.map((h) => h.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const span = Math.max(0.01, max - min)

  return hist.map((h, idx) => {
    const x = 14 + (idx / (hist.length - 1)) * 292
    const y = 92 - ((h.price - min) / span) * 72
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) }
  })
})

const chartLinePoints = computed(() =>
  chartPoints.value.map((p) => `${p.x},${p.y}`).join(' ')
)

const chartAreaPoints = computed(() => {
  if (chartPoints.value.length < 2) return ''
  const first = chartPoints.value[0]
  const last = chartPoints.value[chartPoints.value.length - 1]
  return `${first.x},105 ${chartLinePoints.value} ${last.x},105`
})

function barHeight(val: number): number {
  const max = Math.max(1, ...(spending.value?.monthly_series.map((m) => m.total) || [1]))
  return Math.max(val > 0 ? 10 : 3, Math.round((val / max) * 100))
}

async function loadCheapest() {
  const { data } = await capyStockApi.getCheapestStores({
    region_mode: stockStore.regionMode,
    city: stockStore.regionMode === 'city' ? stockStore.selectedCity : undefined
  })
  cheapest.value = data.cheapest
  availableCities.value = data.available_cities
}

async function selectProduct(productId: number) {
  productMatches.value = []
  productQuery.value = ''
  const { data } = await capyStockApi.getProductPrices(productId, {
    region_mode: stockStore.regionMode,
    city: stockStore.regionMode === 'city' ? stockStore.selectedCity : undefined
  })
  selectedStats.value = data
}

async function setRegion(mode: 'local' | 'all' | 'city', city = '') {
  stockStore.regionMode = mode
  stockStore.selectedCity = city
  await loadCheapest()
  if (selectedStats.value) {
    await selectProduct(selectedStats.value.product.id)
  }
}

function onCitySelect(e: Event) {
  const val = (e.target as HTMLSelectElement).value
  if (!val) {
    setRegion('local')
  } else {
    setRegion('city', val)
  }
}

function onSearchProducts() {
  if (searchTimer) window.clearTimeout(searchTimer)
  const q = productQuery.value.trim()
  if (!q) {
    productMatches.value = []
    return
  }
  searchTimer = window.setTimeout(async () => {
    const { data } = await capyStockApi.searchProducts({ q })
    productMatches.value = data.products
  }, 180)
}

async function loadSpending() {
  const { data } = await capyStockApi.getSpendingStats(6)
  spending.value = data
}

function storeTypeLabel(type: string) {
  const map: Record<string, string> = {
    mercado: 'Mercado',
    atacarejo: 'Atacarejo',
    farmacia: 'Farmácia',
    hortifruti: 'Hortifruti',
    acougue: 'Açougue',
    padaria: 'Padaria',
    petshop: 'Petshop',
    online: 'Online',
    outro: 'Outro'
  }
  return map[type] || type
}

async function loadAllStores() {
  const [storesList, citiesList] = await Promise.all([
    stockStore.loadStores(),
    stockStore.loadCities()
  ])
  managedStores.value = storesList
  availableCities.value = citiesList
}

function setStoreModalCity(city?: string | null, state?: string | null) {
  const targetCity = city || ''
  const match = availableCities.value.find(
    (c) => c.city.toLowerCase() === targetCity.toLowerCase()
  )
  if (match) {
    storeFormCityPreset.value = match.label
    storeForm.city = match.city
    storeForm.state = match.state || ''
  } else if (targetCity) {
    storeFormCityPreset.value = '__custom__'
    storeForm.city = targetCity
    storeForm.state = state || ''
  } else {
    storeFormCityPreset.value = ''
    storeForm.city = ''
    storeForm.state = ''
  }
}

function openNewStoreModal() {
  editingStoreId.value = null
  storeForm.name = ''
  storeForm.type = 'mercado'
  storeForm.neighborhood = ''
  setStoreModalCity(stockStore.household?.city, stockStore.household?.state)
  showStoreModal.value = true
}

function openEditStoreModal(st: PantryStore) {
  editingStoreId.value = st.id
  storeForm.name = st.name
  storeForm.type = st.type || 'mercado'
  storeForm.neighborhood = st.neighborhood || ''
  setStoreModalCity(st.city, st.state)
  showStoreModal.value = true
}

function onManagedStoreCityChange() {
  if (storeFormCityPreset.value === '__custom__') {
    storeForm.city = ''
    storeForm.state = ''
    return
  }
  const match = availableCities.value.find((c) => c.label === storeFormCityPreset.value)
  if (match) {
    storeForm.city = match.city
    storeForm.state = match.state || ''
  } else {
    storeForm.city = ''
    storeForm.state = ''
  }
}

async function saveManagedStore() {
  if (!storeForm.name.trim()) return
  savingStore.value = true
  try {
    const payload = {
      name: storeForm.name.trim(),
      type: storeForm.type,
      neighborhood: storeForm.neighborhood.trim() || null,
      city: storeForm.city.trim() || null,
      state: storeForm.state.trim().toUpperCase() || null
    }
    if (editingStoreId.value) {
      await capyStockApi.updateStore(editingStoreId.value, payload)
      stockStore.showToast('Estabelecimento atualizado!')
    } else {
      await capyStockApi.createStore(payload)
      stockStore.showToast('Estabelecimento criado!')
    }
    showStoreModal.value = false
    await loadAllStores()
  } finally {
    savingStore.value = false
  }
}

async function deleteStore(st: PantryStore) {
  if (!confirm(`Excluir o estabelecimento "${st.name}"? O histórico de gastos das compras é mantido.`)) return
  await capyStockApi.deleteStore(st.id)
  stockStore.showToast('Estabelecimento removido.')
  await loadAllStores()
}

onMounted(async () => {
  if (!stockStore.household) {
    await stockStore.loadDashboard()
  }
  await loadCheapest()
  const qProd = Number(route.query.product)
  if (qProd) {
    await selectProduct(qProd)
  }
})
</script>

<style scoped>
.page-head {
  margin-bottom: 14px;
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

.tab-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: var(--bg-subtle);
  padding: 4px;
  border-radius: 16px;
  margin-bottom: 14px;
}

.tab-bar.three-tabs {
  grid-template-columns: repeat(3, 1fr);
}

.tab-btn {
  padding: 10px;
  border-radius: 12px;
  font-weight: 700;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.tab-btn.active {
  background: var(--bg-white);
  color: var(--color-primary);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.region-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.city-select {
  border-radius: 99px;
  border: 1px solid var(--color-border);
  background: var(--bg-white);
  padding: 7px 12px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.search-wrap {
  position: relative;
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

.mt-12 { margin-top: 12px; }
.mt-14 { margin-top: 14px; }
.mt-16 { margin-top: 16px; }

.dropdown-box {
  margin-top: 8px;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 14px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
}

.dropdown-item strong { display: block; font-size: 0.92rem; }
.dropdown-meta { font-size: 0.76rem; color: var(--text-muted); }

.pkg-pill {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-primary-800);
  background: var(--bg-subtle);
  padding: 1px 7px;
  border-radius: 99px;
  margin-left: 4px;
}

.stats-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}

.badge-mode {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-primary);
  background: var(--color-primary-150);
  padding: 2px 8px;
  border-radius: 99px;
  margin-bottom: 4px;
}

.stats-top h2 {
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--color-primary-900);
}

.mini-clear {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-muted);
}

.fallback-banner,
.info-banner {
  background: var(--color-primary-100);
  border: 1px solid var(--color-primary-200);
  border-radius: 12px;
  padding: 9px 12px;
  font-size: 0.8rem;
  color: var(--color-primary-800);
  margin-bottom: 12px;
}

.inline-btn {
  color: var(--color-primary);
  font-weight: 700;
  text-decoration: underline;
  margin-left: 4px;
}

.price-kpis {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.pkpi {
  background: var(--bg-paper);
  border-radius: 14px;
  padding: 10px;
}

.pkpi span {
  display: block;
  font-size: 0.74rem;
  color: var(--text-muted);
}

.pkpi strong {
  font-size: 1.05rem;
  color: var(--color-primary-900);
}

.pkpi strong.best {
  color: var(--color-success);
}

.chart-box {
  background: var(--bg-paper);
  border-radius: 16px;
  padding: 12px;
  margin-bottom: 14px;
}

.chart-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.trend-chip {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 99px;
}

.trend-chip.down { background: var(--color-success-soft); color: var(--color-success); }
.trend-chip.up { background: var(--color-danger-soft); color: var(--color-danger); }

.line-chart {
  width: 100%;
  height: 110px;
  display: block;
}

.chart-axis {
  display: flex;
  justify-content: space-between;
  font-size: 0.72rem;
  color: var(--text-muted);
}

.sub-heading {
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--color-primary-900);
  margin: 12px 0 10px;
}

.no-mt {
  margin-top: 0;
}

.stores-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.store-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--color-border);
}

.store-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.store-row strong {
  display: block;
  font-size: 0.92rem;
}

.store-meta {
  display: block;
  font-size: 0.76rem;
  color: var(--text-muted);
}

.store-price {
  text-align: right;
  flex-shrink: 0;
}

.store-price strong {
  color: var(--color-primary-900);
}

.store-price small,
.store-price span {
  font-size: 0.74rem;
  color: var(--text-muted);
}

.section-title {
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--color-primary-900);
  margin-bottom: 10px;
}

.deals-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.deal-btn {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px;
}

.deal-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.deal-ico {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--color-primary-150);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.deal-right {
  text-align: right;
  flex-shrink: 0;
}

.deal-right strong {
  display: block;
  color: var(--color-primary-900);
}

.deal-right small {
  color: var(--text-muted);
  font-weight: 500;
}

.save-badge {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--color-success-soft);
  color: var(--color-success);
  font-size: 0.72rem;
  font-weight: 700;
}

.two-kpis {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.kpi-lbl {
  display: block;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.kpi-val {
  font-size: 1.35rem;
  color: var(--color-primary-900);
}

.bars-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  height: 150px;
  align-items: end;
}

.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
}

.bar-val {
  font-size: 0.68rem;
  color: var(--text-muted);
  margin-bottom: 4px;
  min-height: 14px;
}

.bar-track {
  flex: 1;
  width: 100%;
  max-width: 34px;
  background: var(--bg-paper);
  border-radius: 10px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.bar-fill {
  width: 100%;
  background: var(--color-primary);
  border-radius: 10px 10px 4px 4px;
  transition: height 0.25s ease;
}

.bar-lbl {
  margin-top: 6px;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.empty-txt {
  font-size: 0.86rem;
  color: var(--text-muted);
}

.stores-mgmt-head {
  display: flex;
  gap: 8px;
  align-items: stretch;
}

.flex-1 { flex: 1; min-width: 0; }
.min-w-0 { min-width: 0; }
.full-w { width: 100%; }

.btn-sm {
  padding: 0 14px;
  font-size: 0.86rem;
}

.stores-mgmt-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.store-mgmt-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
}

.store-mgmt-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.icon-act-btn {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--bg-paper);
  border: 1px solid var(--color-border);
  color: var(--color-primary-800);
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-act-btn.danger {
  color: var(--color-danger);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.modal-head h3 {
  font-size: 1.12rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.icon-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.store-form-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.city-uf-edit {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 82px;
  gap: 8px;
}
</style>
