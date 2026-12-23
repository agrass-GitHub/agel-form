import { describe, expect, test, vi } from 'vitest'
import { errorCount, mountForm, optionValues, wait } from './helper'

const select = { component: 'el-select' }
const create = async (data, b = {}, a = {}) => {
  const options = vi.fn(async (row) => [row.a + '1', row.a + '2'])
  const vm = await mountForm({
    data,
    items: {
      a: { label: 'A', ...select, options: ['x', 'y'], ...a },
      b: { label: 'B', ...select, required: true, deps: ['a'], options, ...b },
    },
  })
  return { vm, form: vm.form, options }
}

describe('deps', () => {
  test('依赖变化时清空自身、刷新 options，且不提示必填', async () => {
    const { vm, form, options } = await create({ a: 'x', b: 'x1' })
    expect(options).toHaveBeenCalledTimes(1)
    form.data.a = 'y'
    await wait()
    expect(form.data.b).toBe('')
    expect(options).toHaveBeenCalledTimes(2)
    expect(optionValues(form, 'b')).toEqual(['y1', 'y2'])
    expect(errorCount(vm)).toBe(0)
    form.data.b = 'y1'
    await wait()
    expect(form.data.b).toBe('y1')
    expect(options).toHaveBeenCalledTimes(2)
  })

  test('回显数据时保留自身的值', async () => {
    const { form } = await create({ a: 'x', b: 'x1' })
    form.data = { a: 'y', b: 'y2' }
    await wait()
    expect(form.data.b).toBe('y2')
    expect(optionValues(form, 'b')).toEqual(['y1', 'y2'])
    Object.assign(form.data, { a: 'x', b: 'x2' })
    await wait()
    expect(form.data.b).toBe('x2')
    expect(optionValues(form, 'b')).toEqual(['x1', 'x2'])
  })

  test('空数据初始化只请求一次', async () => {
    const { options } = await create({})
    expect(options).toHaveBeenCalledTimes(1)
  })

  test('多选数组清空后仍为数组', async () => {
    const { form } = await create({ a: 'x', b: ['x1'] }, { multiple: true })
    form.data.a = 'y'
    await wait()
    expect(form.data.b).toEqual([])
  })

  test.each([
    ['display 函数', (form, v) => (form.data.on = v), { display: (row) => row.on }],
    ['display 布尔值', (form, v) => (form.items.b.display = v), { display: true }],
  ])('字段被 %s 隐藏时也会清空', async (name, toggle, item) => {
    const { form } = await create({ on: true, a: 'x', b: 'x1' }, item)
    toggle(form, false)
    await wait()
    expect(form.getRef('b')).toBeFalsy()
    form.data.a = 'y'
    await wait()
    expect(form.data.b).toBe('')
    toggle(form, true)
    await wait()
    expect(optionValues(form, 'b')).toEqual(['y1', 'y2'])
  })

  test('父级由默认值初始化时，不清空已有的值', async () => {
    const { form } = await create({ b: 'x1' }, {}, { defaultValue: 'x' })
    expect(form.data).toEqual({ a: 'x', b: 'x1' })
    expect(optionValues(form, 'b')).toEqual(['x1', 'x2'])
    form.data = { b: 'x2' }
    await wait()
    expect(form.data).toEqual({ a: 'x', b: 'x2' })
  })

  test('设置了 defaultValue 时恢复为默认值', async () => {
    const { form } = await create({ a: 'x', b: 'x1' }, { defaultValue: (row) => row.a + '2' })
    form.data.a = 'y'
    await wait()
    expect(form.data.b).toBe('y2')
  })

  test('deps 为函数时，表格行可依赖表格外的数据', async () => {
    const outer = await mountForm({ data: { dept: '1' }, items: { dept: {} } })
    const options = vi.fn(async () => [outer.form.data.dept + '-a'])
    const { form } = await mountForm({
      layout: 'tableditor',
      data: [{ car: '1-a' }, { car: '1-a' }],
      items: { car: { ...select, deps: () => outer.form.data.dept, options } },
    })
    expect(options).toHaveBeenCalledTimes(2)
    outer.form.data.dept = '2'
    await wait()
    expect(form.data.map((v) => v.car)).toEqual(['', ''])
    expect(options).toHaveBeenCalledTimes(4)
    expect(optionValues(form, 'dynamicData.1.car')).toEqual(['2-a'])
  })

  test('deps 数组可混用字段名和函数', async () => {
    const { form } = await create({ a: 'x', b: 'x1', c: 1 }, { deps: ['a', (row) => row.c] })
    form.data.c = 2
    await wait()
    expect(form.data.b).toBe('')
  })

  test('deps 不会透传给组件', async () => {
    const { form } = await create({ a: 'x', b: '' })
    expect(form.getRef('b').$attrs).not.toHaveProperty('deps')
  })

  test('树选择器联动', async () => {
    const tree = { component: 'el-tree-select', nodeKey: 'id', props: { label: 'n' } }
    const { form } = await mountForm({
      data: { a: 1, b: 11 },
      items: {
        a: { ...tree, options: [{ id: 1, n: 'one' }, { id: 2, n: 'two' }] },
        b: { ...tree, deps: 'a', options: async (row) => [{ id: row.a * 10 + 1, n: 'c' + row.a }] },
      },
    })
    expect(form.data.b).toBe(11)
    form.getRef('a').input(2)
    await wait()
    expect(form.data.b).toBe('')
    expect(form.getRef('b').proxyOptions[0].id).toBe(21)
  })
})
