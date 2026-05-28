<template>
  <view class="admin-order-detail-page" v-if="detail">
    <view class="card">
      <text class="section-title">订单信息</text>
      <view class="form-grid">
        <input v-model="form.orderNo" class="input disabled" disabled placeholder="订单号" />
        <input v-model="form.orderName" class="input" placeholder="订单标题" />
        <input v-model="form.orderRemark" class="input" placeholder="订单备注" />
        <input v-model="form.ownerId" class="input" placeholder="主人ID" />
        <input v-model="form.selectedSitterId" class="input" placeholder="托管师ID，可为空" />
        <input v-model="form.petIdsText" class="input" placeholder="宠物ID，多个用逗号分隔" />
        <input v-model="form.serviceTime" class="input" placeholder="服务时间" />
        <input v-model="form.budget" class="input" placeholder="预算" />
        <input v-model="form.locationInfo" class="input" placeholder="地点描述" />
        <input v-model="form.address" class="input" placeholder="地址" />
        <input v-model="form.latitude" class="input" placeholder="纬度" />
        <input v-model="form.longitude" class="input" placeholder="经度" />
        <input v-model="form.status" class="input" placeholder="状态：PENDING / APPLYING / MATCHED / IN_PROGRESS / COMPLETED / CANCELLED" />
      </view>
      <view class="action-row">
        <button class="primary-btn inline-btn" :loading="saving" @click="saveOrder">保存订单</button>
        <button class="danger-btn inline-btn" @click="deleteOrder">删除订单</button>
      </view>
    </view>

    <view class="card">
      <text class="section-title">关联信息</text>
      <text class="card-line">主人：{{ detail.owner?.nickName || '-' }} / {{ detail.owner?.id || '-' }}</text>
      <text class="card-line">托管师：{{ detail.sitter?.nickName || '未分配' }} / {{ detail.sitter?.id || '-' }}</text>
      <text class="card-line">宠物：{{ detail.pets.map((item) => item.name).join('、') || '未关联' }}</text>
    </view>

    <view class="card">
      <text class="section-title">统计</text>
      <view class="stats-grid">
        <view class="stat-box">
          <text class="stat-value">{{ detail.stats.applicationCount }}</text>
          <text class="stat-label">申请数</text>
        </view>
        <view class="stat-box">
          <text class="stat-value">{{ detail.stats.serviceRecordCount }}</text>
          <text class="stat-label">服务记录</text>
        </view>
        <view class="stat-box">
          <text class="stat-value">{{ detail.stats.reviewCount }}</text>
          <text class="stat-label">评价</text>
        </view>
        <view class="stat-box">
          <text class="stat-value">{{ detail.stats.conversationCount }}</text>
          <text class="stat-label">会话</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { AdminOrderDetail } from "../../types/paws";

const orderId = ref("");
const detail = ref<AdminOrderDetail | null>(null);
const saving = ref(false);

const form = reactive({
  orderNo: "",
  orderName: "",
  orderRemark: "",
  ownerId: "",
  selectedSitterId: "",
  petIdsText: "",
  serviceTime: "",
  budget: "",
  locationInfo: "",
  address: "",
  latitude: "",
  longitude: "",
  status: "PENDING"
});

const syncForm = () => {
  if (!detail.value) return;
  const order = detail.value.order;
  form.orderNo = order.orderNo || "";
  form.orderName = order.orderName || "";
  form.orderRemark = order.orderRemark || "";
  form.ownerId = order.ownerId || "";
  form.selectedSitterId = order.selectedSitterId || "";
  form.petIdsText = (order.petIds || []).join(",");
  form.serviceTime = order.serviceTime || "";
  form.budget = order.budget || "";
  form.locationInfo = order.locationInfo || "";
  form.address = order.serviceLocation?.address || "";
  form.latitude = String(order.serviceLocation?.latitude || "");
  form.longitude = String(order.serviceLocation?.longitude || "");
  form.status = order.status || "PENDING";
};

const loadDetail = async () => {
  if (!orderId.value) return;
  try {
    detail.value = await pawsApi.getAdminOrderDetail(orderId.value);
    syncForm();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "加载失败", icon: "none" });
  }
};

const saveOrder = async () => {
  if (!detail.value || saving.value) return;
  if (!form.orderName.trim() || !form.ownerId.trim()) {
    uni.showToast({ title: "订单标题和主人ID不能为空", icon: "none" });
    return;
  }
  saving.value = true;
  try {
    await pawsApi.updateAdminOrder(orderId.value, {
      orderName: form.orderName.trim(),
      orderRemark: form.orderRemark.trim(),
      ownerId: form.ownerId.trim(),
      selectedSitterId: form.selectedSitterId.trim(),
      petIds: form.petIdsText
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      serviceTime: form.serviceTime.trim(),
      budget: form.budget.trim(),
      locationInfo: form.locationInfo.trim(),
      serviceLocation: {
        address: form.address.trim(),
        latitude: Number(form.latitude || 0),
        longitude: Number(form.longitude || 0)
      },
      status: form.status.trim().toUpperCase() as any
    });
    uni.showToast({ title: "保存成功", icon: "none" });
    await loadDetail();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "保存订单失败", icon: "none" });
  } finally {
    saving.value = false;
  }
};

const deleteOrder = () => {
  uni.showModal({
    title: "删除订单",
    content: "确认删除这个订单吗？删除后关联申请、记录、评价和会话也会一起清理。",
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await pawsApi.deleteAdminOrder(orderId.value);
        uni.showToast({ title: "删除成功", icon: "none" });
        setTimeout(() => {
          uni.navigateBack({ delta: 1 });
        }, 300);
      } catch (error: any) {
        uni.showToast({ title: error?.message || "删除订单失败", icon: "none" });
      }
    }
  });
};

onLoad((query) => {
  orderId.value = String(query?.id || "").trim();
  loadDetail();
});
</script>

<style scoped>
.admin-order-detail-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: linear-gradient(180deg, #edf3f8, #f8fafc 40%, #ffffff);
}

.card {
  margin-top: 16rpx;
  padding: 20rpx;
  background: #ffffff;
  border-radius: 24rpx;
  box-shadow: 0 10rpx 28rpx rgba(53, 92, 125, 0.08);
}

.section-title {
  display: block;
  margin-bottom: 16rpx;
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.input {
  height: 82rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  background: #f4f7fb;
  font-size: 28rpx;
}

.disabled {
  color: #7f90a7;
}

.action-row {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
}

.primary-btn,
.danger-btn {
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 18rpx;
  font-size: 30rpx;
}

.inline-btn {
  flex: 1;
}

.primary-btn {
  background: #355c7d;
  color: #ffffff;
}

.danger-btn {
  background: #fff1f4;
  color: #d94b67;
}

.card-line {
  display: block;
  margin-top: 8rpx;
  font-size: 25rpx;
  color: #6d7f97;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}

.stat-box {
  padding: 14rpx 10rpx;
  border-radius: 16rpx;
  background: #f4f7fb;
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.stat-label {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: #7f90a7;
}
</style>
