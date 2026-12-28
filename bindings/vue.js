import { h, ref, onMounted, onUnmounted, watch } from 'vue'
import { mountFlow } from './host.js'
export const HemangionFlow = {
  name: 'HemangionFlow',
  props: {
    nodes: Array,
    edges: Array,
    name: String,
    viewport: Object,
    settings: Object,
    vertical: Boolean,
    url: String,
  },
  emits: ['change', 'ready'],
  setup(props, { emit }) {
    const root = ref(null)
    let host
    onMounted(() => {
      host = mountFlow(root.value, {
        ...props,
        onChange: (g) => emit('change', g),
        onReady: (api) => emit('ready', api),
      })
    })
    watch(props, () => host?.update(props))
    onUnmounted(() => host?.destroy())
    return () => h('div', { ref: root, style: { height: '100%' } })
  },
}

// Compatibility for existing imports.
export { HemangionFlow as PlexusFlow }
