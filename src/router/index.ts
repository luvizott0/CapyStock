import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

import HomeView from '@/views/HomeView.vue'
import HouseView from '@/views/HouseView.vue'
import ItemDetailView from '@/views/ItemDetailView.vue'
import ShoppingListView from '@/views/ShoppingListView.vue'
import PricesView from '@/views/PricesView.vue'
import HouseholdView from '@/views/HouseholdView.vue'
import LoginView from '@/views/LoginView.vue'

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior() {
    return { top: 0 }
  },
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { requiresAuth: true } },
    { path: '/house', name: 'house', component: HouseView, meta: { requiresAuth: true } },
    { path: '/house/:id', name: 'item-detail', component: ItemDetailView, meta: { requiresAuth: true } },
    { path: '/list', name: 'list', component: ShoppingListView, meta: { requiresAuth: true } },
    { path: '/prices', name: 'prices', component: PricesView, meta: { requiresAuth: true } },
    { path: '/household', name: 'household', component: HouseholdView, meta: { requiresAuth: true } },
    { path: '/login', name: 'login', component: LoginView, meta: { guestOnly: true } }
  ]
})

router.beforeEach(async (to, _from, next) => {
  const authStore = useAuthStore()

  if (authStore.token && !authStore.user) {
    await authStore.checkAuth()
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next({ name: 'login' })
  } else if (to.meta.guestOnly && authStore.isAuthenticated) {
    next({ name: 'home' })
  } else {
    next()
  }
})

export default router
