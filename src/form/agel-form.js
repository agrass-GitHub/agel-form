import { getIncludeAttrs, extend, findRef } from "../utils/utils"

import {
  formPropKeys,
  gridPropKeys,
  tablePropKeys,
  descriptionsPropkeys,
} from "../utils/const"

const layoutPropMap = {
  inline: [],
  grid: gridPropKeys,
  descriptions: descriptionsPropkeys,
  tableditor: tablePropKeys,
}

export default {
  name: "agel-form",
  inheritAttrs: false,
  props: {
    value: {
      required: true,
      type: Object,
      default: () => new Object(),
    },
    attach: {
      type: Object,
      default: () => new Object(),
    },
    itemExtendKeys: {
      type: Array,
      default: () => new Array(),
    },
  },
  data() {
    return {
      // 动态表单的 model，保持引用稳定，避免重新渲染时误清空校验结果
      dynamicModel: null,
    }
  },
  watch: {
    value: {
      immediate: true,
      handler: function (newv, oldv) {
        if (newv === oldv) return
        extend(this.value, {
          layout: "grid",
          items: [],
          data: {},
          getRef: this.getRef,
          getItem: this.getItem,
          validate: this.validate,
          resetFields: this.resetFields,
          clearValidate: this.clearValidate,
        }, this.$set)
      },
    },
    "value.data": {
      immediate: true,
      handler(newv, oldv) {
        if (newv === oldv) return
        this.dynamicModel = Array.isArray(newv) ? { dynamicData: newv } : null
      },
    },
    attach: {
      deep: true,
      immediate: true,
      handler: function () {
        extend(this.value, this.attach, this.$set, true)
      },
    },
  },
  methods: {
    getRef(prop = "elForm") {
      return findRef(this, prop)
    },
    getItem(prop, deep) {
      return this.$refs.agLayout.getItem(prop, deep)
    },
    validate(callback, erroCallback) {
      let resolve = null
      const promise = new Promise((r) => (resolve = r))
      this.$refs.elForm.validate((is, errInfo) => {
        resolve(is ? this.value.data : false)
        if (is) {
          callback && callback(this.value.data)
        } else {
          erroCallback && erroCallback(errInfo)
        }
      })
      // 验证通过返回 form.data，不通过返回 false，不会 reject
      return promise
    },
    resetFields() {
      this.$refs.elForm.resetFields()
    },
    clearValidate(props) {
      this.$refs.elForm.clearValidate(props)
    },
  },
  provide() {
    return {
      wrapForm: this,
    }
  },
  render(h) {
    const option = this.value
    const { on, layout, items, data } = option
    const config = (this.$agelFormConfig || {})['form'] || {}
    const FormWithLayoutOption = Object.assign({}, config, option)
    const layoutName = "agel-form-" + layout
    const layoutProps = {
      items: items,
      value: data,
      itemExtendKeys: this.itemExtendKeys,
      ...getIncludeAttrs(layoutPropMap[layout], FormWithLayoutOption),
    }
    const formProps = getIncludeAttrs(formPropKeys, FormWithLayoutOption)
    formProps.model = option.data;
    formProps["label-width"] = formProps["label-width"] || "auto"

    if (Array.isArray(option.data)) {
      formProps.model = this.dynamicModel
      layoutProps.modelProp = "dynamicData"
    }

    return h("el-form", { class: "agel-form", attrs: formProps, on: on, ref: "elForm" }, [
      h(layoutName, {
        attrs: layoutProps,
        scopedSlots: this.$scopedSlots,
        on: on,
        ref: "agLayout",
      })
    ])
  },
}


