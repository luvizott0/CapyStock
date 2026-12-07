<template>
  <div v-if="stockStore.receiptModalOpen" class="sheet-backdrop" @click.self="close">
    <div class="sheet-panel">
      <div class="sheet-handle" />

      <!-- ETAPA 1: UPLOAD DA FOTO / QR / TEXTO -->
      <div v-if="!parsed">
        <div class="sheet-head">
          <div>
            <h3>Finalizar com Nota Fiscal</h3>
            <p class="sub">Envie a foto do cupom para cruzar com sua lista e adicionar os extras</p>
          </div>
          <button type="button" class="icon-close" @click="close"><X :size="20" /></button>
        </div>

        <label class="upload-dropzone" :class="{ hasFiles: selectedFiles.length > 0 }">
          <input
            type="file"
            accept="image/*"
            multiple
            class="hidden-input"
            @change="onFilesSelected"
          />
          <div class="upload-ico"><Camera :size="28" /></div>
          <strong>Tirar foto ou escolher da galeria</strong>
          <span>Aceita 1 ou várias fotos se a nota for comprida (QR Code NFC-e detectado automaticamente)</span>
        </label>

        <div v-if="filePreviews.length > 0" class="previews-row">
          <div v-for="(url, idx) in filePreviews" :key="url" class="preview-thumb">
            <img :src="url" alt="Foto da nota" />
            <button type="button" class="thumb-remove" @click="removeFile(idx)">
              <X :size="13" />
            </button>
          </div>
        </div>

        <button type="button" class="alt-toggle" @click="showAlternatives = !showAlternatives">
          <QrCode :size="15" />
          {{ showAlternatives ? 'Ocultar opções alternativas' : 'Ou colar link do QR Code NFC-e / texto do cupom' }}
        </button>

        <div v-if="showAlternatives" class="alt-box">
          <div>
            <label class="mini-label">Link do QR Code da NFC-e (opcional)</label>
            <input v-model="qrUrl" class="field-input compact" placeholder="https://www.fazenda.pr.gov.br/nfce/..." />
          </div>
          <div>
            <label class="mini-label">Ou cole linhas do cupom (ex: Café 1 UN x 18,90)</label>
            <textarea v-model="rawText" rows="3" class="field-textarea compact" placeholder="001 CAFE PILAO 500G 1 UN x 18,90 18,90" />
          </div>
        </div>

        <p v-if="errorMsg" class="err-box">{{ errorMsg }}</p>

        <button
          type="button"
          class="btn-primary full-w mt-14"
          :disabled="parsing || (selectedFiles.length === 0 && !qrUrl.trim() && !rawText.trim())"
          @click="analyzeReceipt"
        >
          <Sparkles v-if="!parsing" :size="17" />
          {{ parsing ? 'Lendo nota e cruzando com sua lista...' : 'Ler Nota Fiscal' }}
        </button>
      </div>

      <!-- ETAPA 2: REVISÃO INTELIGENTE (ESTABELECIMENTO + LISTA ✓ + EXTRAS +) -->
      <div v-else>
        <div class="sheet-head">
          <div class="head-left">
            <button type="button" class="icon-close" @click="parsed = null">
              <ArrowLeft :size="18" />
            </button>
            <div>
              <h3>Revisar Compra da Nota</h3>
              <div class="meta-badges">
                <span class="badge-pill">
                  {{ parsed.source === 'nfce_qr' ? 'QR Code NFC-e' : (parsed.source === 'ocr' ? 'OCR da Foto' : 'Texto') }}
                </span>
                <span v-if="parsed.laya_used" class="badge-pill ai">✨ Laya AI</span>
              </div>
            </div>
          </div>
          <button type="button" class="icon-close" @click="close"><X :size="20" /></button>
        </div>

        <!-- Estabelecimento: selecionar existente, cadastrar corrigindo nome/tipo/cidade, ou editar selecionado -->
        <div class="store-card">
          <div class="label-row">
            <label class="field-label">Estabelecimento</label>
            <div class="store-head-actions">
              <button
                v-if="selectedStoreId && !storeFormMode"
                type="button"
                class="mini-link"
                @click="openEditSelectedStore"
              >
                <Pencil :size="12" /> Editar
              </button>
              <button
                type="button"
                class="mini-link"
                @click="storeFormMode ? (storeFormMode = null) : openCreateStoreForm()"
              >
                {{ storeFormMode ? 'Cancelar' : '+ Novo local' }}
              </button>
            </div>
          </div>

          <div v-if="!storeFormMode">
            <button
              type="button"
              class="store-picker-trigger"
              @click="storePickerOpen = !storePickerOpen"
            >
              <span class="truncate">{{ selectedStoreLabel }}</span>
              <ChevronDown :size="16" class="shrink-0" />
            </button>

            <div v-if="storePickerOpen" class="picker-panel">
              <button
                type="button"
                class="picker-opt"
                :class="{ active: selectedStoreId === null }"
                @click="selectedStoreId = null; storePickerOpen = false"
              >
                Sem estabelecimento (opcional)
              </button>
              <button
                v-for="s in stockStore.stores"
                :key="s.id"
                type="button"
                class="picker-opt"
                :class="{ active: selectedStoreId === s.id }"
                @click="selectedStoreId = s.id; storePickerOpen = false"
              >
                <span class="truncate">
                  <strong>{{ s.name }}</strong>
                  <small v-if="s.city"> · {{ s.city }}{{ s.state ? `-${s.state}` : '' }}</small>
                </span>
              </button>
            </div>

            <div v-if="parsed.store.detected_name && !selectedStoreId" class="detected-hint">
              <span>Detectado na nota: <strong>{{ parsed.store.detected_name }}</strong></span>
              <button type="button" class="mini-link" @click="openCreateStoreForm(true)">
                Corrigir e cadastrar
              </button>
            </div>
          </div>

          <!-- Formulário editável para criar ou editar o estabelecimento antes de salvar -->
          <div v-else class="store-inline-form">
            <div>
              <label class="mini-label">Nome do estabelecimento</label>
              <input v-model="storeDraft.name" class="field-input compact" placeholder="Ex: Supermercado Molinis, Drogasil..." />
            </div>
            <div class="two-col">
              <div>
                <label class="mini-label">Tipo</label>
                <select v-model="storeDraft.type" class="field-select compact">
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
                <label class="mini-label">Bairro (opcional)</label>
                <input v-model="storeDraft.neighborhood" class="field-input compact" placeholder="Centro" />
              </div>
            </div>
            <div>
              <label class="mini-label">Cidade</label>
              <select v-model="storeCityPreset" class="field-select compact" @change="onStoreCityChange">
                <option value="">Selecione a cidade...</option>
                <option v-for="c in stockStore.availableCities" :key="c.label" :value="c.label">
                  {{ c.label }}
                </option>
                <option value="__custom__">+ Outra cidade...</option>
              </select>
            </div>
            <div v-if="storeCityPreset === '__custom__'" class="city-uf">
              <input v-model="storeDraft.city" class="field-input compact" placeholder="Cidade" />
              <input v-model="storeDraft.state" maxlength="2" class="field-input compact" placeholder="UF" />
            </div>
            <button
              type="button"
              class="btn-primary compact-btn full-w"
              :disabled="!storeDraft.name.trim() || savingStore"
              @click="saveStoreDraft"
            >
              {{ savingStore ? 'Salvando...' : (storeFormMode === 'edit' ? 'Atualizar Estabelecimento' : 'Salvar Estabelecimento') }}
            </button>
          </div>
        </div>

        <!-- BLOCO 1: ENCONTRADOS NA LISTA -->
        <section v-if="matchedItems.length > 0" class="review-section">
          <div class="sec-head">
            <h4>✓ Encontrados na sua Lista ({{ matchedItems.filter(i => i.included).length }})</h4>
            <span>Dão baixa na lista e entram no estoque</span>
          </div>

          <div class="review-list">
            <div v-for="(row, idx) in matchedItems" :key="row.temp_id" class="review-card matched" :class="{ muted: !row.included }">
              <div class="row-head">
                <label class="chk-wrap">
                  <input v-model="row.included" type="checkbox" />
                  <div class="min-w-0">
                    <strong class="truncate">{{ row.shopping_item_name || row.clean_name }}</strong>
                    <span class="raw-sub truncate">Nota: {{ row.raw_name }}</span>
                  </div>
                </label>
                <strong class="row-price tabular-nums">{{ formatBRL(row.total_price) }}</strong>
              </div>

              <div v-if="row.included" class="row-edits">
                <div class="detach-row">
                  <span class="match-lbl">Vinculado à sua lista</span>
                  <button type="button" class="mini-link" @click="unmatchFromList(idx)">
                    Não é esse item (mover p/ extras)
                  </button>
                </div>

                <div class="edit-grid">
                  <div>
                    <label class="mini-label">Marca (variante)</label>
                    <input v-model="row.brand" class="field-input compact" placeholder="Opcional" />
                  </div>
                  <div v-if="row.pricing_mode === 'weight'">
                    <label class="mini-label">R$/kg ({{ row.purchased_weight_grams }}g)</label>
                    <input v-model.number="row.price_per_kg" type="number" step="0.01" class="field-input compact" />
                  </div>
                  <div v-else>
                    <label class="mini-label">Qtd ({{ row.stock_unit }})</label>
                    <input v-model.number="row.quantity" type="number" step="0.5" class="field-input compact" @input="row.stock_quantity_added = row.quantity" />
                  </div>
                  <div>
                    <label class="mini-label">Total (R$)</label>
                    <input v-model.number="row.total_price" type="number" step="0.01" class="field-input compact" />
                  </div>
                </div>

                <div v-if="row.pricing_mode === 'weight'" class="weight-mini">
                  <span>Guardar como:</span>
                  <select v-model="row.stock_unit" class="mini-select" @change="recalcWeightStock(row)">
                    <option value="un">Unidades</option>
                    <option value="porção">Porções</option>
                    <option value="g">Gramas (g)</option>
                  </select>
                  <template v-if="row.stock_unit === 'porção'">
                    <input v-model.number="row.portion_size_grams" type="number" step="50" class="mini-num" placeholder="300g" @input="recalcWeightStock(row)" />
                    <span>g → {{ row.stock_quantity_added }} porç.</span>
                  </template>
                  <template v-else-if="row.stock_unit === 'un'">
                    <input v-model.number="row.stock_quantity_added" type="number" step="1" min="1" class="mini-num" />
                    <span>un</span>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- BLOCO 2: ITENS EXTRAS COMPRADOS FORA DA LISTA -->
        <section v-if="extraItems.length > 0" class="review-section">
          <div class="sec-head">
            <h4>+ Comprados fora da lista ({{ extraItems.filter(i => i.included).length }})</h4>
            <span>Corrija o nome/categoria se o OCR leu errado ou desmarque para ignorar</span>
          </div>

          <div class="review-list">
            <div v-for="row in extraItems" :key="row.temp_id" class="review-card" :class="{ muted: !row.included }">
              <div class="row-head">
                <label class="chk-wrap">
                  <input v-model="row.included" type="checkbox" />
                  <div class="min-w-0">
                    <div class="title-tags">
                      <strong class="truncate">{{ row.clean_name }}</strong>
                      <span class="tag-mini" :class="{ newProd: !row.product_id }">
                        {{ row.product_id ? 'Catálogo' : 'Novo' }}
                      </span>
                    </div>
                    <span class="raw-sub truncate">Nota: {{ row.raw_name }}</span>
                  </div>
                </label>
                <strong class="row-price tabular-nums">{{ formatBRL(row.total_price) }}</strong>
              </div>

              <div v-if="row.included" class="row-edits">
                <div v-if="row.product_id" class="detach-row">
                  <span class="match-lbl">Vinculado a: <strong>{{ row.product?.name || row.clean_name }}</strong></span>
                  <button type="button" class="mini-link" @click="detachCatalogProduct(row)">
                    Criar como outro nome
                  </button>
                </div>

                <div class="two-col mb-6">
                  <div>
                    <label class="mini-label">Nome do produto</label>
                    <input
                      v-model="row.clean_name"
                      class="field-input compact"
                      @input="onExtraNameEdited(row)"
                    />
                  </div>
                  <div>
                    <label class="mini-label">Categoria</label>
                    <select v-model="row.category_id" class="field-select compact">
                      <option v-for="c in stockStore.categories" :key="c.id" :value="c.id">
                        {{ c.name }}
                      </option>
                    </select>
                  </div>
                </div>

                <div class="edit-grid">
                  <div>
                    <label class="mini-label">Marca</label>
                    <input v-model="row.brand" class="field-input compact" placeholder="Opcional" />
                  </div>
                  <div v-if="row.pricing_mode === 'unit'">
                    <label class="mini-label">Qtd ({{ row.stock_unit }})</label>
                    <input v-model.number="row.quantity" type="number" step="0.5" min="0.1" class="field-input compact" @input="row.stock_quantity_added = row.quantity" />
                  </div>
                  <div v-else>
                    <label class="mini-label">R$/kg ({{ row.purchased_weight_grams }}g)</label>
                    <input v-model.number="row.price_per_kg" type="number" step="0.01" class="field-input compact" />
                  </div>
                  <div>
                    <label class="mini-label">Total (R$)</label>
                    <input v-model.number="row.total_price" type="number" step="0.01" class="field-input compact" />
                  </div>
                </div>

                <div v-if="row.pricing_mode === 'weight'" class="weight-mini">
                  <span>{{ formatWeight(row.purchased_weight_grams) }} →</span>
                  <select v-model="row.stock_unit" class="mini-select" @change="recalcWeightStock(row)">
                    <option value="un">Unidades</option>
                    <option value="porção">Porções</option>
                    <option value="g">Gramas (g)</option>
                  </select>
                  <template v-if="row.stock_unit === 'porção'">
                    <input v-model.number="row.portion_size_grams" type="number" step="50" class="mini-num" @input="recalcWeightStock(row)" />
                    <span>g ({{ row.stock_quantity_added }} porç.)</span>
                  </template>
                  <template v-else-if="row.stock_unit === 'un'">
                    <input v-model.number="row.stock_quantity_added" type="number" step="1" min="1" class="mini-num" />
                    <span>un</span>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- BLOCO 3: ITENS DA LISTA NÃO ENCONTRADOS NA NOTA -->
        <div v-if="parsed.unmatched_shopping_items.length > 0" class="unmatched-box">
          <strong>Permanecem na sua lista ({{ parsed.unmatched_shopping_items.length }}):</strong>
          <span>{{ parsed.unmatched_shopping_items.map(u => u.name).join(', ') }}</span>
        </div>

        <label class="share-check mt-12">
          <input v-model="sharePrices" type="checkbox" />
          <span>Compartilhar preços desta nota com os amigos da CapiHouse</span>
        </label>

        <div class="purchase-footer">
          <div>
            <span class="footer-lbl">Total selecionado</span>
            <strong class="footer-total tabular-nums">{{ formatBRL(selectedTotal) }}</strong>
          </div>
          <button
            type="button"
            class="btn-primary"
            :disabled="submitting || selectedCount === 0"
            @click="confirmReceiptCheckout"
          >
            {{ submitting ? 'Salvando...' : `Confirmar (${selectedCount})` }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ArrowLeft, Camera, ChevronDown, Pencil, QrCode, Sparkles, X } from 'lucide-vue-next'
import { capyStockApi, type PurchaseItemInput } from '@/api/capystock'
import { useStockStore } from '@/stores/stock'
import { formatBRL, formatWeight } from '@/utils/format'
import type { ReceiptParsedItem, ReceiptParseResponse } from '@/types/capystock'

const emit = defineEmits<{ (e: 'saved'): void }>()

const stockStore = useStockStore()

const selectedFiles = ref<File[]>([])
const filePreviews = ref<string[]>([])
const showAlternatives = ref(false)
const qrUrl = ref('')
const rawText = ref('')

const parsing = ref(false)
const submitting = ref(false)
const savingStore = ref(false)
const errorMsg = ref('')

const parsed = ref<ReceiptParseResponse | null>(null)
const matchedItems = ref<ReceiptParsedItem[]>([])
const extraItems = ref<ReceiptParsedItem[]>([])
const selectedStoreId = ref<number | null>(null)
const storePickerOpen = ref(false)
const storeFormMode = ref<'create' | 'edit' | null>(null)
const storeCityPreset = ref('')
const storeDraft = reactive({
  name: '',
  type: 'mercado',
  neighborhood: '',
  city: '',
  state: ''
})
const sharePrices = ref(true)

const selectedCount = computed(
  () =>
    matchedItems.value.filter((i) => i.included).length +
    extraItems.value.filter((i) => i.included).length
)

const selectedTotal = computed(() => {
  const sumMatched = matchedItems.value
    .filter((i) => i.included)
    .reduce((a, r) => a + (Number(r.total_price) || 0), 0)
  const sumExtra = extraItems.value
    .filter((i) => i.included)
    .reduce((a, r) => a + (Number(r.total_price) || 0), 0)
  return sumMatched + sumExtra
})

const selectedStoreLabel = computed(() => {
  if (!selectedStoreId.value) {
    return parsed.value?.store.detected_name
      ? `Não vinculado (${parsed.value.store.detected_name})`
      : 'Selecione o estabelecimento (opcional)'
  }
  const s = stockStore.stores.find((st) => st.id === selectedStoreId.value)
  return s ? `${s.name}${s.city ? ` (${s.city}${s.state ? `-${s.state}` : ''})` : ''}` : 'Estabelecimento'
})

watch(() => stockStore.receiptModalOpen, async (isOpen) => {
  if (!isOpen) return
  await Promise.all([stockStore.loadStores(), stockStore.loadCategories(), stockStore.loadCities()])
  resetState()
})

function resetState() {
  filePreviews.value.forEach((u) => URL.revokeObjectURL(u))
  selectedFiles.value = []
  filePreviews.value = []
  qrUrl.value = ''
  rawText.value = ''
  showAlternatives.value = false
  errorMsg.value = ''
  parsed.value = null
  matchedItems.value = []
  extraItems.value = []
  selectedStoreId.value = null
  storePickerOpen.value = false
  storeFormMode.value = null
}

function close() {
  resetState()
  stockStore.closeReceiptModal()
}

function onFilesSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  for (const file of files) {
    if (selectedFiles.value.length >= 5) break
    selectedFiles.value.push(file)
    filePreviews.value.push(URL.createObjectURL(file))
  }
  input.value = ''
}

function removeFile(idx: number) {
  URL.revokeObjectURL(filePreviews.value[idx])
  filePreviews.value.splice(idx, 1)
  selectedFiles.value.splice(idx, 1)
}

function applyCityToDraft(city?: string | null, state?: string | null) {
  const targetCity = city || stockStore.household?.city || ''
  const targetState = state || stockStore.household?.state || ''
  const match = stockStore.availableCities.find(
    (c) => c.city.toLowerCase() === targetCity.toLowerCase()
  )
  if (match) {
    storeCityPreset.value = match.label
    storeDraft.city = match.city
    storeDraft.state = match.state || ''
  } else if (targetCity) {
    storeCityPreset.value = '__custom__'
    storeDraft.city = targetCity
    storeDraft.state = targetState
  } else {
    storeCityPreset.value = ''
    storeDraft.city = ''
    storeDraft.state = ''
  }
}

function openCreateStoreForm(prefillDetected = false) {
  storePickerOpen.value = false
  storeFormMode.value = 'create'
  storeDraft.name = prefillDetected && parsed.value?.store.detected_name ? parsed.value.store.detected_name : ''
  storeDraft.type = 'mercado'
  storeDraft.neighborhood = ''
  applyCityToDraft(parsed.value?.store.detected_city, parsed.value?.store.detected_state)
}

function openEditSelectedStore() {
  const s = stockStore.stores.find((st) => st.id === selectedStoreId.value)
  if (!s) return
  storePickerOpen.value = false
  storeFormMode.value = 'edit'
  storeDraft.name = s.name
  storeDraft.type = s.type || 'mercado'
  storeDraft.neighborhood = s.neighborhood || ''
  applyCityToDraft(s.city, s.state)
}

function onStoreCityChange() {
  if (storeCityPreset.value === '__custom__') {
    storeDraft.city = ''
    storeDraft.state = ''
    return
  }
  const match = stockStore.availableCities.find((c) => c.label === storeCityPreset.value)
  if (match) {
    storeDraft.city = match.city
    storeDraft.state = match.state || ''
  } else {
    storeDraft.city = ''
    storeDraft.state = ''
  }
}

async function saveStoreDraft() {
  if (!storeDraft.name.trim()) return
  savingStore.value = true
  try {
    const payload = {
      name: storeDraft.name.trim(),
      type: storeDraft.type,
      neighborhood: storeDraft.neighborhood.trim() || null,
      city: storeDraft.city.trim() || null,
      state: storeDraft.state.trim().toUpperCase() || null
    }
    if (storeFormMode.value === 'edit' && selectedStoreId.value) {
      await capyStockApi.updateStore(selectedStoreId.value, payload)
      await Promise.all([stockStore.loadStores(), stockStore.loadCities()])
      stockStore.showToast('Estabelecimento atualizado!')
    } else {
      const { data } = await capyStockApi.createStore(payload)
      await Promise.all([stockStore.loadStores(), stockStore.loadCities()])
      selectedStoreId.value = data.store.id
      stockStore.showToast(`Estabelecimento "${data.store.name}" cadastrado!`)
    }
    storeFormMode.value = null
  } finally {
    savingStore.value = false
  }
}

async function analyzeReceipt() {
  errorMsg.value = ''
  parsing.value = true
  try {
    const fd = new FormData()
    for (const f of selectedFiles.value) {
      fd.append('images[]', f)
    }
    if (qrUrl.value.trim()) fd.append('qr_url', qrUrl.value.trim())
    if (rawText.value.trim()) fd.append('raw_text', rawText.value.trim())

    const { data } = await capyStockApi.parseReceipt(fd)
    parsed.value = data
    matchedItems.value = data.matched_shopping_items
    extraItems.value = data.extra_items
    selectedStoreId.value = data.store.matched_store?.id ?? null

    if (matchedItems.value.length === 0 && extraItems.value.length === 0) {
      errorMsg.value = 'Não foi possível identificar itens nesta foto. Tente uma foto mais nítida ou com boa iluminação.'
      parsed.value = null
    }
  } catch (err: any) {
    errorMsg.value = err.response?.data?.message || 'Erro ao ler a nota fiscal. Verifique se o serviço capystock-ocr está ativo.'
  } finally {
    parsing.value = false
  }
}

function unmatchFromList(idx: number) {
  const [row] = matchedItems.value.splice(idx, 1)
  if (!row) return
  row.shopping_item_id = null
  row.shopping_item_name = null
  row.product_id = null
  row.product = null
  extraItems.value.unshift(row)
}

function detachCatalogProduct(row: ReceiptParsedItem) {
  row.product_id = null
  row.product = null
}

function onExtraNameEdited(row: ReceiptParsedItem) {
  // Se o usuário mudou o nome de um item que estava auto-vinculado ao catálogo, desvincula para respeitar o nome corrigido
  if (row.product_id && row.product && row.clean_name.trim().toLowerCase() !== row.product.name.trim().toLowerCase()) {
    row.product_id = null
    row.product = null
  }
}

function recalcWeightStock(row: ReceiptParsedItem) {
  const g = row.purchased_weight_grams || 500
  if (row.stock_unit === 'porção') {
    if (!row.portion_size_grams) row.portion_size_grams = 300
    row.stock_quantity_added = Number((g / row.portion_size_grams).toFixed(1))
  } else if (row.stock_unit === 'g') {
    row.stock_quantity_added = g
  } else if (!row.stock_quantity_added || row.stock_quantity_added > 50) {
    row.stock_quantity_added = 4
  }
}

async function confirmReceiptCheckout() {
  const chosen = [
    ...matchedItems.value.filter((i) => i.included),
    ...extraItems.value.filter((i) => i.included)
  ]
  if (chosen.length === 0) return

  submitting.value = true
  try {
    const itemsPayload: PurchaseItemInput[] = chosen.map((r) => ({
      shopping_item_id: r.shopping_item_id || undefined,
      product_id: r.product_id || null,
      new_product: !r.product_id
        ? {
            name: r.clean_name.trim(),
            brand: r.brand?.trim() || null,
            category_id: r.category_id || null,
            pricing_mode: r.pricing_mode,
            package_size: r.package_size || null,
            package_unit: r.package_unit || null
          }
        : undefined,
      brand: r.brand?.trim() || null,
      pricing_mode: r.pricing_mode,
      purchased_weight_grams: r.pricing_mode === 'weight' ? r.purchased_weight_grams : null,
      price_per_kg: r.pricing_mode === 'weight' ? r.price_per_kg : null,
      quantity: r.pricing_mode === 'unit' ? r.quantity : null,
      unit_price: r.pricing_mode === 'unit' ? (r.quantity > 0 ? Number((r.total_price / r.quantity).toFixed(2)) : r.unit_price) : null,
      total_price: r.total_price,
      stock_quantity_added: r.stock_quantity_added,
      stock_unit: r.stock_unit,
      portion_size_grams: r.stock_unit === 'porção' ? r.portion_size_grams : null,
      add_to_stock: true
    }))

    const matchedIds = matchedItems.value
      .filter((i) => i.included && i.shopping_item_id)
      .map((i) => i.shopping_item_id as number)

    await capyStockApi.checkoutShoppingList({
      store_id: selectedStoreId.value,
      purchased_at: parsed.value?.purchased_at || undefined,
      share_prices_with_community: sharePrices.value,
      shopping_item_ids: matchedIds,
      items: itemsPayload
    })

    stockStore.showToast(`Nota salva! ${chosen.length} itens adicionados ao estoque.`)
    await stockStore.loadDashboard()
    emit('saved')
    close()
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 16px;
}

.head-left {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.sheet-head h3 {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.sub {
  font-size: 0.82rem;
  color: var(--text-muted);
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
  flex-shrink: 0;
}

.upload-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 26px 16px;
  border: 2px dashed var(--color-primary-300);
  border-radius: 20px;
  background: var(--color-primary-100);
  cursor: pointer;
}

.upload-dropzone strong {
  font-size: 0.98rem;
  color: var(--color-primary-900);
}

.upload-dropzone span {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.upload-ico {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.hidden-input { display: none; }

.previews-row {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  margin-top: 12px;
}

.preview-thumb {
  position: relative;
  width: 74px;
  height: 92px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  flex-shrink: 0;
}

.preview-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(36, 29, 23, 0.78);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.alt-toggle {
  margin-top: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--color-primary);
}

.alt-box {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 12px;
}

.err-box {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: 0.83rem;
  font-weight: 600;
}

.meta-badges {
  display: flex;
  gap: 6px;
  margin-top: 3px;
}

.badge-pill {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 99px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
}

.badge-pill.ai {
  background: var(--color-primary-150);
  color: var(--color-primary-800);
}

.store-card {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 12px;
  margin-bottom: 14px;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.store-head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mini-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-primary);
}

.store-picker-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 12px;
  border: 1.5px solid var(--color-border);
  background: var(--bg-paper);
  font-size: 0.88rem;
  text-align: left;
}

.picker-panel {
  margin-top: 6px;
  max-height: 170px;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--bg-white);
}

.picker-opt {
  width: 100%;
  padding: 9px 12px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  font-size: 0.84rem;
  display: block;
}

.picker-opt:last-child { border-bottom: none; }
.picker-opt.active { background: var(--color-primary-100); }

.detected-hint {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.77rem;
  color: var(--text-secondary);
  background: var(--color-primary-100);
  padding: 7px 10px;
  border-radius: 10px;
}

.store-inline-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 4px;
}

.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.city-uf {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 74px;
  gap: 8px;
}

.compact-btn {
  padding: 9px 14px;
  font-size: 0.85rem;
}

.review-section { margin-bottom: 16px; }
.sec-head { margin-bottom: 8px; }
.sec-head h4 { font-size: 0.94rem; font-weight: 700; color: var(--color-primary-900); }
.sec-head span { font-size: 0.76rem; color: var(--text-muted); }

.review-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.review-card {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 12px;
}

.review-card.matched {
  border-color: var(--color-primary-300);
  background: var(--color-primary-100);
}

.review-card.muted { opacity: 0.55; }

.row-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.chk-wrap {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
  flex: 1;
  cursor: pointer;
}

.chk-wrap input {
  margin-top: 3px;
  width: 17px;
  height: 17px;
  accent-color: var(--color-primary);
  flex-shrink: 0;
}

.title-tags {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tag-mini {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 99px;
  background: var(--color-success-soft);
  color: var(--color-success);
  flex-shrink: 0;
}

.tag-mini.newProd {
  background: var(--color-primary-150);
  color: var(--color-primary-800);
}

.raw-sub {
  display: block;
  font-size: 0.74rem;
  color: var(--text-muted);
}

.row-price {
  font-size: 0.95rem;
  color: var(--color-primary-900);
  flex-shrink: 0;
}

.row-edits {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--color-border);
}

.detach-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 0.74rem;
  color: var(--text-secondary);
}

.match-lbl { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mb-6 { margin-bottom: 8px; }

.edit-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.mini-label {
  display: block;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 3px;
}

.compact {
  padding: 7px 9px;
  font-size: 0.84rem;
  border-radius: 10px;
}

.weight-mini {
  margin-top: 8px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 0.76rem;
  color: var(--color-primary-800);
}

.mini-select,
.mini-num {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 4px 7px;
  font-size: 0.78rem;
}

.mini-num { width: 64px; }

.unmatched-box {
  background: var(--bg-subtle);
  border-radius: 14px;
  padding: 10px 12px;
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.unmatched-box strong {
  display: block;
  color: var(--text-main);
  margin-bottom: 2px;
}

.share-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: var(--text-secondary);
  margin-bottom: 12px;
}

.share-check input { accent-color: var(--color-primary); }

.purchase-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}

.footer-lbl { display: block; font-size: 0.74rem; color: var(--text-muted); }
.footer-total { font-size: 1.25rem; color: var(--color-primary-900); }

.min-w-0 { min-width: 0; }
.shrink-0 { flex-shrink: 0; }
.truncate { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.full-w { width: 100%; }
.mt-12 { margin-top: 12px; }
.mt-14 { margin-top: 14px; }
</style>
