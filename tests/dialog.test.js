import { beforeAll, describe, expect, test } from 'vitest'
import { render, wait } from './helper'

// jsdom 没有布局信息，弹窗通过 offsetParent 判断表单是否可见
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get: () => document.body })
})

const asyncRule = (ok) => [{ validator: (rule, value, callback) => setTimeout(() => callback(ok ? undefined : new Error('x')), 20) }]
const syncRule = (ok) => [{ validator: (rule, value, callback) => callback(ok ? undefined : new Error('x')) }]

const create = async (...rules) => {
  const log = []
  const vm = render({
    data: { forms: rules.map((v) => ({ data: { a: '1' }, items: { a: { rules: v } } })) },
    render(h) {
      const on = {}
      ;['confirm', 'validated', 'validatedErr'].forEach((k) => (on[k] = () => log.push(k)))
      return h('agel-form-dialog', { ref: 'dialog', attrs: { visible: true }, on },
        this.forms.map((value) => h('agel-form', { props: { value } })))
    },
  })
  await wait()
  return { log, dialog: vm.$refs.dialog }
}

describe('dialog', () => {
  test.each([
    ['同步通过', [syncRule(true)], 'validated'],
    ['同步失败', [syncRule(false)], 'validatedErr'],
    ['异步通过', [asyncRule(true)], 'validated'],
    ['异步失败', [asyncRule(false)], 'validatedErr'],
    ['多个表单，通过', [syncRule(true), asyncRule(true)], 'validated'],
    ['多个表单，其一失败', [syncRule(false), asyncRule(true)], 'validatedErr'],
  ])('%s', async (name, rules, event) => {
    const { log, dialog } = await create(...rules)
    dialog.confirm()
    await wait(50)
    expect(log.filter((v) => v !== 'confirm')).toEqual([event])
  })

  test('异步校验未完成时重复点击只触发一次，完成后可再次提交', async () => {
    const { log, dialog } = await create(asyncRule(true))
    dialog.confirm()
    dialog.confirm()
    await wait(50)
    expect(log).toEqual(['confirm', 'validated'])
    dialog.confirm()
    await wait(50)
    expect(log.filter((v) => v === 'validated').length).toBe(2)
  })

  test.each(['beforeClose', 'before-close'])('支持 %s', async (name) => {
    let count = 0
    const vm = render({
      render: (h) => h('agel-form-dialog', { ref: 'dialog', attrs: { visible: true, [name]: () => count++ } }),
    })
    vm.$refs.dialog.beforeClose(() => {})
    expect(count).toBe(1)
  })
})
