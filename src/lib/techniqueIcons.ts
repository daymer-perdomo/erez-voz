import {
  IconWind, IconMicrophone, IconMusic, IconActivity,
  IconMessage, IconVolume, IconHeart, IconHeadphones,
  IconClipboard, IconTarget, IconWaveSine, IconChartLine,
  IconLungs, IconYoga, IconMoodSmile, IconMetronome,
} from '@tabler/icons-vue'

export const TECHNIQUE_ICONS = {
  IconWind, IconMicrophone, IconMusic, IconActivity,
  IconMessage, IconVolume, IconHeart, IconHeadphones,
  IconClipboard, IconTarget, IconWaveSine, IconChartLine,
  IconLungs, IconYoga, IconMoodSmile, IconMetronome,
} as const

export type TechniqueIconName = keyof typeof TECHNIQUE_ICONS

export const TECHNIQUE_ICON_OPTIONS = Object.keys(TECHNIQUE_ICONS).map(name => ({
  value: name,
  label: name.replace(/^Icon/, ''),
}))

export function techniqueIcon(name: string) {
  return TECHNIQUE_ICONS[name as TechniqueIconName] ?? IconTarget
}
