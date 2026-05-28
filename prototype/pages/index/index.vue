<template>
  <view class="home-page">
    <button class="publish-btn" type="primary" @click="goPublish">+ 发布托管需求</button>

    <view class="location-bar">
      <text class="location-text">当前位置：{{ currentLocation }}</text>
    </view>

    <view class="list-wrap">
      <view v-for="item in pendingRequirementList" :key="item.id" class="requirement-card">
        <view class="card-top">
          <view class="user-info">
            <image class="avatar" :src="item.publisherAvatar || defaultAvatar" mode="aspectFill" />
            <text class="nick-name">{{ item.publisherName }}</text>
          </view>
          <text class="distance-text">距你 {{ item.distanceText }}</text>
        </view>

        <view class="card-content">
          <view class="info-row">
            <text class="label">期望上门时间</text>
            <text class="value">{{ item.serviceTime }}</text>
          </view>
          <view class="info-row">
            <text class="label">宠物类型</text>
            <text class="value">{{ item.petSummary }}</text>
          </view>
          <view class="info-row budget-row">
            <text class="label">预算</text>
            <text class="budget-value">{{ item.budgetText }}</text>
          </view>
        </view>

        <button class="apply-btn" size="mini" @click="applyOrder(item.id)">申请接单</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

type OrderStatus = 'PENDING' | 'APPLYING' | 'MATCHED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

interface RequirementItem {
  id: string;
  status: OrderStatus;
  publisherName: string;
  publisherAvatar: string;
  distanceText: string;
  serviceTime: string;
  petSummary: string;
  budgetText: string;
}

const defaultAvatar = '/static/default_avatar.png';
const currentLocation = ref('北京市朝阳区');

const requirementList = ref<RequirementItem[]>([
  {
    id: 'REQ-20260304-001',
    status: 'PENDING',
    publisherName: '小鱼',
    publisherAvatar: '',
    distanceText: '1.2km',
    serviceTime: '今天 19:00 - 20:00',
    petSummary: '2只猫',
    budgetText: '50元/次'
  },
  {
    id: 'REQ-20260304-002',
    status: 'PENDING',
    publisherName: '阿杰',
    publisherAvatar: '',
    distanceText: '2.8km',
    serviceTime: '明天 08:30 - 09:30',
    petSummary: '1只柴犬',
    budgetText: '80元/次'
  },
  {
    id: 'REQ-20260304-003',
    status: 'MATCHED',
    publisherName: 'Luna',
    publisherAvatar: '',
    distanceText: '3.5km',
    serviceTime: '明天 18:00 - 19:00',
    petSummary: '1只英短猫',
    budgetText: '60元/次'
  }
]);

const pendingRequirementList = computed(() =>
  requirementList.value.filter((item) => item.status === 'PENDING')
);

const goPublish = () => {
  uni.showToast({ title: 'Mock：进入发布需求页', icon: 'none' });
};

const applyOrder = (orderId: string) => {
  uni.showToast({ title: `Mock：申请接单 ${orderId}`, icon: 'none' });
};
</script>

<style scoped>
.home-page {
  min-height: 100vh;
  background: #f5f6f8;
  padding: 24rpx;
  box-sizing: border-box;
}

.publish-btn {
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 32rpx;
  font-weight: 600;
  margin-bottom: 20rpx;
  background: linear-gradient(90deg, #2f80ed 0%, #3d9bff 100%);
}

.location-bar {
  background: #ffffff;
  border-radius: 14rpx;
  padding: 18rpx 24rpx;
  margin-bottom: 20rpx;
}

.location-text {
  font-size: 26rpx;
  color: #4b5563;
}

.list-wrap {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.requirement-card {
  background: #ffffff;
  border-radius: 18rpx;
  padding: 24rpx;
  box-shadow: 0 8rpx 24rpx rgba(31, 41, 55, 0.06);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18rpx;
}

.user-info {
  display: flex;
  align-items: center;
}

.avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: #eef2f7;
  margin-right: 12rpx;
}

.nick-name {
  font-size: 28rpx;
  color: #111827;
  font-weight: 600;
}

.distance-text {
  font-size: 26rpx;
  color: #2f80ed;
  font-weight: 700;
}

.card-content {
  background: #f8fbff;
  border-radius: 12rpx;
  padding: 16rpx 18rpx;
  margin-bottom: 18rpx;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10rpx;
}

.info-row:last-child {
  margin-bottom: 0;
}

.label {
  font-size: 24rpx;
  color: #6b7280;
}

.value {
  font-size: 25rpx;
  color: #374151;
}

.budget-row .label {
  color: #9a3412;
}

.budget-value {
  font-size: 32rpx;
  color: #ea580c;
  font-weight: 700;
}

.apply-btn {
  margin: 0;
  width: 100%;
  height: 72rpx;
  line-height: 72rpx;
  font-size: 28rpx;
  color: #ffffff;
  border-radius: 12rpx;
  background: #2f80ed;
}
</style>
