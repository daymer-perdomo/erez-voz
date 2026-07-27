import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
    },
    {
      path: '/cursos',
      name: 'courses',
      component: () => import('@/views/CoursesView.vue'),
    },
    {
      path: '/cursos/:id',
      name: 'course-detail',
      component: () => import('@/views/CourseDetailView.vue'),
    },
    {
      path: '/checkout/:id',
      name: 'checkout',
      component: () => import('@/views/CheckoutView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/tienda',
      name: 'tienda',
      component: () => import('@/views/TiendaView.vue'),
    },
    {
      path: '/tienda/:id',
      name: 'material-detail',
      component: () => import('@/views/MaterialDetailView.vue'),
    },
    {
      path: '/tienda/:id/checkout',
      name: 'material-checkout',
      component: () => import('@/views/MaterialCheckoutView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/aula',
      name: 'aula',
      component: () => import('@/views/AulaView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/checkout-clase/:id',
      name: 'custom-class-checkout',
      component: () => import('@/views/CustomClassCheckoutView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('@/views/AdminView.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/auth',
      name: 'auth',
      component: () => import('@/views/AuthView.vue'),
    },
    {
      path: '/terminos',
      name: 'terms',
      component: () => import('@/views/LegalPageView.vue'),
      props: { slug: 'terminos' },
    },
    {
      path: '/privacidad',
      name: 'privacy',
      component: () => import('@/views/LegalPageView.vue'),
      props: { slug: 'privacidad' },
    },
    {
      path: '/clase/:slug',
      name: 'class-join',
      component: () => import('@/views/ClassJoinView.vue'),
    },
    {
      path: '/aula/sesion/:id',
      name: 'session-room',
      component: () => import('@/views/SessionRoomView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/aula/clase/:id',
      name: 'classroom',
      component: () => import('@/views/ClassRoomView.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'auth', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && !auth.isAdmin) {
    return { name: 'home' }
  }
})

export default router
