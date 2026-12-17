<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useData, useRoute } from 'vitepress'

const props = defineProps<{ shortname: string }>()
const { page } = useData()
const route = useRoute()
const el = ref<HTMLElement | null>(null)

declare global {
  interface Window {
    DISQUS?: { reset: (opts: { reload: boolean; config: () => void }) => void }
    disqus_config?: () => void
  }
}

function pageConfig(this: any) {
  this.page.url = window.location.origin + window.location.pathname
  this.page.identifier = route.path
  this.page.title = page.value.title
}

function load() {
  if (page.value.frontmatter.comment === false || page.value.frontmatter.layout === 'home') {
    return
  }
  if (window.DISQUS) {
    window.DISQUS.reset({ reload: true, config: pageConfig })
    return
  }
  window.disqus_config = pageConfig
  const s = document.createElement('script')
  s.src = `https://${props.shortname}.disqus.com/embed.js`
  s.setAttribute('data-timestamp', String(+new Date()))
  s.async = true
  document.body.appendChild(s)
}

onMounted(load)
watch(() => route.path, () => setTimeout(load, 0))
</script>

<template>
  <div v-if="page.frontmatter.comment !== false" class="disqus-wrapper">
    <div id="disqus_thread" ref="el" />
  </div>
</template>

<style scoped>
.disqus-wrapper {
  margin-top: 3rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--vp-c-divider);
}
</style>
