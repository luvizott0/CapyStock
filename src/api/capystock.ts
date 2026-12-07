import apiClient from './client'
import type {
  AvailableCity,
  CheapestStoresResponse,
  DashboardPayload,
  PantryAlert,
  PantryCategory,
  PantryHousehold,
  PantryHouseholdInvite,
  PantryItem,
  PantryLocation,
  PantryProduct,
  PantryPurchase,
  PantryShoppingItem,
  PantryStockMovement,
  PantryStore,
  ProductPriceStats,
  ReceiptParseResponse,
  SpendingStatsPayload,
  UserSummary
} from '@/types/capystock'

export interface PurchaseItemInput {
  shopping_item_id?: number
  product_id?: number | null
  new_product?: {
    name: string
    brand?: string | null
    category_id?: number | null
    pricing_mode?: 'unit' | 'weight'
    package_size?: number | null
    package_unit?: string | null
  }
  brand?: string | null
  pricing_mode?: 'unit' | 'weight'
  purchased_weight_grams?: number | null
  price_per_kg?: number | null
  quantity?: number | null
  unit_price?: number | null
  total_price?: number | null
  stock_quantity_added?: number | null
  stock_unit?: string
  portion_size_grams?: number | null
  location?: string
  add_to_stock?: boolean
}

export const capyStockApi = {
  // Dashboard & Alertas
  getDashboard(params?: { region_mode?: string; city?: string }) {
    return apiClient.get<DashboardPayload>('/capystock/dashboard', { params })
  },
  getAlerts() {
    return apiClient.get<{ alerts: PantryAlert[]; unread_count: number }>('/capystock/alerts')
  },
  markAlertRead(id: number) {
    return apiClient.post(`/capystock/alerts/${id}/read`)
  },
  markAllAlertsRead() {
    return apiClient.post('/capystock/alerts/read-all')
  },

  // Casa Compartilhada & Convites
  getHousehold() {
    return apiClient.get<{
      household: PantryHousehold
      households: PantryHousehold[]
      locations: PantryLocation[]
      sent_invites: PantryHouseholdInvite[]
      received_invites: PantryHouseholdInvite[]
      available_cities: AvailableCity[]
    }>('/capystock/household')
  },
  updateHousehold(data: { name?: string; city?: string | null; state?: string | null }) {
    return apiClient.put<{ household: PantryHousehold }>('/capystock/household', data)
  },
  searchCommunityUsers(q: string) {
    return apiClient.get<{ users: UserSummary[] }>('/capystock/household/search-users', { params: { q } })
  },
  inviteMember(userId: number) {
    return apiClient.post<{ invite: PantryHouseholdInvite }>('/capystock/household/invite', { user_id: userId })
  },
  respondInvite(inviteId: number, action: 'accept' | 'decline') {
    return apiClient.post<{ invite: PantryHouseholdInvite }>(`/capystock/household/invites/${inviteId}/respond`, { action })
  },
  removeMember(userId: number) {
    return apiClient.delete(`/capystock/household/members/${userId}`)
  },

  // Locais de armazenamento customizáveis por casa
  getLocations() {
    return apiClient.get<{ locations: PantryLocation[] }>('/capystock/locations')
  },
  createLocation(name: string) {
    return apiClient.post<{ location: PantryLocation; locations: PantryLocation[] }>('/capystock/locations', { name })
  },
  deleteLocation(id: number) {
    return apiClient.delete<{ locations: PantryLocation[] }>(`/capystock/locations/${id}`)
  },

  // Categorias, Cidades, Produtos & Estabelecimentos
  getCategories() {
    return apiClient.get<{ categories: PantryCategory[] }>('/capystock/categories')
  },
  getCities() {
    return apiClient.get<{ cities: AvailableCity[] }>('/capystock/cities')
  },
  createCity(data: { name: string; state: string }) {
    return apiClient.post<{ city: AvailableCity }>('/capystock/cities', data)
  },
  searchProducts(params?: { q?: string; category_id?: number; barcode?: string }) {
    return apiClient.get<{ products: PantryProduct[] }>('/capystock/products', { params })
  },
  createProduct(data: {
    name: string
    brand?: string | null
    category_id?: number | null
    barcode?: string | null
    pricing_mode?: 'unit' | 'weight'
    default_stock_unit?: string
    default_portion_grams?: number | null
    package_size?: number | null
    package_unit?: string | null
  }) {
    return apiClient.post<{ product: PantryProduct; existed: boolean; selected_brand?: string | null }>('/capystock/products', data)
  },
  updateProduct(id: number, data: Partial<{
    name: string
    brand: string | null
    category_id: number | null
    pricing_mode: 'unit' | 'weight'
    default_stock_unit: string
    default_portion_grams: number | null
    package_size: number | null
    package_unit: string | null
  }>) {
    return apiClient.put<{ product: PantryProduct }>(`/capystock/products/${id}`, data)
  },
  searchStores(params?: { q?: string; city?: string; type?: string }) {
    return apiClient.get<{ stores: PantryStore[] }>('/capystock/stores', { params })
  },
  createStore(data: {
    name: string
    type?: string
    neighborhood?: string | null
    city?: string | null
    state?: string | null
  }) {
    return apiClient.post<{ store: PantryStore; existed: boolean }>('/capystock/stores', data)
  },
  updateStore(id: number, data: Partial<{
    name: string
    type: string
    neighborhood: string | null
    city: string | null
    state: string | null
  }>) {
    return apiClient.put<{ store: PantryStore }>(`/capystock/stores/${id}`, data)
  },
  deleteStore(id: number) {
    return apiClient.delete(`/capystock/stores/${id}`)
  },

  // Estoque Doméstico
  getItems(params?: {
    search?: string
    location?: string
    category_id?: number
    pricing_mode?: string
    in_shopping_list?: string
    status?: string
  }) {
    return apiClient.get<{ items: PantryItem[]; locations: string[] }>('/capystock/items', { params })
  },
  createItem(data: {
    product_id: number
    location?: string
    stock_unit?: string
    portion_size_grams?: number | null
    current_quantity: number
    min_quantity?: number
    alert_days_before?: number
    manual_duration_days?: number | null
    notes?: string | null
  }) {
    return apiClient.post<{ item: PantryItem }>('/capystock/items', data)
  },
  getItemDetail(id: number, params?: { region_mode?: string; city?: string }) {
    return apiClient.get<{
      item: PantryItem
      movements: PantryStockMovement[]
      price_stats: ProductPriceStats
    }>(`/capystock/items/${id}`, { params })
  },
  updateItem(id: number, data: Partial<{
    location: string
    stock_unit: string
    portion_size_grams: number | null
    current_quantity: number
    min_quantity: number
    alert_days_before: number
    manual_duration_days: number | null
    notes: string | null
  }>) {
    return apiClient.put<{ item: PantryItem }>(`/capystock/items/${id}`, data)
  },
  deleteItem(id: number) {
    return apiClient.delete(`/capystock/items/${id}`)
  },
  consumeItem(id: number, data: { amount?: number; mark_finished?: boolean; notes?: string }) {
    return apiClient.post<{ item: PantryItem }>(`/capystock/items/${id}/consume`, data)
  },

  // Compras
  getPurchases() {
    return apiClient.get<{ purchases: PantryPurchase[] }>('/capystock/purchases')
  },
  createPurchase(data: {
    store_id?: number | null
    purchased_at?: string
    share_prices_with_community?: boolean
    notes?: string | null
    items: PurchaseItemInput[]
  }) {
    return apiClient.post<{ purchase: PantryPurchase }>('/capystock/purchases', data)
  },
  deletePurchase(id: number) {
    return apiClient.delete(`/capystock/purchases/${id}`)
  },

  // Lista de Compras
  getShoppingList() {
    return apiClient.get<{
      items: PantryShoppingItem[]
      pending_count: number
      checked_count: number
      estimated_total: number
    }>('/capystock/shopping-list')
  },
  addShoppingItem(data: {
    product_id?: number | null
    pantry_item_id?: number | null
    custom_name?: string | null
    quantity?: number
    unit?: string
    suggested_store_id?: number | null
    estimated_unit_price?: number | null
  }) {
    return apiClient.post<{ item: PantryShoppingItem; existed: boolean }>('/capystock/shopping-list', data)
  },
  updateShoppingItem(id: number, data: Partial<{
    quantity: number
    unit: string
    is_checked: boolean
    suggested_store_id: number | null
    estimated_unit_price: number | null
    custom_name: string | null
  }>) {
    return apiClient.patch<{ item: PantryShoppingItem }>(`/capystock/shopping-list/${id}`, data)
  },
  deleteShoppingItem(id: number) {
    return apiClient.delete(`/capystock/shopping-list/${id}`)
  },
  checkoutShoppingList(data: {
    store_id?: number | null
    purchased_at?: string
    share_prices_with_community?: boolean
    notes?: string | null
    shopping_item_ids?: number[]
    items: PurchaseItemInput[]
  }) {
    return apiClient.post<{ purchase: PantryPurchase }>('/capystock/shopping-list/checkout', data)
  },

  // Leitura de Nota Fiscal (OCR + QR Code + Laya AI)
  getReceiptStatus() {
    return apiClient.get<{
      ocr: { available: boolean; url: string }
      laya: { enabled: boolean; available: boolean; model?: string | null }
    }>('/capystock/receipts/status')
  },
  parseReceipt(formData: FormData) {
    return apiClient.post<ReceiptParseResponse>('/capystock/receipts/parse', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },

  // Preços & Estatísticas
  getProductPrices(productId: number, params?: { region_mode?: string; city?: string; days?: number }) {
    return apiClient.get<ProductPriceStats>(`/capystock/prices/products/${productId}`, { params })
  },
  getCheapestStores(params?: { region_mode?: string; city?: string }) {
    return apiClient.get<{ cheapest: CheapestStoresResponse; available_cities: AvailableCity[] }>('/capystock/prices/cheapest-stores', { params })
  },
  getSpendingStats(months = 6) {
    return apiClient.get<SpendingStatsPayload>('/capystock/stats/spending', { params: { months } })
  },

  // Push (infraestrutura CapiHouse)
  getPushKey() {
    return apiClient.get<{ publicKey: string }>('/push/key')
  },
  subscribePush(payload: { endpoint: string; keys: { p256dh: string; auth: string }; content_encoding?: string }) {
    return apiClient.post('/push/subscribe', payload)
  },
  testPush() {
    return apiClient.post('/push/test')
  }
}
