<template>
  <view class="admin-login-page">
    <view class="login-card">
      <text class="login-title">管理员登录</text>
      <text class="login-tip">请输入账号和密码</text>

      <input v-model="form.username" class="input" maxlength="40" placeholder="账号" />
      <input v-model="form.password" class="input" password maxlength="40" placeholder="密码" />

      <button class="submit-btn" :loading="submitting" @click="submit">进入后台</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";

const submitting = ref(false);
const form = reactive({
  username: "",
  password: ""
});

const submit = async () => {
  if (submitting.value) return;
  if (!form.username.trim() || !form.password) {
    uni.showToast({ title: "请输入账号和密码", icon: "none" });
    return;
  }
  submitting.value = true;
  try {
    await pawsApi.adminLogin({
      username: form.username.trim(),
      password: form.password
    });
    uni.redirectTo({ url: "/pages/admin/users" });
  } catch (error: any) {
    uni.showToast({ title: error?.message || "登录失败", icon: "none" });
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.admin-login-page {
  min-height: 100vh;
  padding: 40rpx 28rpx;
  box-sizing: border-box;
  background: linear-gradient(180deg, #eaf1f8, #f7fafc 46%, #ffffff);
}

.login-card {
  margin-top: 80rpx;
  background: #ffffff;
  border-radius: 28rpx;
  padding: 32rpx 28rpx;
  box-shadow: 0 20rpx 48rpx rgba(53, 92, 125, 0.1);
}

.login-title {
  display: block;
  font-size: 40rpx;
  color: #1f3147;
  font-weight: 800;
}

.login-tip {
  display: block;
  margin-top: 12rpx;
  margin-bottom: 28rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.input {
  height: 88rpx;
  margin-top: 18rpx;
  padding: 0 22rpx;
  border-radius: 18rpx;
  background: #f4f7fb;
  font-size: 30rpx;
  color: #1f3147;
}

.submit-btn {
  margin-top: 28rpx;
  height: 92rpx;
  line-height: 92rpx;
  border-radius: 20rpx;
  background: linear-gradient(135deg, #355c7d, #6c5b7b);
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 700;
}
</style>
