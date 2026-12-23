<template>
  <el-form-item v-bind="$attrs" :prop="prop" label="" class="agel-form-item" ref="elFormItem">
    <slot slot="label" name="label">
      <render-component v-if="label" :render="label" />
    </slot>
    <slot>
      <render-component v-if="component.name" :render="component.name" v-bind="component.attrs" v-on="listeners" :is-tag="component.isTag" :ref="prop||'component'" :value="field.v" @input="input">
        <template v-for="(slot,staticName) in slots.staticSlots" v-slot:[staticName]>
          <render-component :key="staticName" :render="slot" />
        </template>
        <template v-for="(slot,scopedName) in slots.scopedSlots" v-slot:[scopedName]="slotProps">
          <render-component :key="scopedName" :render="slot" v-bind="slotProps" />
        </template>
      </render-component>
    </slot>
  </el-form-item>
</template>
 
<script>
import renderComponent from "./render-component";
import { getPropByPath } from "element-ui/src/utils/util";
import { getDepsState } from "../utils/utils";

export default {
  name: "agel-form-item",
  inheritAttrs: false,
  components: {
    renderComponent,
  },
  inject: ["elForm"],
  provide() {
    return {
      agelFormItem: this,
    };
  },
  props: {
    prop: String,
    label: [String, Number, Object, Array, Function],
    vmodel: {
      type: [Boolean, String],
      default: true,
    },
    component: {
      type: Object,
      required: true,
    },
    defaultValue: {},
    // 依赖的字段名（相对于 row），或返回依赖值的函数
    deps: [String, Array, Function],
    // 当前行数据，非动态表单时为 form.data
    row: Object,
  },
  computed: {
    field() {
      return getPropByPath(this.elForm.model, this.prop, true) || {};
    },
    slots() {
      let slots = this.component.slots || {};
      let scopedSlots = {};
      let staticSlots = {};
      if (slots.constructor == Object) {
        for (const name in slots) {
          const slot = slots[name];
          if (slot.constructor == Function && slot.length > 0) {
            scopedSlots[name] = slot;
          } else {
            staticSlots[name] = slot;
          }
        }
      } else {
        staticSlots = { default: slots };
      }
      return { scopedSlots, staticSlots };
    },
    listeners() {
      const on = this.component.on || {};
      if (this.vmodel !== ".number") return on;
      return { ...on, blur: [this.formatNumber].concat(on.blur || []) };
    },
    depKey() {
      return this.deps ? getDepsState(this.deps, this.row).key : null;
    },
    isRequired() {
      const { required, rules } = this.$attrs;
      return !!required || [].concat(rules || []).some((v) => v.required);
    },
  },
  watch: {
    "elForm.model": {
      immediate: true,
      handler(newv, oldv) {
        if (newv !== oldv) {
          this.setFieldDefaultValue();
        }
      },
    },
    row() {
      this.setFieldDefaultValue();
    },
    // 值的清空由布局组件处理（字段可能未渲染），这里只负责刷新 options
    depKey(newv, oldv) {
      if (newv === null || oldv === null) return;
      this.$nextTick(() => {
        const vm = this.$refs[this.prop];
        if (vm && typeof vm.getOptions === "function") vm.getOptions();
        // 避免清空值后立即触发必填提示
        if (this.$refs.elFormItem) this.$refs.elFormItem.clearValidate();
      });
    },
    isRequired(required) {
      if (required) return;
      this.$nextTick(() => {
        if (this.$refs.elFormItem) this.$refs.elFormItem.clearValidate();
      });
    },
  },
  methods: {
    input(value) {
      const vmodel = this.vmodel;
      if (vmodel === false) return;
      if (typeof vmodel == "string" && typeof value === "string") {
        if (vmodel == ".trim") {
          value = value.trim();
        } else if (vmodel == ".number" && !isNaN(parseFloat(value))) {
          const number = parseFloat(value);
          // 正在输入的数字，如 "1." "-0" "1.0"，保留原文，失焦时再转换
          const inputing = /^-?\d*\.?\d*$/.test(value) && String(number) !== value;
          if (!inputing) value = number;
        }
      }
      this.field.o[this.field.k] = value;
    },
    formatNumber() {
      const { o, k, v } = this.field;
      if (typeof v === "string" && !isNaN(parseFloat(v))) o[k] = parseFloat(v);
    },
    setFieldDefaultValue() {
      if (
        this.prop &&
        this.prop.indexOf("_aguid_") === -1 &&
        !this.field.o.hasOwnProperty(this.field.k)
      ) {
        const value = this.defaultValue;
        this.$set(
          this.field.o,
          this.field.k,
          typeof value === "function" ? value() : value
        );
      }
    },
  },
  install(vue) {
    vue.component(this.name, this);
  },
};
</script>

<style>
.agel-form-item {
  margin-bottom: 18px;
}

.agel-form-item.el-form--label-top .el-form-item__label {
  padding: 0px;
}

.el-form--label-top .agel-form-item .el-form-item__label,
.el-form--label-top .agel-form-item .el-form-item__label {
  display: inline-block;
  padding: 0px 12px 0px 0px;
}

/*  对某些组件排版进行优化 */
.agel-form-item.el-form-item--mini .el-slider__runway {
  margin: 12px 0px;
}
</style>
 
