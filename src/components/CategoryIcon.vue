<template>
  <component :is="iconComponent" :size="size" :stroke-width="strokeWidth" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  Apple,
  Bath,
  Beef,
  Coffee,
  Croissant,
  CupSoda,
  Milk,
  Package,
  PawPrint,
  Pill,
  Sparkles
} from 'lucide-vue-next'

const props = withDefaults(defineProps<{
  name?: string | null
  size?: number
  strokeWidth?: number
}>(), {
  name: 'package',
  size: 20,
  strokeWidth: 2
})

const map: Record<string, any> = {
  coffee: Coffee,
  apple: Apple,
  beef: Beef,
  milk: Milk,
  'cup-soda': CupSoda,
  croissant: Croissant,
  sparkles: Sparkles,
  bath: Bath,
  pill: Pill,
  'paw-print': PawPrint,
  package: Package
}

const iconComponent = computed(() => map[props.name || 'package'] || Package)
</script>
