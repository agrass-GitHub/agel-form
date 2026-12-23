import { describe, expect, test, vi } from 'vitest'
import { errorCount, mountForm, wait } from './helper'

const hidden = (vm) => [...vm.$el.querySelectorAll('.el-col')].map((el) => el.style.display === 'none')

test('show 支持布尔值和函数', async () => {
  const vm = await mountForm({
    data: { on: false },
    items: { a: { show: false }, b: { show: true }, c: { show: (row) => row.on }, d: { show: undefined }, e: {} },
  })
  expect(hidden(vm)).toEqual([true, false, true, false, false])
  vm.form.items.a.show = true
  vm.form.data.on = true
  await wait()
  expect(hidden(vm)).toEqual([false, false, false, false, false])
})

describe('动态表单', () => {
  const create = (layout) =>
    mountForm({ layout, data: [{ a: '' }, { a: '2' }], items: { a: { label: 'A', required: true } } })

  test.each(['tableditor', 'grid', 'inline', 'descriptions'])('%s 增删行后保留校验结果', async (layout) => {
    const vm = await create(layout)
    vm.form.validate()
    await wait()
    expect(errorCount(vm)).toBe(1)
    vm.form.data.push({})
    await wait()
    expect(errorCount(vm)).toBe(1)
    expect(vm.form.data[2].a).toBe('')
    vm.form.data.splice(1, 1)
    await wait()
    expect(errorCount(vm)).toBe(1)
    expect(await vm.form.validate()).toBe(false)
    vm.form.data[0].a = vm.form.data[1].a = 'ok'
    await wait()
    expect(await vm.form.validate()).toBe(vm.form.data)
  })

  test('替换 data 后清除校验结果并补齐默认值', async () => {
    const vm = await create('tableditor')
    vm.form.validate()
    await wait()
    vm.form.data = [{}]
    await wait()
    expect(errorCount(vm)).toBe(0)
    expect(vm.form.data[0].a).toBe('')
    vm.form.data.splice(0, 1, { _key_: vm.form.data[0]._key_ })
    await wait()
    expect(vm.form.data[0].a).toBe('')
  })
})

describe('required 函数', () => {
  test('随数据切换必填，并清除已有的错误', async () => {
    const vm = await mountForm({
      data: { type: 'n', a: '' },
      items: { type: {}, a: { label: 'A', required: (row) => row.type === 'y' } },
    })
    const star = () => vm.$el.querySelectorAll('.is-required').length
    expect(star()).toBe(0)
    expect(await vm.form.validate()).toBeTruthy()
    vm.form.data.type = 'y'
    await wait()
    expect(star()).toBe(1)
    expect(await vm.form.validate()).toBe(false)
    await wait()
    expect(errorCount(vm)).toBe(1)
    expect(vm.$el.querySelector('.el-form-item__error').textContent).toContain('A必填')

    // 挂载时非必填，切换后失焦校验仍然有效
    vm.form.clearValidate()
    vm.form.getRef('a').$emit('blur')
    vm.form.getRef('a').handleBlur({})
    await wait()
    expect(errorCount(vm)).toBe(1)

    vm.form.data.type = 'n'
    await wait()
    expect(star()).toBe(0)
    expect(errorCount(vm)).toBe(0)
    expect(await vm.form.validate()).toBeTruthy()
  })

  test('表格按行判断，任意一行必填时表头显示星号', async () => {
    const vm = await mountForm({
      layout: 'tableditor',
      data: [{ on: false, a: '' }, { on: false, a: '' }],
      items: { a: { label: 'A', required: (row) => row.on } },
    })
    const star = () => vm.$el.querySelectorAll('.agel-required-label').length
    expect(star()).toBe(0)
    vm.form.data[1].on = true
    await wait()
    expect(star()).toBeGreaterThan(0)
    expect(await vm.form.validate()).toBe(false)
    await wait()
    expect(errorCount(vm)).toBe(1)
  })

  test('描述表单标签星号', async () => {
    const vm = await mountForm({
      layout: 'descriptions',
      data: { on: true },
      items: { a: { label: 'A', required: (row) => row.on }, b: { label: 'B', required: (row) => !row.on } },
    })
    expect(vm.$el.querySelectorAll('.agel-required-label').length).toBe(1)
  })
})

describe('defaultValue', () => {
  test('仅在 data 中不存在该字段时生效', async () => {
    const { form } = await mountForm({
      data: { b: '', c: null },
      items: {
        a: { defaultValue: 1 }, b: { defaultValue: 1 }, c: { defaultValue: 1 },
        d: { defaultValue: false, component: 'el-switch' }, e: { defaultValue: (row) => [row.a], component: 'el-select', multiple: true, options: [1] }, f: {},
      },
    })
    expect(form.data).toEqual({ a: 1, b: '', c: null, d: false, e: [1], f: '' })
    expect(form.getRef('a').$attrs).not.toHaveProperty('defaultValue')
  })

  test('多行数据不共用同一个引用', async () => {
    const { form } = await mountForm({
      layout: 'tableditor', data: [{}, {}],
      items: { a: { component: 'el-select', multiple: true, options: [], defaultValue: ['x'] } },
    })
    expect(form.data[0].a).toEqual(['x'])
    expect(form.data[0].a).not.toBe(form.data[1].a)
  })

  test('重置表单恢复为默认值', async () => {
    const { form } = await mountForm({ data: {}, items: { a: { defaultValue: 'x' } } })
    form.data.a = 'y'
    await wait()
    form.resetFields()
    expect(form.data.a).toBe('x')
  })

  test('日期组件的 defaultValue 仍透传给组件', async () => {
    const date = new Date(2020, 0, 1)
    const { form } = await mountForm({ data: {}, items: { a: { component: 'el-date-picker', defaultValue: date } } })
    expect(form.data.a).toBe('')
    expect(form.getRef('a').defaultValue).toEqual(date)
  })
})

describe('validate', () => {
  test('返回 Promise，同时兼容回调', async () => {
    const { form } = await mountForm({ data: { a: '' }, items: { a: { label: 'A', required: true } } })
    const ok = vi.fn()
    const fail = vi.fn()
    expect(await form.validate(ok, fail)).toBe(false)
    expect(ok).not.toHaveBeenCalled()
    expect(fail.mock.calls[0][0]).toHaveProperty('a')
    form.data.a = '1'
    await wait()
    expect(await form.validate(ok, fail)).toBe(form.data)
    expect(ok).toHaveBeenCalledWith(form.data)
    expect(fail).toHaveBeenCalledTimes(1)
  })

  test('等待异步校验', async () => {
    const validator = (rule, value, callback) => setTimeout(() => callback(value === '1' ? undefined : new Error('x')), 20)
    const { form } = await mountForm({ data: { a: '1' }, items: { a: { rules: [{ validator }] } } })
    expect(await form.validate()).toBe(form.data)
    form.data.a = '2'
    expect(await form.validate()).toBe(false)
  })
})
