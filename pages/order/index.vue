<template>
  <view class="order-page">
    <view v-if="!isOwner" class="board-summary">
      <view class="board-item board-accepted" @click="goSitterList('accepted')">
        <text class="board-value">{{ acceptedCount }}</text>
        <text class="board-label">已承接</text>
        <text class="board-hint">点击查看</text>
      </view>
      <view class="board-item board-applied" @click="goSitterList('applied')">
        <text class="board-value">{{ appliedCount }}</text>
        <text class="board-label">已申请</text>
        <text class="board-hint">点击查看</text>
      </view>
      <view class="board-item board-completed" @click="goSitterList('completed')">
        <text class="board-value">{{ completedCount }}</text>
        <text class="board-label">已完成/取消</text>
        <text class="board-hint">点击查看</text>
      </view>
    </view>

    <view v-if="loading" class="placeholder">加载中...</view>
    <view v-else-if="communicatedList.length === 0" class="placeholder">暂无沟通记录</view>

    <view v-else class="communicated-list">
      <view
        class="communicated-card"
        v-for="item in communicatedList"
        :key="item.conversationId"
        @click="goChatByConversation(item)"
      >
        <image
          class="communicated-avatar"
          :src="
            avatarLoadFailedMap[`communicated-avatar-${item.conversationId}`]
              ? defaultAvatar
              : item.peerAvatar || defaultAvatar
          "
          mode="aspectFill"
          @error="markAvatarError(`communicated-avatar-${item.conversationId}`)"
        />
        <view class="communicated-main">
          <view class="communicated-head-row">
            <view class="communicated-head">
              <text class="communicated-name">{{ item.peerName }}</text>
            </view>
            <text v-if="isOwner" class="communicated-time">{{ formatConversationTime(item.lastTime) }}</text>
          </view>
          <view class="communicated-order-row">
            <text class="communicated-topic">{{ item.orderName || "宠物上门照护" }}</text>
            <text class="communicated-order-no">{{ formatOrderNoShort(item.orderNo) }}</text>
          </view>
          <view class="communicated-preview-row">
            <text class="communicated-preview">{{ item.lastMessage || "已建立会话，快来打个招呼吧" }}</text>
            <view v-if="isOwner && isConversationUnread(item)" class="unread-dot" />
          </view>
          <view v-if="item.orderId" class="communicated-footer-row">
            <text class="communicated-order-full">订单号：{{ item.orderNo || "-" }}</text>
            <text class="communicated-link" @click.stop="goDetailFromConversation(item)">查看订单</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad, onShow, onUnload } from "@dcloudio/uni-app";
import { computed, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { ConversationListItem, SitterOrderBoard, UserProfile } from "../../types/paws";

const defaultAvatar = "/static/default_avatar.png";
const loading = ref(false);
const currentUser = ref<UserProfile | null>(null);
const ownerCommunicated = ref<ConversationListItem[]>([]);
const sitterBoard = ref<SitterOrderBoard>({ accepted: [], applied: [], completed: [], communicated: [] });
const conversationReadMap = ref<Record<string, string>>({});
const avatarLoadFailedMap = ref<Record<string, boolean>>({});

const isOwner = computed(() => currentUser.value?.role === "OWNER");
const communicatedList = computed(() => (isOwner.value ? ownerCommunicated.value : sitterBoard.value.communicated));
const isValidSitterPeerOrder = (item: { ownerId?: string }) =>
  Boolean(currentUser.value?.id && item.ownerId && item.ownerId !== currentUser.value.id);
const acceptedCount = computed(() => sitterBoard.value.accepted.filter(isValidSitterPeerOrder).length);
const appliedCount = computed(() => sitterBoard.value.applied.filter(isValidSitterPeerOrder).length);
const completedCount = computed(() => sitterBoard.value.completed.filter(isValidSitterPeerOrder).length);
const markAvatarError = (key: string) => {
  if (!key) return;
  avatarLoadFailedMap.value[key] = true;
};

const getConversationReadMapStorageKey = () => {
  const uid = currentUser.value?.id || "guest";
  const role = currentUser.value?.role || "UNKNOWN";
  return `conversation_read_map_${uid}_${role}`;
};

const loadConversationReadMap = () => {
  try {
    const raw = uni.getStorageSync(getConversationReadMapStorageKey());
    conversationReadMap.value = raw && typeof raw === "object" ? raw : {};
  } catch (e) {
    conversationReadMap.value = {};
  }
};

const saveConversationReadMap = () => {
  try {
    uni.setStorageSync(getConversationReadMapStorageKey(), conversationReadMap.value);
  } catch (e) {}
};

const isConversationUnread = (item: ConversationListItem) => {
  const lastTime = String(item.lastTime || "");
  if (!lastTime) return false;
  const readTime = String(conversationReadMap.value[item.conversationId] || "");
  if (!readTime) return true;
  return lastTime > readTime;
};

const markConversationRead = (item: ConversationListItem) => {
  if (!item?.conversationId) return;
  const lastTime = String(item.lastTime || "");
  const prev = String(conversationReadMap.value[item.conversationId] || "");
  if (prev && (!lastTime || prev >= lastTime)) return;
  conversationReadMap.value = {
    ...conversationReadMap.value,
    [item.conversationId]: lastTime || prev
  };
  saveConversationReadMap();
};

const formatConversationTime = (value?: string) => {
  const text = String(value || "").trim();
  if (!text) return "";
  if (text.length >= 16) return text.slice(5, 16);
  return text;
};

const formatOrderNoShort = (orderNo?: string) => {
  const text = String(orderNo || "").trim();
  if (!text) return "#----";
  const digits = text.replace(/[^0-9A-Za-z]/g, "");
  const short = digits.slice(-4) || text.slice(-4);
  return `#${short}`;
};

const loadData = async () => {
  loading.value = true;
  try {
    avatarLoadFailedMap.value = {};
    currentUser.value = await pawsApi.getCurrentUser();
    loadConversationReadMap();
    try {
      uni.setTabBarItem({ index: 1, text: currentUser.value.role === "OWNER" ? "沟通" : "订单" });
      uni.setNavigationBarTitle({ title: currentUser.value.role === "OWNER" ? "沟通" : "订单/日志" });
    } catch (e) {}

    if (currentUser.value.role === "OWNER") {
      ownerCommunicated.value = await pawsApi.getConversationList();
      sitterBoard.value = { accepted: [], applied: [], completed: [], communicated: [] };
    } else {
      const board = await pawsApi.getSitterOrderBoard();
      const accepted = Array.isArray((board as any)?.accepted) ? (board as any).accepted : [];
      const applied = Array.isArray((board as any)?.applied) ? (board as any).applied : [];
      const completed = Array.isArray((board as any)?.completed) ? (board as any).completed : [];
      const communicated = Array.isArray((board as any)?.communicated)
        ? (board as any).communicated
        : await pawsApi.getConversationList();
      sitterBoard.value = { accepted, applied, completed, communicated };
      ownerCommunicated.value = [];
    }
  } catch (error: any) {
    uni.showToast({ title: error?.message || "沟通加载失败", icon: "none" });
  } finally {
    loading.value = false;
  }
};

const goSitterList = (type: "accepted" | "applied" | "completed") => {
  uni.navigateTo({ url: `/pages/order/sitter-list?type=${type}` });
};

const goDetail = (orderId: string) => {
  uni.navigateTo({ url: `/pages/order/detail?id=${orderId}` });
};

const goDetailFromConversation = (item: ConversationListItem) => {
  if (!item?.orderId) return;
  goDetail(item.orderId);
};

const goChatByConversation = (item: ConversationListItem) => {
  if (!item?.conversationId) return;
  markConversationRead(item);
  uni.navigateTo({ url: `/pages/chat/index?conversationId=${item.conversationId}` });
};

onShow(() => loadData());

const refreshByEvent = () => loadData();

onLoad(() => {
  uni.$on("role-updated", refreshByEvent);
  uni.$on("location-updated", refreshByEvent);
});

onUnload(() => {
  uni.$off("role-updated", refreshByEvent);
  uni.$off("location-updated", refreshByEvent);
});
</script>

<style scoped>
.order-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: transparent;
}

.board-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14rpx;
  margin-bottom: 18rpx;
}

.board-item {
  position: relative;
  overflow: hidden;
  border-radius: 20rpx;
  padding: 18rpx 16rpx 14rpx;
  min-height: 136rpx;
  box-shadow: 0 10rpx 24rpx rgba(246, 114, 128, 0.16);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.board-item:active {
  transform: translateY(2rpx) scale(0.985);
  box-shadow: 0 6rpx 14rpx rgba(246, 114, 128, 0.14);
}

.board-item::after {
  content: "";
  position: absolute;
  right: -18rpx;
  top: -18rpx;
  width: 76rpx;
  height: 76rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.35);
}

.board-accepted {
  background: linear-gradient(145deg, #ffe7f0, #ffd9e9);
  border: 1rpx solid #ffc1da;
}

.board-applied {
  background: linear-gradient(145deg, #ffeaf4, #ffdfec);
  border: 1rpx solid #ffcde2;
}

.board-completed {
  background: linear-gradient(145deg, #fbe8ff, #f1d8fa);
  border: 1rpx solid #e6c2f3;
}

.board-value {
  display: block;
  font-size: 42rpx;
  line-height: 1.1;
  color: #c06c84;
  font-weight: 900;
}

.board-label {
  display: block;
  margin-top: 6rpx;
  font-size: 28rpx;
  color: #7d547a;
  font-weight: 600;
}

.board-hint {
  display: inline-block;
  margin-top: 8rpx;
  padding: 3rpx 12rpx;
  border-radius: 999rpx;
  font-size: 26rpx;
  color: rgba(125, 84, 122, 0.9);
  background: rgba(255, 255, 255, 0.45);
}

.placeholder {
  margin-top: 80rpx;
  text-align: center;
  color: #9aa9bc;
}

.communicated-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.communicated-card {
  display: flex;
  align-items: center;
  gap: 14rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 18rpx 16rpx;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
}

.communicated-avatar {
  width: 84rpx;
  height: 84rpx;
  border-radius: 20rpx;
  background: #f3e3e9;
  flex-shrink: 0;
}

.communicated-main {
  flex: 1;
  min-width: 0;
}

.communicated-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.communicated-head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
  flex: 1;
}

.communicated-time {
  flex-shrink: 0;
  font-size: 26rpx;
  color: #9aa9bc;
}

.communicated-name {
  font-size: 28rpx;
  color: #355c7d;
  font-weight: 700;
}

.communicated-order-row {
  margin-top: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.communicated-topic {
  font-size: 26rpx;
  color: #f67280;
  background: #ffe6ee;
  border-radius: 999rpx;
  padding: 4rpx 12rpx;
  max-width: 340rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.communicated-order-no {
  flex-shrink: 0;
  font-size: 26rpx;
  color: #9aa9bc;
}

.communicated-preview-row {
  margin-top: 10rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.communicated-preview {
  display: block;
  font-size: 28rpx;
  color: #6d7f97;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.unread-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 999rpx;
  background: #f67280;
  flex-shrink: 0;
}

.communicated-footer-row {
  margin-top: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.communicated-order-full {
  font-size: 26rpx;
  color: #9aa9bc;
}

.communicated-link {
  font-size: 28rpx;
  color: #f67280;
  flex-shrink: 0;
}
</style>

