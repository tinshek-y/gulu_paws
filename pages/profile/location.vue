<template>
  <view class="location-page">
    <view class="card">
      <text class="title">常用服务地址</text>
      <text class="tip">主人用于发布订单，托管师用于距离推荐。</text>
      <input v-model="form.address" class="input" placeholder="请输入详细地址" />
      <view class="btn-row">
        <button class="btn" size="mini" @click="chooseLocationByMap">地图选点</button>
        <button class="btn ghost" size="mini" @click="useCurrentLocation">定位当前位置</button>
      </view>
      <text v-if="hasLocation" class="coord">坐标：{{ form.latitude.toFixed(5) }}, {{ form.longitude.toFixed(5) }}</text>
    </view>

    <view v-if="hasLocation" class="card map-wrap">
      <map class="map" :latitude="form.latitude" :longitude="form.longitude" :markers="markers" :scale="14" @tap="chooseLocationByMap" />
      <text class="map-tip">点击地图可重新选点</text>
    </view>

    <button class="save-btn" type="primary" @click="saveLocation">保存地址</button>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { computed, reactive } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { LocationPoint } from "../../types/paws";

const form = reactive<LocationPoint>({ latitude: 0, longitude: 0, address: "" });
const hasLocation = computed(() => {
  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
});
const markers = computed(() => {
  if (!hasLocation.value) return [];
  return [{ id: 1, latitude: form.latitude, longitude: form.longitude, title: "我的位置", width: 24, height: 24 }];
});

const loadData = async () => {
  const user = await pawsApi.getCurrentUser();
  form.latitude = user.location?.latitude || 0;
  form.longitude = user.location?.longitude || 0;
  form.address = user.location?.address || "";
};

onShow(() => {
  loadData();
});

const chooseLocationByMap = () => {
  uni.chooseLocation({
    success: (res) => {
      const latitude = Number((res as any)?.latitude);
      const longitude = Number((res as any)?.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
      form.latitude = latitude;
      form.longitude = longitude;
      form.address = res.address || res.name || form.address;
    },
    fail: (error: any) => {
      const msg = String(error?.errMsg || "");
      if (msg.includes("cancel")) return;
      uni.showToast({ title: "地图选点失败，请检查定位权限", icon: "none" });
    }
  });
};

const useCurrentLocation = () => {
  uni.getLocation({
    type: "gcj02",
    success: (res) => {
      const latitude = Number((res as any)?.latitude);
      const longitude = Number((res as any)?.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
      form.latitude = latitude;
      form.longitude = longitude;
      if (!form.address) form.address = `纬度${latitude.toFixed(5)} 经度${longitude.toFixed(5)}`;
    },
    fail: (error: any) => {
      const msg = String(error?.errMsg || "");
      if (msg.includes("cancel")) return;
      uni.showToast({ title: "定位失败，请开启定位权限", icon: "none" });
    }
  });
};

const saveLocation = async () => {
  if (!form.address.trim()) {
    uni.showToast({ title: "请先填写地址", icon: "none" });
    return;
  }
  if (!hasLocation.value) {
    uni.showToast({ title: "请先在地图选点", icon: "none" });
    return;
  }
  await pawsApi.updateCurrentUserLocation({ latitude: form.latitude, longitude: form.longitude, address: form.address.trim() });
  uni.$emit("location-updated");
  uni.showToast({ title: "地址已保存", icon: "none" });
  setTimeout(() => uni.navigateBack(), 300);
};
</script>

<style scoped>
.location-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; background: transparent; }
.card { background: #fff; border-radius: 24rpx; padding: 22rpx; margin-bottom: 16rpx; box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2); }
.title { display: block; font-size: 32rpx; color: #355c7d; font-weight: 700; }
.tip { display: block; margin-top: 6rpx; font-size: 28rpx; color: #6d7f97; }
.input { margin-top: 14rpx; height: 72rpx; line-height: 72rpx; font-size: 30rpx; }
.btn-row { margin-top: 12rpx; display: flex; gap: 10rpx; }
.btn { border-radius: 999rpx; background: #f67280; color: #fff; }
.btn.ghost { background: #fff1f4; color: #f67280; }
.coord { margin-top: 10rpx; display: block; font-size: 28rpx; color: #355c7d; }
.map-wrap { overflow: hidden; }
.map { width: 100%; height: 360rpx; border-radius: 16rpx; }
.map-tip { margin-top: 8rpx; display: block; text-align: center; font-size: 26rpx; color: #9aa9bc; }
.save-btn { margin-top: 8rpx; height: 84rpx; line-height: 84rpx; border-radius: 999rpx; background: #f67280; }
</style>
