<template>
  <div v-if="stockStore.quickActionOpen" class="sheet-backdrop" @click.self="close">
    <div class="sheet-panel">
      <div class="sheet-handle" />

      <!-- MENU INICIAL DO FAB + -->
      <div v-if="mode === 'menu'">
        <div class="sheet-head">
          <div>
            <h3>O que deseja registrar?</h3>
            <p class="sub">Atualize seu estoque e ajude os amigos com preços da região</p>
          </div>
          <button type="button" class="icon-close" @click="close"><X :size="20" /></button>
        </div>

        <div class="menu-grid">
          <button type="button" class="menu-card primary" @click="stockStore.openReceiptModal()">
            <div class="menu-icon"><Camera :size="24" /></div>
            <div class="menu-text">
              <strong>Ler Nota Fiscal (Foto)</strong>
              <span>Cruza o cupom com sua lista e adiciona os itens extras automaticamente</span>
            </div>
            <ChevronRight :size="18" />
          </button>

          <button type="button" class="menu-card" @click="switchMode('purchase')">
            <div class="menu-icon soft"><Receipt :size="24" /></div>
            <div class="menu-text">
              <strong>Registrar Compra Manual</strong>
              <span>Mercado, farmácia ou açougue (suporta kg, unidades e porções)</span>
            </div>
            <ChevronRight :size="18" />
          </button>

          <button type="button" class="menu-card" @click="switchMode('stock')">
            <div class="menu-icon soft"><Boxes :size="24" /></div>
            <div class="menu-text">
              <strong>Adicionar ao Estoque</strong>
              <span>Cadastrar o que você já tem em casa agora</span>
            </div>
            <ChevronRight :size="18" />
          </button>

          <button type="button" class="menu-card" @click="switchMode('shopping')">
            <div class="menu-icon soft"><ShoppingCart :size="24" /></div>
            <div class="menu-text">
              <strong>Adicionar à Lista</strong>
              <span>Colocar um produto na lista de compras da casa</span>
            </div>
            <ChevronRight :size="18" />
          </button>
        </div>
      </div>

      <!-- REGISTRAR COMPRA (COM CALCULADORA DE PESO, PORÇÕES E VARIANTES DE MARCA) -->
      <div v-else-if="mode === 'purchase'">
        <div class="sheet-head">
          <div class="head-left">
            <button v-if="!isCheckout" type="button" class="back-btn" @click="mode = 'menu'">
              <ArrowLeft :size="18" />
            </button>
            <div>
              <h3>{{ isCheckout ? 'Finalizar Compra da Lista' : 'Registrar Compra' }}</h3>
              <p class="sub">Repõe o estoque e atualiza o histórico de preços</p>
            </div>
          </div>
          <button type="button" class="icon-close" @click="close"><X :size="20" /></button>
        </div>

        <!-- Seletor Customizado de Estabelecimento (nunca quebra a largura da página) -->
        <div class="form-block">
          <div class="label-row">
            <label class="field-label">Onde você comprou?</label>
            <button type="button" class="mini-link" @click="toggleNewStore">
              {{ showNewStore ? 'Cancelar novo local' : '+ Novo estabelecimento' }}
            </button>
          </div>

          <div v-if="!showNewStore" class="store-picker-wrap">
            <button
              type="button"
              class="store-picker-trigger"
              @click="storePickerOpen = !storePickerOpen"
            >
              <span class="store-picker-text">
                <Store :size="16" class="picker-ico" />
                <span class="truncate">{{ selectedStoreLabel }}</span>
              </span>
              <ChevronDown :size="16" class="picker-chevron" :class="{ rotated: storePickerOpen }" />
            </button>

            <div v-if="storePickerOpen" class="store-picker-panel">
              <div class="picker-search">
                <Search :size="15" class="picker-search-ico" />
                <input
                  v-model="storeFilterQuery"
                  class="picker-search-input"
                  placeholder="Filtrar mercado, farmácia ou cidade..."
                />
              </div>

              <div class="picker-options">
                <button
                  type="button"
                  class="picker-option"
                  :class="{ active: selectedStoreId === null }"
                  @click="selectStore(null)"
                >
                  <span>Sem estabelecimento (opcional)</span>
                </button>
                <button
                  v-for="store in filteredStores"
                  :key="store.id"
                  type="button"
                  class="picker-option"
                  :class="{ active: selectedStoreId === store.id }"
                  @click="selectStore(store.id)"
                >
                  <div class="picker-opt-body">
                    <strong class="truncate">{{ store.name }}</strong>
                    <span class="picker-opt-sub truncate">
                      {{ store.neighborhood ? `${store.neighborhood} · ` : '' }}{{ store.city ? `${store.city}${store.state ? `-${store.state}` : ''}` : 'Sem cidade' }}
                    </span>
                  </div>
                  <Check v-if="selectedStoreId === store.id" :size="15" class="primary-ico" />
                </button>
                <div v-if="filteredStores.length === 0" class="picker-empty">
                  Nenhum local encontrado.
                  <button type="button" class="mini-link" @click="openNewStoreWithQuery">
                    + Cadastrar "{{ storeFilterQuery || 'novo' }}"
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Cadastro inline de estabelecimento com seleção de cidades pré-cadastradas -->
          <div v-else class="inline-creator">
            <input v-model="newStore.name" class="field-input" placeholder="Ex: Assaí Atacadista, Drogasil..." />
            <div class="two-col">
              <select v-model="newStore.type" class="field-select">
                <option value="mercado">Mercado</option>
                <option value="atacarejo">Atacarejo</option>
                <option value="farmacia">Farmácia</option>
                <option value="hortifruti">Hortifruti</option>
                <option value="acougue">Açougue</option>
                <option value="padaria">Padaria</option>
                <option value="petshop">Petshop</option>
                <option value="online">Online</option>
              </select>
              <input v-model="newStore.neighborhood" class="field-input" placeholder="Bairro (opcional)" />
            </div>

            <div>
              <label class="mini-label">Cidade do estabelecimento</label>
              <select v-model="newStoreCitySelection" class="field-select" @change="onStoreCityPresetChange">
                <option value="">Selecione uma cidade...</option>
                <option v-for="c in stockStore.availableCities" :key="c.label" :value="c.label">
                  {{ c.label }}
                </option>
                <option value="__custom__">+ Cadastrar outra cidade...</option>
              </select>
            </div>

            <div v-if="newStoreCitySelection === '__custom__'" class="city-uf-row">
              <input v-model="newStore.city" class="field-input" placeholder="Nome da cidade" />
              <input v-model="newStore.state" class="field-input" maxlength="2" placeholder="UF" />
            </div>

            <button
              type="button"
              class="btn-primary full-w"
              :disabled="!newStore.name.trim() || savingInline"
              @click="createStoreInline"
            >
              Salvar Estabelecimento
            </button>
          </div>
        </div>

        <!-- Adicionar Produto à Compra -->
        <div class="form-block">
          <label class="field-label">Adicionar produto à compra</label>
          <div class="search-wrap">
            <Search :size="16" class="search-ico" />
            <input
              v-model="productQuery"
              class="field-input with-ico"
              placeholder="Buscar ou criar (ex: Café, Tomate, Patinho)..."
              @input="onProductSearch"
            />
          </div>

          <div v-if="productQuery.trim().length >= 1" class="dropdown-box">
            <button
              v-for="p in productResults"
              :key="p.id"
              type="button"
              class="dropdown-item"
              @click="addProductToPurchase(p)"
            >
              <div class="min-w-0">
                <strong class="truncate">
                  {{ p.name }}
                  <span v-if="p.package_label" class="pkg-inline">{{ p.package_label }}</span>
                </strong>
                <span class="dropdown-meta truncate">
                  {{ p.category?.name || 'Geral' }}
                  · {{ p.pricing_mode === 'weight' ? 'Por peso (kg)' : 'Unidade' }}
                  <template v-if="p.known_brands && p.known_brands.length">
                    · Marcas: {{ p.known_brands.slice(0, 3).join(', ') }}
                  </template>
                </span>
              </div>
              <Plus :size="16" class="primary-ico shrink-0" />
            </button>

            <div class="quick-create-box">
              <div class="quick-create-title">Criar "{{ productQuery.trim() }}" no catálogo:</div>
              <div class="two-col">
                <select v-model="newProduct.categoryId" class="field-select compact">
                  <option v-for="c in stockStore.categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select>
                <select v-model="newProduct.pricingMode" class="field-select compact">
                  <option value="unit">Vendido por Unidade</option>
                  <option value="weight">Vendido por Peso (kg)</option>
                </select>
              </div>
              <div class="brand-size-row">
                <input
                  v-model="newProduct.brand"
                  class="field-input compact"
                  placeholder="Marca / variante (ex: Pilão)"
                />
                <input
                  v-if="newProduct.pricingMode === 'unit'"
                  v-model.number="newProduct.packageSize"
                  type="number"
                  step="any"
                  min="0"
                  class="field-input compact"
                  placeholder="Tam (ex: 500)"
                />
                <select
                  v-if="newProduct.pricingMode === 'unit'"
                  v-model="newProduct.packageUnit"
                  class="field-select compact"
                >
                  <option value="">Unid</option>
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="L">L</option>
                  <option value="un">un</option>
                </select>
              </div>
              <p class="dedup-hint">
                Evitamos duplicatas por nome + tamanho (ex: Café 500g e Café 1kg). A marca fica salva como variante!
              </p>
              <button
                type="button"
                class="btn-soft full-w compact-btn"
                :disabled="savingInline"
                @click="createProductAndAdd('purchase')"
              >
                <Plus :size="15" /> Criar e adicionar à compra
              </button>
            </div>
          </div>
        </div>

        <!-- Itens da Compra -->
        <div v-if="purchaseRows.length === 0" class="empty-hint">
          Busque ou crie os produtos acima para montar sua compra.
        </div>

        <div v-else class="purchase-items-list">
          <div v-for="(row, idx) in purchaseRows" :key="row.key" class="purchase-row-card">
            <div class="row-top">
              <div class="row-title">
                <span class="cat-badge">
                  <CategoryIcon :name="row.product.category?.icon" :size="16" />
                </span>
                <div class="min-w-0">
                  <strong class="truncate">
                    {{ row.product.name }}
                    <span v-if="row.product.package_label" class="pkg-inline">{{ row.product.package_label }}</span>
                  </strong>
                  <span class="row-sub">{{ row.product.category?.name || 'Geral' }}</span>
                </div>
              </div>
              <button type="button" class="del-btn" @click="purchaseRows.splice(idx, 1)">
                <Trash2 :size="16" />
              </button>
            </div>

            <!-- Variante / Marca comprada -->
            <div class="brand-variant-box">
              <input
                v-model="row.brand"
                class="field-input compact"
                placeholder="Marca comprada (variante opcional, ex: Pilão, Melitta...)"
              />
              <div v-if="row.product.known_brands && row.product.known_brands.length > 0" class="brand-chips">
                <button
                  v-for="b in row.product.known_brands"
                  :key="b"
                  type="button"
                  class="brand-chip"
                  :class="{ active: row.brand?.toLowerCase() === b.toLowerCase() }"
                  @click="row.brand = b"
                >
                  {{ b }}
                </button>
              </div>
            </div>

            <!-- Toggle Unidade vs Peso (kg) -->
            <div class="mode-toggle">
              <button
                type="button"
                class="toggle-pill"
                :class="{ active: row.pricing_mode === 'unit' }"
                @click="setRowPricingMode(row, 'unit')"
              >
                Unidade / Embalagem
              </button>
              <button
                type="button"
                class="toggle-pill"
                :class="{ active: row.pricing_mode === 'weight' }"
                @click="setRowPricingMode(row, 'weight')"
              >
                <Scale :size="13" /> Por Peso (kg)
              </button>
            </div>

            <!-- MODO UNITÁRIO -->
            <div v-if="row.pricing_mode === 'unit'" class="three-col">
              <div>
                <label class="mini-label">Qtd ({{ row.stock_unit }})</label>
                <input
                  v-model.number="row.quantity"
                  type="number"
                  step="0.5"
                  min="0.1"
                  class="field-input compact"
                  @input="recalcUnitRow(row, 'qty')"
                />
              </div>
              <div>
                <label class="mini-label">Preço un (R$)</label>
                <input
                  v-model.number="row.unit_price"
                  type="number"
                  step="0.01"
                  min="0"
                  class="field-input compact"
                  placeholder="0,00"
                  @input="recalcUnitRow(row, 'unit_price')"
                />
              </div>
              <div>
                <label class="mini-label">Total (R$)</label>
                <input
                  v-model.number="row.total_price"
                  type="number"
                  step="0.01"
                  min="0"
                  class="field-input compact"
                  placeholder="0,00"
                  @input="recalcUnitRow(row, 'total')"
                />
              </div>
            </div>

            <!-- MODO POR PESO (HORTIFRUTI, CARNES, GRANEL) -->
            <div v-else class="weight-section">
              <div class="three-col">
                <div>
                  <label class="mini-label">Preço / kg (R$)</label>
                  <input
                    v-model.number="row.price_per_kg"
                    type="number"
                    step="0.01"
                    min="0"
                    class="field-input compact"
                    placeholder="Ex: 39,90"
                    @input="recalcWeightRow(row, 'price_per_kg')"
                  />
                </div>
                <div>
                  <label class="mini-label">Peso (gramas)</label>
                  <input
                    v-model.number="row.purchased_weight_grams"
                    type="number"
                    step="10"
                    min="1"
                    class="field-input compact"
                    placeholder="Ex: 900"
                    @input="recalcWeightRow(row, 'weight')"
                  />
                </div>
                <div>
                  <label class="mini-label">Valor pago (R$)</label>
                  <input
                    v-model.number="row.total_price"
                    type="number"
                    step="0.01"
                    min="0"
                    class="field-input compact"
                    placeholder="Ex: 35,91"
                    @input="recalcWeightRow(row, 'total')"
                  />
                </div>
              </div>

              <!-- Como fracionar no estoque -->
              <div class="portion-box">
                <div class="portion-header">Como guardar no estoque?</div>
                <div class="portion-pills">
                  <button
                    type="button"
                    class="p-pill"
                    :class="{ active: row.stock_unit === 'un' }"
                    @click="setRowStockUnit(row, 'un')"
                  >
                    Unidades (ex: tomates)
                  </button>
                  <button
                    type="button"
                    class="p-pill"
                    :class="{ active: row.stock_unit === 'porção' }"
                    @click="setRowStockUnit(row, 'porção')"
                  >
                    Porções (ex: carne)
                  </button>
                  <button
                    type="button"
                    class="p-pill"
                    :class="{ active: row.stock_unit === 'g' }"
                    @click="setRowStockUnit(row, 'g')"
                  >
                    Peso (g)
                  </button>
                </div>

                <div v-if="row.stock_unit === 'un'" class="two-col mt-8">
                  <div>
                    <label class="mini-label">Quantas unidades vieram?</label>
                    <input
                      v-model.number="row.stock_quantity_added"
                      type="number"
                      step="1"
                      min="1"
                      class="field-input compact"
                      placeholder="Ex: 5"
                    />
                  </div>
                  <div class="preview-pill">
                    <span>≈ {{ row.stock_quantity_added && row.purchased_weight_grams ? Math.round(row.purchased_weight_grams / row.stock_quantity_added) : 0 }}g / un</span>
                    <strong>{{ formatBRL(row.stock_quantity_added ? (row.total_price || 0) / row.stock_quantity_added : 0) }}/un</strong>
                  </div>
                </div>

                <div v-else-if="row.stock_unit === 'porção'" class="two-col mt-8">
                  <div>
                    <label class="mini-label">Peso por porção (g)</label>
                    <input
                      v-model.number="row.portion_size_grams"
                      type="number"
                      step="50"
                      min="10"
                      class="field-input compact"
                      placeholder="Ex: 300"
                      @input="recalcPortions(row)"
                    />
                  </div>
                  <div>
                    <label class="mini-label">Qtd de porções</label>
                    <input
                      v-model.number="row.stock_quantity_added"
                      type="number"
                      step="0.5"
                      min="0.5"
                      class="field-input compact"
                    />
                  </div>
                  <div class="portion-summary full-span">
                    Entra no estoque: <strong>{{ row.stock_quantity_added || 0 }} porções de {{ row.portion_size_grams || 0 }}g</strong>
                    · {{ formatBRL(row.stock_quantity_added ? (row.total_price || 0) / row.stock_quantity_added : 0) }}/porção
                  </div>
                </div>

                <div v-else class="portion-summary mt-8">
                  Entra direto no estoque: <strong>{{ formatWeight(row.purchased_weight_grams) }}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Compartilhar preços + Salvar -->
        <label class="share-check">
          <input v-model="sharePrices" type="checkbox" />
          <span>Compartilhar estes preços com os amigos da CapiHouse</span>
        </label>

        <div class="purchase-footer">
          <div>
            <span class="footer-lbl">Total da compra</span>
            <strong class="footer-total tabular-nums">{{ formatBRL(purchaseTotal) }}</strong>
          </div>
          <button
            type="button"
            class="btn-primary"
            :disabled="purchaseRows.length === 0 || submitting"
            @click="submitPurchase"
          >
            {{ submitting ? 'Salvando...' : 'Salvar Compra' }}
          </button>
        </div>
      </div>

      <!-- ADICIONAR DIRETO AO ESTOQUE -->
      <div v-else-if="mode === 'stock'">
        <div class="sheet-head">
          <div class="head-left">
            <button type="button" class="back-btn" @click="mode = 'menu'"><ArrowLeft :size="18" /></button>
            <div>
              <h3>Adicionar ao Estoque</h3>
              <p class="sub">Cadastre um item que você já tem em casa</p>
            </div>
          </div>
          <button type="button" class="icon-close" @click="close"><X :size="20" /></button>
        </div>

        <div v-if="!selectedSingleProduct" class="form-block">
          <label class="field-label">Qual produto?</label>
          <div class="search-wrap">
            <Search :size="16" class="search-ico" />
            <input
              v-model="productQuery"
              class="field-input with-ico"
              placeholder="Ex: Café Torrado, Leite Integral, Dipirona..."
              @input="onProductSearch"
            />
          </div>
          <div v-if="productQuery.trim().length >= 1" class="dropdown-box">
            <button
              v-for="p in productResults"
              :key="p.id"
              type="button"
              class="dropdown-item"
              @click="selectSingleProduct(p)"
            >
              <div class="min-w-0">
                <strong class="truncate">
                  {{ p.name }}
                  <span v-if="p.package_label" class="pkg-inline">{{ p.package_label }}</span>
                </strong>
                <span class="dropdown-meta">{{ p.category?.name || 'Geral' }}</span>
              </div>
              <ChevronRight :size="16" class="shrink-0" />
            </button>
            <div class="quick-create-box">
              <div class="quick-create-title">Criar "{{ productQuery.trim() }}" no catálogo:</div>
              <div class="two-col">
                <select v-model="newProduct.categoryId" class="field-select compact">
                  <option v-for="c in stockStore.categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select>
                <select v-model="newProduct.pricingMode" class="field-select compact">
                  <option value="unit">Vendido por Unidade</option>
                  <option value="weight">Vendido por Peso (kg)</option>
                </select>
              </div>
              <div class="brand-size-row">
                <input
                  v-model="newProduct.brand"
                  class="field-input compact"
                  placeholder="Marca / variante (opcional)"
                />
                <input
                  v-if="newProduct.pricingMode === 'unit'"
                  v-model.number="newProduct.packageSize"
                  type="number"
                  step="any"
                  min="0"
                  class="field-input compact"
                  placeholder="Tam (500)"
                />
                <select
                  v-if="newProduct.pricingMode === 'unit'"
                  v-model="newProduct.packageUnit"
                  class="field-select compact"
                >
                  <option value="">Unid</option>
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="L">L</option>
                  <option value="un">un</option>
                </select>
              </div>
              <button
                type="button"
                class="btn-soft full-w compact-btn"
                :disabled="savingInline"
                @click="createProductAndAdd('stock')"
              >
                <Plus :size="15" /> Criar e selecionar
              </button>
            </div>
          </div>
        </div>

        <div v-else class="single-form">
          <div class="selected-banner">
            <div>
              <strong>
                {{ selectedSingleProduct.name }}
                <span v-if="selectedSingleProduct.package_label" class="pkg-inline">{{ selectedSingleProduct.package_label }}</span>
              </strong>
              <span class="row-sub">{{ selectedSingleProduct.category?.name || 'Geral' }}</span>
            </div>
            <button type="button" class="mini-link" @click="selectedSingleProduct = null">Trocar</button>
          </div>

          <div class="two-col">
            <div>
              <label class="field-label">Quantidade atual</label>
              <input v-model.number="stockForm.current_quantity" type="number" step="0.5" min="0" class="field-input" />
            </div>
            <div>
              <label class="field-label">Unidade no estoque</label>
              <select v-model="stockForm.stock_unit" class="field-select">
                <option value="un">Unidades (un)</option>
                <option value="porção">Porções</option>
                <option value="pct">Pacotes (pct)</option>
                <option value="cx">Caixas (cx)</option>
                <option value="L">Litros (L)</option>
                <option value="g">Gramas (g)</option>
                <option value="kg">Quilos (kg)</option>
              </select>
            </div>
          </div>

          <div v-if="stockForm.stock_unit === 'porção'" class="form-block">
            <label class="field-label">Peso de cada porção (gramas)</label>
            <input v-model.number="stockForm.portion_size_grams" type="number" step="50" min="10" class="field-input" placeholder="Ex: 300" />
          </div>

          <div class="two-col">
            <div>
              <label class="field-label">Local em casa</label>
              <select v-model="stockForm.location" class="field-select" @change="onStockLocationSelect">
                <option v-for="loc in stockStore.locations" :key="loc.id" :value="loc.name">
                  {{ loc.name }}
                </option>
                <option value="__new__">+ Criar novo local...</option>
              </select>
            </div>
            <div>
              <label class="field-label">Avisar quando restar</label>
              <input v-model.number="stockForm.min_quantity" type="number" step="0.5" min="0" class="field-input" />
            </div>
          </div>

          <div v-if="creatingStockLocation" class="inline-loc-creator">
            <input
              v-model="newStockLocationName"
              class="field-input compact"
              placeholder="Ex: Freezer, Farmacinha, Banheiro..."
              @keyup.enter="confirmNewStockLocation"
            />
            <button
              type="button"
              class="btn-primary compact-btn"
              :disabled="!newStockLocationName.trim() || savingInline"
              @click="confirmNewStockLocation"
            >
              Criar
            </button>
          </div>

          <div class="two-col">
            <div>
              <label class="field-label">Duração média / un (dias)</label>
              <input v-model.number="stockForm.manual_duration_days" type="number" step="1" min="1" class="field-input" placeholder="Opcional (auto aprende)" />
            </div>
            <div>
              <label class="field-label">Avisar dias antes</label>
              <input v-model.number="stockForm.alert_days_before" type="number" min="1" max="30" class="field-input" />
            </div>
          </div>

          <button type="button" class="btn-primary full-w" :disabled="submitting" @click="submitStockItem">
            {{ submitting ? 'Salvando...' : 'Adicionar ao Estoque' }}
          </button>
        </div>
      </div>

      <!-- ADICIONAR À LISTA DE COMPRAS -->
      <div v-else-if="mode === 'shopping'">
        <div class="sheet-head">
          <div class="head-left">
            <button type="button" class="back-btn" @click="mode = 'menu'"><ArrowLeft :size="18" /></button>
            <div>
              <h3>Adicionar à Lista</h3>
              <p class="sub">Para não esquecer na próxima ida ao mercado</p>
            </div>
          </div>
          <button type="button" class="icon-close" @click="close"><X :size="20" /></button>
        </div>

        <div class="form-block">
          <label class="field-label">Produto ou item</label>
          <div class="search-wrap">
            <Search :size="16" class="search-ico" />
            <input
              v-model="productQuery"
              class="field-input with-ico"
              placeholder="Ex: Café, Leite, Papel Higiênico..."
              @input="onProductSearch"
            />
          </div>

          <div v-if="productQuery.trim().length >= 1 && !selectedSingleProduct" class="dropdown-box">
            <button
              v-for="p in productResults"
              :key="p.id"
              type="button"
              class="dropdown-item"
              @click="selectSingleProduct(p)"
            >
              <div>
                <strong>
                  {{ p.name }}
                  <span v-if="p.package_label" class="pkg-inline">{{ p.package_label }}</span>
                </strong>
                <span class="dropdown-meta">{{ p.category?.name || 'Geral' }}</span>
              </div>
              <Plus :size="16" class="primary-ico" />
            </button>
          </div>
        </div>

        <div v-if="selectedSingleProduct" class="selected-banner">
          <strong>
            {{ selectedSingleProduct.name }}
            <span v-if="selectedSingleProduct.package_label" class="pkg-inline">{{ selectedSingleProduct.package_label }}</span>
          </strong>
          <button type="button" class="mini-link" @click="selectedSingleProduct = null">Limpar</button>
        </div>

        <div class="two-col">
          <div>
            <label class="field-label">Quantidade</label>
            <input v-model.number="shoppingForm.quantity" type="number" step="0.5" min="0.5" class="field-input" />
          </div>
          <div>
            <label class="field-label">Unidade</label>
            <select v-model="shoppingForm.unit" class="field-select">
              <option value="un">un</option>
              <option value="porção">porção</option>
              <option value="kg">kg</option>
              <option value="g">g</option>
              <option value="L">L</option>
              <option value="pct">pct</option>
              <option value="cx">cx</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          class="btn-primary full-w mt-12"
          :disabled="(!selectedSingleProduct && !productQuery.trim()) || submitting"
          @click="submitShoppingItem"
        >
          {{ submitting ? 'Adicionando...' : 'Adicionar à Lista de Compras' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  Boxes,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Receipt,
  Scale,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  X
} from 'lucide-vue-next'
import CategoryIcon from '@/components/CategoryIcon.vue'
import { capyStockApi, type PurchaseItemInput } from '@/api/capystock'
import { useStockStore, type QuickActionMode } from '@/stores/stock'
import { formatBRL, formatWeight } from '@/utils/format'
import type { PantryProduct } from '@/types/capystock'

interface PurchaseRow {
  key: string
  shopping_item_id?: number
  product: PantryProduct
  brand: string
  pricing_mode: 'unit' | 'weight'
  quantity: number
  unit_price: number | null
  purchased_weight_grams: number | null
  price_per_kg: number | null
  total_price: number | null
  stock_unit: string
  stock_quantity_added: number
  portion_size_grams: number | null
}

const emit = defineEmits<{ (e: 'saved'): void }>()

const stockStore = useStockStore()
const mode = ref<QuickActionMode>(null)
const submitting = ref(false)
const savingInline = ref(false)

// Estabelecimento (Custom Picker + Novo local com seletor de cidades)
const selectedStoreId = ref<number | null>(null)
const storePickerOpen = ref(false)
const storeFilterQuery = ref('')
const showNewStore = ref(false)
const sharePrices = ref(true)
const newStoreCitySelection = ref('')
const newStore = reactive({
  name: '',
  type: 'mercado',
  neighborhood: '',
  city: '',
  state: ''
})

// Busca/criação de produto (com marca/variante e tamanho)
const productQuery = ref('')
const productResults = ref<PantryProduct[]>([])
const newProduct = reactive({
  categoryId: null as number | null,
  pricingMode: 'unit' as 'unit' | 'weight',
  brand: '',
  packageSize: null as number | null,
  packageUnit: ''
})
let searchTimer: number | null = null

// Itens da compra
const purchaseRows = ref<PurchaseRow[]>([])

// Estoque / Lista individuais
const selectedSingleProduct = ref<PantryProduct | null>(null)
const creatingStockLocation = ref(false)
const newStockLocationName = ref('')
const stockForm = reactive({
  current_quantity: 1,
  stock_unit: 'un',
  portion_size_grams: 300 as number | null,
  location: 'Despensa',
  min_quantity: 1,
  alert_days_before: 3,
  manual_duration_days: null as number | null
})
const shoppingForm = reactive({
  quantity: 1,
  unit: 'un'
})

const isCheckout = computed(() => stockStore.checkoutPrefillItems.length > 0)
const purchaseTotal = computed(() =>
  purchaseRows.value.reduce((acc, r) => acc + (Number(r.total_price) || 0), 0)
)

const filteredStores = computed(() => {
  const q = storeFilterQuery.value.trim().toLowerCase()
  if (!q) return stockStore.stores
  return stockStore.stores.filter((s) =>
    `${s.name} ${s.neighborhood || ''} ${s.city || ''} ${s.state || ''}`.toLowerCase().includes(q)
  )
})

const selectedStoreLabel = computed(() => {
  if (!selectedStoreId.value) return 'Selecione o mercado / farmácia (opcional)'
  const s = stockStore.stores.find((st) => st.id === selectedStoreId.value)
  if (!s) return 'Selecione o mercado / farmácia (opcional)'
  return `${s.name}${s.city ? ` (${s.city}${s.state ? `-${s.state}` : ''})` : ''}`
})

watch(() => stockStore.quickActionOpen, async (val) => {
  mode.value = val
  if (!val) return

  await Promise.all([stockStore.loadCategories(), stockStore.loadStores(), stockStore.loadCities(), stockStore.loadLocations()])
  if (stockStore.categories.length > 0 && !newProduct.categoryId) {
    newProduct.categoryId = stockStore.categories[0].id
  }
  creatingStockLocation.value = false
  newStockLocationName.value = ''

  // Pré-seleciona cidade da casa nas cidades disponíveis
  const homeCity = stockStore.household?.city
  const homeState = stockStore.household?.state
  if (homeCity) {
    const match = stockStore.availableCities.find(
      (c) => c.city.toLowerCase() === homeCity.toLowerCase()
    )
    if (match) {
      newStoreCitySelection.value = match.label
      newStore.city = match.city
      newStore.state = match.state || ''
    } else {
      newStoreCitySelection.value = '__custom__'
      newStore.city = homeCity
      newStore.state = homeState || ''
    }
  } else if (stockStore.availableCities.length > 0) {
    newStoreCitySelection.value = ''
    newStore.city = ''
    newStore.state = ''
  }

  // Limpa estados
  productQuery.value = ''
  productResults.value = []
  selectedSingleProduct.value = null
  showNewStore.value = false
  storePickerOpen.value = false
  storeFilterQuery.value = ''
  resetNewProductFields()

  if (val === 'purchase' && stockStore.checkoutPrefillItems.length > 0) {
    purchaseRows.value = stockStore.checkoutPrefillItems
      .filter((s) => !!s.product)
      .map((s) => {
        const p = s.product!
        const isWeight = p.pricing_mode === 'weight'
        const unit = s.unit || p.default_stock_unit || 'un'
        const portion = s.pantry_item?.portion_size_grams ?? p.default_portion_grams ?? (unit === 'porção' ? 300 : null)
        const estPrice = s.estimated_unit_price ?? s.best_deal?.best_price ?? null
        return {
          key: `chk-${s.id}-${Date.now()}`,
          shopping_item_id: s.id,
          product: p,
          brand: p.brand || '',
          pricing_mode: isWeight ? 'weight' : 'unit',
          quantity: s.quantity || 1,
          unit_price: !isWeight ? estPrice : null,
          purchased_weight_grams: isWeight ? (unit === 'porção' && portion ? Math.round(portion * (s.quantity || 1)) : 500) : null,
          price_per_kg: isWeight ? estPrice : null,
          total_price: !isWeight && estPrice ? Number(((s.quantity || 1) * estPrice).toFixed(2)) : null,
          stock_unit: unit,
          stock_quantity_added: s.quantity || 1,
          portion_size_grams: portion
        }
      })
  } else {
    purchaseRows.value = []
  }
})

function resetNewProductFields() {
  newProduct.brand = ''
  newProduct.packageSize = null
  newProduct.packageUnit = ''
  newProduct.pricingMode = 'unit'
}

function close() {
  stockStore.closeQuickAction()
}

function switchMode(next: QuickActionMode) {
  mode.value = next
  productQuery.value = ''
  productResults.value = []
  selectedSingleProduct.value = null
  resetNewProductFields()
}

function toggleNewStore() {
  showNewStore.value = !showNewStore.value
  storePickerOpen.value = false
}

function openNewStoreWithQuery() {
  newStore.name = storeFilterQuery.value.trim()
  showNewStore.value = true
  storePickerOpen.value = false
}

function selectStore(id: number | null) {
  selectedStoreId.value = id
  storePickerOpen.value = false
}

function onStoreCityPresetChange() {
  if (newStoreCitySelection.value === '__custom__') {
    newStore.city = ''
    newStore.state = ''
    return
  }
  const match = stockStore.availableCities.find((c) => c.label === newStoreCitySelection.value)
  if (match) {
    newStore.city = match.city
    newStore.state = match.state || ''
  } else {
    newStore.city = ''
    newStore.state = ''
  }
}

function onProductSearch() {
  if (searchTimer) window.clearTimeout(searchTimer)
  const q = productQuery.value.trim()
  if (!q) {
    productResults.value = []
    return
  }
  searchTimer = window.setTimeout(async () => {
    const { data } = await capyStockApi.searchProducts({ q })
    productResults.value = data.products
  }, 180)
}

function addProductToPurchase(product: PantryProduct, preferredBrand?: string | null) {
  const isWeight = product.pricing_mode === 'weight'
  const defaultUnit = product.default_stock_unit || (isWeight && product.category?.slug === 'carnes-aves' ? 'porção' : 'un')
  const defaultPortion = product.default_portion_grams || (defaultUnit === 'porção' ? 300 : null)

  purchaseRows.value.unshift({
    key: `row-${product.id}-${Date.now()}`,
    product,
    brand: preferredBrand || product.brand || '',
    pricing_mode: isWeight ? 'weight' : 'unit',
    quantity: 1,
    unit_price: null,
    purchased_weight_grams: isWeight ? (defaultUnit === 'porção' ? 900 : 500) : null,
    price_per_kg: null,
    total_price: null,
    stock_unit: defaultUnit,
    stock_quantity_added: isWeight && defaultUnit === 'porção' && defaultPortion ? Math.max(1, Math.round(900 / defaultPortion)) : 1,
    portion_size_grams: defaultPortion
  })
  productQuery.value = ''
  productResults.value = []
  resetNewProductFields()
}

function setRowPricingMode(row: PurchaseRow, pricingMode: 'unit' | 'weight') {
  row.pricing_mode = pricingMode
  if (pricingMode === 'weight') {
    if (!row.purchased_weight_grams) row.purchased_weight_grams = 500
    if (row.stock_unit === 'porção' && !row.portion_size_grams) row.portion_size_grams = 300
    recalcWeightRow(row, 'weight')
  } else {
    row.quantity = row.stock_quantity_added || 1
    recalcUnitRow(row, 'qty')
  }
}

function recalcUnitRow(row: PurchaseRow, changed: 'qty' | 'unit_price' | 'total') {
  const qty = Number(row.quantity) || 0
  if (changed === 'total' && qty > 0 && row.total_price !== null) {
    row.unit_price = Number((row.total_price / qty).toFixed(2))
  } else if (row.unit_price !== null && qty > 0) {
    row.total_price = Number((qty * row.unit_price).toFixed(2))
  }
  row.stock_quantity_added = qty || 1
}

function recalcWeightRow(row: PurchaseRow, changed: 'price_per_kg' | 'weight' | 'total') {
  const g = Number(row.purchased_weight_grams) || 0
  const kgPrice = row.price_per_kg !== null ? Number(row.price_per_kg) : null
  const total = row.total_price !== null ? Number(row.total_price) : null

  if (changed === 'total') {
    if (g > 0 && total !== null) {
      row.price_per_kg = Number((total / (g / 1000)).toFixed(2))
    } else if (kgPrice && kgPrice > 0 && total !== null) {
      row.purchased_weight_grams = Math.round((total / kgPrice) * 1000)
    }
  } else {
    if (g > 0 && kgPrice !== null) {
      row.total_price = Number(((g / 1000) * kgPrice).toFixed(2))
    } else if (g > 0 && total !== null) {
      row.price_per_kg = Number((total / (g / 1000)).toFixed(2))
    }
  }

  if (row.stock_unit === 'porção') {
    recalcPortions(row)
  } else if (row.stock_unit === 'g' && row.purchased_weight_grams) {
    row.stock_quantity_added = row.purchased_weight_grams
  }
}

function setRowStockUnit(row: PurchaseRow, unit: string) {
  row.stock_unit = unit
  if (unit === 'porção') {
    if (!row.portion_size_grams) row.portion_size_grams = 300
    recalcPortions(row)
  } else if (unit === 'g') {
    row.stock_quantity_added = row.purchased_weight_grams || 500
  } else if (unit === 'un') {
    if (!row.stock_quantity_added || row.stock_quantity_added > 50) {
      row.stock_quantity_added = 4
    }
  }
}

function recalcPortions(row: PurchaseRow) {
  if (row.purchased_weight_grams && row.portion_size_grams && row.portion_size_grams > 0) {
    row.stock_quantity_added = Number((row.purchased_weight_grams / row.portion_size_grams).toFixed(1))
  }
}

async function createStoreInline() {
  if (!newStore.name.trim()) return
  savingInline.value = true
  try {
    const { data } = await capyStockApi.createStore({
      name: newStore.name.trim(),
      type: newStore.type,
      neighborhood: newStore.neighborhood.trim() || null,
      city: newStore.city.trim() || null,
      state: newStore.state.trim().toUpperCase() || null
    })
    await Promise.all([stockStore.loadStores(), stockStore.loadCities()])
    selectedStoreId.value = data.store.id
    showNewStore.value = false
    newStore.name = ''
    newStore.neighborhood = ''
    stockStore.showToast(`Estabelecimento "${data.store.name}" salvo!`)
  } finally {
    savingInline.value = false
  }
}

async function createProductAndAdd(target: 'purchase' | 'stock') {
  if (!productQuery.value.trim()) return
  savingInline.value = true
  try {
    const selectedCat = stockStore.categories.find((c) => c.id === newProduct.categoryId)
    const isMeat = selectedCat?.slug === 'carnes-aves'
    const { data } = await capyStockApi.createProduct({
      name: productQuery.value.trim(),
      brand: newProduct.brand.trim() || null,
      category_id: newProduct.categoryId,
      pricing_mode: newProduct.pricingMode,
      default_stock_unit: newProduct.pricingMode === 'weight' && isMeat ? 'porção' : 'un',
      default_portion_grams: newProduct.pricingMode === 'weight' && isMeat ? 300 : null,
      package_size: newProduct.pricingMode === 'unit' && newProduct.packageSize ? newProduct.packageSize : null,
      package_unit: newProduct.pricingMode === 'unit' && newProduct.packageSize && newProduct.packageUnit ? newProduct.packageUnit : null
    })

    if (data.existed) {
      stockStore.showToast(
        newProduct.brand.trim()
          ? `Produto já existia! Marca "${newProduct.brand.trim()}" vinculada como variante.`
          : 'Produto já cadastrado no catálogo — reutilizado sem duplicar!'
      )
    }

    if (target === 'purchase') {
      addProductToPurchase(data.product, data.selected_brand || newProduct.brand.trim() || null)
    } else {
      selectSingleProduct(data.product)
      resetNewProductFields()
    }
  } finally {
    savingInline.value = false
  }
}

function selectSingleProduct(product: PantryProduct) {
  selectedSingleProduct.value = product
  productQuery.value = product.name
  productResults.value = []
  stockForm.stock_unit = product.default_stock_unit || 'un'
  stockForm.portion_size_grams = product.default_portion_grams || 300
  const suggestedLoc = product.category?.default_location || 'Despensa'
  const existsInHouse = stockStore.locations.some((l) => l.name === suggestedLoc)
  stockForm.location = existsInHouse ? suggestedLoc : (stockStore.locations[0]?.name || 'Despensa')
  shoppingForm.unit = product.default_stock_unit || 'un'
}

function onStockLocationSelect() {
  if (stockForm.location === '__new__') {
    creatingStockLocation.value = true
    newStockLocationName.value = ''
  } else {
    creatingStockLocation.value = false
  }
}

async function confirmNewStockLocation() {
  if (!newStockLocationName.value.trim()) return
  savingInline.value = true
  try {
    const created = await stockStore.createLocation(newStockLocationName.value.trim())
    stockForm.location = created.name
    creatingStockLocation.value = false
    newStockLocationName.value = ''
    stockStore.showToast(`Local "${created.name}" criado para a casa!`)
  } finally {
    savingInline.value = false
  }
}

async function submitPurchase() {
  if (purchaseRows.value.length === 0) return
  submitting.value = true
  try {
    const items: PurchaseItemInput[] = purchaseRows.value.map((r) => ({
      shopping_item_id: r.shopping_item_id,
      product_id: r.product.id,
      brand: r.brand.trim() || null,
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

    if (isCheckout.value) {
      await capyStockApi.checkoutShoppingList({
        store_id: selectedStoreId.value,
        share_prices_with_community: sharePrices.value,
        shopping_item_ids: stockStore.checkoutPrefillItems.map((s) => s.id),
        items
      })
      stockStore.showToast('Compra finalizada e estoque reposto!')
    } else {
      await capyStockApi.createPurchase({
        store_id: selectedStoreId.value,
        share_prices_with_community: sharePrices.value,
        items
      })
      stockStore.showToast('Compra salva e estoque atualizado!')
    }

    await stockStore.loadDashboard()
    emit('saved')
    close()
  } finally {
    submitting.value = false
  }
}

async function submitStockItem() {
  if (!selectedSingleProduct.value) return
  if (stockForm.location === '__new__') {
    stockStore.showToast('Finalize a criação ou selecione um local de armazenamento.')
    return
  }
  submitting.value = true
  try {
    await capyStockApi.createItem({
      product_id: selectedSingleProduct.value.id,
      current_quantity: stockForm.current_quantity,
      stock_unit: stockForm.stock_unit,
      portion_size_grams: stockForm.stock_unit === 'porção' ? stockForm.portion_size_grams : null,
      location: stockForm.location,
      min_quantity: stockForm.min_quantity,
      alert_days_before: stockForm.alert_days_before,
      manual_duration_days: stockForm.manual_duration_days || null
    })
    stockStore.showToast(`${selectedSingleProduct.value.name} adicionado ao estoque!`)
    await stockStore.loadDashboard()
    emit('saved')
    close()
  } finally {
    submitting.value = false
  }
}

async function submitShoppingItem() {
  submitting.value = true
  try {
    await capyStockApi.addShoppingItem({
      product_id: selectedSingleProduct.value?.id || null,
      custom_name: selectedSingleProduct.value ? null : productQuery.value.trim(),
      quantity: shoppingForm.quantity,
      unit: shoppingForm.unit
    })
    stockStore.showToast('Item adicionado à lista de compras!')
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
  gap: 12px;
  margin-bottom: 18px;
}

.head-left {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.back-btn,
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

.sheet-head h3 {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-primary-900);
}

.sub {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.min-w-0 { min-width: 0; }
.shrink-0 { flex-shrink: 0; }
.truncate {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.menu-card {
  display: flex;
  align-items: center;
  gap: 14px;
  text-align: left;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 18px;
  padding: 16px;
  transition: border-color 0.15s ease, transform 0.12s ease;
}

.menu-card.primary {
  border-color: var(--color-primary-300);
  background: var(--color-primary-100);
}

.menu-card:active {
  transform: scale(0.99);
}

.menu-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--color-primary);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.menu-icon.soft {
  background: var(--bg-subtle);
  color: var(--color-primary);
}

.menu-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.menu-text strong {
  font-size: 1rem;
  color: var(--text-main);
}

.menu-text span {
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.form-block {
  margin-bottom: 14px;
  min-width: 0;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mini-link {
  color: var(--color-primary);
  font-size: 0.8rem;
  font-weight: 700;
}

/* Custom Store Picker (fix largura) */
.store-picker-wrap {
  width: 100%;
  min-width: 0;
}

.store-picker-trigger {
  width: 100%;
  max-width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: var(--bg-white);
  border: 1.5px solid var(--color-border);
  border-radius: 14px;
  padding: 11px 14px;
  font-size: 0.92rem;
  color: var(--text-main);
  text-align: left;
}

.store-picker-text {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.picker-ico {
  color: var(--color-primary);
  flex-shrink: 0;
}

.picker-chevron {
  color: var(--text-muted);
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

.picker-chevron.rotated {
  transform: rotate(180deg);
}

.store-picker-panel {
  margin-top: 6px;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.picker-search {
  position: relative;
  border-bottom: 1px solid var(--color-border);
}

.picker-search-ico {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
}

.picker-search-input {
  width: 100%;
  border: none;
  outline: none;
  padding: 10px 12px 10px 34px;
  font-size: 0.88rem;
  background: var(--bg-paper);
}

.picker-options {
  max-height: 200px;
  overflow-y: auto;
}

.picker-option {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  font-size: 0.88rem;
}

.picker-option:last-child {
  border-bottom: none;
}

.picker-option.active {
  background: var(--color-primary-100);
}

.picker-opt-body {
  min-width: 0;
  flex: 1;
}

.picker-opt-sub {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.picker-empty {
  padding: 14px;
  text-align: center;
  font-size: 0.84rem;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.inline-creator {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 16px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}

.city-uf-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 80px;
  gap: 8px;
}

.brand-size-row {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 0.8fr) 74px;
  gap: 6px;
}

.three-col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.search-wrap {
  position: relative;
}

.search-ico {
  position: absolute;
  left: 13px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
}

.with-ico {
  padding-left: 38px;
}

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
  gap: 10px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
}

.dropdown-item strong {
  font-size: 0.92rem;
}

.pkg-inline {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-primary-800);
  background: var(--bg-subtle);
  padding: 1px 6px;
  border-radius: 99px;
  margin-left: 4px;
}

.dropdown-meta {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.primary-ico {
  color: var(--color-primary);
}

.quick-create-box {
  padding: 12px;
  background: var(--color-primary-100);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quick-create-title {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-primary-800);
}

.dedup-hint {
  font-size: 0.73rem;
  color: var(--text-secondary);
  line-height: 1.35;
}

.compact {
  padding: 8px 10px;
  font-size: 0.86rem;
  border-radius: 10px;
}

.compact-btn {
  padding: 8px 12px;
  font-size: 0.84rem;
}

.full-w {
  width: 100%;
}

.empty-hint {
  text-align: center;
  padding: 20px 12px;
  font-size: 0.86rem;
  color: var(--text-muted);
  background: var(--bg-white);
  border: 1px dashed var(--color-border-strong);
  border-radius: 16px;
  margin-bottom: 14px;
}

.purchase-items-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 14px;
}

.purchase-row-card {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 18px;
  padding: 14px;
}

.row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.row-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.cat-badge {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: var(--color-primary-100);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.row-title strong {
  font-size: 0.95rem;
}

.row-sub {
  display: block;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.del-btn {
  color: var(--color-danger);
  padding: 6px;
  flex-shrink: 0;
}

.brand-variant-box {
  margin-bottom: 10px;
}

.brand-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}

.brand-chip {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 99px;
  background: var(--bg-paper);
  border: 1px solid var(--color-border);
  color: var(--text-secondary);
}

.brand-chip.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.mode-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: var(--bg-paper);
  padding: 4px;
  border-radius: 12px;
  margin-bottom: 10px;
}

.toggle-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 8px;
  border-radius: 9px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.toggle-pill.active {
  background: var(--bg-white);
  color: var(--color-primary);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.mini-label {
  display: block;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.portion-box {
  margin-top: 10px;
  padding: 10px 12px;
  background: var(--color-primary-100);
  border: 1px solid var(--color-primary-200);
  border-radius: 14px;
}

.portion-header {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--color-primary-800);
  margin-bottom: 8px;
}

.portion-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.p-pill {
  padding: 5px 10px;
  border-radius: 99px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  color: var(--text-secondary);
}

.p-pill.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.mt-8 { margin-top: 8px; }
.mt-12 { margin-top: 14px; }

.preview-pill {
  background: var(--bg-white);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 6px 10px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  font-size: 0.76rem;
  color: var(--text-secondary);
}

.preview-pill strong {
  color: var(--color-primary-800);
  font-size: 0.85rem;
}

.full-span {
  grid-column: 1 / -1;
}

.portion-summary {
  font-size: 0.8rem;
  color: var(--color-primary-800);
}

.share-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.83rem;
  color: var(--text-secondary);
  margin-bottom: 14px;
  cursor: pointer;
}

.share-check input {
  accent-color: var(--color-primary);
  width: 16px;
  height: 16px;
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
  font-size: 0.76rem;
  color: var(--text-muted);
}

.footer-total {
  font-size: 1.25rem;
  color: var(--color-primary-900);
}

.selected-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--color-primary-100);
  border: 1px solid var(--color-primary-200);
  border-radius: 14px;
  padding: 12px 14px;
  margin-bottom: 12px;
}

.single-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.inline-loc-creator {
  display: flex;
  gap: 8px;
}
</style>
