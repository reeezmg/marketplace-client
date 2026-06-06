<template>
  <div class="dss">
    <!-- Search header -->
    <div class="dss-head">
      <div class="dss-search">
        <ion-icon :icon="searchOutline" class="dss-search-icon" />
        <input
          ref="inputEl"
          v-model="q"
          type="text"
          placeholder="Search dark store…"
          class="dss-search-input"
          @input="onType"
        />
        <button v-if="q" type="button" class="dss-clear" @click="clearQuery">
          <ion-icon :icon="closeCircle" />
        </button>
      </div>
      <button type="button" class="dss-close" aria-label="Close" @click="close">
        <ion-icon :icon="close" />
      </button>
    </div>

    <ion-content class="dss-body">
      <div v-if="loading && results.length === 0" class="dss-state">
        <ion-spinner name="crescent" color="primary" />
      </div>

      <template v-else>
        <!-- Suggestions -->
        <div v-if="suggestions.length" class="dss-sec">
          <div class="dss-sec-title">Suggestions</div>
          <button
            v-for="s in suggestions"
            :key="s"
            type="button"
            class="dss-sugg"
            @click="applySuggestion(s)"
          >
            <ion-icon :icon="searchOutline" class="dss-sugg-icon" />
            <span class="dss-sugg-text" v-html="highlight(s)"></span>
          </button>
        </div>

        <!-- Products -->
        <div v-if="results.length" class="dss-sec">
          <div class="dss-sec-title">Products</div>
          <button
            v-for="p in results"
            :key="p.id"
            type="button"
            class="dss-prod"
            @click="openProduct(p)"
          >
            <div class="dss-prod-img">
              <img v-if="p.images && p.images[0]" :src="imageUrl(p.images[0])" :alt="p.name" />
            </div>
            <div class="dss-prod-info">
              <div v-if="p.brandName" class="dss-prod-brand">{{ formatLabel(p.brandName) }}</div>
              <div class="dss-prod-name">{{ formatLabel(p.productName || p.name) }}</div>
              <div class="dss-prod-price">
                {{ formatPrice(p.discount > 0 && p.dprice ? p.dprice : p.sprice) }}
                <span v-if="p.discount > 0 && p.dprice" class="dss-prod-strike">{{ formatPrice(p.sprice) }}</span>
              </div>
            </div>
          </button>
        </div>

        <div v-if="q && !results.length && !suggestions.length" class="dss-empty">
          No results for “{{ q }}”
        </div>

        <div v-if="!q" class="dss-empty">
          Search for products in this dark store.
        </div>
      </template>
    </ion-content>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { IonContent, IonIcon, IonSpinner, modalController, useIonRouter } from '@ionic/vue'
import { searchOutline, close, closeCircle } from 'ionicons/icons'
import { getDarkStoreProducts, searchCompanyProducts } from '@/api/api'

type Product = {
  id: string
  name: string
  productName?: string | null
  brandName?: string | null
  images?: string[]
  sprice: number
  dprice: number
  discount: number
  items?: { qty?: number }[]
}

const props = defineProps<{ lat: number; lng: number }>()

const router = useIonRouter()
const inputEl = ref<HTMLInputElement | null>(null)
const q = ref('')
const loading = ref(false)
const results = ref<Product[]>([])
const suggestions = ref<string[]>([])
const storeId = ref<string | null>(null)
let timer: ReturnType<typeof setTimeout> | null = null
let seq = 0

onMounted(async () => {
  // resolve nearest dark store
  try {
    const res = await getDarkStoreProducts(props.lat, props.lng, 1, 0)
    storeId.value = res.data?.store?.id || null
  } catch (error) {
    console.error('Failed to resolve dark store for search', error)
  }
  setTimeout(() => inputEl.value?.focus(), 150)
})

const onType = () => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(runSearch, 280)
}

const clearQuery = () => {
  q.value = ''
  results.value = []
  suggestions.value = []
  inputEl.value?.focus()
}

const applySuggestion = (s: string) => {
  q.value = s
  runSearch()
}

const parseNdjson = (text: string): Product[] => {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch {
        return null
      }
    })
    .filter(Boolean) as Product[]
}

const runSearch = async () => {
  const term = q.value.trim()
  if (!term || !storeId.value) {
    results.value = []
    suggestions.value = []
    return
  }
  const current = ++seq
  loading.value = true
  try {
    const res = await searchCompanyProducts(storeId.value, term)
    if (current !== seq) return
    const items = parseNdjson(res.data).filter((p) => {
      const hasImg = p.images && p.images[0]
      const hasStock = (p.items || []).some((i) => Number(i.qty || 0) > 0)
      return hasImg && hasStock
    })
    results.value = items
    suggestions.value = buildSuggestions(items, term)
  } catch (error) {
    if (current !== seq) return
    console.error('Dark store search failed', error)
    results.value = []
    suggestions.value = []
  } finally {
    if (current === seq) loading.value = false
  }
}

// Suggestions: unique product/brand names from the matches that contain the
// query, lowercased, capped — mirrors the skipp-style autocomplete list.
const buildSuggestions = (items: Product[], term: string): string[] => {
  const t = term.toLowerCase()
  const set = new Set<string>()
  for (const p of items) {
    for (const raw of [p.productName, p.name, p.brandName]) {
      const v = String(raw || '').trim().toLowerCase()
      if (v && v.includes(t) && v !== t) set.add(v)
      if (set.size >= 12) break
    }
  }
  return [...set].slice(0, 6)
}

const highlight = (s: string) => {
  const t = q.value.trim().toLowerCase()
  const idx = s.toLowerCase().indexOf(t)
  if (!t || idx < 0) return escapeHtml(s)
  const before = escapeHtml(s.slice(0, idx))
  const match = escapeHtml(s.slice(idx, idx + t.length))
  const after = escapeHtml(s.slice(idx + t.length))
  // matched part normal, the rest bold (like the reference)
  return `<span class="dss-dim">${before}</span>${match}<strong>${after}</strong>`
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const openProduct = async (p: Product) => {
  await modalController.dismiss()
  router.push({ name: 'product', params: { variantId: p.id } })
}

const close = () => modalController.dismiss()

const imageUrl = (imgPath?: string) => {
  if (!imgPath) return ''
  return imgPath.startsWith('http') ? imgPath : `https://images.markit.co.in/${imgPath}`
}

const formatPrice = (price?: number) => {
  if (price == null) return ''
  return `₹${Number(price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const formatLabel = (value?: string | null) => {
  if (!value) return ''
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}
</script>

<style scoped>
.dss {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--markit-bg, #fff);
}

.dss-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--markit-border);
  background: #fff;
}

.dss-search {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  border: 1.5px solid var(--markit-text, #111);
  border-radius: 10px;
}

.dss-search-icon {
  font-size: 20px;
  color: #5b6676;
  order: 2;
}

.dss-search-input {
  order: 1;
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 1rem;
  color: var(--markit-text);
}

.dss-clear {
  order: 3;
  display: grid;
  place-items: center;
  color: #9aa3ad;
  font-size: 20px;
  background: transparent;
}

.dss-close {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  color: var(--markit-text);
  font-size: 24px;
  background: transparent;
}

.dss-body {
  --background: var(--markit-bg, #fff);
}

.dss-state {
  display: grid;
  place-items: center;
  padding: 40px 0;
}

.dss-sec {
  padding: 14px 16px 6px;
}

.dss-sec-title {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--markit-text-muted);
  margin-bottom: 8px;
}

.dss-sugg {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 4px;
  text-align: left;
  background: transparent;
  border-bottom: 1px solid color-mix(in srgb, var(--markit-border) 60%, transparent);
}

.dss-sugg-icon {
  font-size: 16px;
  color: #9aa3ad;
  flex: 0 0 auto;
}

.dss-sugg-text {
  font-size: 0.98rem;
  color: var(--markit-text);
}

.dss-sugg-text :deep(.dss-dim) {
  color: var(--markit-text-muted);
}

.dss-prod {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 4px;
  text-align: left;
  background: transparent;
}

.dss-prod-img {
  flex: 0 0 64px;
  width: 64px;
  height: 80px;
  overflow: hidden;
  border-radius: 8px;
  background: var(--markit-surface-muted, #f4f4f5);
}

.dss-prod-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dss-prod-info {
  min-width: 0;
}

.dss-prod-brand {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--markit-text-muted);
}

.dss-prod-name {
  margin-top: 2px;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--markit-text);
}

.dss-prod-price {
  margin-top: 3px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--markit-text);
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.dss-prod-strike {
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--markit-text-muted);
  text-decoration: line-through;
}

.dss-empty {
  padding: 40px 16px;
  text-align: center;
  color: var(--markit-text-muted);
  font-size: 0.9rem;
}
</style>
