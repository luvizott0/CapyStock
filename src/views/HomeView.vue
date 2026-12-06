<template>
  <div class="page-container">
    <!-- Header estilo protótipo -->
    <header class="home-header">
      <div>
        <span class="greeting-sub">{{ formatGreeting() }}</span>
        <h1 class="greeting-name">{{ authStore.firstName }} <span class="wave">👋</span></h1>
        <router-link to="/household" class="house-pill">
          <MapPin :size="13" />
          <span>{{ householdLabel }}</span>
          <span v-if="membersCount > 1" class="shared-dot">· {{ membersCount }} moradores</span>
        </router-link>
      </div>

      <div class="header-right">
        <router-link to="/household" class="circle-icon-btn" title="Configurações da Casa e Moradores">
          <Users :size="19" />
          <span v-if="pendingInvitesCount > 0" class="dot-badge">{{ pendingInvitesCount }}</span>
        </router-link>

        <button
          type="button"
          class="circle-icon-btn"
          aria-label="Abrir alertas"
          @click="showAlerts = true"
        >
          <Bell :size="20" />
          <span v-if="stockStore.unreadAlertsCount > 0" class="dot-badge tabular-nums">
            {{ stockStore.unreadAlertsCount > 9 ? '9+' : stockStore.unreadAlertsCount }}
          </span>
        </button>
      </div>
    </header>

    <!-- Barra de busca rápida -->
    <form class="search-bar" @submit.prevent="goToSearch">
      <Search :size="18" class="search-icon" />
      <input
        v-model="searchText"
        type="search"
        class="search-input"
        placeholder="Buscar produto em casa..."
      />
    </form>

    <!-- Carrossel: Acabando em breve -->
    <section class="home-section">
      <div class="section-head">
        <h2>Acabando em breve</h2>
        <router-link v-if="lowStockItems.length > 0" to="/house?status=low" class="section-link">
          Ver todos
        </router-link>
      </div>

      <div v-if="stockStore.isLoadingDashboard && !dashboard" class="skeleton-row">
        <div class="skeleton-card" />
        <div class="skeleton-card" />
      </div>

      <div v-else-if="lowStockItems.length === 0" class="cs-card empty-low-card">
        <div class="empty-low-icon">
          <CheckCircle2 :size="24" />
        </div>
        <div>
          <strong>Tudo abastecido por enquanto!</strong>
          <p>Toque no botão <strong>+</strong> abaixo para registrar sua primeira compra ou cadastrar seu estoque.</p>
        </div>
      </div>

      <div v-else class="low-carousel">
        <article
          v-for="item in lowStockItems"
          :key="item.id"
          class="low-card"
        >
          <router-link :to="`/house/${item.id}`" class="low-card-top">
            <div class="low-icon-circle">
              <CategoryIcon :name="item.product?.category?.icon" :size="22" />
            </div>
            <div class="low-card-info">
              <h3>
                {{ item.product?.name }}
                <span v-if="item.product?.package_label" class="pkg-tag">{{ item.product.package_label }}</span>
              </h3>
              <span class="low-qty">
                {{ formatQty(item.current_quantity, item.stock_unit, item.portion_size_grams) }} restantes
              </span>
            </div>
          </router-link>

          <div class="progress-track">
            <div
              class="progress-fill"
              :class="item.stock_status"
              :style="{ width: `${item.progress_percent}%` }"
            />
          </div>

          <div class="low-status-text" :class="item.stock_status">
            <template v-if="item.stock_status === 'out'">Acabou</template>
            <template v-else-if="item.estimated_days_remaining !== null">
              Acaba em ~{{ Math.max(1, item.estimated_days_remaining) }} {{ item.estimated_days_remaining === 1 ? 'dia' : 'dias' }}
            </template>
            <template v-else>Estoque baixo</template>
          </div>

          <button
            v-if="item.in_shopping_list"
            type="button"
            class="btn-soft card-cta"
            disabled
          >
            <Check :size="16" /> Na lista
          </button>
          <button
            v-else
            type="button"
            class="btn-primary card-cta"
            @click="stockStore.quickAddItemToShoppingList(item)"
          >
            <Plus :size="16" /> Lista de Compras
          </button>
        </article>
      </div>
    </section>

    <!-- Cards de KPI (empilhados como no protótipo) -->
    <section class="kpi-stack">
      <div class="cs-card kpi-card">
        <span class="kpi-label">Previsto no mês</span>
        <strong class="kpi-value tabular-nums">{{ formatBRL(spending.predicted_month_spend) }}</strong>
        <span class="kpi-sub">Média dos meses anteriores</span>
      </div>

      <div class="cs-card kpi-card">
        <span class="kpi-label">Gasto até agora</span>
        <strong class="kpi-value tabular-nums">{{ formatBRL(spending.current_month_spend) }}</strong>
        <div v-if="spending.vs_last_month_percent !== null" class="kpi-trend" :class="spending.vs_last_month_percent <= 0 ? 'down' : 'up'">
          <TrendingDown v-if="spending.vs_last_month_percent <= 0" :size="15" />
          <TrendingUp v-else :size="15" />
          <span>
            {{ spending.vs_last_month_percent > 0 ? '+' : '' }}{{ spending.vs_last_month_percent }}% vs. mês passado ({{ formatBRL(spending.previous_month_spend) }})
          </span>
        </div>
        <span v-else class="kpi-sub">Sem compras registradas no mês passado</span>
      </div>

      <router-link to="/house?status=low" class="cs-card cs-card-interactive kpi-card kpi-link-card">
        <div class="kpi-link-body">
          <span class="kpi-label">Acabando em breve</span>
          <strong class="kpi-value tabular-nums">
            {{ dashboard?.low_stock_count ?? 0 }} {{ (dashboard?.low_stock_count ?? 0) === 1 ? 'item' : 'itens' }}
          </strong>
          <span class="kpi-action-link">Ver no estoque</span>
        </div>
        <ChevronRight :size="20" class="chevron-ico" />
      </router-link>
    </section>

    <!-- Seção: Onde comprar mais barato -->
    <section class="home-section">
      <div class="section-head">
        <div>
          <h2>Onde comprar mais barato</h2>
          <p class="section-sub">
            <template v-if="cheapest?.home_city && !cheapest.is_local_fallback && stockStore.regionMode === 'local'">
              Priorizando preços em <strong>{{ cheapest.home_city }}</strong>
            </template>
            <template v-else-if="cheapest?.is_local_fallback">
              Sem preços recentes na sua cidade · mostrando comunidade
            </template>
            <template v-else>
              Base colaborativa dos amigos da CapiHouse
            </template>
          </p>
        </div>
        <router-link to="/prices" class="section-link">Explorar</router-link>
      </div>

      <div v-if="!cheapest || cheapest.deals.length === 0" class="cs-card empty-deals">
        <Store :size="24" class="empty-deals-ico" />
        <p>Registre suas compras com o estabelecimento para desbloquear o ranking de preços da sua região e dos amigos!</p>
      </div>

      <div v-else class="deals-list">
        <router-link
          v-for="deal in cheapest.deals.slice(0, 5)"
          :key="`${deal.product_id}-${deal.store_id}`"
          :to="`/prices?product=${deal.product_id}`"
          class="cs-card cs-card-interactive deal-card"
        >
          <div class="deal-left">
            <div class="deal-icon">
              <CategoryIcon :name="deal.category_icon" :size="18" />
            </div>
            <div>
              <strong>{{ deal.product_name }}</strong>
              <div class="deal-store-row">
                <span>{{ deal.store_name }}</span>
                <span v-if="deal.city" class="city-tag" :class="{ local: deal.is_local }">
                  {{ deal.city }}
                </span>
              </div>
            </div>
          </div>

          <div class="deal-right">
            <strong class="deal-price tabular-nums">
              {{ formatBRL(deal.best_price) }}<small>/{{ deal.price_unit }}</small>
            </strong>
            <span v-if="deal.savings_percent > 0" class="savings-pill">
              -{{ deal.savings_percent }}%
            </span>
            <span v-else class="deal-reports">{{ deal.reports_count }} reg.</span>
          </div>
        </router-link>
      </div>
    </section>

    <AlertsSheet :open="showAlerts" @close="showAlerts = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Plus,
  Search,
  Store,
  TrendingDown,
  TrendingUp,
  Users
} from 'lucide-vue-next'
import CategoryIcon from '@/components/CategoryIcon.vue'
import AlertsSheet from '@/components/AlertsSheet.vue'
import { useAuthStore } from '@/stores/auth'
import { useStockStore } from '@/stores/stock'
import { formatBRL, formatGreeting, formatQty } from '@/utils/format'

const router = useRouter()
const authStore = useAuthStore()
const stockStore = useStockStore()

const searchText = ref('')
const showAlerts = ref(false)

const dashboard = computed(() => stockStore.dashboard)
const lowStockItems = computed(() => dashboard.value?.low_stock_items ?? [])
const spending = computed(() => dashboard.value?.spending ?? {
  predicted_month_spend: 0,
  current_month_spend: 0,
  previous_month_spend: 0,
  vs_last_month_percent: null
})
const cheapest = computed(() => dashboard.value?.cheapest_stores ?? null)
const membersCount = computed(() => dashboard.value?.household?.members?.length ?? 1)
const pendingInvitesCount = computed(() => dashboard.value?.pending_invites_count ?? 0)

const householdLabel = computed(() => {
  const h = dashboard.value?.household
  if (!h) return 'Minha Casa'
  if (h.city) {
    return `${h.name} · ${h.city}${h.state ? `-${h.state}` : ''}`
  }
  return `${h.name} · Definir cidade`
})

function goToSearch() {
  const q = searchText.value.trim()
  router.push(q ? { name: 'house', query: { q } } : { name: 'house' })
}

onMounted(() => {
  stockStore.loadDashboard()
})
</script>

<style scoped>
.home-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.greeting-sub {
  display: block;
  font-size: 0.92rem;
  color: var(--text-muted);
  font-weight: 500;
}

.greeting-name {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--color-primary-900);
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.wave {
  font-size: 1.55rem;
}

.house-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
  padding: 4px 10px;
  border-radius: 99px;
  background: var(--color-primary-150);
  color: var(--color-primary-800);
  font-size: 0.76rem;
  font-weight: 600;
}

.shared-dot {
  color: var(--color-primary);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.circle-icon-btn {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-card);
  color: var(--text-main);
  display: flex;
  align-items: center;
  justify-content: center;
}

.dot-badge {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--color-danger);
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--bg-paper);
}

.search-bar {
  position: relative;
  margin-bottom: 22px;
}

.search-icon {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
}

.search-input {
  width: 100%;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 99px;
  padding: 13px 18px 13px 44px;
  font-size: 0.95rem;
  color: var(--text-main);
  box-shadow: var(--shadow-card);
  outline: none;
}

.search-input:focus {
  border-color: var(--color-primary);
}

.home-section {
  margin-bottom: 22px;
}

.section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 12px;
}

.section-head h2 {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.section-sub {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.section-link {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-primary);
}

/* Carrossel horizontal fiel ao protótipo */
.low-carousel {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding: 2px 2px 8px;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.low-carousel::-webkit-scrollbar {
  display: none;
}

.low-card {
  flex: 0 0 242px;
  scroll-snap-align: start;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 22px;
  padding: 16px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
}

.low-card-top {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  color: inherit;
}

.low-icon-circle {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--color-primary-150);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.low-card-info {
  min-width: 0;
  flex: 1;
}

.low-card-info h3 {
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pkg-tag {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-muted);
  margin-left: 4px;
}

.low-qty {
  display: block;
  font-size: 0.82rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.progress-track {
  height: 6px;
  border-radius: 99px;
  background: var(--bg-subtle);
  overflow: hidden;
  margin-bottom: 8px;
}

.progress-fill {
  height: 100%;
  border-radius: 99px;
  transition: width 0.25s ease;
}

.progress-fill.out {
  background: var(--color-danger);
}

.progress-fill.low {
  background: var(--color-warning);
}

.progress-fill.ok {
  background: var(--color-primary);
}

.low-status-text {
  font-size: 0.84rem;
  font-weight: 700;
  margin-bottom: 12px;
}

.low-status-text.out {
  color: var(--color-danger);
}

.low-status-text.low {
  color: var(--color-warning);
}

.card-cta {
  width: 100%;
  margin-top: auto;
  padding: 10px 14px;
  font-size: 0.88rem;
}

.empty-low-card {
  display: flex;
  align-items: center;
  gap: 14px;
}

.empty-low-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--color-primary-150);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.empty-low-card p {
  font-size: 0.84rem;
  color: var(--text-secondary);
  margin-top: 2px;
}

/* KPI Stack */
.kpi-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 18px 20px;
}

.kpi-label {
  display: block;
  font-size: 0.86rem;
  color: var(--text-muted);
  font-weight: 500;
}

.kpi-value {
  display: block;
  font-size: 1.65rem;
  font-weight: 800;
  line-height: 1.2;
  color: var(--color-primary-900);
  letter-spacing: -0.02em;
}

.kpi-sub {
  display: block;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.kpi-trend {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.84rem;
  font-weight: 600;
}

.kpi-trend.down {
  color: var(--color-success);
}

.kpi-trend.up {
  color: var(--color-danger);
}

.kpi-link-card {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.kpi-link-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.kpi-action-link {
  display: block;
  margin-top: 2px;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--color-primary);
}

.chevron-ico {
  color: var(--text-muted);
}

/* Onde comprar mais barato */
.empty-deals {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--text-secondary);
  font-size: 0.86rem;
}

.empty-deals-ico {
  color: var(--color-primary);
  flex-shrink: 0;
}

.deals-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.deal-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}

.deal-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.deal-icon {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: var(--color-primary-150);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.deal-left strong {
  display: block;
  font-size: 0.94rem;
  color: var(--text-main);
}

.deal-store-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--text-muted);
  flex-wrap: wrap;
}

.city-tag {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
}

.city-tag.local {
  background: var(--color-primary-150);
  color: var(--color-primary-800);
}

.deal-right {
  text-align: right;
  flex-shrink: 0;
}

.deal-price {
  display: block;
  font-size: 1rem;
  color: var(--color-primary-900);
}

.deal-price small {
  font-weight: 500;
  color: var(--text-muted);
  font-size: 0.74rem;
}

.savings-pill {
  display: inline-block;
  margin-top: 2px;
  padding: 2px 7px;
  border-radius: 99px;
  background: var(--color-success-soft);
  color: var(--color-success);
  font-size: 0.72rem;
  font-weight: 700;
}

.deal-reports {
  font-size: 0.72rem;
  color: var(--text-muted);
}

.skeleton-row {
  display: flex;
  gap: 12px;
}

.skeleton-card {
  flex: 0 0 242px;
  height: 176px;
  border-radius: 22px;
  background: var(--bg-subtle);
}
</style>
