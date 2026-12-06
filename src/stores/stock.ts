import { defineStore } from 'pinia'
import { ref } from 'vue'
import { capyStockApi } from '@/api/capystock'
import type {
  AvailableCity,
  DashboardPayload,
  PantryCategory,
  PantryHousehold,
  PantryItem,
  PantryLocation,
  PantryShoppingItem,
  PantryStore
} from '@/types/capystock'

export type QuickActionMode = 'menu' | 'purchase' | 'stock' | 'shopping' | null

export const useStockStore = defineStore('stock', () => {
  const dashboard = ref<DashboardPayload | null>(null)
  const categories = ref<PantryCategory[]>([])
  const locations = ref<PantryLocation[]>([])
  const stores = ref<PantryStore[]>([])
  const shoppingItems = ref<PantryShoppingItem[]>([])
  const shoppingPendingCount = ref(0)
  const unreadAlertsCount = ref(0)
  const household = ref<PantryHousehold | null>(null)
  const availableCities = ref<AvailableCity[]>([])

  const regionMode = ref<'local' | 'all' | 'city'>('local')
  const selectedCity = ref<string>('')

  const quickActionOpen = ref<QuickActionMode>(null)
  const receiptModalOpen = ref(false)
  const checkoutPrefillItems = ref<PantryShoppingItem[]>([])
  const isLoadingDashboard = ref(false)
  const toastMessage = ref<string | null>(null)
  let toastTimer: number | null = null

  function showToast(msg: string) {
    toastMessage.value = msg
    if (toastTimer) window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toastMessage.value = null
    }, 3200)
  }

  function openQuickAction(mode: QuickActionMode = 'menu', checkoutItems: PantryShoppingItem[] = []) {
    checkoutPrefillItems.value = checkoutItems
    quickActionOpen.value = mode
  }

  function closeQuickAction() {
    quickActionOpen.value = null
    checkoutPrefillItems.value = []
  }

  function openReceiptModal() {
    quickActionOpen.value = null
    receiptModalOpen.value = true
  }

  function closeReceiptModal() {
    receiptModalOpen.value = false
  }

  async function loadDashboard() {
    isLoadingDashboard.value = true
    try {
      const { data } = await capyStockApi.getDashboard({
        region_mode: regionMode.value,
        city: regionMode.value === 'city' ? selectedCity.value : undefined
      })
      dashboard.value = data
      household.value = data.household
      shoppingPendingCount.value = data.shopping_pending_count
      unreadAlertsCount.value = data.unread_alerts_count
      availableCities.value = data.available_cities
    } finally {
      isLoadingDashboard.value = false
    }
  }

  async function loadCategories() {
    if (categories.value.length > 0) return categories.value
    const { data } = await capyStockApi.getCategories()
    categories.value = data.categories
    return categories.value
  }

  async function loadCities() {
    const { data } = await capyStockApi.getCities()
    availableCities.value = data.cities
    return availableCities.value
  }

  async function loadLocations() {
    const { data } = await capyStockApi.getLocations()
    locations.value = data.locations
    return locations.value
  }

  async function createLocation(name: string) {
    const { data } = await capyStockApi.createLocation(name)
    locations.value = data.locations
    return data.location
  }

  async function deleteLocation(id: number) {
    const { data } = await capyStockApi.deleteLocation(id)
    locations.value = data.locations
  }

  async function loadStores(q = '') {
    const { data } = await capyStockApi.searchStores(q ? { q } : undefined)
    stores.value = data.stores
    return stores.value
  }

  async function loadShoppingList() {
    const { data } = await capyStockApi.getShoppingList()
    shoppingItems.value = data.items
    shoppingPendingCount.value = data.pending_count
    return data
  }

  async function quickAddItemToShoppingList(item: PantryItem) {
    if (item.in_shopping_list) return
    await capyStockApi.addShoppingItem({
      product_id: item.product_id,
      pantry_item_id: item.id,
      quantity: Math.max(1, item.min_quantity || 1),
      unit: item.stock_unit || 'un'
    })
    item.in_shopping_list = true
    shoppingPendingCount.value += 1
    showToast(`${item.product?.name || 'Item'} adicionado à lista!`)
  }

  function switchHousehold(householdId: number) {
    localStorage.setItem('capystock_household_id', String(householdId))
  }

  return {
    dashboard,
    categories,
    locations,
    stores,
    shoppingItems,
    shoppingPendingCount,
    unreadAlertsCount,
    household,
    availableCities,
    regionMode,
    selectedCity,
    quickActionOpen,
    receiptModalOpen,
    checkoutPrefillItems,
    isLoadingDashboard,
    toastMessage,
    showToast,
    openQuickAction,
    closeQuickAction,
    openReceiptModal,
    closeReceiptModal,
    loadDashboard,
    loadCategories,
    loadCities,
    loadLocations,
    createLocation,
    deleteLocation,
    loadStores,
    loadShoppingList,
    quickAddItemToShoppingList,
    switchHousehold
  }
})
