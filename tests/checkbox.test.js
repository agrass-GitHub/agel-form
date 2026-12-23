import { describe, expect, test, vi } from 'vitest'
import { mountForm, wait } from './helper'

const create = async (item, value) => {
  const change = vi.fn()
  const vm = await mountForm({
    data: value === undefined ? {} : { a: value },
    items: { a: { component: 'el-checkbox', on: { change }, ...item } },
  })
  const click = async (index = 0) => { vm.$el.querySelectorAll('input')[index].click(); await wait() }
  const checked = () => vm.$el.querySelectorAll('.el-checkbox.is-checked').length
  return { form: vm.form, change, click, checked }
}

describe('checkbox', () => {
  test.each([
    ['默认布尔值', {}, true, false],
    ['activeValue', { activeValue: '1', inactiveValue: '0' }, '1', '0'],
    ['active-value', { 'active-value': 1, 'inactive-value': 0 }, 1, 0],
    ['trueLabel', { trueLabel: 'Y', falseLabel: 'N' }, 'Y', 'N'],
  ])('单个勾选框：%s', async (name, item, on, off) => {
    const { form, change, click, checked } = await create(item)
    expect(form.data.a).toBe(off)
    for (const [value, count] of [[on, 1], [off, 0], [on, 1]]) {
      await click()
      expect(form.data.a).toBe(value)
      expect(checked()).toBe(count)
      expect(change).toHaveBeenLastCalledWith(value)
    }
    form.data.a = off
    await wait()
    expect(checked()).toBe(0)
  })

  test.each([['字符串', '', 'x', 'x,y'], ['数组', [], ['x'], ['x', 'y']]])('多个勾选框：%s', async (name, init, one, two) => {
    const { form, change, click } = await create({ options: ['x', 'y'] }, init)
    await click(0)
    expect(form.data.a).toEqual(one)
    await click(1)
    expect(form.data.a).toEqual(two)
    expect(change).toHaveBeenLastCalledWith(two)
  })
})
