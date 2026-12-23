<template>
  <el-upload
    ref="ref"
    :class="['agel-upload', { 'limit-hide-trigger': isLimitHideTrigger }]"
    :listType="listType"
    :autoUpload="autoUpload"
    :file-list="valueFileList"
    :before-upload="beforeUpload"
    :on-success="onSuccess"
    :on-remove="onRemove"
    :on-exceed="onExceed"
    :on-preview="onPreview"
    :on-error="onError"
    :on-change="onChange"
    v-bind="$attrs"
    v-on="$listeners"
  >
    <template v-slot:trigger>
      <slot name="trigger"></slot>
    </template>
    <template v-slot:default>
      <slot name="default">
        <template v-if="$attrs.drag == '' || $attrs.drag == true">
          <i class="el-icon-upload"></i>
          <div class="el-upload__text">
            将文件拖到此处，或
            <em>点击上传</em>
          </div>
        </template>
        <i v-else-if="listType == 'picture-card'" class="el-icon-plus"></i>
        <el-button v-else size="small" type="primary"
          >点击{{ autoUpload ? "上传" : "选取" }}</el-button
        >
      </slot>
    </template>
    <template v-slot:tip>
      <slot name="tip">
        <div v-if="tip" class="el-upload__tip">{{ tip }}</div>
      </slot>
    </template>
  </el-upload>
</template>

<script>
import { getProp } from "../utils/utils";
import { valueEquals } from "element-ui/src/utils/util";

export default {
  name: "agel-upload",
  inheritAttrs: false,
  inject: {
    elForm: {
      default: "",
    },
    elFormItem: {
      default: "",
    },
  },
  props: {
    value: {
      type: [Array, String],
      default: () => new Array(),
    },
    preview: {
      type: [Function, Boolean],
      default: true,
    },
    message: {
      type: Boolean,
      default: true,
    },
    limitSize: Number,
    limitHide: Boolean,
    tip: String,
    listType: String,
    autoUpload: {
      type: Boolean,
      default: true,
    },
  },
  computed: {
    isLimitHideTrigger() {
      let length = 0;
      let limit = this.$attrs.limit;
      if (Array.isArray(this.value)) {
        length = this.value.length;
      } else if (typeof this.value == "string") {
        length = this.value.trim() == "" ? 0 : 1;
      }
      return this.limitHide && !isNaN(limit) && length >= limit;
    },
    valueFileList() {
      let list = this.value;
      if (typeof this.value == "string") {
        if (this.value.trim() == "") {
          list = [];
        } else {
          // 手动上传时，value 为本地预览地址，需保留原文件信息，否则无法上传
          const file = (this._selectedFiles || []).find(
            (v) => v.url === this.value
          );
          list = [file || { url: this.value, name: "" }];
        }
      }
      const fileList = list.map((file) => {
        // 手动上传时，未上传的文件没有 url
        let url = file.url || "";
        let suffixName = url.substring(url.lastIndexOf('/') + 1)
        let name = file.name || suffixName;
        return { ...file, url, name };
      });
      // value 更新会重置 el-upload 的文件列表，需保留正在上传的文件，否则会丢失
      return fileList.concat(this._uploadingFiles || []);
    },
  },
  created() {
    if (this.value == undefined) this.$emit("input", []);
  },
  watch: {
    value(newv, oldv) {
      if (this.elFormItem && !valueEquals(newv, oldv)) {
        this.elFormItem.$emit("el.form.change");
      }
    },
  },
  methods: {
    onMessage(type, message) {
      if (this.$message && this.message) {
        this.$message[type](message);
      }
    },
    // 记录正在上传的文件，非响应式，仅在 value 更新时合并到文件列表
    syncUploadingFiles(fileList) {
      this._uploadingFiles = this.autoUpload
        ? fileList.filter((file) => this.isUploading(file))
        : [];
    },
    // 手动上传时，将已上传的文件替换为 onSuccess 返回的数据
    getUploadedList(fileList) {
      const results = this._uploadedFiles || {};
      return fileList.map((file) => results[file.uid] || file);
    },
    isUploading(file) {
      return file.status === "ready" || file.status === "uploading";
    },
    emitInput(value) {
      // 同一时刻多次更新时 this.value 还未同步，需记录最新的值
      this._latestValue = { value };
      this.$emit("input", value);
      this.$nextTick(() => (this._latestValue = null));
    },
    beforeUpload(file) {
      if (this.limitSize) {
        let kb = file.size / 1024;
        if (kb > this.limitSize) {
          this.onMessage(
            "warning",
            `最大只能上传${this.limitSize}kb大小的文件`
          );
          return false;
        }
      }
      let beforeUpload = getProp(this.$attrs, "beforeUpload");
      if (beforeUpload) return beforeUpload(file);
      return true;
    },
    onRemove(file, fileList) {
      this.syncUploadingFiles(fileList);
      // 移除的是未上传完成的文件时，value 中不存在该文件，无需更新
      if (!this.autoUpload || !this.isUploading(file)) {
        this.emitInput(
          Array.isArray(this.value)
            ? this.autoUpload
              ? fileList.filter((v) => !this.isUploading(v))
              : this.getUploadedList(fileList)
            : ""
        );
      }
      let onRemove = getProp(this.$attrs, "onRemove");
      onRemove && onRemove(file, fileList);
    },
    onSuccess(response, file, fileList) {
      // 需经过函数返回一个 {name:"xx",url:"xxx"} 结构的对象 或者 url 字符串
      let onSuccess = getProp(this.$attrs, "onSuccess");
      if (onSuccess) {
        let resFile = onSuccess(response, file, fileList);
        if (
          (typeof resFile === "string" && resFile !== "") ||
          (resFile && typeof resFile === "object" && resFile.url)
        ) {
          if (typeof resFile === "string") {
            resFile = { url: resFile, name: "" };
          }
          if (!this.autoUpload) {
            // 随后触发的 onChange 会更新 value
            this._uploadedFiles = {
              ...this._uploadedFiles,
              [file.uid]: resFile,
            };
            return;
          }
          const value = this._latestValue
            ? this._latestValue.value
            : this.value;
          this.emitInput(
            Array.isArray(value) ? value.concat([resFile]) : resFile.url
          );
        }
      }
    },
    onChange(file, fileList) {
      this.syncUploadingFiles(fileList);
      let onChange = getProp(this.$attrs, "onChange");
      if (!this.autoUpload) {
        const list = this.getUploadedList(fileList);
        let url = (list[0] && list[0].url) || "";
        this._selectedFiles = fileList.slice();
        this.$emit("input", Array.isArray(this.value) ? list : url);
      }
      onChange && onChange(file, fileList);
    },
    onError(err, file, fileList) {
      this.onMessage("error", `文件上传失败`);
      let onError = getProp(this.$attrs, "onError");
      onError && onError(err, file, fileList);
    },
    onExceed(files, fileList) {
      this.onMessage("warning", "最大允许上传个数：" + this.$attrs.limit);
      let onExceed = getProp(this.$attrs, "onExceed");
      onExceed && onExceed(files, fileList);
    },
    onPreview(file) {
      let isPreview = this.preview;
      if (typeof this.preview == "function") {
        isPreview = this.preview(file);
      }
      if (file.url && isPreview && this.$msgbox) {
        const h = this.$createElement;
        const image = ["png", "jpg", "jpeg", "bmp", "gif"];
        const xdoc = [
          "doc",
          "docx",
          "xls",
          "xlsx",
          "csv",
          "pptx",
          "pptm",
          "ppt",
        ];
        const video = ["mp4", "ogg", "webm"];
        const audio = ["mp3", "wav", "ogg"];
        // 忽略 url 中的参数，url 没有后缀名时使用文件名判断
        const getSuffix = (path = "") => {
          const name = path.split(/[?#]/)[0].split("/").pop();
          return name.includes(".") ? name.split(".").pop().toLowerCase() : "";
        };
        const suffix = getSuffix(file.url) || getSuffix(file.name);
        const includesSuffix = (arr) => arr.includes(suffix);
        let message = null;

        if (includesSuffix(image)) {
          message = h("img", {
            class: "agel-upload-preview-img",
            attrs: { src: file.url },
          });
        } else if (includesSuffix(xdoc)) {
          let url = encodeURIComponent(file.url);
          message = h("iframe", {
            class: "agel-upload-preview-doc",
            attrs: {
              src: `https://view.officeapps.live.com/op/view.aspx?src=${url}`,
              border: 0,
            },
          });
        } else if (includesSuffix(video)) {
          message = h("video", {
            class: "agel-upload-preview-video",
            attrs: { src: file.url, controls: true },
          });
        } else if (includesSuffix(audio)) {
          message = h("audio", {
            class: "agel-upload-preview-audio",
            attrs: { src: file.url, controls: true },
          });
        } else {
          message = h("p", null, "该文件不支持预览");
        }
        this.$msgbox({
          title: "附件预览",
          customClass: "agel-upload-preview-msgbox",
          center: true,
          message,
          confirmButtonText: "下载",
        }).then(() => {
          let a = document.createElement("a");
          a.href = file.url;
          a.download = file.name;
          a.target = "_blank";
          a.click();
          a = null;
        }, () => {});
      }
      let onPreview = getProp(this.$attrs, "onPreview");
      onPreview && onPreview(file);
    },
    submit() {
      this.$refs.ref.submit();
    },
    abort(file) {
      this.$refs.ref.abort(file);
    },
    clearFiles() {
      this._uploadingFiles = [];
      this._uploadedFiles = {};
      this._selectedFiles = [];
      this.$refs.ref.clearFiles();
      this.$emit("input", Array.isArray(this.value) ? [] : "");
    },
  },
  install(vue) {
    vue.component(this.name, this);
  },
};
</script>

<style>
.agel-upload.limit-hide-trigger .el-upload {
  display: none;
}

.agel-upload.limit-hide-trigger .el-upload-list__item:first-child {
  margin-top: 0px;
}

.agel-upload .el-upload-dragger {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 130px;
  width: 100%;
  padding: 0px 40px;
}

.agel-upload .el-upload-dragger .el-icon-upload {
  font-size: 50px;
  margin: 0px;
}

.agel-upload .el-upload-dragger .el-upload__text {
  font-size: 12px;
}

.agel-upload .el-icon-close-tip {
  display: none !important;
}

.agel-upload .el-upload-list__item {
  transition: inherit;
}

.agel-upload-preview-msgbox {
  width: auto;
  padding-bottom: 20px;
  min-width: 300px;
}

.agel-upload-preview-msgbox .el-message-box__header {
  padding-top: 20px;
}

.agel-upload-preview-img {
  max-width: 1000px;
  max-height: 600px;
}

.agel-upload-preview-video {
  max-width: 1000px;
  max-height: 600px;
}

.agel-upload-preview-doc {
  width: 1000px;
  height: 600px;
}
</style>
