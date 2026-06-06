import { createRouter, createWebHistory } from '@ionic/vue-router'
import { RouteRecordRaw } from '@ionic/vue'
import { Preferences } from '@capacitor/preferences'

const GUEST_SKIP_KEY = 'markit:guestSkippedLogin'

const routes: Array<RouteRecordRaw> = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/Login.vue'),
    meta: { guestOnly: true }
  },
  {
    path: '/',
    name: 'shops',
    component: () => import('@/views/Shops.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/shop/:companyId/:companyName',
    name: 'shop',
    component: () => import('@/views/Products.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/cart',
    name: 'cart',
    component: () => import('@/views/Cart.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/wishlist',
    name: 'wishlist',
    component: () => import('@/views/Wishlist.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/product/:variantId',
    name: 'product',
    component: () => import('@/views/ProductDetails.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/account',
    name: 'account',
    component: () => import('@/views/Account.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/account/profile',
    name: 'account-profile',
    component: () => import('@/views/Profile.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/account/address/:redirect?',
    name: 'account-address',
    component: () => import('@/views/Address.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/account/address/add/:redirect?',
    name: 'account-address-add',
    component: () => import('@/views/AddAddress.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/account/address/edit/:addressId/:redirect?',
    name: 'account-address-edit',
    component: () => import('@/views/EditAddress.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/order-success',
    name: 'order-success',
    component: () => import('@/views/OrderSuccess.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/ordersuccess',
    redirect: '/order-success',
  },
  {
    path: '/account/order-history',
    name: 'account-order-history',
    component: () => import('@/views/OrderHistory.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/account/order-history/:id',
    name: 'account-order-history-detail',
    component: () => import('@/views/OrderTryDetails.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/account/orderhistory',
    redirect: '/account/order-history',
  },
  {
    path: '/account/orderhistory/:id',
    redirect: to => `/account/order-history/${to.params.id}`,
  },
  {
    path: '/account/privacy-policy',
    name: 'account-privacy-policy',
    component: () => import('@/views/PrivacyPolicy.vue'),
    meta: { public: true }
  },
  {
    path: '/account/terms-of-use',
    name: 'account-terms-of-use',
    component: () => import('@/views/TermsOfUse.vue'),
    meta: { public: true }
  },
  {
    path: '/account/about-us',
    name: 'account-about-us',
    component: () => import('@/views/AboutUs.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/account/contact-us',
    name: 'account-contact-us',
    component: () => import('@/views/ContactUs.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/account/marketplace-declaration',
    name: 'account-marketplace-declaration',
    component: () => import('@/views/MarketplaceDeclaration.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/pack/:id',
    name: 'pack',
    component: () => import('@/views/OrderTryPack.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/know-more',
    name: 'know-more',
    component: () => import('@/components/KnowMore.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/knowmore',
    redirect: '/know-more',
  },
  {
    path: '/nearby-shops',
    name: 'nearby-shops',
    component: () => import('@/views/NearbyShops.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/nearbyshops',
    redirect: '/nearby-shops',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(async (to, from, next) => {
  const { value: token } = await Preferences.get({ key: 'token' })
  const isAuth = !!token
  const hasGuestSkip = sessionStorage.getItem(GUEST_SKIP_KEY) === '1'
  const isGuestBrowsingAddressPicker =
    to.name === 'account-address-add' && String(to.params.redirect || '') === 'nearby'

  if (to.meta.guestOnly && isAuth) {
    return next('/')
  }

  if (to.meta.public) {
    return next()
  }

  if (!isAuth && hasGuestSkip && isGuestBrowsingAddressPicker) {
    return next()
  }

  if (to.meta.requiresAuth && !isAuth) {
    return next('/login')
  }

  next()
})

router.onError((error) => {
  console.error('Router Error:', error)

  if (error?.message?.includes('Failed to fetch dynamically imported module')) {
    window.location.reload()
  }
})

export default router
