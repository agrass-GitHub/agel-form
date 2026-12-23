<template>
  <el-select :class="selectClass" v-loading="optionsLoading" :popper-class="treePopperClass" ref="select" :value="selectValue" :multiple="multiple" :disabled="disabled" :collapseTags="collapseTags" :clearable="clearable" :loading="optionsLoading" :placeholder="placeholder" :loading-text="loadingText" @click.native="initScroll" @clear="handleClear" @remove-tag="removeTag" v-on="selectListeners">
    <template v-slot:prefix>
      <slot name="prefix"></slot>
    </template>
    <div class="filter-item" v-if="filter">
      <el-input v-model="filterText" placeholder="输入关键字进行过滤" size="mini"></el-input>
    </div>
    <el-option value="" disabled>
      <!-- :data="lazy?undefined:treeData" -->
      <el-tree ref="ref" class="tree-option" :data="treeData" :lazy="lazy" :load="loadNode" :props="props" :show-checkbox="multiple" :highlight-current="!multiple" :node-key="valueKey" :expand-on-click-node="false" :filter-node-method="handleFilterNode" v-bind="$attrs" v-on="$listeners" @current-change="handleCurrentChange" @check="handleCheck">
        <slot name="option" slot-scope="scope" v-bind="scope">
          <span class="el-tree-node__label" :style="scope.data.style" :class="scope.data.class">{{scope.node.label}}</span>
        </slot>
      </el-tree>
    </el-option>
  </el-select>
</template>
 
<script>
import optionsMinxin from "../utils/optionsMinxin";
import { getProp } from "../utils/utils";
import { isEmpty } from "element-ui/src/utils/util";

export default {
  name: "agel-tree-select",
  inheritAttrs: false,
  mixins: [optionsMinxin],
  props: {
    value: {
      type: [String, Number, Array],
      default: "",
    },
    // select props
    multiple: Boolean,
    placeholder: String,
    disabled: Boolean,
    clearable: Boolean,
    closableTags: Boolean,
    collapseTags: Boolean,
    popperClass: String,
    loadingText: {
      type: String,
      default: "加载中...",
    },
    // tree props
    nodeKey: String,
    filter: Boolean,
    leafOnly: Boolean,
    includeHalfChecked: Boolean,
    lazy: Boolean,
    load: Function,
    props: Object, // 使用 el-tree 的 props 解析， 覆盖 optionsMinxin 默认函数
  },
  data() {
    return {
      proxyInputing: false,
      filterText: "",
      checkedNodes: [],
      currentNode: null,
    };
  },
  computed: {
    labelKey() {
      let props = this.props || {};
      return props.label || "label";
    },
    valueKey() {
      return this.lazy ? this.labelKey : this.nodeKey || this.labelKey;
    },
    treeData() {
      if (this.lazy) {
        return undefined;
      } else {
        return !isEmpty(this.proxyOptions)
          ? this.proxyOptions
          : this.$attrs.data || [];
      }
    },
    selectValue() {
      if (this.lazy && this.checkedNodes.length == 0 && !this.currentNode) {
        return this.proxyValue;
      } else {
        return this.multiple
          ? this.checkedNodes.map((node) => node[this.labelKey])
          : this.currentNode
          ? this.currentNode[this.labelKey]
          : "";
      }
    },
    treePopperClass() {
      return `agel-tree-select-popper ${this.popperClass || ""}`;
    },
    selectClass() {
      return [
        "agel-tree-select",
        { "agel-tree-select-hide-tags": !this.closableTags && this.multiple },
      ];
    },
    selectListeners() {
      // eslint-disable-next-line no-unused-vars
      const { input, change, ...otherEvent } = this.$listeners;
      return otherEvent;
    },
  },
  watch: {
    filterText(val) {
      this.$refs.ref.filter(val);
    },
    // tree value change 手动勾选，由组件外部修改
    proxyValue() {
      this.setSelected();
    },
    // tree options change 手动勾选
    proxyOptions() {
      this.$nextTick(this.setSelected);
    },
  },
  mounted() {
    this.setSelected();
  },
  methods: {
    handleCurrentChange(nodeData, treeNode) {
      if (treeNode.disabled) return;
      this.currentNode = this.getValueOption();
      this.input(this.currentNode[this.valueKey]);
      this.blur();
    },
    handleCheck() {
      this.checkedNodes = this.getValueOption();
      this.input(this.checkedNodes.map((v) => v[this.valueKey]));
    },
    handleFilterNode(filterText, data) {
      let value = filterText.trim();
      if (value === "") return true;
      let filterNodeMethod = getProp(this.$attrs, "filterNode");
      if (filterNodeMethod) {
        return filterNodeMethod(value, data);
      } else {
        return String(data[this.labelKey]).indexOf(value) !== -1;
      }
    },
    handleClear() {
      this.clearSelected();
      this.input(this.multiple ? [] : "");
    },
    // 仅清空树的选中状态，不触发 input change 事件
    clearSelected() {
      let tree = this.$refs.ref;
      if (this.multiple) {
        let nodes = this.getValueOption();
        nodes.forEach((node) => tree.setChecked(node, false));
        this.checkedNodes = [];
      } else {
        tree.setCurrentKey(null);
        this.currentNode = null;
      }
    },
    loadNode(node, resolve) {
      if (!this.load) return;
      this.load(node, (nodes) => {
        resolve(nodes);
        this.$nextTick(() => {
          this.setSelected();
          let equal = Array.isArray(this.selectValue)
            ? this.selectValue.join() == this.proxyValue.join()
            : this.selectValue == this.proxyValue;
          if (!equal) this.input(this.selectValue);
        });
      });
    },
    removeTag(removeLabel) {
      let tree = this.$refs.ref;
      if (!tree) return;
      let node = this.checkedNodes.find((v) => v[this.labelKey] == removeLabel);
      if (node) {
        tree.setChecked(node[this.valueKey], false, true);
        this.handleCheck();
      } else {
        if (this.lazy) {
          let value = [...this.proxyValue];
          value.splice(value.indexOf(removeLabel), 1);
          this.input(value);
        }
      }
    },
    // 替代掉 el-select 的 input 事件
    input(value) {
      if (value === this.value) return;
      this.proxyInputing = true;
      this.emitValue("input", value);
      this.emitValue("change", value);
      this.$nextTick(() => (this.proxyInputing = false));
    },
    initScroll() {
      let classname =
        ".agel-tree-select-popper .el-scrollbar .el-select-dropdown__wrap";
      setTimeout(() => {
        this.$nextTick(() => {
          document
            .querySelectorAll(classname)
            .forEach((el) => (el.scrollTop = 0));
        });
      }, 0);
    },
    // 使用 el-tree 的 props 解析， 覆盖 optionsMinxin 默认函数
    transformOptions(options) {
      return options;
    },
    // 暴露出去的功能函数
    // 根据 value 选中 高亮 树节点
    setSelected() {
      let tree = this.$refs.ref;
      if (!tree || this.proxyInputing) return;
      if (isEmpty(this.proxyValue)) {
        this.clearSelected();
      } else if (this.multiple) {
        tree.setCheckedKeys(this.proxyValue);
        this.checkedNodes = this.getValueOption();
      } else if (tree.getNode(this.proxyValue)) {
        tree.setCurrentKey(this.proxyValue);
        this.currentNode = this.getValueOption();
      } else {
        // 值不在树中时，避免仍显示上一个节点的名称
        this.clearSelected();
      }
    },
    getValueOption() {
      let tree = this.$refs.ref;
      if (!tree) return null;
      return this.multiple
        ? tree.getCheckedNodes(this.leafOnly, this.includeHalfChecked)
        : tree.getCurrentNode();
    },
    focus() {
      this.$refs.select.focus();
    },
    blur() {
      this.$refs.select.blur();
    },
  },
  install(vue) {
    vue.component(this.name, this);
  },
};
</script>
 
<style>
.agel-tree-select .el-loading-mask {
  background-color: rgba(255, 255, 255, 0.5);
}
.agel-tree-select .el-loading-mask .el-loading-spinner {
  top: 0px;
  margin-top: 0px;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}
.agel-tree-select .el-loading-spinner .circular {
  width: 20px;
  height: 20px;
}

.agel-tree-select-hide-tags .el-tag__close {
  display: none;
}

.agel-tree-select-popper .filter-item {
  padding: 0px 10px;
  margin-bottom: 10px;
}

.agel-tree-select-popper
  .el-scrollbar
  .el-scrollbar__view
  .el-select-dropdown__item {
  height: auto;
  padding: 0;
}

.agel-tree-select-popper .selected {
  font-weight: inherit;
}
</style>