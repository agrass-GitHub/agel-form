import { describe, expect, test, vi } from 'vitest'
import { mountForm, render, Vue, wait } from './helper'
import { agelDynamicTags, agelMapInput, agelSearchPanel, tableditorMenuColumn } from '../src/index'

;[agelDynamicTags, agelMapInput, agelSearchPanel, tableditorMenuColumn].forEach((v) => Vue.component(v.name, v))

describe('.number', () => {
  const type = async (vm, text) => {
    const input = vm.$el.querySelector('input')
    input.value = text
    input.dispatchEvent(new Event('input'))
    await wait(5)
    return input.value
  }

  test('可以输入小数和负数，失焦后转换为数字', async () => {
    const blur = vi.fn()
    const vm = await mountForm({ data: { a: '' }, items: { a: { vmodel: '.number', on: { blur } } } })
    for (const text of ['-', '-0', '-0.', '-0.5', '1', '1.', '1.0', '1.05']) {
      expect(await type(vm, text)).toBe(text)
    }
    expect(vm.form.data.a).toBe(1.05)
    expect(await type(vm, '12abc')).toBe('12')
    await type(vm, '2.')
    vm.$el.querySelector('input').dispatchEvent(new Event('blur'))
    await wait(5)
    expect(vm.form.data.a).toBe(2)
    expect(blur).toHaveBeenCalledTimes(1)
    await type(vm, '')
    vm.$el.querySelector('input').dispatchEvent(new Event('blur'))
    expect(vm.form.data.a).toBe('')
  })
})

test.each([0, 1, 2])('responsive 动态表单有 %i 行时，可以正常计算宽度', async (count) => {
  const { form } = await mountForm({ responsive: true, data: Array.from({ length: count }, () => ({ a: 1 })), items: { a: {} } })
  const layout = form.getRef('agLayout')
  const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  layout.resize()
  spy.mockRestore()
  expect(layout.resizeLayoutProps).toEqual({ span: 8 })
})

describe('tableditor-menu-column', () => {
  const create = async (delConfirm, confirm) => {
    const data = [{ a: 1 }, { a: 2 }]
    const vm = render({
      data: { form: { layout: 'tableditor', data, items: { a: {} } } },
      render(h) {
        return h('agel-form', {
          props: { value: this.form },
          scopedSlots: { append: () => h('tableditor-menu-column', { props: { data: this.form.data, delConfirm } }) },
        })
      },
    })
    await wait()
    const find = (v) => (v.$options.name === 'tableditor-menu-column' ? v : v.$children.map(find).find(Boolean))
    const column = find(vm)
    column.$msgbox = { confirm }
    column.delRow({ $index: 0, row: vm.form.data[0] })
    await wait()
    return vm.form.data.length
  }

  test('自定义确认文案', async () => {
    const confirm = vi.fn(() => Promise.resolve())
    expect(await create('真的删除吗', confirm)).toBe(1)
    expect(confirm.mock.calls[0][0]).toBe('真的删除吗')
    expect(await create(true, confirm)).toBe(1)
    expect(confirm.mock.calls[1][0]).toBe('确定删除数据？')
  })

  test('取消时不删除，也不会抛出未处理的异常', async () => {
    expect(await create(true, () => Promise.reject('cancel'))).toBe(2)
  })
})

describe('dynamic-tags', () => {
  test.each([
    ['字段 disabled', { disabled: true }, {}, 0],
    ['表单 disabled', {}, { disabled: true }, 0],
    ['closable 为 false', { closable: false }, {}, 0],
    ['默认', {}, {}, 1],
  ])('%s', async (name, item, form, count) => {
    const vm = await mountForm({ ...form, data: { a: ['t'] }, items: { a: { component: 'agel-dynamic-tags', ...item } } })
    expect(vm.$el.querySelectorAll('.el-tag__close').length).toBe(count)
  })
})

describe('search-panel', () => {
  const create = async (items, props) => {
    const vm = render({
      data: { collapse: true, items, form: { on: false } },
      render(h) {
        return h('agel-search-panel', {
          ref: 'panel',
          props: { collapseButton: true, collapse: this.collapse, data: this.form, items: this.items, ...props },
          on: { 'update:collapse': (v) => (this.collapse = v) },
        })
      },
    })
    await wait()
    const visible = () => [...vm.$el.querySelectorAll('.agel-form-item')].map((el) => el.style.display !== 'none')
    return { vm, visible, panel: vm.$refs.panel }
  }

  test('响应 collapse 的变化', async () => {
    const { vm, visible, panel } = await create({ a: {}, b: {}, c: {}, d: {} })
    expect(visible()).toEqual([true, true, true, false])
    vm.collapse = false
    await wait()
    expect(visible()).toEqual([true, true, true, true])
    panel.emitCollapse()
    await wait()
    expect(vm.collapse).toBe(true)
    expect(visible()).toEqual([true, true, true, false])
  })

  test('保留字段自身的 show，不修改传入的 items', async () => {
    const show = (row) => row.on
    const { vm, visible } = await create({ a: { show }, b: { show: false }, c: {}, d: {} })
    expect(vm.items.a.show).toBe(show)
    expect(visible()).toEqual([false, false, true, false])
    vm.form.on = true
    vm.items.b.show = true
    vm.collapse = false
    await wait()
    expect(visible()).toEqual([true, true, true, true])
  })

  test('替换 items 后折叠仍然有效', async () => {
    const { vm, visible } = await create([{ prop: 'a' }])
    vm.items = ['a', 'b', 'c', 'd'].map((prop) => ({ prop }))
    await wait()
    expect(visible()).toEqual([true, true, true, false])
  })
})

describe('map-input', () => {
  // 模拟高德地图，仅实现用到的方法
  const createAMap = () => {
    const destroy = vi.fn()
    class Base { constructor() { this.inner = { deep: {} } } on() {} clear() {} add() {} remove() {} setZoomAndCenter() {} }
    class AMapMap extends Base { destroy() { destroy() } }
    class LngLat { constructor(lng, lat) { Object.assign(this, { lng, lat }) } }
    return { destroy, AMap: { Map: AMapMap, Geocoder: Base, Autocomplete: Base, PlaceSearch: Base, Marker: Base, LngLat } }
  }

  test('地图实例不会被 Vue 监听，可正常打开、选点、销毁', async () => {
    const { AMap, destroy } = createAMap()
    const { form } = await mountForm({
      data: { a: ['旧地址', 1, 2] },
      items: { a: { component: 'agel-map-input', destroyDialogOnClose: true, AMap: (resolve) => resolve(AMap) } },
    })
    const ref = form.getRef('a')
    for (let i = 1; i <= 2; i++) {
      ref.loadDialog()
      await wait()
      ref.loadMapInstance()
      expect(ref.mapLoaded).toBe(true)
      expect(ref.map.map).toBeInstanceOf(AMap.Map)
      expect(ref.map.map.__ob__).toBeUndefined()
      expect(ref.map.map.inner.__ob__).toBeUndefined()
      ref.address = '新地址' + i
      ref.confrim()
      expect(form.data.a).toEqual(['新地址' + i, 1, 2])
      ref.dialogClosed()
      expect(destroy).toHaveBeenCalledTimes(i)
      await wait()
    }
  })

  test('地图未加载完成时关闭弹窗不报错', async () => {
    const { form } = await mountForm({ data: {}, items: { a: { component: 'agel-map-input', destroyDialogOnClose: true, AMap: () => {} } } })
    form.getRef('a').loadDialog()
    await wait()
    form.getRef('a').dialogClosed()
    expect(form.getRef('a').dialog).toBe(false)
  })
})
