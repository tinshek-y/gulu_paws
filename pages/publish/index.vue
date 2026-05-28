<template>
  <view class="publish-page">
    <view v-if="!isOwner" class="placeholder">
      当前是托管师身份，不能发布订单。
      <button class="switch-btn" size="mini" @click="goProfile">去“我的”切换为主人</button>
    </view>

    <template v-else>
      <view class="card">
        <text class="label">订单名称</text>
        <input v-model="form.orderName" class="input" maxlength="24" placeholder="例如：晚间上门喂猫" />
      </view>

      <view class="card">
        <text class="label">上门时间</text>
        <view class="time-grid">
          <view class="time-col">
            <text class="sub-label">开始日期</text>
            <picker mode="date" :value="form.startDate" @change="onStartDateChange">
              <view class="picker-input">{{ form.startDate || "请选择日期" }}</view>
            </picker>
            <text class="sub-label">开始时间</text>
            <picker mode="time" :value="form.startTime" @change="onStartTimeChange">
              <view class="picker-input">{{ form.startTime || "请选择时间" }}</view>
            </picker>
          </view>
          <view class="time-col">
            <text class="sub-label">结束日期</text>
            <picker mode="date" :value="form.endDate" @change="onEndDateChange">
              <view class="picker-input">{{ form.endDate || "请选择日期" }}</view>
            </picker>
            <text class="sub-label">结束时间</text>
            <picker mode="time" :value="form.endTime" @change="onEndTimeChange">
              <view class="picker-input">{{ form.endTime || "请选择时间" }}</view>
            </picker>
          </view>
        </view>
        <text class="time-preview">已选择：{{ serviceTimeText || "-" }}</text>
      </view>

      <view class="card">
        <text class="label">预算</text>
        <view class="budget-row">
          <input v-model="form.budgetAmount" class="budget-input" type="digit" placeholder="价格" />
          <text class="budget-unit-sep">元 /</text>
          <picker class="budget-picker" :range="budgetCountOptions" :value="budgetCountIndex" @change="onBudgetCountChange">
            <view class="picker-input mini">{{ form.budgetCount }}</view>
          </picker>
          <picker class="budget-picker" :range="budgetCycleUnits" :value="budgetUnitIndex" @change="onBudgetUnitChange">
            <view class="picker-input mini">{{ form.budgetUnit }}</view>
          </picker>
        </view>
        <text class="time-preview">预算格式：{{ budgetText || "-" }}</text>
      </view>

      <view class="card">
        <text class="label">订单备注</text>
        <textarea
          v-model="form.orderRemark"
          class="textarea"
          maxlength="200"
          placeholder="例如：胆小猫咪，先轻声沟通；结束后拍照打卡"
        />
        <text class="counter">{{ form.orderRemark.length }}/200</text>
      </view>

      <view class="card">
        <text class="label">服务位置（请选择可导航地址）</text>
        <input
          :value="form.serviceLocation.address"
          class="input"
          placeholder="请点击按钮选择地址"
          readonly
          @click="chooseLocation"
        />
        <view class="btn-row">
          <button class="choose-btn" size="mini" @click="chooseLocation">选择地址</button>
          <button
            class="choose-btn ghost"
            size="mini"
            :disabled="!hasLocation"
            @click="openAddressInMap(form.serviceLocation)"
          >
            地图查看
          </button>
        </view>
        <text v-if="hasLocation" class="coord">
          坐标：{{ form.serviceLocation.latitude.toFixed(5) }}, {{ form.serviceLocation.longitude.toFixed(5) }}
        </text>
      </view>

      <view class="card">
        <text class="label">选择宠物（将展示头像和照片）</text>
        <checkbox-group @change="onPetChange">
          <label v-for="pet in petList" :key="pet.id" class="pet-row">
            <checkbox :value="pet.id" :checked="form.petIds.includes(pet.id)" color="#F67280" />
            <image
              class="pet-avatar"
              :src="avatarLoadFailedMap[`pet-avatar-${pet.id}`] ? defaultPetImage : pet.avatarUrl || defaultPetImage"
              mode="aspectFill"
              @error="markAvatarError(`pet-avatar-${pet.id}`)"
            />
            <view class="pet-info">
              <text class="pet-name">{{ pet.name }}（{{ pawsApi.getPetTypeLabel(pet.type) }}）</text>
              <text class="pet-desc">{{ pet.specialNeeds || "无特殊照护说明" }}</text>
            </view>
          </label>
        </checkbox-group>
        <text v-if="petList.length === 0" class="empty-text">暂无宠物档案，请先去“我的宠物档案”新增。</text>
      </view>

      <button class="submit-btn" type="primary" @click="submitOrder">{{ isEditMode ? "保存修改" : "发布需求" }}</button>
    </template>
  </view>
</template>

<script setup lang="ts">
import { onLoad, onShow } from "@dcloudio/uni-app";
import { computed, reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { OrderDetail, PetProfile } from "../../types/paws";

const defaultPetImage = "/static/logo.png";
const isOwner = ref(true);
const petList = ref<PetProfile[]>([]);
const editingOrderId = ref("");
const editDataLoaded = ref(false);
const avatarLoadFailedMap = ref<Record<string, boolean>>({});
const markAvatarError = (key: string) => {
  if (!key) return;
  avatarLoadFailedMap.value[key] = true;
};
const budgetCycleUnits = ["次", "天", "周", "月", "年"] as const;
const budgetCountOptions = Array.from({ length: 30 }, (_, i) => `${i + 1}`);

const pad2 = (n: number) => `${n}`.padStart(2, "0");
const getDateText = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const getTimeText = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const getDefaultTimeRange = () => {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    startDate: getDateText(start),
    startTime: getTimeText(start),
    endDate: getDateText(end),
    endTime: getTimeText(end)
  };
};
const parseDateTimeMs = (date: string, time: string) => Date.parse(`${date}T${time}:00`);

const defaultTimeRange = getDefaultTimeRange();
const form = reactive({
  orderName: "",
  startDate: defaultTimeRange.startDate,
  startTime: defaultTimeRange.startTime,
  endDate: defaultTimeRange.endDate,
  endTime: defaultTimeRange.endTime,
  budgetAmount: "",
  budgetCount: "1",
  budgetUnit: budgetCycleUnits[0] as (typeof budgetCycleUnits)[number],
  orderRemark: "",
  serviceLocation: {
    latitude: 0,
    longitude: 0,
    address: ""
  },
  petIds: [] as string[]
});

const hasLocation = computed(() => {
  const lat = Number(form.serviceLocation.latitude);
  const lng = Number(form.serviceLocation.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
});
const isEditMode = computed(() => Boolean(editingOrderId.value));
const budgetUnitIndex = computed(() => {
  const idx = budgetCycleUnits.indexOf(form.budgetUnit);
  return idx >= 0 ? idx : 0;
});
const budgetCountIndex = computed(() => {
  const idx = budgetCountOptions.indexOf(form.budgetCount);
  return idx >= 0 ? idx : 0;
});
const serviceTimeText = computed(
  () => `${form.startDate} ${form.startTime} - ${form.endDate} ${form.endTime}`.trim()
);
const budgetText = computed(() => {
  const amount = String(form.budgetAmount || "").trim();
  const count = String(form.budgetCount || "").trim() || "1";
  if (!amount) return "";
  return `${amount}元/${count}${form.budgetUnit}`;
});

const parseServiceTimeToForm = (value: string) => {
  const text = String(value || "").trim();
  const full = text.match(
    /^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/
  );
  if (full) {
    form.startDate = full[1];
    form.startTime = full[2];
    form.endDate = full[3];
    form.endTime = full[4];
    return;
  }
  const sameDate = text.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
  if (sameDate) {
    form.startDate = sameDate[1];
    form.startTime = sameDate[2];
    form.endDate = sameDate[1];
    form.endTime = sameDate[3];
  }
};

const parseBudgetToForm = (value: string) => {
  const text = String(value || "").trim();
  const match = text.match(
    /^\s*([0-9]+(?:\.[0-9]+)?)\s*元\s*\/\s*([0-9]+)?\s*(次|天|周|月|年)\s*$/
  );
  if (match) {
    form.budgetAmount = match[1];
    form.budgetCount = match[2] || "1";
    form.budgetUnit = match[3] as (typeof budgetCycleUnits)[number];
    return;
  }
  const amountMatch = text.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (amountMatch) form.budgetAmount = amountMatch[1];
};

const fillFormByOrder = (detail: OrderDetail) => {
  form.orderName = detail.order.orderName || "";
  form.startDate = defaultTimeRange.startDate;
  form.startTime = defaultTimeRange.startTime;
  form.endDate = defaultTimeRange.endDate;
  form.endTime = defaultTimeRange.endTime;
  form.budgetAmount = "";
  form.budgetCount = "1";
  form.budgetUnit = budgetCycleUnits[0];
  parseServiceTimeToForm(detail.order.serviceTime || "");
  parseBudgetToForm(detail.order.budget || "");
  form.orderRemark = detail.order.orderRemark || "";
  form.serviceLocation.latitude = Number(detail.order.serviceLocation?.latitude || 0);
  form.serviceLocation.longitude = Number(detail.order.serviceLocation?.longitude || 0);
  form.serviceLocation.address =
    detail.order.serviceLocation?.address || detail.order.locationInfo || "";
  form.petIds = Array.isArray(detail.order.petIds) ? [...detail.order.petIds] : [];
};

const resetCreateForm = () => {
  form.orderName = "";
  form.startDate = defaultTimeRange.startDate;
  form.startTime = defaultTimeRange.startTime;
  form.endDate = defaultTimeRange.endDate;
  form.endTime = defaultTimeRange.endTime;
  form.budgetAmount = "";
  form.budgetCount = "1";
  form.budgetUnit = budgetCycleUnits[0];
  form.orderRemark = "";
  form.petIds = [];
};

const ensureCanEditOrder = async (currentUserId: string) => {
  if (!isEditMode.value || editDataLoaded.value) return;
  const detail = await pawsApi.getOrderDetail(editingOrderId.value);
  if (!isOwner.value || detail.order.ownerId !== currentUserId) {
    throw new Error("仅订单主人可编辑该订单");
  }
  if (!["PENDING", "APPLYING"].includes(detail.order.status)) {
    throw new Error("订单已匹配，不能再修改");
  }
  fillFormByOrder(detail);
  editDataLoaded.value = true;
};

const loadPageData = async () => {
  avatarLoadFailedMap.value = {};
  const user = await pawsApi.getCurrentUser();
  isOwner.value = user.role === "OWNER";
  if (!isOwner.value) {
    petList.value = [];
    return;
  }

  petList.value = await pawsApi.getMyPets();
  if (isEditMode.value) {
    await ensureCanEditOrder(user.id);
    return;
  }
  if (!hasLocation.value && user.location) {
    form.serviceLocation.latitude = user.location.latitude || 0;
    form.serviceLocation.longitude = user.location.longitude || 0;
    form.serviceLocation.address = user.location.address || "";
  }
};

onLoad((query) => {
  editingOrderId.value = String((query as any)?.id || "").trim();
  editDataLoaded.value = false;
  if (!editingOrderId.value) {
    resetCreateForm();
  }
});

onShow(() => {
  loadPageData().catch((error: any) => {
    uni.showToast({ title: error?.message || "页面加载失败", icon: "none" });
    if (isEditMode.value) {
      setTimeout(() => uni.navigateBack(), 300);
    }
  });
});

const chooseLocation = () => {
  uni.chooseLocation({
    success: (res) => {
      const latitude = Number((res as any)?.latitude);
      const longitude = Number((res as any)?.longitude);
      const pickedAddress = String(res.address || res.name || "").trim();
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !pickedAddress) {
        uni.showToast({ title: "请选择可识别的地址", icon: "none" });
        return;
      }
      form.serviceLocation.latitude = latitude;
      form.serviceLocation.longitude = longitude;
      form.serviceLocation.address = pickedAddress;
    },
    fail: (error: any) => {
      const msg = String(error?.errMsg || "");
      if (msg.includes("cancel")) return;
      uni.showToast({ title: "选点失败，请检查定位权限", icon: "none" });
    }
  });
};

const openAddressInMap = (point: { latitude: number; longitude: number; address: string }) => {
  if (!point.latitude || !point.longitude) return;
  uni.openLocation({
    latitude: Number(point.latitude),
    longitude: Number(point.longitude),
    name: point.address || "服务地址",
    address: point.address || "",
    scale: 18
  });
};

const onPetChange = (event: any) => {
  form.petIds = event.detail.value || [];
};

const onStartDateChange = (event: any) => {
  form.startDate = String(event?.detail?.value || form.startDate);
};

const onStartTimeChange = (event: any) => {
  form.startTime = String(event?.detail?.value || form.startTime);
};

const onEndDateChange = (event: any) => {
  form.endDate = String(event?.detail?.value || form.endDate);
};

const onEndTimeChange = (event: any) => {
  form.endTime = String(event?.detail?.value || form.endTime);
};

const onBudgetUnitChange = (event: any) => {
  const idx = Number(event?.detail?.value ?? 0);
  form.budgetUnit = budgetCycleUnits[idx] || budgetCycleUnits[0];
};

const onBudgetCountChange = (event: any) => {
  const idx = Number(event?.detail?.value ?? 0);
  form.budgetCount = budgetCountOptions[idx] || "1";
};

const submitOrder = async () => {
  const finalServiceTime = serviceTimeText.value;
  const finalBudget = budgetText.value;
  if (!form.orderName.trim() || !finalServiceTime.trim() || !finalBudget.trim() || !form.serviceLocation.address.trim()) {
    uni.showToast({ title: "请先填写完整信息", icon: "none" });
    return;
  }
  const budgetAmountNum = Number(form.budgetAmount);
  const budgetCountNum = Number(form.budgetCount);
  if (!Number.isFinite(budgetAmountNum) || budgetAmountNum <= 0) {
    uni.showToast({ title: "请输入正确价格", icon: "none" });
    return;
  }
  if (!Number.isFinite(budgetCountNum) || budgetCountNum <= 0) {
    uni.showToast({ title: "请输入正确周期数量", icon: "none" });
    return;
  }
  const startMs = parseDateTimeMs(form.startDate, form.startTime);
  const endMs = parseDateTimeMs(form.endDate, form.endTime);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    uni.showToast({ title: "结束时间需晚于开始时间", icon: "none" });
    return;
  }
  if (!hasLocation.value) {
    uni.showToast({ title: "请先选择地图位置", icon: "none" });
    return;
  }
  if (form.petIds.length === 0) {
    uni.showToast({ title: "请至少选择一个宠物", icon: "none" });
    return;
  }

  if (isEditMode.value) {
    await pawsApi.updateOrder(editingOrderId.value, {
      orderName: form.orderName.trim(),
      orderRemark: form.orderRemark.trim(),
      serviceTime: finalServiceTime.trim(),
      budget: finalBudget.trim(),
      serviceLocation: {
        latitude: form.serviceLocation.latitude,
        longitude: form.serviceLocation.longitude,
        address: form.serviceLocation.address.trim()
      },
      petIds: form.petIds
    });
    uni.showToast({ title: "修改成功", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
    return;
  }

  await pawsApi.createOrder({
    orderName: form.orderName.trim(),
    orderRemark: form.orderRemark.trim(),
    serviceTime: finalServiceTime.trim(),
    budget: finalBudget.trim(),
    serviceLocation: {
      latitude: form.serviceLocation.latitude,
      longitude: form.serviceLocation.longitude,
      address: form.serviceLocation.address.trim()
    },
    petIds: form.petIds
  });

  uni.showToast({ title: "发布成功", icon: "none" });
  setTimeout(() => uni.switchTab({ url: "/pages/index/index" }), 300);
};

const goProfile = () => {
  uni.switchTab({ url: "/pages/profile/index" });
};
</script>

<style scoped>
.publish-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: transparent;
}

.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
}

.label {
  display: block;
  font-size: 30rpx;
  color: #355c7d;
  margin-bottom: 12rpx;
  font-weight: 600;
}

.input {
  height: 72rpx;
  line-height: 72rpx;
  font-size: 30rpx;
}

.time-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.time-col {
  min-width: 0;
}

.sub-label {
  display: block;
  margin-bottom: 8rpx;
  margin-top: 6rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.picker-input {
  height: 68rpx;
  line-height: 68rpx;
  border-radius: 12rpx;
  background: #fff6f8;
  padding: 0 16rpx;
  font-size: 30rpx;
  color: #355c7d;
  box-sizing: border-box;
}

.picker-input.mini {
  min-width: 96rpx;
  text-align: center;
  padding: 0 10rpx;
}

.time-preview {
  display: block;
  margin-top: 10rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.budget-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.budget-input {
  flex: 1;
  min-width: 0;
  height: 68rpx;
  line-height: 68rpx;
  border-radius: 12rpx;
  background: #fff6f8;
  padding: 0 16rpx;
  font-size: 30rpx;
  box-sizing: border-box;
}

.budget-unit-sep {
  font-size: 28rpx;
  color: #6d7f97;
  flex-shrink: 0;
}

.budget-picker {
  flex-shrink: 0;
}

.textarea {
  width: 100%;
  min-height: 180rpx;
  font-size: 30rpx;
  line-height: 1.6;
}

.btn-row {
  display: flex;
  gap: 10rpx;
  margin-top: 10rpx;
}

.choose-btn {
  border-radius: 999rpx;
  background: #f67280;
  color: #ffffff;
}

.choose-btn.ghost {
  background: #fff1f4;
  color: #f67280;
}

.coord {
  display: block;
  margin-top: 10rpx;
  font-size: 28rpx;
  color: #355c7d;
}

.counter {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  font-size: 28rpx;
  color: #9aa9bc;
}

.pet-row {
  display: flex;
  align-items: center;
  margin-bottom: 14rpx;
}

.pet-avatar {
  width: 60rpx;
  height: 60rpx;
  border-radius: 10rpx;
  margin-left: 12rpx;
  background: #f3e3e9;
}

.pet-info {
  margin-left: 12rpx;
  flex: 1;
}

.pet-name {
  display: block;
  font-size: 30rpx;
  color: #355c7d;
}

.pet-desc {
  display: block;
  margin-top: 4rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.empty-text {
  display: block;
  font-size: 28rpx;
  color: #9aa9bc;
}

.submit-btn {
  margin-top: 24rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 999rpx;
  background: #f67280;
  font-size: 32rpx;
}

.placeholder {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
  color: #355c7d;
  font-size: 30rpx;
  line-height: 1.6;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
}

.switch-btn {
  margin-top: 12rpx;
  border-radius: 999rpx;
  background: #fff1f4;
  color: #f67280;
}
</style>
