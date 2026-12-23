import { afterEach, expect } from 'vitest'
import Vue from 'vue'
import Element from 'element-ui'
import { agelForm, agelFormDialog } from '../src/index'

Vue.config.productionTip = false
Vue.config.devtools = false

// 收集 Vue 的报错和警告，任何用例都不允许出现
const errors = []
Vue.config.errorHandler = (err) => {
  // jsdom 没有布局信息，label-width 为 auto 时 element-ui 无法计算宽度
  if (!err.message.includes('[ElementForm]unpected width')) errors.push(err.message)
}
Vue.config.warnHandler = (msg) => errors.push(msg)

Vue.use(Element)
Vue.use(agelForm)
Vue.component(agelFormDialog.name, agelFormDialog)

let vms = []
afterEach(() => {
  vms.forEach((vm) => { vm.$destroy(); vm.$el.remove() })
  vms = []
  expect(errors.splice(0)).toEqual([])
})

export { Vue }

export const wait = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms))

export const render = (component) => {
  const vm = new Vue(component).$mount(document.body.appendChild(document.createElement('div')))
  vms.push(vm)
  return vm
}

// 渲染一个表单，等待初始化完成
export const mountForm = async (form) => {
  const vm = render({
    data: { form },
    render(h) {
      return h('agel-form', { props: { value: this.form } })
    },
  })
  await wait()
  return vm
}

export const optionValues = (form, prop) => form.getRef(prop).proxyOptions.map((v) => v.value)
export const errorCount = (vm) => vm.$el.querySelectorAll('.is-error').length
