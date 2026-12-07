import type { RouteRecordRaw } from 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    /** i18n key of the page title (under "pages.*"). */
    titleKey?: string
    /** Requires a logged-in user (see router/guards.ts). */
    requiresAuth?: boolean
    /** Only for logged-out users (the login page). */
    guestOnly?: boolean
  }
}

const AppLayout = () => import('@/layouts/AppLayout.vue')
const PublicLayout = () => import('@/layouts/PublicLayout.vue')

export const routes: RouteRecordRaw[] = [
  // Public landing (Step 7) first: "/" would otherwise match the app layout's parent record.
  // Logged-in users go straight to the dashboard (guestOnly).
  {
    path: '/',
    component: PublicLayout,
    children: [
      {
        path: '',
        name: 'landing',
        component: () => import('@/views/public/LandingView.vue'),
        meta: { titleKey: 'pages.landing', guestOnly: true },
      },
    ],
  },
  {
    path: '/',
    component: AppLayout,
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { titleKey: 'pages.dashboard', requiresAuth: true },
      },
      {
        path: 'onboarding',
        name: 'onboarding',
        component: () => import('@/views/auth/OnboardingView.vue'),
        meta: { titleKey: 'pages.onboarding', requiresAuth: true },
      },
      {
        path: 'billing',
        name: 'billing',
        component: () => import('@/views/BillingView.vue'),
        meta: { titleKey: 'pages.billing', requiresAuth: true },
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/views/SettingsView.vue'),
        meta: { titleKey: 'pages.settings', requiresAuth: true },
      },
      {
        path: 'invoices',
        name: 'invoices',
        component: () => import('@/views/invoices/InvoicesListView.vue'),
        meta: { titleKey: 'pages.invoices', requiresAuth: true },
      },
      {
        path: 'invoices/upload',
        name: 'invoice-upload',
        component: () => import('@/views/invoices/InvoiceUploadView.vue'),
        meta: { titleKey: 'pages.invoiceUpload', requiresAuth: true },
      },
      {
        path: 'invoices/:id',
        name: 'invoice-detail',
        component: () => import('@/views/invoices/InvoiceDetailView.vue'),
        meta: { titleKey: 'pages.invoiceDetail', requiresAuth: true },
      },
      {
        path: 'items',
        name: 'items',
        component: () => import('@/views/items/ItemHistoryView.vue'),
        meta: { titleKey: 'pages.items', requiresAuth: true },
      },
      {
        path: 'items/unmapped',
        name: 'unmapped-items',
        component: () => import('@/views/items/UnmappedItemsView.vue'),
        meta: { titleKey: 'pages.unmappedItems', requiresAuth: true },
      },
      {
        path: 'ingredients',
        name: 'ingredients',
        component: () => import('@/views/ingredients/IngredientsListView.vue'),
        meta: { titleKey: 'pages.ingredients', requiresAuth: true },
      },
      {
        path: 'ingredients/:id',
        name: 'ingredient-detail',
        component: () => import('@/views/ingredients/IngredientDetailView.vue'),
        meta: { titleKey: 'pages.ingredientDetail', requiresAuth: true },
      },
      {
        path: 'recipes',
        name: 'recipes',
        component: () => import('@/views/recipes/RecipesListView.vue'),
        meta: { titleKey: 'pages.recipes', requiresAuth: true },
      },
      {
        path: 'recipes/new',
        name: 'recipe-new',
        component: () => import('@/views/recipes/RecipeEditorView.vue'),
        meta: { titleKey: 'pages.recipeNew', requiresAuth: true },
      },
      {
        path: 'recipes/:id',
        name: 'recipe-edit',
        component: () => import('@/views/recipes/RecipeEditorView.vue'),
        meta: { titleKey: 'pages.recipeEdit', requiresAuth: true },
      },
      {
        path: 'alerts',
        name: 'alerts',
        component: () => import('@/views/AlertsView.vue'),
        meta: { titleKey: 'pages.alerts', requiresAuth: true },
      },
    ],
  },
  {
    path: '/',
    component: PublicLayout,
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/auth/LoginView.vue'),
        meta: { titleKey: 'pages.login', guestOnly: true },
      },
      {
        path: 'privacy',
        name: 'privacy',
        component: () => import('@/views/public/PrivacyView.vue'),
        meta: { titleKey: 'pages.privacy' },
      },
      {
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('@/views/public/NotFoundView.vue'),
        meta: { titleKey: 'pages.notFound' },
      },
    ],
  },
]
