<template>
  <div class="login-page">
    <div class="cs-card login-card">
      <div class="brand">
        <img src="/capy-stock-icon.svg" alt="CapyStock" class="brand-logo" />
        <h1>CapyStock</h1>
        <p>Estoque doméstico & preços colaborativos da CapiHouse</p>
      </div>

      <form class="login-form" @submit.prevent="handleLogin">
        <div>
          <label class="field-label">E-mail ou @usuário</label>
          <input v-model="loginInput" class="field-input" placeholder="seu@email.com" required autocomplete="username" />
        </div>
        <div>
          <label class="field-label">Senha</label>
          <input v-model="passwordInput" type="password" class="field-input" placeholder="••••••••" required autocomplete="current-password" />
        </div>

        <p v-if="errorMessage" class="err-msg">{{ errorMessage }}</p>

        <button type="submit" class="btn-primary full-w" :disabled="authStore.isLoading">
          {{ authStore.isLoading ? 'Entrando...' : 'Entrar com conta CapiHouse' }}
        </button>
      </form>

      <div v-if="devUsers.length > 0" class="dev-box">
        <span class="dev-title">Acesso rápido (Dev)</span>
        <div class="dev-chips">
          <button
            v-for="u in devUsers"
            :key="u.id"
            type="button"
            class="chip"
            @click="loginAsDev(u.id)"
          >
            {{ u.name }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const loginInput = ref('')
const passwordInput = ref('')
const errorMessage = ref('')
const devUsers = ref<Array<{ id: number; name: string; username: string }>>([])

async function handleLogin() {
  errorMessage.value = ''
  const res = await authStore.login(loginInput.value.trim(), passwordInput.value)
  if (res.success) {
    router.replace({ name: 'home' })
  } else {
    errorMessage.value = res.message || 'Erro ao entrar.'
  }
}

async function loginAsDev(userId: number) {
  errorMessage.value = ''
  const res = await authStore.impersonate(userId)
  if (res.success) {
    router.replace({ name: 'home' })
  } else {
    errorMessage.value = res.message || 'Erro ao entrar.'
  }
}

onMounted(async () => {
  try {
    const { data } = await authStore.getDevUsers()
    devUsers.value = Array.isArray(data) ? data : (data.users || [])
  } catch {
    // Produção desativa dev-users
  }
})
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--bg-paper);
}

.login-card {
  width: 100%;
  max-width: 400px;
  padding: 28px 22px;
}

.brand {
  text-align: center;
  margin-bottom: 22px;
}

.brand-logo {
  width: 64px;
  height: 64px;
  margin-bottom: 10px;
}

.brand h1 {
  font-size: 1.65rem;
  font-weight: 800;
  color: var(--color-primary-900);
}

.brand p {
  font-size: 0.86rem;
  color: var(--text-muted);
  margin-top: 4px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.full-w {
  width: 100%;
}

.err-msg {
  color: var(--color-danger);
  font-size: 0.84rem;
  font-weight: 600;
}

.dev-box {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

.dev-title {
  display: block;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.dev-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
