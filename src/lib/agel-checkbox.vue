<template>
  <span v-if="optionsLoading">
    <i class="el-icon-loading" style="width:inherit;height:inherit"></i>
  </span>
  <el-checkbox-group v-else-if="multiple" ref="ref" class="agel-checkbox-group" :value="proxyValue" v-bind="getGroupProps($attrs)" v-on="proxyListeners">
    <component :is="is" v-for="(option,index) of proxyOptions" v-bind="getProps(option)" :key="option.value" :label="option.value">
      <slot name="option" :option="option" :index="index">{{option.label}}</slot>
    </component>
  </el-checkbox-group>
  <component v-else class="agel-checkbox" :is="is" :value="proxyValue" ref="ref" v-bind="getSingleProps($attrs)" v-on="proxyListeners">
    <template v-slot:default>
      <slot name="default" />
    </template>
  </component>
</template>

<script>
import optionsMinxin from "../utils/optionsMinxin";
import { getIncludeAttrs, getExcludeAttrs, getProp } from "../utils/utils";

const propsKeys = [
  "label",
  "true-label",
  "false-label",
  "disabled",
  "border",
  "size",
  "name",
  "checked",
  "indeterminate",
  "style",
  "class",
];

const groupPropsKyes = ["size", "disabled", "min", "max", "text-color", "fill"];

export default {
  name: "agel-checkbox",
  inheritAttrs: false,
  mixins: [optionsMinxin],
  props: {
    value: {
      type: [String, Number, Boolean, Array],
      default: "",
    },
    activeValue: {
      type: [Boolean, String, Number],
      default: true,
    },
    inactiveValue: {
      type: [Boolean, String, Number],
      default: false,
    },
    button: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    is() {
      return this.button ? "el-checkbox-button" : "el-checkbox";
    },
    multiple() {
      return this.options !== undefined;
    },
    proxyValue() {
      if (this.multiple) {
        if (this.isProxyStrValue) {
          return String(this.value)
            .split(",")
            .filter((v) => v.trim() != "");
        }
        return this.value;
      } else {
        return this.value === this.checkedValue;
      }
    },
    // 兼容 el-checkbox 的 true-label / false-label
    checkedValue() {
      const label = getProp(this.$attrs, "trueLabel");
      return label === undefined ? this.activeValue : label;
    },
    uncheckedValue() {
      const label = getProp(this.$attrs, "falseLabel");
      return label === undefined ? this.inactiveValue : label;
    },
    proxyListeners() {
      return {
        ...this.$listeners,
        input: (v) => this.$emit("input", this.formatValue(v)),
        change: (v) => this.$emit("change", this.formatValue(v)),
      };
    },
  },
  created() {
    if (
      !this.multiple &&
      this.value !== this.checkedValue &&
      this.value !== this.uncheckedValue
    ) {
      this.$emit("input", this.uncheckedValue);
    }
  },
  methods: {
    formatValue(value) {
      if (!this.multiple) {
        return value ? this.checkedValue : this.uncheckedValue;
      }
      if (this.isProxyStrValue) {
        return Array.isArray(value) ? value.join() : "";
      }
      return value;
    },
    // 单个勾选框的值由 formatValue 转换，不再传入 true-label / false-label
    getSingleProps(traget) {
      return getExcludeAttrs(
        ["true-label", "false-label"],
        this.getProps(traget)
      );
    },
    getProps(traget) {
      return getIncludeAttrs(propsKeys, traget);
    },
    getGroupProps(traget) {
      return getIncludeAttrs(groupPropsKyes, traget);
    },
  },
  install(vue) {
    vue.component(this.name, this);
  },
};
</script>
