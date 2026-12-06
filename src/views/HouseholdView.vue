<template>
  <div class="page-container">
    <div class="top-bar">
      <button type="button" class="back-pill" @click="router.back()">
        <ArrowLeft :size="18" /> Voltar
      </button>
      <button type="button" class="btn-danger-soft" @click="handleLogout">
        <LogOut :size="15" /> Sair
      </button>
    </div>

    <h1 class="page-title">Casa & Região</h1>
    <p class="page-sub">Compartilhe seu estoque com seu par/moradores e defina sua cidade para priorizar preços</p>

    <!-- Convites Recebidos -->
    <section v-if="receivedInvites.length > 0" class="cs-card invite-banner mt-14">
      <h2>Convites para dividir uma Casa</h2>
      <div v-for="inv in receivedInvites" :key="inv.id" class="invite-item">
        <div>
          <strong>{{ inv.household?.name }}</strong>
          <span class="meta">Convidado por {{ inv.invited_by?.name }} (@{{ inv.invited_by?.username }})</span>
        </div>
        <div class="invite-btns">
          <button type="button" class="btn-primary btn-xs" @click="respondInvite(inv.id, 'accept')">Aceitar</button>
          <button type="button" class="btn-soft btn-xs" @click="respondInvite(inv.id, 'decline')">Recusar</button>
        </div>
      </div>
    </section>

    <!-- Alternar entre Casas (se usuário pertence a mais de 1) -->
    <section v-if="households.length > 1" class="cs-card mt-14">
      <h2>Suas Casas</h2>
      <div class="chip-row">
        <button
          v-for="h in households"
          :key="h.id"
          type="button"
          class="chip"
          :class="{ active: h.id === household?.id }"
          @click="selectHousehold(h.id)"
        >
          {{ h.name }} ({{ h.members?.length || 1 }})
        </button>
      </div>
    </section>

    <!-- Dados da Casa e Cidade Prioritária -->
    <section class="cs-card mt-14">
      <h2>Dados da Casa & Cidade</h2>
      <div class="form-stack">
        <div>
          <label class="field-label">Nome da Casa</label>
          <input v-model="form.name" class="field-input" placeholder="Ex: Casa do Calebe & Ana" />
        </div>
        <div>
          <label class="field-label">Sua Cidade (prioridade nos preços)</label>
          <select v-model="selectedCityOption" class="field-select" @change="onCityPresetChange">
            <option value="">Selecione sua cidade...</option>
            <option v-for="c in availableCities" :key="c.label" :value="c.label">
              {{ c.label }}
            </option>
            <option value="__custom__">+ Cadastrar outra cidade...</option>
          </select>
        </div>
        <div v-if="selectedCityOption === '__custom__'" class="city-row">
          <div>
            <label class="field-label">Nome da cidade</label>
            <input v-model="form.city" class="field-input" placeholder="Ex: Londrina" />
          </div>
          <div>
            <label class="field-label">UF</label>
            <input v-model="form.state" maxlength="2" class="field-input" placeholder="PR" />
          </div>
        </div>
        <button type="button" class="btn-primary" :disabled="saving" @click="saveHousehold">
          {{ saving ? 'Salvando...' : 'Salvar Casa e Cidade' }}
        </button>
      </div>
    </section>

    <!-- Moradores da Casa (Compartilhamento) -->
    <section class="cs-card mt-14">
      <h2>Moradores com acesso ao estoque</h2>
      <p class="section-desc">Todos os moradores veem o mesmo estoque, lista de compras, gastos e alertas.</p>

      <div class="members-list">
        <div v-for="m in household?.members || []" :key="m.id" class="member-row">
          <div class="member-left">
            <div class="avatar">{{ m.name.slice(0, 2).toUpperCase() }}</div>
            <div>
              <strong>{{ m.name }}</strong>
              <span class="meta">@{{ m.username }} · {{ m.pivot?.role === 'owner' ? 'Criador' : 'Morador' }}</span>
            </div>
          </div>
          <button
            v-if="(household?.members?.length || 0) > 1 && m.id !== authStore.user?.id"
            type="button"
            class="btn-danger-soft btn-xs"
            @click="removeMember(m.id)"
          >
            Remover
          </button>
        </div>
      </div>

      <!-- Convidar amigo da CapiHouse -->
      <div class="invite-search mt-14">
        <label class="field-label">Convidar morador da CapiHouse</label>
        <input
          v-model="userQuery"
          class="field-input"
          placeholder="Buscar por nome ou @username..."
          @input="searchUsers"
        />
        <div v-if="foundUsers.length > 0" class="found-list">
          <div v-for="u in foundUsers" :key="u.id" class="found-row">
            <div>
              <strong>{{ u.name }}</strong>
              <span class="meta">@{{ u.username }}</span>
            </div>
            <button type="button" class="btn-primary btn-xs" @click="inviteUser(u.id)">
              <UserPlus :size="14" /> Convidar
            </button>
          </div>
        </div>
      </div>

      <div v-if="sentInvites.length > 0" class="mt-12">
        <span class="field-label">Convites pendentes enviados</span>
        <div v-for="inv in sentInvites" :key="inv.id" class="sent-pill">
          {{ inv.invited_user?.name }} (@{{ inv.invited_user?.username }}) · aguardando aceite
        </div>
      </div>
    </section>

    <!-- Locais de Armazenamento da Casa (Compartilhados) -->
    <section class="cs-card mt-14">
      <h2>Locais de Armazenamento</h2>
      <p class="section-desc">
        Despensa e Geladeira são padrão. Crie outros locais (ex: Freezer, Farmacinha, Lavanderia) — todos os moradores da casa veem os mesmos locais.
      </p>

      <div class="loc-chips">
        <div v-for="loc in locations" :key="loc.id" class="loc-pill" :class="{ default: loc.is_default }">
          <span>{{ loc.name }}</span>
          <span v-if="loc.is_default" class="loc-base-tag">Padrão</span>
          <button
            v-else
            type="button"
            class="loc-del-btn"
            title="Remover local"
            @click="removeLocation(loc)"
          >
            <X :size="14" />
          </button>
        </div>
      </div>

      <form class="add-loc-form mt-12" @submit.prevent="addLocation">
        <input
          v-model="newLocationName"
          class="field-input"
          placeholder="Novo local (ex: Freezer, Banheiro, Adega...)"
        />
        <button type="submit" class="btn-primary" :disabled="!newLocationName.trim() || addingLocation">
          <Plus :size="16" /> Criar
        </button>
      </form>
    </section>

    <!-- Notificações Push -->
    <section class="cs-card mt-14">
      <h2>Alertas antes do produto acabar</h2>
      <p class="section-desc">Receba aviso no celular quando algum item estiver perto de zerar.</p>
      <div class="push-actions">
        <button type="button" class="btn-outline" :disabled="pushLoading" @click="enablePush">
          <BellRing :size="16" /> {{ pushEnabled ? 'Push Ativo' : 'Ativar Notificações Push' }}
        </button>
        <button v-if="pushEnabled" type="button" class="btn-soft" @click="testPush">
          Enviar teste
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, BellRing, LogOut, Plus, UserPlus, X } from 'lucide-vue-next'
import { capyStockApi } from '@/api/capystock'
import { useAuthStore } from '@/stores/auth'
import { useStockStore } from '@/stores/stock'
import type { AvailableCity, PantryHousehold, PantryHouseholdInvite, PantryLocation, UserSummary } from '@/types/capystock'

const router = useRouter()
const authStore = useAuthStore()
const stockStore = useStockStore()

const household = ref<PantryHousehold | null>(null)
const households = ref<PantryHousehold[]>([])
const locations = ref<PantryLocation[]>([])
const newLocationName = ref('')
const addingLocation = ref(false)
const availableCities = ref<AvailableCity[]>([])
const selectedCityOption = ref('')
const sentInvites = ref<PantryHouseholdInvite[]>([])
const receivedInvites = ref<PantryHouseholdInvite[]>([])
const saving = ref(false)
const pushLoading = ref(false)
const pushEnabled = ref(false)

const userQuery = ref('')
const foundUsers = ref<UserSummary[]>([])
let userTimer: number | null = null

const form = reactive({
  name: '',
  city: '',
  state: ''
})

async function loadHousehold() {
  const { data } = await capyStockApi.getHousehold()
  household.value = data.household
  households.value = data.households
  locations.value = data.locations || []
  stockStore.locations = locations.value
  availableCities.value = data.available_cities || []
  sentInvites.value = data.sent_invites
  receivedInvites.value = data.received_invites

  form.name = data.household.name
  form.city = data.household.city || ''
  form.state = data.household.state || ''

  if (form.city) {
    const match = availableCities.value.find(
      (c) => c.city.toLowerCase() === form.city.toLowerCase()
    )
    selectedCityOption.value = match ? match.label : '__custom__'
  } else {
    selectedCityOption.value = ''
  }
}

function onCityPresetChange() {
  if (selectedCityOption.value === '__custom__') {
    form.city = ''
    form.state = ''
    return
  }
  const match = availableCities.value.find((c) => c.label === selectedCityOption.value)
  if (match) {
    form.city = match.city
    form.state = match.state || ''
  } else {
    form.city = ''
    form.state = ''
  }
}

async function saveHousehold() {
  saving.value = true
  try {
    const { data } = await capyStockApi.updateHousehold({
      name: form.name.trim(),
      city: form.city.trim() || null,
      state: form.state.trim().toUpperCase() || null
    })
    household.value = data.household
    stockStore.household = data.household
    stockStore.showToast('Casa e cidade atualizadas!')
    await stockStore.loadDashboard()
  } finally {
    saving.value = false
  }
}

function searchUsers() {
  if (userTimer) window.clearTimeout(userTimer)
  const q = userQuery.value.trim()
  if (q.length < 2) {
    foundUsers.value = []
    return
  }
  userTimer = window.setTimeout(async () => {
    const { data } = await capyStockApi.searchCommunityUsers(q)
    foundUsers.value = data.users
  }, 220)
}

async function inviteUser(userId: number) {
  await capyStockApi.inviteMember(userId)
  userQuery.value = ''
  foundUsers.value = []
  stockStore.showToast('Convite enviado!')
  await loadHousehold()
}

async function respondInvite(inviteId: number, action: 'accept' | 'decline') {
  const { data } = await capyStockApi.respondInvite(inviteId, action)
  if (action === 'accept' && data.invite.household_id) {
    stockStore.switchHousehold(data.invite.household_id)
  }
  stockStore.showToast(action === 'accept' ? 'Você entrou na casa compartilhada!' : 'Convite recusado.')
  await loadHousehold()
  await stockStore.loadDashboard()
}

async function removeMember(userId: number) {
  if (!confirm('Remover este morador da casa?')) return
  await capyStockApi.removeMember(userId)
  stockStore.showToast('Morador removido.')
  await loadHousehold()
}

async function selectHousehold(id: number) {
  stockStore.switchHousehold(id)
  await loadHousehold()
  await stockStore.loadDashboard()
  stockStore.showToast('Casa ativa alterada!')
}

async function addLocation() {
  if (!newLocationName.value.trim()) return
  addingLocation.value = true
  try {
    const created = await stockStore.createLocation(newLocationName.value.trim())
    locations.value = stockStore.locations
    newLocationName.value = ''
    stockStore.showToast(`Local "${created.name}" adicionado à casa!`)
  } finally {
    addingLocation.value = false
  }
}

async function removeLocation(loc: PantryLocation) {
  if (!confirm(`Remover o local "${loc.name}"? Itens nesse local serão movidos para Despensa.`)) return
  await stockStore.deleteLocation(loc.id)
  locations.value = stockStore.locations
  stockStore.showToast(`Local "${loc.name}" removido.`)
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)))
}

async function enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    stockStore.showToast('Seu navegador não suporta Web Push.')
    return
  }
  pushLoading.value = true
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      stockStore.showToast('Permissão de notificação negada.')
      return
    }
    const reg = await navigator.serviceWorker.ready
    const { data } = await capyStockApi.getPushKey()
    if (!data.publicKey) {
      stockStore.showToast('Chave VAPID não configurada na API.')
      return
    }
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.publicKey)
    })
    const json = sub.toJSON()
    if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
      await capyStockApi.subscribePush({
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }
      })
      pushEnabled.value = true
      stockStore.showToast('Alertas Push ativados neste dispositivo!')
    }
  } finally {
    pushLoading.value = false
  }
}

async function testPush() {
  await capyStockApi.testPush()
  stockStore.showToast('Notificação de teste enviada!')
}

async function handleLogout() {
  await authStore.logout()
  router.replace({ name: 'login' })
}

onMounted(async () => {
  await loadHousehold()
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    const reg = await navigator.serviceWorker.ready
    const existing = await reg.pushManager.getSubscription()
    pushEnabled.value = !!existing
  }
})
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

.page-title {
  font-size: 1.55rem;
  font-weight: 800;
  color: var(--color-primary-900);
}

.page-sub {
  font-size: 0.84rem;
  color: var(--text-muted);
}

.mt-12 { margin-top: 12px; }
.mt-14 { margin-top: 14px; }

.cs-card h2 {
  font-size: 1.04rem;
  font-weight: 700;
  color: var(--color-primary-900);
  margin-bottom: 10px;
}

.section-desc {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.city-row {
  display: grid;
  grid-template-columns: 1fr 90px;
  gap: 10px;
}

.invite-banner {
  border-color: var(--color-primary-300);
  background: var(--color-primary-100);
}

.invite-item,
.member-row,
.found-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.member-row:last-child,
.found-row:last-child,
.invite-item:last-child {
  border-bottom: none;
}

.member-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.meta {
  display: block;
  font-size: 0.76rem;
  color: var(--text-muted);
}

.invite-btns {
  display: flex;
  gap: 6px;
}

.btn-xs {
  padding: 6px 12px;
  font-size: 0.78rem;
}

.found-list {
  margin-top: 8px;
  background: var(--bg-paper);
  border-radius: 14px;
  padding: 4px 12px;
}

.sent-pill {
  font-size: 0.8rem;
  color: var(--color-primary-800);
  background: var(--color-primary-100);
  padding: 8px 12px;
  border-radius: 10px;
  margin-top: 6px;
}

.push-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.loc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.loc-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 99px;
  background: var(--color-primary-100);
  border: 1px solid var(--color-primary-200);
  color: var(--color-primary-900);
  font-size: 0.84rem;
  font-weight: 600;
}

.loc-pill.default {
  background: var(--bg-paper);
  border-color: var(--color-border);
}

.loc-base-tag {
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--text-muted);
  background: var(--bg-white);
  padding: 1px 6px;
  border-radius: 99px;
}

.loc-del-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.loc-del-btn:hover {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.add-loc-form {
  display: flex;
  gap: 8px;
}
</style>
