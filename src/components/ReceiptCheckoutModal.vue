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

        <!-- Opções alternativas (URL QR Code ou Texto) -->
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

      <!-- ETAPA 2: REVISÃO INTELIGENTE (LISTA ✓ + EXTRAS +) -->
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

        <!-- Estabelecimento detectado -->
        <div class="store-card">
          <div class="label-row">
            <label class="field-label">Estabelecimento</label>
            <button
              v-if="parsed.store.detected_name && !selectedStoreId"
              type="button"
              class="mini-link"
              :disabled="creatingStore"
              @click="quickCreateDetectedStore"
            >
              + Cadastrar "{{ parsed.store.detected_name }}"
            </button>
          </div>
          <select v-model="selectedStoreId" class="field-select compact">
            <option :value="null">
              {{ parsed.store.detected_name ? `Detectado: ${parsed.store.detected_name} (não cadastrado)` : 'Selecione o estabelecimento (opcional)' }}
            </option>
            <option v-for="s in stockStore.stores" :key="s.id" :value="s.id">
              {{ s.name }}{{ s.city ? ` (${s.city})` : '' }}
            </option>
          </select>
        </div>

        <!-- BLOCO 1: ENCONTRADOS NA LISTA -->
        <section v-if="matchedItems.length > 0" class="review-section">
          <div class="sec-head">
            <h4>✓ Encontrados na sua Lista ({{ matchedItems.filter(i => i.included).length }})</h4>
            <span>Dão baixa na lista e entram no estoque</span>
          </div>

          <div class="review-list">
            <div v-for="row in matchedItems" :key="row.temp_id" class="review-card matched" :class="{ muted: !row.included }">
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
                <div class="edit-grid">
                  <div>
                    <label class="mini-label">Marca (variante)</label>
                    <input v-model="row.brand" class="field-input compact" placeholder="Opcional" />
                  </div>
                  <div v-if="row.pricing_mode === 'weight'">
                    <label class="mini-label">Peso ({{ row.purchased_weight_grams }}g · R$/kg)</label>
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

                <!-- Se comprado por peso, permite escolher unidades ou porções -->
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
            <span>Desmarque o que não quiser controlar no estoque</span>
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
                    <span class="raw-sub truncate">{{ row.category_name }} · Nota: {{ row.raw_name }}</span>
                  </div>
                </label>
                <strong class="row-price tabular-nums">{{ formatBRL(row.total_price) }}</strong>
              </div>

              <div v-if="row.included" class="row-edits">
                <div class="edit-grid">
                  <div>
                    <label class="mini-label">Nome</label>
                    <input v-model="row.clean_name" class="field-input compact" />
                  </div>
                  <div>
                    <label class="mini-label">Marca</label>
                    <input v-model="row.brand" class="field-input compact" placeholder="Opcional" />
                  </div>
                  <div>
                    <label class="mini-label">Total (R$)</label>
                    <input v-model.number="row.total_price" type="number" step="0.01" class="field-input compact" />
                  </div>
                </div>

                <div v-if="row.pricing_mode === 'weight'" class="weight-mini">
                  <span>{{ formatWeight(row.purchased_weight_grams) }} ({{ formatBRL(row.price_per_kg) }}/kg) →</span>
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
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Camera, QrCode, Sparkles, X } from 'lucide-vue-next'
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
const creatingStore = ref(false)
const errorMsg = ref('')

const parsed = ref<ReceiptParseResponse | null>(null)
const matchedItems = ref<ReceiptParsedItem[]>([])
const extraItems = ref<ReceiptParsedItem[]>([])
const selectedStoreId = ref<number | null>(null)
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

watch(() => stockStore.receiptModalOpen, async (isOpen) => {
  if (!isOpen) return
  await Promise.all([stockStore.loadStores(), stockStore.loadCategories()])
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

async function quickCreateDetectedStore() {
  if (!parsed.value?.store.detected_name) return
  creatingStore.value = true
  try {
    const { data } = await capyStockApi.createStore({
      name: parsed.value.store.detected_name,
      type: 'mercado',
      city: parsed.value.store.detected_city || stockStore.household?.city || null,
      state: parsed.value.store.detected_state || stockStore.household?.state || null
    })
    await stockStore.loadStores()
    selectedStoreId.value = data.store.id
    stockStore.showToast(`Estabelecimento "${data.store.name}" cadastrado!`)
  } finally {
    creatingStore.value = false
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
            name: r.clean_name,
            brand: r.brand || null,
            category_id: r.category_id || null,
            pricing_mode: r.pricing_mode,
            package_size: r.package_size || null,
            package_unit: r.package_unit || null
          }
        : undefined,
      brand: r.brand || null,
      pricing_mode: r.pricing_mode,
      purchased_weight_grams: r.pricing_mode === 'weight' ? r.purchased_weight_grams : null,
      price_per_kg: r.pricing_mode === 'weight' ? r.price_per_kg : null,
      quantity: r.pricing_mode === 'unit' ? r.quantity : null,
      unit_price: r.pricing_mode === 'unit' ? r.unit_price : null,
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

.hidden-input {
  display: none;
}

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

.mini-link {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--color-primary);
}

.review-section {
  margin-bottom: 16px;
}

.sec-head {
  margin-bottom: 8px;
}

.sec-head h4 {
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.sec-head span {
  font-size: 0.76rem;
  color: var(--text-muted);
}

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

.review-card.muted {
  opacity: 0.55;
}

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

.mini-num {
  width: 64px;
}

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

.share-check input {
  accent-color: var(--color-primary);
}

.purchase-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}

.footer-lbl {
  display: block;
  font-size: 0.74rem;
  color: var(--text-muted);
}

.footer-total {
  font-size: 1.25rem;
  color: var(--color-primary-900);
}

.min-w-0 { min-width: 0; }
.truncate {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.full-w { width: 100%; }
.mt-12 { margin-top: 12px; }
.mt-14 { margin-top: 14px; }
</style>
