<template>
  <view class="sitter-page">
    <view class="tabs-row">
      <text class="tab-pill" :class="{ active: selectedTab === 'accepted' }" @click="selectedTab = 'accepted'">已承接 {{ acceptedCount }}</text>
      <text class="tab-pill" :class="{ active: selectedTab === 'applied' }" @click="selectedTab = 'applied'">已申请 {{ appliedCount }}</text>
      <text class="tab-pill" :class="{ active: selectedTab === 'completed' }" @click="selectedTab = 'completed'">已完成/取消 {{ completedCount }}</text>
    </view>

    <view v-if="loading" class="placeholder">加载中...</view>
    <view v-else-if="displayList.length === 0" class="placeholder">暂无订单</view>

    <view v-else class="order-list">
      <view class="order-card" v-for="item in displayList" :key="item.id" @click="goDetail(item.id)">
        <image class="cover" :src="item.petCoverUrl || defaultPetImage" mode="aspectFill" />
        <view class="main">
          <view class="card-head">
            <text class="order-no">{{ item.orderName || "宠物上门照护" }}</text>
            <text class="status-pill" :style="getStatusPillStyle(item.status)">{{ getOrderStatusLabel(item.status) }}</text>
          </view>
          <text class="line secondary">单号：{{ item.orderNo }}</text>

          <view class="owner-row">
            <image class="owner-avatar" :src="avatarLoadFailedMap[`owner-avatar-${item.id}`] ? defaultAvatar : item.ownerAvatar || defaultAvatar" mode="aspectFill" @error="markAvatarError(`owner-avatar-${item.id}`)" />
            <text class="owner-name">{{ item.ownerName }}</text>
            <text class="role-hint">{{ item.roleHint }}</text>
          </view>

          <text class="line">时间：{{ item.serviceTime }}</text>
          <text class="line">宠物：{{ item.petSummary }}</text>
          <text v-if="item.serviceLocation" class="line ellipsis">地址：{{ item.serviceLocation.address }}</text>
          <text v-if="item.orderRemark" class="line ellipsis">备注：{{ item.orderRemark }}</text>
          <text v-if="item.distanceText" class="distance-tag">距服务地 {{ item.distanceText }}</text>

          <view class="price-row">
            <text class="price">{{ item.budgetText }}</text>
            <button v-if="item.serviceLocation" class="addr-btn" size="mini" @click.stop="openAddressInMap(item.serviceLocation)">地图导航</button>
          </view>
          <view class="card-actions">
            <button class="chat-btn" size="mini" @click.stop="openChat(item.id, item.ownerId)">去沟通</button>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad, onShow } from "@dcloudio/uni-app";
import { computed, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { LocationPoint, OrderListItem, OrderStatus, SitterOrderBoard } from "../../types/paws";
import { getOrderStatusLabel } from "../../utils/order";

const defaultAvatar = "/static/default_avatar.png";
const defaultPetImage = "/static/logo.png";
const loading = ref(false);
const currentUserId = ref("");
const selectedTab = ref<"accepted" | "applied" | "completed">("accepted");
const board = ref<SitterOrderBoard>({ accepted: [], applied: [], completed: [], communicated: [] });
const avatarLoadFailedMap = ref<Record<string, boolean>>({});
const markAvatarError = (key: string) => {
  if (!key) return;
  avatarLoadFailedMap.value[key] = true;
};

const isValidPeerOrder = (item: OrderListItem) => Boolean(item.ownerId && item.ownerId !== currentUserId.value);
const acceptedCount = computed(() => board.value.accepted.filter(isValidPeerOrder).length);
const appliedCount = computed(() => board.value.applied.filter(isValidPeerOrder).length);
const completedCount = computed(() => board.value.completed.filter(isValidPeerOrder).length);
const displayList = computed<OrderListItem[]>(() => {
  const list = selectedTab.value === "accepted" ? board.value.accepted : selectedTab.value === "applied" ? board.value.applied : board.value.completed;
  return list.filter(isValidPeerOrder);
});

const getStatusPillStyle = (status: OrderStatus) => {
  const map: Record<OrderStatus, { color: string; background: string }> = {
    PENDING: { color: "#C06C84", background: "#FFF1F4" },
    APPLYING: { color: "#FFB7C5", background: "#FFF0F3" },
    MATCHED: { color: "#F67280", background: "#FFEAF0" },
    IN_PROGRESS: { color: "#C06C84", background: "#F8EEF8" },
    COMPLETED: { color: "#355C7D", background: "#F3E3E9" },
    CANCELLED: { color: "#9AA9BC", background: "#FFF6F8" }
  };
  return map[status] || map.PENDING;
};

const loadData = async () => {
  loading.value = true;
  try {
    avatarLoadFailedMap.value = {};
    const user = await pawsApi.getCurrentUser();
    currentUserId.value = user.id;
    if (user.role !== "SITTER") {
      uni.showToast({ title: "当前不是托管师身份", icon: "none" });
      setTimeout(() => uni.navigateBack(), 300);
      return;
    }
    const rawBoard = await pawsApi.getSitterOrderBoard();
    board.value = {
      accepted: Array.isArray((rawBoard as any)?.accepted) ? (rawBoard as any).accepted : [],
      applied: Array.isArray((rawBoard as any)?.applied) ? (rawBoard as any).applied : [],
      completed: Array.isArray((rawBoard as any)?.completed) ? (rawBoard as any).completed : [],
      communicated: Array.isArray((rawBoard as any)?.communicated) ? (rawBoard as any).communicated : []
    };
    if (selectedTab.value === "accepted" && acceptedCount.value === 0 && appliedCount.value) selectedTab.value = "applied";
    if (selectedTab.value === "accepted" && acceptedCount.value === 0 && appliedCount.value === 0 && completedCount.value) selectedTab.value = "completed";
  } catch (error: any) {
    uni.showToast({ title: error?.message || "订单加载失败", icon: "none" });
  } finally {
    loading.value = false;
  }
};

const openAddressInMap = (point?: LocationPoint) => {
  if (!point || !point.latitude || !point.longitude) return;
  uni.openLocation({
    latitude: Number(point.latitude),
    longitude: Number(point.longitude),
    name: point.address || "服务地址",
    address: point.address || "",
    scale: 18
  });
};

const openChat = async (orderId: string, peerId: string) => {
  if (!peerId) {
    uni.showToast({ title: "对方信息无效", icon: "none" });
    return;
  }
  if (peerId === currentUserId.value) {
    uni.showToast({ title: "不能和自己沟通", icon: "none" });
    return;
  }
  try {
    const res = await pawsApi.openConversation(orderId, peerId);
    uni.navigateTo({ url: `/pages/chat/index?conversationId=${res.conversationId}` });
  } catch (error: any) {
    uni.showToast({ title: error?.message || "暂时无法发起沟通", icon: "none" });
  }
};

const goDetail = (orderId: string) => {
  uni.navigateTo({ url: `/pages/order/detail?id=${orderId}` });
};

onLoad((query) => {
  const type = String((query as any)?.type || "");
  if (type === "accepted" || type === "applied" || type === "completed") selectedTab.value = type;
  try {
    uni.setNavigationBarTitle({ title: "承接/申请/完成与取消" });
  } catch (e) {}
});
onShow(() => loadData());
</script>

<style scoped>
.sitter-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; background: transparent; }
.tabs-row { display: flex; flex-wrap: wrap; gap: 10rpx; margin-bottom: 14rpx; }
.tab-pill { background: #fff6f8; color: #6d7f97; border-radius: 999rpx; padding: 10rpx 18rpx; font-size: 28rpx; }
.tab-pill.active { background: #f67280; color: #fff; }
.placeholder { margin-top: 80rpx; text-align: center; color: #9aa9bc; }
.order-list { display: flex; flex-direction: column; gap: 16rpx; }
.order-card { display: flex; gap: 14rpx; background: #fff; border-radius: 24rpx; padding: 16rpx; box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2); }
.cover { width: 136rpx; height: 136rpx; border-radius: 14rpx; background: #f3e3e9; flex-shrink: 0; }
.main { flex: 1; min-width: 0; }
.card-head { display: flex; justify-content: space-between; align-items: center; }
.order-no { font-size: 27rpx; color: #355c7d; font-weight: 700; }
.status-pill { font-size: 26rpx; border-radius: 999rpx; padding: 4rpx 12rpx; }
.owner-row { display: flex; align-items: center; margin-top: 8rpx; }
.owner-avatar { width: 32rpx; height: 32rpx; border-radius: 8rpx; margin-right: 8rpx; }
.owner-name { font-size: 28rpx; color: #355c7d; }
.role-hint { margin-left: 8rpx; font-size: 26rpx; color: #6d7f97; }
.line { display: block; margin-top: 4rpx; font-size: 28rpx; color: #6d7f97; }
.secondary { color: #9aa9bc; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.distance-tag { margin-top: 8rpx; display: inline-block; font-size: 26rpx; color: #c06c84; background: #fff1f4; border-radius: 999rpx; padding: 4rpx 10rpx; }
.price-row { margin-top: 10rpx; display: flex; align-items: center; justify-content: space-between; }
.price { font-size: 36rpx; color: #ff8a5b; font-weight: 800; }
.addr-btn { border-radius: 999rpx; background: #fff1f4; color: #f67280; font-size: 26rpx; line-height: 1.6; }
.card-actions { margin-top: 10rpx; display: flex; gap: 10rpx; }
.chat-btn { flex: 1; border-radius: 12rpx; background: #fff1f4; color: #f67280; font-size: 28rpx; line-height: 1.8; }
</style>
