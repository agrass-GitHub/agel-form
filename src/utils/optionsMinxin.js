const vmodel = {
  get: (v, is) => is ? String(v === undefined || v === null ? '' : v).split(',').filter(v => v.trim() != "") : v,
  set: (v, is) => is ? Array.isArray(v) ? v.join() : "" : v
}

export default {
  inject: {
    agelFormItem: {
      default: null
    },
  },
  props: {
    options: [String, Array, Function, Promise],
    props: {
      type: Object,
      default: () => {
        return { label: "label", value: "value" }
      },
    },
  },
  data() {
    return {
      proxyOptions: [],
      optionsLoading: false,
    }
  },
  watch: {
    options: {
      immediate: true,
      handler: "getOptions"
    },
  },
  computed: {
    isProxyStrValue() {
      return this.multiple && !Array.isArray(this.value)
    },
    proxyValue() {
      return vmodel.get(this.value, this.isProxyStrValue)
    },
    // 转换 input change 的值，不可直接修改 $listeners，否则事件函数更新后不生效
    proxyListeners() {
      const listeners = { ...this.$listeners };
      ['input', 'change'].forEach(k => {
        if (listeners[k]) listeners[k] = (v) => this.emitValue(k, v)
      })
      return listeners
    },
  },
  methods: {
    emitValue(name, value) {
      this.$emit(name, vmodel.set(value, this.isProxyStrValue))
    },
    async getOptions() {
      // 标记本次请求，避免先发后至的旧数据覆盖新数据
      const id = this._optionsId = (this._optionsId || 0) + 1
      let options = this.options
      this.proxyOptions = []
      this.optionsLoading = false
      if (typeof options == "function") {
        options = options(this.agelFormItem ? this.agelFormItem.row : undefined)
      }
      if (options && typeof options.then == "function") {
        this.optionsLoading = true
        try {
          options = await options
        } finally {
          if (id === this._optionsId) this.optionsLoading = false
        }
        if (id !== this._optionsId) return
      }
      options = options || []
      if (typeof options == "string") {
        options = options.split(',').filter(v => v)
      }
      this.proxyOptions = this.transformOptions(options)
    },
    // 转化成标准的 [{label,value}] 结构
    transformOptions(options) {
      // 允许只配置其中一个，未配置的使用默认字段名
      const props = { label: "label", value: "value", ...this.props }
      return options.map((option) => {
        if (option.constructor == Object) {
          const value = option[props.value]
          return {
            ...option,
            label: String(option[props.label]),
            value: this.isProxyStrValue && typeof value === 'number' ? String(value) : value,
            options: this.transformOptions(option.options || [])
          }
        } else if (option.constructor == String || option.constructor == Number) {
          return {
            label: String(option),
            value: this.isProxyStrValue && typeof option === 'number' ? String(option) : option
          }
        }
        return false
      }).filter(v => v !== false)
    },
    getValueOption(v) {
      const options = this.isGroup
        ? this.proxyOptions.reduce((list, group) => list.concat(group.options || []), [])
        : this.proxyOptions;
      const value = vmodel.get(v, this.isProxyStrValue)
      return this.multiple
        ? options.filter((v) => value.includes(v.value))
        : options.find((v) => value == v.value);
    },
  }
}
