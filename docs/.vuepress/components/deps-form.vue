<template>
  <div>
    <div class="demo border">
      <agel-form v-model="form"></agel-form>
      <el-button type="primary" @click="echo">回显数据</el-button>
      <el-button @click="form.resetFields()">重置</el-button>
    </div>
    <div class="demo border">
      <agel-form v-model="tableForm"></agel-form>
    </div>
  </div>
</template>

<script>
const areas = {
  浙江: { 杭州: ["西湖区", "余杭区"], 宁波: ["海曙区", "鄞州区"] },
  江苏: { 南京: ["玄武区", "鼓楼区"], 苏州: ["姑苏区", "吴中区"] },
};

// 模拟接口请求
const request = (data) =>
  new Promise((resolve) => setTimeout(() => resolve(data), 500));

const getCitys = (province) => request(Object.keys(areas[province] || {}));

const getDistricts = (province, city) =>
  request((areas[province] || {})[city] || []);

export default {
  data() {
    const getItems = () => ({
      province: {
        label: "省份",
        component: "el-select",
        clearable: true,
        required: true,
        options: Object.keys(areas),
      },
      city: {
        label: "城市",
        component: "el-select",
        clearable: true,
        required: true,
        deps: "province",
        options: (row) => getCitys(row.province),
      },
      district: {
        label: "区县",
        component: "el-select",
        clearable: true,
        required: true,
        deps: ["province", "city"],
        options: (row) => getDistricts(row.province, row.city),
      },
    });
    return {
      form: {
        span: 8,
        data: {},
        items: getItems(),
      },
      tableForm: {
        layout: "tableditor",
        data: [
          { province: "浙江", city: "杭州", district: "西湖区" },
          { province: "江苏", city: "苏州", district: "吴中区" },
        ],
        items: getItems(),
      },
    };
  },
  methods: {
    echo() {
      this.form.data = { province: "江苏", city: "南京", district: "鼓楼区" };
    },
  },
};
</script>
