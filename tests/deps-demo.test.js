import { expect, test, vi } from 'vitest'
import { optionValues, render } from './helper'
import Demo from '../docs/.vuepress/components/deps-form.vue'

// 示例中的请求存在延迟，等待条件满足，避免机器繁忙时误报
const until = (fn) => vi.waitFor(fn, { timeout: 5000, interval: 20 })

test('文档示例：三级联动、回显、表格行互不影响', async () => {
  const vm = render(Demo)
  const table = vm.tableForm
  await until(() => expect(optionValues(table, 'dynamicData.1.district')).toEqual(['姑苏区', '吴中区']))

  vm.echo()
  await until(() => expect(optionValues(vm.form, 'district')).toEqual(['玄武区', '鼓楼区']))
  expect({ ...vm.form.data }).toEqual({ province: '江苏', city: '南京', district: '鼓楼区' })

  vm.form.data.province = '浙江'
  table.data[0].province = '江苏'
  await until(() => {
    expect(optionValues(vm.form, 'city')).toEqual(['杭州', '宁波'])
    expect(optionValues(table, 'dynamicData.0.city')).toEqual(['南京', '苏州'])
  })
  expect({ ...vm.form.data }).toEqual({ province: '浙江', city: '', district: '' })
  expect(table.data[0]).toMatchObject({ city: '', district: '' })
  expect(table.data[1]).toMatchObject({ city: '苏州', district: '吴中区' })

  table.data.splice(0, 1)
  await until(() => expect(optionValues(table, 'dynamicData.0.district')).toEqual(['姑苏区', '吴中区']))
  expect(table.data[0]).toMatchObject({ city: '苏州', district: '吴中区' })
}, 20000)
