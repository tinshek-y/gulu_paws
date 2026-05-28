<template>
  <view class="apply-page">
    <view v-if="list.length === 0" class="placeholder">你还没有提交接单申请</view>
    <view v-else class="apply-list">
      <view class="apply-card" v-for="item in list" :key="item.id" @click="goOrderDetail(item.orderId)">
        <view class="top-row">
          <text class="order-no">{{ item.orderNo }}</text>
          <text class="status" :style="{ color: getOrderStatusColor(item.status) }">{{ getOrderStatusLabel(item.status) }}</text>
        </view>
        <text class="line">主人：{{ item.ownerName }}</text>
        <text class="line">时间：{{ item.serviceTime }}</text>
        <text class="line">预算：{{ item.budgetText }}</text>
        <text class="line">留言：{{ item.applyMessage }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { OrderStatus } from "../../types/paws";
import { getOrderStatusColor, getOrderStatusLabel } from "../../utils/order";

interface MyApplicationItem {
  id: string;
  orderId: string;
  orderNo: string;
  ownerName: string;
  serviceTime: string;
  budgetText: string;
  status: OrderStatus;
  applyMessage: string;
  createTime: string;
}

const list = ref<MyApplicationItem[]>([]);

const loadData = async () => {
  list.value = (await pawsApi.getMyApplications()) as MyApplicationItem[];
};

onShow(() => {
  loadData();
});

const goOrderDetail = (orderId: string) => {
  uni.navigateTo({ url: `/pages/order/detail?id=${orderId}` });
};
</script>

<style scoped>
.apply-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; }
.placeholder { background: #fff; border-radius: 16rpx; padding: 36rpx 24rpx; text-align: center; font-size: 30rpx; color: #6d7f97; }
.apply-list { display: flex; flex-direction: column; gap: 16rpx; }
.apply-card { background: #fff; border-radius: 16rpx; padding: 20rpx 24rpx; }
.top-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10rpx; }
.order-no { font-size: 30rpx; color: #355c7d; font-weight: 600; }
.status { font-size: 28rpx; font-weight: 600; }
.line { display: block; font-size: 28rpx; color: #355c7d; margin-bottom: 8rpx; }
</style>
