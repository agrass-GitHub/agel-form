import { describe, expect, test } from 'vitest'
import { mountForm, optionValues, wait } from './helper'

const mountSelect = (options, extra) =>
  mountForm({ data: { a: 'x', b: '' }, items: { a: {}, b: { component: 'el-select', options, ...extra } } })

describe('options', () => {
  test.each([
    ['字符串', 'p,q'],
    ['数组', ['p', 'q']],
    ['Promise', Promise.resolve(['p', 'q'])],
    ['同步函数', () => ['p', 'q']],
    ['异步函数', async () => 'p,q'],
  ])('支持%s', async (name, options) => {
    const { form } = await mountSelect(options)
    expect(optionValues(form, 'b')).toEqual(['p', 'q'])
  })

  test('先发后至的旧数据不会覆盖新数据', async () => {
    const { form } = await mountSelect(async ({ a }) => {
      await wait(a === 'y' ? 120 : 20)
      return [a]
    }, { deps: 'a' })
    form.data.a = 'y'
    await wait(5)
    form.data.a = 'z'
    await wait(60)
    expect(optionValues(form, 'b')).toEqual(['z'])
    expect(form.getRef('b').optionsLoading).toBe(false)
    await wait(120)
    expect(optionValues(form, 'b')).toEqual(['z'])
  })

  test('请求失败后结束加载状态', async () => {
    const { form } = await mountSelect(async ({ a }) => {
      if (a === 'y') throw new Error('boom')
      return [a]
    })
    form.data.a = 'y'
    await expect(form.getRef('b').getOptions()).rejects.toThrow('boom')
    expect(form.getRef('b').optionsLoading).toBe(false)
  })
})
