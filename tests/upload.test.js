import { describe, expect, test } from 'vitest'
import { mountForm, wait } from './helper'

const file = (name, size = 1) => new File(['x'.repeat(size)], name)

// request: 文件名 => 耗时，小于 0 表示失败
const create = async (value, item = {}, request = {}) => {
  const vm = await mountForm({
    data: { a: value },
    items: {
      a: {
        component: 'el-upload',
        action: '#',
        multiple: true,
        message: false,
        onSuccess: (res) => res,
        httpRequest: ({ file, onProgress }) => {
          const ms = request[file.name] || 0
          let progress, done
          const promise = new Promise((resolve, reject) => {
            progress = setInterval(() => onProgress({ percent: 50 }), 5)
            done = setTimeout(() => {
              clearInterval(progress)
              ms < 0 ? reject(new Error('fail')) : resolve({ name: file.name, url: '/' + file.name })
            }, Math.abs(ms))
          })
          promise.abort = () => { clearInterval(progress); clearTimeout(done) }
          return promise
        },
        ...item,
      },
    },
  })
  const ref = vm.form.getRef('a')
  const elUpload = ref.$refs.ref
  return {
    vm, ref, elUpload, form: vm.form,
    upload: (...files) => elUpload.$refs['upload-inner'].uploadFiles(files),
    names: () => vm.form.data.a.map((v) => v.name),
    list: () => elUpload.uploadFiles.map((v) => v.name),
  }
}

describe('upload', () => {
  test('同时上传多个文件不丢失', async () => {
    const { upload, names, list } = await create([{ name: '0', url: '/0' }], {}, { 1: 60, 2: 20, 3: 40 })
    upload(file('1'), file('2'), file('3'))
    await wait(30)
    expect(names()).toEqual(['0', '2'])
    expect(list().sort()).toEqual(['0', '1', '2', '3'])
    await wait(60)
    expect(names()).toEqual(['0', '2', '3', '1'])
    expect(list().sort()).toEqual(['0', '1', '2', '3'])
  })

  test('同一时刻完成的多个文件不丢失', async () => {
    const { upload, names } = await create([], { httpRequest: ({ file }) => Promise.resolve({ name: file.name, url: '/' + file.name }) })
    upload(file('1'), file('2'), file('3'))
    await wait()
    expect(names()).toEqual(['1', '2', '3'])
  })

  test('部分失败时其余文件正常回填', async () => {
    const { upload, names, list } = await create([], {}, { 1: 20, 2: -30, 3: 50 })
    upload(file('1'), file('2'), file('3'))
    await wait(80)
    expect(names()).toEqual(['1', '3'])
    expect(list()).toEqual(['1', '3'])
  })

  test('上传过程中删除已有文件和正在上传的文件', async () => {
    const { upload, names, list, elUpload } = await create([{ name: '0', url: '/0', id: 9 }, { name: 'k', url: '/k', id: 8 }], {}, { 1: 40, 2: 40 })
    upload(file('1'), file('2'))
    await wait(10)
    elUpload.handleRemove(elUpload.uploadFiles.find((v) => v.name === '0'))
    await wait(5)
    expect(names()).toEqual(['k'])
    expect(list().sort()).toEqual(['1', '2', 'k'])
    elUpload.handleRemove(elUpload.uploadFiles.find((v) => v.name === '1'))
    await wait(60)
    expect(names()).toEqual(['k', '2'])
  })

  test('字符串类型，超出大小的文件不影响已有的值', async () => {
    const { upload, form } = await create('/old', { limitSize: 1 })
    upload(file('big', 2000))
    await wait()
    expect(form.data.a).toBe('/old')
    upload(file('new'))
    await wait()
    expect(form.data.a).toBe('/new')
  })

  test('onSuccess 没有返回值时不更新', async () => {
    const { upload, form, list } = await create([], { onSuccess: () => null })
    upload(file('1'))
    await wait()
    expect(form.data.a).toEqual([])
    expect(list()).toEqual(['1'])
  })

  test('手动上传普通文件列表', async () => {
    const { upload, names, ref, vm, form } = await create([], { autoUpload: false })
    upload(file('1'), file('2'))
    await wait()
    expect(names()).toEqual(['1', '2'])
    expect(vm.$el.querySelectorAll('.el-upload-list__item').length).toBe(2)
    ref.submit()
    await wait()
    expect(form.data.a).toMatchObject([{ name: '1', url: '/1' }, { name: '2', url: '/2' }])
    upload(file('3'))
    await wait()
    expect(names()).toEqual(['1', '2', '3'])
    ref.clearFiles()
    await wait()
    expect(form.data.a).toEqual([])
  })

  test('手动上传，耗时不同和没有返回值的情况', async () => {
    const { upload, ref, form } = await create([], { autoUpload: false, onSuccess: (res) => (res.name === '2' ? undefined : res) }, { 1: 40, 2: 10, 3: 20 })
    upload(file('1'), file('2'), file('3'))
    await wait()
    ref.submit()
    await wait(80)
    expect(form.data.a).toMatchObject([{ url: '/1' }, { name: '2', status: 'success' }, { url: '/3' }])
  })

  test.each(['text', 'picture-card'])('手动上传，字符串类型 %s', async (listType) => {
    URL.createObjectURL = () => 'blob:local'
    URL.revokeObjectURL = () => {}
    const { upload, ref, form } = await create('', { autoUpload: false, listType, onSuccess: (res) => res.url })
    upload(file('1'))
    await wait()
    ref.submit()
    await wait()
    expect(form.data.a).toBe('/1')
  })

  test.each([
    ['/a.PNG', '', 'img'],
    ['/a.png?token=1.2', '', 'img'],
    ['/a.pptx', '', 'iframe'],
    ['/a.docx#x', '', 'iframe'],
    ['/a.mp4', '', 'video'],
    ['/a.mp3', '', 'audio'],
    ['/download?id=1', 'a.jpg', 'img'],
    ['/a.zip', 'a.jpg', 'p'],
  ])('预览 %s %s', async (url, name, tag) => {
    const { ref } = await create([])
    let message
    ref.$msgbox = (options) => { message = options.message; return Promise.reject('cancel') }
    ref.onPreview({ url, name })
    await wait(5)
    expect(message.tag).toBe(tag)
  })
})
