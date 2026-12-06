export interface UserSummary {
  id: number
  name: string
  username: string
  avatar_url?: string | null
  pivot?: {
    role: 'owner' | 'member'
    joined_at?: string
  }
}

export interface PantryHousehold {
  id: number
  name: string
  city: string | null
  state: string | null
  created_by_user_id: number
  members?: UserSummary[]
  items_count?: number
}

export interface PantryHouseholdInvite {
  id: number
  household_id: number
  invited_by_user_id: number
  invited_user_id: number
  status: 'pending' | 'accepted' | 'declined'
  created_at: string
  household?: {
    id: number
    name: string
    city: string | null
    state: string | null
  }
  invited_by?: UserSummary
  invited_user?: UserSummary
}

export interface PantryCategory {
  id: number
  name: string
  slug: string
  icon: string
  default_location: string
  default_pricing_mode: 'unit' | 'weight'
  sort_order: number
}

export interface PantryLocation {
  id: number
  household_id: number
  name: string
  is_default: boolean
}

export interface PantryProduct {
  id: number
  name: string
  brand: string | null
  known_brands?: string[]
  category_id: number | null
  category?: PantryCategory | null
  barcode: string | null
  pricing_mode: 'unit' | 'weight'
  default_stock_unit: string
  default_portion_grams: number | null
  package_size: number | null
  package_unit: string | null
  package_label?: string | null
}

export interface PantryStore {
  id: number
  name: string
  type: string
  neighborhood: string | null
  city: string | null
  state: string | null
}

export interface PantryItem {
  id: number
  household_id: number
  product_id: number
  product?: PantryProduct
  location: string
  stock_unit: string
  portion_size_grams: number | null
  current_quantity: number
  min_quantity: number
  alert_days_before: number
  avg_duration_days: number | null
  manual_duration_days: number | null
  estimated_empty_at: string | null
  estimated_days_remaining: number | null
  stock_status: 'out' | 'low' | 'ok'
  progress_percent: number
  last_purchased_at: string | null
  last_consumed_at: string | null
  notes: string | null
  in_shopping_list?: boolean
}

export interface PantryStockMovement {
  id: number
  pantry_item_id: number
  user_id: number | null
  user?: UserSummary | null
  type: 'purchase' | 'consume' | 'finished' | 'adjustment' | 'expired'
  quantity_delta: number
  quantity_after: number
  notes: string | null
  occurred_at: string
}

export interface PantryPurchaseItem {
  id: number
  purchase_id: number
  product_id: number
  brand?: string | null
  pantry_item_id: number | null
  product?: PantryProduct
  pricing_mode: 'unit' | 'weight'
  purchased_weight_grams: number | null
  price_per_kg: number | null
  quantity: number
  unit_price: number
  total_price: number
  normalized_price: number | null
  normalized_unit: string | null
  stock_quantity_added: number
  stock_unit: string
  portion_size_grams: number | null
}

export interface PantryPurchase {
  id: number
  household_id: number
  user_id: number | null
  user?: UserSummary | null
  store_id: number | null
  store?: PantryStore | null
  purchased_at: string
  total_amount: number
  share_prices_with_community: boolean
  notes: string | null
  items?: PantryPurchaseItem[]
}

export interface CheapestDeal {
  product_id: number
  product_name: string
  category_icon: string
  store_id: number
  store_name: string
  store_type: string
  neighborhood: string | null
  city: string | null
  state: string | null
  is_local: boolean
  best_price: number
  community_avg_price: number
  savings_percent: number
  price_unit: string
  last_seen_at: string | null
  reports_count: number
}

export interface CheapestStoreRanking {
  store_id: number
  store_name: string
  store_type: string
  neighborhood: string | null
  city: string | null
  state: string | null
  is_local: boolean
  winning_items_count: number
  avg_savings_percent: number
  items: CheapestDeal[]
}

export interface CheapestStoresResponse {
  region_mode: 'local' | 'all' | 'city'
  home_city: string | null
  home_state: string | null
  is_local_fallback: boolean
  deals: CheapestDeal[]
  stores: CheapestStoreRanking[]
}

export interface AvailableCity {
  id?: number | null
  city: string
  state: string | null
  label: string
  stores_count: number
}

export interface PantryShoppingItem {
  id: number
  household_id: number
  product_id: number | null
  pantry_item_id: number | null
  product?: PantryProduct | null
  pantry_item?: Partial<PantryItem> | null
  custom_name: string | null
  quantity: number
  unit: string
  is_checked: boolean
  suggested_store_id: number | null
  suggested_store?: PantryStore | null
  estimated_unit_price: number | null
  added_by?: UserSummary | null
  best_deal?: CheapestDeal | null
}

export interface PantryAlert {
  id: number
  household_id: number
  pantry_item_id: number
  type: 'out_of_stock' | 'running_low'
  title: string
  message: string
  read_at: string | null
  created_at: string
  item?: PantryItem
}

export interface DashboardPayload {
  household: PantryHousehold
  unread_alerts_count: number
  pending_invites_count: number
  shopping_pending_count: number
  total_items_count: number
  low_stock_count: number
  low_stock_items: PantryItem[]
  spending: {
    predicted_month_spend: number
    current_month_spend: number
    previous_month_spend: number
    vs_last_month_percent: number | null
  }
  cheapest_stores: CheapestStoresResponse
  available_cities: AvailableCity[]
}

export interface ProductPriceStats {
  product: PantryProduct
  region_mode: 'local' | 'all' | 'city'
  home_city: string | null
  home_state: string | null
  is_local_fallback: boolean
  local_reports_count: number
  other_cities_reports_count: number
  price_unit: string
  avg_price: number | null
  min_price: number | null
  max_price: number | null
  last_price: number | null
  trend_percent: number | null
  sample_count: number
  stores: Array<{
    store_id: number
    store_name: string
    store_type: string
    neighborhood: string | null
    city: string | null
    state: string | null
    is_local: boolean
    price_unit: string
    avg_price: number
    min_price: number
    last_price: number
    last_seen_at: string | null
    reports_count: number
  }>
  history: Array<{
    id: number
    date: string
    brand?: string | null
    price: number
    price_unit: string
    pricing_mode: 'unit' | 'weight'
    price_per_kg: number | null
    purchased_weight_grams: number | null
    quantity: number
    unit_price: number
    total_price: number
    stock_quantity_added: number
    stock_unit: string
    portion_size_grams: number | null
    store_name: string
    city: string | null
    state: string | null
    is_local: boolean
    reported_by: string | null
    is_own_household: boolean
  }>
}

export interface SpendingStatsPayload {
  predicted_month_spend: number
  current_month_spend: number
  previous_month_spend: number
  vs_last_month_percent: number | null
  monthly_series: Array<{
    month: string
    label: string
    total: number
  }>
  by_category: Array<{
    name: string
    icon: string
    total: number
    items_count: number
  }>
  by_store: Array<{
    store_id: number | null
    name: string
    city: string | null
    state: string | null
    total: number
    visits: number
  }>
}

export interface ReceiptParsedItem {
  temp_id: string
  raw_name: string
  clean_name: string
  brand: string | null
  package_size: number | null
  package_unit: string | null
  pricing_mode: 'unit' | 'weight'
  quantity: number
  unit_price: number
  total_price: number
  purchased_weight_grams: number | null
  price_per_kg: number | null
  stock_unit: string
  stock_quantity_added: number
  portion_size_grams: number | null
  product_id: number | null
  product?: PantryProduct | null
  category_id: number | null
  category_name: string
  shopping_item_id: number | null
  shopping_item_name: string | null
  match_confidence: number
  included: boolean
}

export interface ReceiptParseResponse {
  source: 'nfce_qr' | 'ocr' | 'text_fallback'
  laya_used: boolean
  store: {
    matched_store: PantryStore | null
    detected_name: string | null
    detected_city: string | null
    detected_state: string | null
  }
  purchased_at: string
  total_amount: number
  matched_shopping_items: ReceiptParsedItem[]
  extra_items: ReceiptParsedItem[]
  unmatched_shopping_items: Array<{
    id: number
    name: string
    quantity: number
    unit: string
  }>
}
