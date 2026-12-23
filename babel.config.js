module.exports = {
  presets: [
    // 组件库不注入 polyfill，由使用者的项目决定
    ['@vue/cli-plugin-babel/preset', { useBuiltIns: false }]
  ]
}
