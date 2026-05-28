<template>
  <view class="contact-page">
    <view class="card">
      <text class="title">微信号（仅在订单匹配成功后向对方展示）</text>
      <input v-model="contactWechat" class="input" placeholder="请输入你的微信号" />
    </view>

    <view class="card">
      <text class="title">手机号（仅在订单匹配成功后向对方展示）</text>
      <input v-model="contactPhone" class="input" type="number" maxlength="11" placeholder="请输入手机号" />
    </view>

    <text class="tip">提示：匹配前双方通过站内聊天沟通，匹配后才会看到彼此联系方式。</text>
    <button class="save-btn" type="primary" @click="saveContact">保存</button>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { ref } from "vue";
import { pawsApi } from "../../services/paws-api";

const contactWechat = ref("");
const contactPhone = ref("");

const loadData = async () => {
  const user = await pawsApi.getCurrentUser();
  contactWechat.value = user.contactWechat || "";
  contactPhone.value = user.contactPhone || "";
};

onShow(() => {
  loadData();
});

const saveContact = async () => {
  if (!contactWechat.value.trim()) {
    uni.showToast({ title: "微信号不能为空", icon: "none" });
    return;
  }
  if (!/^1\d{10}$/.test(contactPhone.value.trim())) {
    uni.showToast({ title: "请输入 11 位手机号", icon: "none" });
    return;
  }
  await pawsApi.updateCurrentUserContact({ contactWechat: contactWechat.value, contactPhone: contactPhone.value });
  uni.showToast({ title: "保存成功", icon: "none" });
  setTimeout(() => uni.navigateBack(), 300);
};
</script>

<style scoped>
.contact-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; }
.card { background: #fff; border-radius: 16rpx; padding: 24rpx; margin-bottom: 16rpx; }
.title { display: block; font-size: 30rpx; color: #355c7d; margin-bottom: 14rpx; line-height: 1.6; }
.input { height: 72rpx; line-height: 72rpx; font-size: 30rpx; }
.tip { display: block; font-size: 28rpx; color: #6d7f97; line-height: 1.6; }
.save-btn { margin-top: 24rpx; height: 84rpx; line-height: 84rpx; border-radius: 12rpx; }
</style>
