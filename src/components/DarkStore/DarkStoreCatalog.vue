<template>
  <section class="dark-store-catalog">
    <!-- Gender selector -->
    <div class="ds-selector">
      <button
        v-for="g in genders"
        :key="g.key"
        type="button"
        class="ds-seg"
        :class="{ 'ds-seg--active': gender === g.key }"
        @click="selectGender(g.key)"
      >
        {{ g.label }}
      </button>
    </div>

    <!-- Gender browse: categories + brands (gender-scoped) -->
    <div v-if="store" class="ds-browse">
      <div class="ds-section-head">Categories</div>
      <div class="ds-cat-strip">
        <!-- Fixed "All" tile → all products for this gender -->
        <button type="button" class="ds-cat-tile ds-cat-tile--all" @click="openGenderAll()">
          <div class="ds-cat-img"><img src="/logo2.jpg" alt="All" /></div>
          <span>All</span>
        </button>

        <button
          v-for="cat in genderCategories"
          :key="cat.id"
          type="button"
          class="ds-cat-tile"
          @click="openCategory(cat)"
        >
          <div class="ds-cat-img">
            <img v-if="cat.image" :src="imageUrl(cat.image)" :alt="cat.name" />
          </div>
          <span>{{ formatShopName(cat.name) }}</span>
        </button>
      </div>

      <template v-if="genderBrands.length">
        <div class="ds-section-head">Brands</div>
        <div class="ds-cat-strip">
          <button
            v-for="b in genderBrands"
            :key="b.id"
            type="button"
            class="ds-cat-tile"
            @click="openBrand(b)"
          >
            <div class="ds-cat-img">
              <img v-if="b.image || b.banner" :src="imageUrl(b.image || b.banner)" :alt="b.name" />
            </div>
            <span>{{ formatShopName(b.name) }}</span>
          </button>
        </div>
      </template>
    </div>

      <!-- Loading skeleton (first paint) -->
      <div v-if="preparing && genderSections.length === 0" class="ds-collection">
        <div class="ds-banner-skel"></div>
        <div class="ds-rail">
          <div v-for="n in 5" :key="n" class="ds-skel-card"></div>
        </div>
      </div>

      <div v-else-if="!store" class="dark-store-empty">
        <div class="dark-store-empty-icon">DS</div>
        <h3>No dark store near you</h3>
        <p>Try another delivery location to browse the fast catalog.</p>
      </div>

      <div v-else-if="genderSections.length === 0" class="dark-store-empty">
        <div class="dark-store-empty-icon">{{ activeGenderLabel.charAt(0) }}</div>
        <h3>No {{ activeGenderLabel }} collections yet</h3>
        <p>Add a collection for this audience in storetools to feature it here.</p>
      </div>

      <!-- One section per collection: banner + horizontal product rail -->
      <div v-for="section in visibleGenderSections" :key="section.id" class="ds-collection">
        <button type="button" class="ds-banner" @click="openCollection(section)">
          <img v-if="section.banner" :src="imageUrl(section.banner)" :alt="section.name" />
          <div v-else class="ds-banner-textonly">{{ formatShopName(section.name) }}</div>
          <div v-if="section.banner" class="ds-banner-scrim"></div>
          <span v-if="section.banner" class="ds-banner-title">{{ formatShopName(section.name) }}</span>
        </button>

        <div v-if="section.products.length > 1" class="ds-rail-cue" aria-hidden="true">
          <span>Swipe to see more</span>
          <ion-icon :icon="chevronForward" />
        </div>

        <div v-if="!section.productsLoaded" class="ds-rail">
          <div v-for="n in 4" :key="n" class="ds-skel-card"></div>
        </div>

        <ul v-else-if="section.products.length > 0" class="ds-rail">
          <VariantCard
            v-for="p in section.products"
            :key="p.id"
            :variant="p"
            class="ds-rail-card"
          />

          <button type="button" class="ds-rail-more" @click="openCollection(section)">
            <ion-icon :icon="chevronForward" />
            <span>View all</span>
          </button>
        </ul>
      </div>

      <div v-if="hasMoreSections" ref="loadMoreSentinel" class="ds-section-loader">
        <span>Loading more collections</span>
      </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { IonIcon, useIonRouter } from '@ionic/vue'
import { chevronForward } from 'ionicons/icons'
import VariantCard from '@/components/Store/VariantCard.vue'
import {
  getDarkStoreProducts,
  getDarkStoreCollections,
  getAllBrands,
  getAllCategories,
} from '@/api/api'

type Variant = {
  id: string
  name: string
  productName?: string | null
  images?: string[]
  sprice: number
  dprice: number
  discount: number
  isNew?: boolean
  outOfStock?: boolean
  items?: { id?: string; size?: string; qty?: number }[]
}

type DarkStore = { id: string; name: string; logo?: string | null }
type Collection = { id: string; name: string; image?: string | null; banner?: string | null; targetAudience?: string | null }
type Brand = { id: string; name: string; image?: string | null; banner?: string | null; targetAudience?: string | null }
type Cat = { id: string; name: string; image?: string | null; banner?: string | null; targetAudience?: string | null }
type Section = Collection & { products: Variant[]; productsLoaded: boolean }

const props = defineProps<{ lat: number; lng: number }>()
const router = useIonRouter()

const genders = [
  { key: 'men', label: 'Men' },
  { key: 'women', label: 'Women' },
  { key: 'girls', label: 'Girls' },
  { key: 'boys', label: 'Boys' },
]

const gender = ref('men')

const store = ref<DarkStore | null>(null)
const genderSections = ref<Section[]>([])
const preparing = ref(false)
let genderSeq = 0

const brands = ref<Brand[]>([])
const categories = ref<Cat[]>([])
let brandsLoaded = false
let categoriesLoaded = false

const RAIL_LIMIT = 8
const INITIAL_SECTION_COUNT = 2
const SECTION_BATCH_SIZE = 2
const visibleSectionCount = ref(INITIAL_SECTION_COUNT)
const loadMoreSentinel = ref<HTMLElement | null>(null)
let sectionObserver: IntersectionObserver | null = null

const activeGenderLabel = computed(() => genders.find((g) => g.key === gender.value)?.label || '')
const visibleGenderSections = computed(() => genderSections.value.slice(0, visibleSectionCount.value))
const hasMoreSections = computed(() => visibleSectionCount.value < genderSections.value.length)

// Categories scoped to the selected gender (normalize Men/Women/Girl/Boy vs men/women/girls/boys).
const audKey = (v?: string | null) => String(v || '').toLowerCase().replace(/s$/, '')
const genderCategories = computed(() => {
  const g = audKey(gender.value)
  return categories.value.filter((c) => {
    const a = audKey(c.targetAudience)
    return !a || a === g
  })
})

// Brands scoped to the selected gender (same audience rule as categories).
const genderBrands = computed(() => {
  const g = audKey(gender.value)
  return brands.value.filter((b) => {
    const a = audKey(b.targetAudience)
    return !a || a === g
  })
})

const isSellable = (p: Variant) => {
  const img = p.images?.[0]
  return !!(img && String(img).trim())
}

const resolveStore = async () => {
  if (store.value) return
  if (!props.lat || !props.lng) return
  try {
    const res = await getDarkStoreProducts(props.lat, props.lng, 1, 0)
    store.value = res.data?.store || null
  } catch (error) {
    console.error('Failed to resolve dark store', error)
    store.value = null
  }
}

const loadCategories = async () => {
  if (!store.value?.id || categoriesLoaded) return
  try {
    const res = await getAllCategories(store.value.id)
    categories.value = Array.isArray(res.data) ? res.data : []
    categoriesLoaded = true
  } catch (error) {
    console.error('Failed to load categories', error)
  }
}

const loadBrands = async () => {
  if (!store.value?.id || brandsLoaded) return
  try {
    const res = await getAllBrands(store.value.id)
    brands.value = Array.isArray(res.data) ? res.data : []
    brandsLoaded = true
  } catch (error) {
    console.error('Failed to load brands', error)
  }
}

const loadSectionProducts = async (start: number, end: number, seq: number) => {
  if (!store.value?.id) return
  const sections = genderSections.value.slice(start, end)
  await Promise.all(
    sections.map(async (section) => {
      if (section.productsLoaded) return
      try {
        const res = await getDarkStoreProducts(props.lat, props.lng, RAIL_LIMIT, 0, { collectionId: section.id })
        const items = (res.data?.items || []).filter(isSellable)
        if (seq !== genderSeq) return
        section.products = items
      } catch {
        if (seq !== genderSeq) return
        section.products = []
      } finally {
        if (seq === genderSeq) section.productsLoaded = true
      }
    }),
  )
}

// Gender view = collection banners immediately, product rails in small batches.
const refreshGenderView = async () => {
  const seq = ++genderSeq
  preparing.value = true
  genderSections.value = []
  visibleSectionCount.value = INITIAL_SECTION_COUNT
  try {
    await resolveStore()
    await Promise.all([loadCategories(), loadBrands()])
    if (!store.value?.id) return

    let cols: Collection[] = []
    try {
      const res = await getDarkStoreCollections(store.value.id, gender.value)
      cols = Array.isArray(res.data) ? res.data : []
    } catch (error) {
      console.error('Failed to load collections', error)
    }

    if (seq !== genderSeq) return
    genderSections.value = cols.map((col) => ({ ...col, products: [], productsLoaded: false }))
    visibleSectionCount.value = Math.min(INITIAL_SECTION_COUNT, genderSections.value.length)
    await loadSectionProducts(0, visibleSectionCount.value, seq)
  } finally {
    if (seq === genderSeq) preparing.value = false
  }
}

const revealMoreSections = async () => {
  if (!hasMoreSections.value) return
  const seq = genderSeq
  const start = visibleSectionCount.value
  const end = Math.min(start + SECTION_BATCH_SIZE, genderSections.value.length)
  visibleSectionCount.value = end
  await loadSectionProducts(start, end, seq)
  await nextTick()
  setupSectionObserver()
}

const cleanupSectionObserver = () => {
  sectionObserver?.disconnect()
  sectionObserver = null
}

const setupSectionObserver = () => {
  cleanupSectionObserver()
  if (!loadMoreSentinel.value || !hasMoreSections.value || typeof IntersectionObserver === 'undefined') return
  sectionObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        revealMoreSections()
      }
    },
    { rootMargin: '360px 0px' },
  )
  sectionObserver.observe(loadMoreSentinel.value)
}

const selectGender = async (g: string) => {
  if (gender.value === g) return
  gender.value = g
  await refreshGenderView()
}

/* ---- navigation: open the store products page pre-filtered ---- */
const goToShop = (query: Record<string, string | string[]>) => {
  if (!store.value) return
  router.push({
    name: 'shop',
    params: { companyId: store.value.id, companyName: store.value.name },
    query,
  })
}

const openCollection = (collection: Collection) => goToShop({ collectionId: collection.id })
const openCategory = (cat: Cat) => goToShop({ categoryId: cat.id })
const openGenderAll = () => {
  const ids = genderCategories.value.map((c) => c.id)
  goToShop(ids.length ? { categoryId: ids } : {})
}
const openBrand = (brand: Brand) => goToShop({ brandId: brand.id })

const imageUrl = (imgPath?: string | null) => {
  if (!imgPath) return ''
  return imgPath.startsWith('http') ? imgPath : `https://images.markit.co.in/${imgPath}`
}

const formatLabel = (value?: string | null) => {
  if (!value) return ''
  return String(value)
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) =>
      word
        .split('-')
        .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
        .join('-'),
    )
    .join(' ')
}
const formatShopName = formatLabel

const reloadAll = async () => {
  store.value = null
  genderSections.value = []
  brands.value = []
  categories.value = []
  brandsLoaded = false
  categoriesLoaded = false
  await refreshGenderView()
}

onMounted(() => refreshGenderView())
onBeforeUnmount(cleanupSectionObserver)

watch([loadMoreSentinel, hasMoreSections], () => {
  setupSectionObserver()
}, { flush: 'post' })

watch(
  () => [props.lat, props.lng],
  () => reloadAll(),
)
</script>

<style scoped>
.dark-store-catalog {
  display: grid;
  gap: 12px;
}

/* selector row */
.ds-selector {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 8px;
  margin: 0 -4px;
  border-radius: var(--markit-radius-pill);
  background: var(--markit-glass-surface);
  box-shadow: inset 0 1px 0 var(--markit-glass-highlight);
  backdrop-filter: blur(var(--markit-glass-blur)) saturate(var(--markit-glass-saturation));
  -webkit-backdrop-filter: blur(var(--markit-glass-blur)) saturate(var(--markit-glass-saturation));
  scrollbar-width: none;
}

.ds-selector::-webkit-scrollbar {
  display: none;
}

.ds-seg {
  flex: 1 1 0;
  text-align: center;
  min-height: 34px;
  padding: 0 16px;
  border: 1px solid var(--markit-glass-border);
  border-radius: var(--markit-radius-pill);
  background: var(--markit-glass-surface-strong);
  box-shadow: inset 0 1px 0 var(--markit-glass-highlight), var(--markit-glass-shadow);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  color: #2d5444;
  font-size: 0.82rem;
  font-weight: 700;
}

.ds-seg--active {
  background: var(--ion-color-primary);
  border-color: var(--markit-glass-border);
  box-shadow: inset 0 1px 0 var(--markit-glass-highlight), 0 8px 14px rgba(20, 34, 28, 0.12);
  color: #f8fffb;
}

.ds-seg--brands {
  margin-left: auto;
}

/* banner */
.ds-banner {
  position: relative;
  display: block;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--markit-border);
  border-radius: var(--markit-radius-lg);
  background: var(--markit-surface-muted);
}

.ds-banner img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 7;
  object-fit: cover;
}

.ds-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}


.ds-banner-textonly {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 16 / 7;
  background: linear-gradient(120deg, #2d5444, #53816c);
  color: #f8fffb;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.3px;
}

.ds-banner-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to right,
    rgba(0, 0, 0, 0.55) 0%,
    rgba(0, 0, 0, 0.28) 38%,
    rgba(0, 0, 0, 0) 65%
  );
  pointer-events: none;
}

.ds-banner-title {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 62%;
  margin: 0;
  color: #fff;
  font-size: clamp(1.7rem, 9vw, 2.6rem);
  font-weight: 900;
  line-height: 0.98;
  letter-spacing: -0.5px;
  text-transform: uppercase;
  text-align: left;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}

/* gender browse: section headings + category/brand strips */
.ds-browse {
  display: grid;
  gap: 6px;
}

.ds-section-head {
  margin: 6px 2px 0;
  font-size: 1rem;
  font-weight: 800;
  color: var(--markit-text);
}

.ds-cat-strip {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding: 4px 2px 2px;
  scrollbar-width: none;
}

.ds-cat-strip::-webkit-scrollbar {
  display: none;
}

.ds-cat-tile--all span:last-child {
  color: var(--ion-color-primary);
  font-weight: 700;
}

/* collection sections + horizontal product rail */
.ds-collection {
  display: grid;
  gap: 8px;
  margin-bottom: 8px;
}

.ds-rail-cue {
  display: inline-flex;
  align-items: center;
  justify-self: end;
  gap: 3px;
  margin-top: -2px;
  padding: 4px 8px;
  border: 1px solid var(--markit-border);
  border-radius: var(--markit-radius-pill);
  background: var(--markit-surface);
  color: var(--markit-text-muted);
  font-size: 0.7rem;
  font-weight: 800;
  line-height: 1;
  box-shadow: 0 6px 14px rgba(20, 34, 28, 0.08);
}

.ds-rail-cue ion-icon {
  color: var(--ion-color-primary);
  font-size: 14px;
  animation: ds-cue-nudge 1.25s ease-in-out infinite;
}

.ds-rail {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
  scroll-snap-type: x proximity;
}

.ds-rail::-webkit-scrollbar {
  display: none;
}

.ds-rail {
  list-style: none;
  margin: 0;
  padding: 0 0 4px;
}

.ds-rail-card {
  flex: 0 0 180px;
  width: 180px;
  margin: 0;
  scroll-snap-align: start;
}

.ds-rail-more {
  flex: 0 0 auto;
  align-self: center;
  display: grid;
  justify-items: center;
  gap: 4px;
  width: 84px;
  color: var(--ion-color-primary);
  font-size: 0.78rem;
  font-weight: 700;
  background: transparent;
}

.ds-rail-more ion-icon {
  font-size: 22px;
  padding: 8px;
  border-radius: 50%;
  border: 1px solid var(--markit-border);
}

.ds-section-loader {
  display: grid;
  place-items: center;
  min-height: 42px;
  color: var(--markit-text-muted);
  font-size: 0.78rem;
  font-weight: 700;
}

.ds-banner-skel {
  width: 100%;
  aspect-ratio: 16 / 7;
  border-radius: var(--markit-radius-lg);
  background: linear-gradient(90deg, #eef2f0, #f8faf9, #eef2f0);
  background-size: 200% 100%;
  animation: dark-store-pulse 1.2s ease-in-out infinite;
}

.ds-skel-card {
  flex: 0 0 164px;
  width: 164px;
  height: 220px;
  border-radius: 12px;
  background: linear-gradient(90deg, #eef2f0, #f8faf9, #eef2f0);
  background-size: 200% 100%;
  animation: dark-store-pulse 1.2s ease-in-out infinite;
}

/* brands mode */
.ds-brands {
  display: grid;
  gap: 18px;
}

.ds-brand-section {
  display: grid;
  gap: 10px;
}

.ds-brand-banner .ds-brand-fallback {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 16 / 7;
  color: #2d5444;
  font-size: 1.1rem;
  font-weight: 800;
}

.ds-cat-row {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;
}

.ds-cat-row::-webkit-scrollbar {
  display: none;
}

.ds-cat-tile {
  flex: 0 0 auto;
  width: 104px;
  display: grid;
  gap: 6px;
  justify-items: center;
  text-align: center;
}

.ds-cat-img {
  width: 92px;
  height: 92px;
  overflow: hidden;
  border-radius: 18px;
  background: #2d5444;
  box-shadow: 0 8px 18px rgba(20, 34, 28, 0.12);
}

.ds-cat-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ds-cat-tile span {
  width: 100%;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--markit-text);
  line-height: 1.2;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.dark-store-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.dark-store-skeleton {
  padding: 8px;
  border: 1px solid var(--markit-border);
  border-radius: var(--markit-radius-lg);
  background: var(--markit-surface);
}

.dark-store-skeleton-image,
.dark-store-skeleton-line {
  border-radius: 8px;
  background: linear-gradient(90deg, #eef2f0, #f8faf9, #eef2f0);
  background-size: 200% 100%;
  animation: dark-store-pulse 1.2s ease-in-out infinite;
}

.dark-store-skeleton-image {
  aspect-ratio: 4 / 5;
}

.dark-store-skeleton-line {
  width: 58%;
  height: 10px;
  margin-top: 8px;
}

.dark-store-skeleton-line--wide {
  width: 84%;
}

.dark-store-empty {
  display: grid;
  place-items: center;
  padding: 32px 16px;
  text-align: center;
  border: 1px solid var(--markit-border);
  border-radius: var(--markit-radius-lg);
  background: var(--markit-surface);
}

.dark-store-empty-icon {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: 50%;
  background: var(--markit-surface-muted);
  color: #2d5444;
  font-size: 0.8rem;
  font-weight: 800;
}

.dark-store-empty h3 {
  margin: 12px 0 4px;
  color: var(--markit-text);
  font-size: 1rem;
  font-weight: 800;
}

.dark-store-empty p {
  margin: 0;
  max-width: 240px;
  color: var(--markit-text-muted);
  font-size: 0.84rem;
  line-height: 1.4;
}

@keyframes dark-store-pulse {
  0% {
    background-position: 100% 0;
  }

  100% {
    background-position: -100% 0;
  }
}

@keyframes ds-cue-nudge {
  0%,
  100% {
    transform: translateX(0);
  }

  50% {
    transform: translateX(3px);
  }
}
</style>
