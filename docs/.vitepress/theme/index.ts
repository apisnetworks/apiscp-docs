import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import { h, nextTick, onMounted, watch } from 'vue'
import { useRoute } from 'vitepress'
import mediumZoom from 'medium-zoom'
import Disqus from './components/Disqus.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'doc-after': () => h(Disqus, { shortname: 'apiscp' }),
    }),
  setup() {
    const route = useRoute()
    const initZoom = () => {
      mediumZoom('.vp-doc :not(a) > img:not(.no-zoom)', { background: 'var(--vp-c-bg)' })
    }
    onMounted(initZoom)
    watch(
      () => route.path,
      () => nextTick(initZoom),
    )
  },
} satisfies Theme
