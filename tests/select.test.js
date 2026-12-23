import { describe, expect, test, vi } from 'vitest'
import { mountForm, optionValues, wait } from './helper'

const mountItem = (item, value) => mountForm({ data: { a: value }, items: { a: item } })

describe('select', () => {
  test.each([
    ['单个分组', [{ label: 'g', options: [{ label: 'x', value: 1 }] }]],
    ['多个分组', [{ label: 'g', options: [{ label: 'x', value: 1 }] }, { label: 'h', options: [{ label: 'y', value: 2 }] }]],
    ['无分组', [{ label: 'x', value: 1 }]],
  ])('getValueOption %s', async (name, options) => {
    const { form } = await mountItem({ component: 'el-select', options }, 1)
    expect(form.getRef('a').getValueOption(1)).toMatchObject({ label: 'x', value: 1 })
  })

  test('props 只配置 label 时，value 使用默认字段名', async () => {
    const { form } = await mountItem({ component: 'el-select', props: { label: 'n' }, options: [{ n: 'x', value: 1 }] }, 1)
    expect(optionValues(form, 'a')).toEqual([1])
  })

  test('多选字符串，值为 null 时不会出现多余选项', async () => {
    const vm = await mountItem({ component: 'el-select', multiple: true, options: ['x', 'y'] }, null)
    expect(vm.$el.querySelectorAll('.el-tag').length).toBe(0)
    const elSelect = vm.form.getRef('a').$refs.ref
    for (const [value, result] of [[['x'], 'x'], [['x', 'y'], 'x,y']]) {
      elSelect.$emit('input', value)
      await wait()
      expect(vm.form.data.a).toBe(result)
    }
  })

  test.each(['el-select', 'el-radio', 'el-checkbox'])('%s 替换事件函数后，执行新的函数', async (component) => {
    const [before, after] = [vi.fn(), vi.fn()]
    const { form } = await mountItem({ component, options: ['x'], on: { change: before } }, '')
    form.items.a.on = { change: after }
    await wait()
    form.getRef('a').$refs.ref.$emit('change', component === 'el-checkbox' ? ['x'] : 'x')
    expect(before).not.toHaveBeenCalled()
    expect(after.mock.calls).toEqual([['x']])
  })
})

describe('radio', () => {
  test('options 为空时不渲染多余的单选框', async () => {
    const vm = await mountItem({ component: 'el-radio', options: [] }, '')
    expect(vm.$el.querySelectorAll('.el-radio').length).toBe(0)
    vm.form.items.a.options = ['x', 'y']
    await wait()
    vm.$el.querySelectorAll('input')[1].click()
    await wait()
    expect(vm.form.data.a).toBe('y')
  })

  test('没有 options 时为单个单选框', async () => {
    const vm = await mountItem({ component: 'el-radio', $component: { label: 'x' } }, '')
    vm.$el.querySelector('input').click()
    await wait()
    expect(vm.form.data.a).toBe('x')
  })
})

describe('tree-select', () => {
  const create = async (item, value) => {
    const change = vi.fn()
    const vm = await mountItem({
      component: 'el-tree-select', nodeKey: 'id', props: { label: 'n' },
      options: [{ id: 1, n: 'one' }, { id: 2, n: 'two' }], on: { change }, ...item,
    }, value)
    return { vm, form: vm.form, ref: vm.form.getRef('a'), change, text: () => vm.$el.querySelector('input').value }
  }

  test('值不在树中时，不显示上一个名称', async () => {
    const { form, change, text } = await create({}, 1)
    expect(text()).toBe('one')
    form.data.a = 99
    await wait()
    expect(text()).toBe('')
    expect(form.data.a).toBe(99)
    form.data.a = 2
    await wait()
    expect(text()).toBe('two')
    form.data.a = ''
    await wait()
    expect(text()).toBe('')
    expect(change).not.toHaveBeenCalled()
  })

  test.each([['数组', [], [1]], ['字符串', '', '1']])('多选%s，初始化和外部赋值不触发 change', async (name, empty, one) => {
    const { form, ref, change } = await create({ multiple: true }, empty)
    form.data.a = one
    await wait()
    expect(ref.checkedNodes.map((v) => v.n)).toEqual(['one'])
    form.data.a = empty
    await wait()
    expect(ref.checkedNodes).toEqual([])
    expect(change).not.toHaveBeenCalled()
  })

  test.each([['单选', {}, 1, ''], ['多选', { multiple: true }, [1], []]])('%s 点击清空时触发 change', async (name, item, value, empty) => {
    const { form, ref, change } = await create(item, value)
    ref.handleClear()
    await wait()
    expect(form.data.a).toEqual(empty)
    expect(change.mock.calls).toEqual([[empty]])
  })
})
