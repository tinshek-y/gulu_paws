<template>
  <view class="chat-list-page">
    <view v-if="list.length === 0" class="placeholder">暂无聊天记录，可在订单详情里发起沟通</view>
    <view v-else class="list-wrap">
      <view class="chat-item" v-for="item in list" :key="item.conversationId" @click="goChat(item.conversationId)">
        <view class="row-top">
          <text class="peer">{{ item.peerName }}</text>
          <text class="time">{{ item.lastTime }}</text>
        </view>
        <text class="order-no">{{ item.orderNo }}</text>
        <text class="preview">{{ item.lastMessage }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { ConversationListItem } from "../../types/paws";

const list = ref<ConversationListItem[]>([]);

const loadList = async () => {
  try {
    list.value = await pawsApi.getConversationList();
  } catch (error: any) {
    list.value = [];
    uni.showToast({ title: error?.message || "聊天列表加载失败", icon: "none" });
  }
};

onShow(() => {
  loadList();
});

const goChat = (conversationId: string) => {
  uni.navigateTo({ url: `/pages/chat/index?conversationId=${conversationId}` });
};
</script>

<style scoped>
.chat-list-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; }
.placeholder { background: #fff; border-radius: 16rpx; padding: 36rpx 24rpx; text-align: center; font-size: 30rpx; color: #6d7f97; }
.list-wrap { display: flex; flex-direction: column; gap: 14rpx; }
.chat-item { background: #fff; border-radius: 16rpx; padding: 20rpx 24rpx; }
.row-top { display: flex; justify-content: space-between; align-items: center; }
.peer { font-size: 30rpx; color: #355c7d; font-weight: 600; }
.time { font-size: 28rpx; color: #9aa9bc; }
.order-no { display: block; font-size: 28rpx; color: #6d7f97; margin-top: 8rpx; }
.preview { display: block; font-size: 28rpx; color: #355c7d; margin-top: 8rpx; }
</style>
