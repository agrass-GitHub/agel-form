import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue2'
import jsx from '@vitejs/plugin-vue2-jsx'

const resolve = (path) => fileURLToPath(new URL(path, import.meta.url))

export default {
  plugins: [vue(), jsx()],
  resolve: {
    alias: [
      // 保证源码、element-ui、测试代码使用同一个 vue 实例
      { find: /^vue$/, replacement: resolve('./node_modules/vue/dist/vue.runtime.common.js') },
      { find: /^element-ui$/, replacement: resolve('./node_modules/element-ui/lib/element-ui.common.js') },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
    server: { deps: { inline: [/element-ui\/src/] } },
  },
}
