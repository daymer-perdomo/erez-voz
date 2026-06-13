import {
  IconWaveSine, IconCalendarEvent, IconChartLine,
  IconWind, IconMicrophone, IconMusic, IconActivity,
  IconMessage, IconVolume, IconHeart, IconHeadphones,
  IconClipboard, IconTarget,
} from '@tabler/icons-vue'

export const homeContent = {
  hero: {
    eyebrow: 'Análisis vocal inteligente',
    titleLine1: 'Tu',
    titleLine2: 'Sensación',
    subtitle: 'La primera plataforma latinoamericana que conecta tu voz con la tecnología — analiza, entiendas y transformes tu sonido.',
    ctaPrimary: 'Ver cursos',
    ctaSecondary: 'Cómo funciona',
  },

  about: {
    eyebrow: 'Nuestra historia',
    title: 'En',
    titleHighlight: 'Eres',
    paragraph1: 'Te damos la bienvenida a un espacio dedicado al entrenamiento vocal, la capacitación personalizada y una amplia gama de servicios diseñados para todos aquellos que sienten una profunda pasión por descubrir el potencial oculto de su voz.',
    paragraph2: 'Eres más que una voz; eres una sensación, una fuente de talento esperando a ser descubierta y perfeccionada. En Eres, te ayudaremos a desarrollar tus habilidades vocales, a encontrar esa sensación única en cada palabra y a liberar tu talento innato.',
    cta: 'Explorar cursos',
    visualTagTitle: 'Análisis en tiempo real',
    visualTagSub: 'Nota · Frecuencia · Tono',
  },

  features: {
    eyebrow: '¿Por qué eres·voz?',
    title: 'Tecnología al servicio de',
    titleHighlight: 'tu desarrollo vocal',
    items: [
      {
        icon: IconWaveSine,
        title: 'Análisis vocal en tiempo real',
        desc: 'Tu instructora activa el análisis remoto. El sistema detecta tono, frecuencia y nota exacta mientras cantas.',
        tag: 'Exclusivo',
        highlight: true,
      },
      {
        icon: IconCalendarEvent,
        title: 'Sesiones en vivo agendadas',
        desc: 'Clases semanales por Google Meet con tu grupo. Acceso inmediato al link desde tu aula personal.',
        highlight: false,
      },
      {
        icon: IconChartLine,
        title: 'Historial de progreso vocal',
        desc: 'Revisa cada grabación y el mapa de notas por sesión. Escucha cómo evoluciona tu voz.',
        highlight: false,
      },
    ],
  },

  techniques: {
    eyebrow: 'Metodología',
    title: 'Técnicas y',
    titleHighlight: 'enfoques',
    items: [
      { icon: IconWind,       title: 'Respiración diafragmática' },
      { icon: IconMicrophone, title: 'Apoyo vocal' },
      { icon: IconMusic,      title: 'Escalas y ejercicios de vocalización' },
      { icon: IconWaveSine,   title: 'Modulación de la resonancia' },
      { icon: IconActivity,   title: 'Relajación muscular' },
      { icon: IconMessage,    title: 'Articulación y dicción' },
      { icon: IconChartLine,  title: 'Control del vibrato' },
      { icon: IconVolume,     title: 'Proyección vocal' },
      { icon: IconHeart,      title: 'Interpretación emocional' },
      { icon: IconHeadphones, title: 'Entrenamiento auditivo' },
      { icon: IconClipboard,  title: 'Registro vocal' },
      { icon: IconTarget,     title: 'Técnicas de proyección de la voz' },
    ],
  },

  courses: {
    eyebrow: 'Cursos disponibles',
    title: 'Elige tu camino',
    titleHighlight: 'vocal',
    viewAll: 'Ver todos',
  },

  banner: {
    titleLine1: '¡Únete a Eres y desbloquea',
    titleLine2: 'el potencial oculto de tu voz!',
    subtitle: 'Únete a cientos de estudiantes que ya entrenan con análisis vocal en tiempo real.',
    cta: 'Comenzar ahora',
  },
}
