<template>
  <view class="home-page" :class="isOwner ? 'theme-owner' : 'theme-sitter'">
    <view class="greet-bar">
      <view class="greet-left">
        <image
          class="greet-avatar"
          :src="avatarLoadFailedMap['greet-avatar'] ? defaultAvatar : currentUser?.avatarUrl || defaultAvatar"
          mode="aspectFill"
          @error="markAvatarError('greet-avatar')"
        />
        <view class="greet-texts">
          <text class="greet-line">{{ greeting }}，{{ currentUser?.nickName || "Yuki" }}</text>
          <text class="greet-sub">{{ isOwner ? "主人身份" : "托管师身份" }}</text>
        </view>
      </view>
    </view>

    <button v-if="isOwner" class="publish-btn" type="primary" @click="goPublish">+ 发布托管需求</button>

    <view v-if="isOwner" class="stats-float">
      <view class="stat-cell">
        <text class="stat-value">{{ ownerCards.length }}</text>
        <text class="stat-label">我的订单</text>
      </view>
      <view class="stat-cell">
        <text class="stat-value">{{ totalApplicants }}</text>
        <text class="stat-label">累计申请</text>
      </view>
    </view>

    <view v-if="isOwner && ownerCards.length" class="owner-filter-row">
      <view
        v-for="f in ownerStatusFilters"
        :key="f.value"
        class="owner-filter-pill"
        :class="{ active: ownerStatusFilter === f.value }"
        @click="ownerStatusFilter = f.value"
      >
        {{ f.label }}
      </view>
    </view>

    <view v-if="!isOwner" class="location-row">
      <text class="location-title">当前位置：{{ currentLocation }}</text>
      <button class="location-btn" size="mini" @click="goLocationEdit">修改</button>
    </view>

    <view v-if="loading" class="placeholder">加载中...</view>
    <view v-else-if="isOwner && ownerCards.length === 0" class="placeholder">你还没有发布订单</view>
    <view v-else-if="isOwner && filteredOwnerCards.length === 0" class="placeholder">该分类下暂无订单</view>
    <view v-else-if="!isOwner && sitterCards.length === 0" class="placeholder">附近暂无可申请订单</view>
    <view v-else-if="!isOwner && filteredSitterCards.length === 0" class="placeholder">该分类下暂无订单</view>

    <!-- 主人卡片 -->
    <view v-if="isOwner && ownerCards.length" class="card-list">
      <view class="biz-card owner-card" v-for="item in filteredOwnerCards" :key="item.id" @click="goOrderDetail(item.id)">
        <view class="owner-top">
          <image
            class="pet-mini-avatar"
            :src="avatarLoadFailedMap[`pet-mini-avatar-${item.id}`] ? defaultPetImage : item.petCoverUrl || defaultPetImage"
            mode="aspectFill"
            @error="markAvatarError(`pet-mini-avatar-${item.id}`)"
          />
          <view class="owner-main">
            <view class="owner-head">
              <text class="owner-head-title">{{ item.orderName || "宠物上门照护" }}</text>
              <text class="status-pill" :style="getStatusPillStyle(item.status)">
                {{ getOrderStatusLabel(item.status) }}
              </text>
            </view>
            <text class="card-title">{{ item.serviceTime }}</text>
            <text class="card-sub">宠物：{{ item.petSummary }}</text>
            <text v-if="item.serviceLocation" class="card-sub ellipsis">地址：{{ item.serviceLocation.address }}</text>
            <text v-if="item.orderRemark" class="card-sub ellipsis">备注：{{ item.orderRemark }}</text>
            <view class="card-foot">
              <text class="price">{{ item.budgetText }}</text>
              <view class="card-foot-right">
                <text class="soft-tag">申请 {{ item.applicantCount || 0 }} 人</text>
                <button v-if="item.serviceLocation" class="addr-btn" size="mini" @click.stop="openAddressInMap(item.serviceLocation)">
                  地址导航
                </button>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 托管师卡片 -->
    <scroll-view v-if="!isOwner && sitterCards.length" class="sitter-filter-scroll" scroll-x>
      <view class="sitter-filter-row">
        <view
          v-for="f in sitterTypeFilters"
          :key="f.value"
          class="sitter-filter-pill"
          :class="{ active: sitterPetFilter === f.value }"
          @click="sitterPetFilter = f.value"
        >
          {{ f.label }}
        </view>
      </view>
    </scroll-view>

    <view v-if="!isOwner && sitterCards.length" class="card-list">
      <view class="biz-card sitter-card" v-for="item in filteredSitterCards" :key="item.id" @click="goOrderDetail(item.id)">
        <view class="line-1">
          <image
            class="pet-main-avatar"
            :src="
              avatarLoadFailedMap[`pet-main-avatar-${item.id}`]
                ? defaultPetImage
                : item.pets[0]?.coverUrl || defaultPetImage
            "
            mode="aspectFill"
            @error="markAvatarError(`pet-main-avatar-${item.id}`)"
          />
          <view class="line-1-main">
            <text class="sitter-title">{{ item.orderName || "宠物上门照护" }}</text>
            <text class="sitter-price">{{ item.budgetText }}</text>
          </view>
        </view>

        <view class="line-2">
          <view class="core-meta">
            <text class="meta-text">{{ item.serviceTime }}</text>
            <text class="meta-text ellipsis">地址：{{ item.serviceLocation.address }}</text>
            <text v-if="item.orderRemark" class="meta-text ellipsis">备注：{{ item.orderRemark }}</text>
          </view>
        </view>

        <view class="line-3">
          <view class="tag-chip" v-for="tag in buildSitterTags(item)" :key="`${item.id}-${tag}`">
            {{ tag }}
          </view>
        </view>

        <view class="line-4">
          <view class="publisher-info">
            <image
              class="owner-avatar"
              :src="avatarLoadFailedMap[`owner-avatar-${item.id}`] ? defaultAvatar : item.publisherAvatar || defaultAvatar"
              mode="aspectFill"
              @error="markAvatarError(`owner-avatar-${item.id}`)"
            />
            <text class="owner-name">{{ item.publisherName }}</text>
          </view>
          <view class="line-4-right">
            <text class="distance">{{ item.distanceText }}</text>
            <button class="addr-btn" size="mini" @click.stop="openAddressInMap(item.serviceLocation)">
              地址导航
            </button>
          </view>
        </view>

        <view class="actions">
          <button
            class="apply-btn"
            size="mini"
            :disabled="!item.publisherId || item.hasApplied || isSelfPublishedOrder(item)"
            :type="item.hasApplied || !item.publisherId || isSelfPublishedOrder(item) ? 'default' : 'primary'"
            @click.stop="applyOrder(item)"
          >
            {{
              !item.publisherId
                ? "\u4e0d\u53ef\u7533\u8bf7"
                : isSelfPublishedOrder(item)
                  ? "\u6211\u7684\u8ba2\u5355"
                  : item.hasApplied
                    ? "\u5df2\u7533\u8bf7"
                    : "\u7acb\u5373\u7533\u8bf7"
            }}
          </button>
        </view>
      </view>
    </view>

    <view v-if="showFirstLoginAuthModal" class="auth-modal-mask">
      <view class="auth-modal-card">
        <text class="auth-modal-title">同步微信头像和昵称</text>
        <text class="auth-modal-desc">首次登录建议授权，便于展示真实头像与昵称。</text>
        <view class="auth-modal-actions">
          <button class="auth-modal-btn ghost" :disabled="authModalLoading" @click="skipFirstLoginAuth">
            暂不授权
          </button>
          <button
            class="auth-modal-btn"
            type="primary"
            :loading="authModalLoading"
            :disabled="authModalLoading"
            @click="confirmFirstLoginAuth"
          >
            立即授权
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad, onShow, onUnload } from "@dcloudio/uni-app";
import { computed, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type {
  LocationPoint,
  OrderListItem,
  OrderStatus,
  RequirementCard,
  UserProfile
} from "../../types/paws";
import { getOrderStatusLabel } from "../../utils/order";

const defaultAvatar = "/static/default_avatar.png";
const defaultPetImage = "/static/logo.png";
const loading = ref(false);
const currentUser = ref<UserProfile | null>(null);
const ownerCards = ref<OrderListItem[]>([]);
const sitterCards = ref<RequirementCard[]>([]);
const avatarLoadFailedMap = ref<Record<string, boolean>>({});
const sitterPetFilter = ref<"ALL" | "CAT" | "DOG" | "OTHER">("ALL");
const ownerStatusFilter = ref<"ALL" | OrderStatus>("ALL");
const showFirstLoginAuthModal = ref(false);
const authModalLoading = ref(false);
const FIRST_LOGIN_AUTH_PROMPT_KEY = "PAWS_FIRST_LOGIN_AUTH_PROMPT_V1";
const markAvatarError = (key: string) => {
  if (!key) return;
  avatarLoadFailedMap.value[key] = true;
};

const ownerStatusFilters: Array<{ value: "ALL" | OrderStatus; label: string }> = [
  { value: "ALL", label: "\u5168\u90e8" },
  { value: "PENDING", label: "\u62db\u52df\u4e2d" },
  { value: "MATCHED", label: "\u5df2\u5339\u914d" },
  { value: "IN_PROGRESS", label: "\u670d\u52a1\u4e2d" },
  { value: "COMPLETED", label: "\u5df2\u5b8c\u6210/\u53d6\u6d88" }
];

const sitterTypeFilters = [
  { value: "ALL", label: "全部" },
  { value: "DOG", label: "狗狗" },
  { value: "CAT", label: "猫咪" },
  { value: "OTHER", label: "其他" }
] as const;

const isOwner = computed(() => currentUser.value?.role === "OWNER");
const currentLocation = computed(() => currentUser.value?.location?.address || "未设置");
const totalApplicants = computed(() => ownerCards.value.reduce((t, i) => t + (i.applicantCount || 0), 0));
const filteredOwnerCards = computed(() => {
  if (ownerStatusFilter.value === "ALL") return ownerCards.value;
  if (ownerStatusFilter.value === "PENDING") {
    return ownerCards.value.filter((item) => ["PENDING", "APPLYING"].includes(item.status));
  }
  if (ownerStatusFilter.value === "COMPLETED") {
    return ownerCards.value.filter((item) => ["COMPLETED", "CANCELLED"].includes(item.status));
  }
  return ownerCards.value.filter((item) => item.status === ownerStatusFilter.value);
});
const filteredSitterCards = computed(() => {
  if (sitterPetFilter.value === "ALL") return sitterCards.value;
  return sitterCards.value.filter((item) => item.pets.some((pet) => pet.type === sitterPetFilter.value));
});

const greeting = computed(() => {
  const h = new Date().getHours();
  if (h < 12) return "早上好";
  if (h < 18) return "下午好";
  return "晚上好";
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

const applyThemeToTabbar = () => {
  try {
    uni.setTabBarStyle({
      color: "#9AA9BC",
      selectedColor: isOwner.value ? "#F67280" : "#C06C84",
      backgroundColor: "#FFFFFF",
      borderStyle: "white"
    });
    uni.setTabBarItem({ index: 0, text: "首页" });
    uni.setTabBarItem({ index: 1, text: isOwner.value ? "沟通" : "订单" });
    uni.setTabBarItem({ index: 2, text: "社区" });
    uni.setTabBarItem({ index: 3, text: "我的" });
  } catch (e) {}
};

const toRequirementFromOrderItem = (item: OrderListItem): RequirementCard => ({
  id: item.id,
  orderNo: item.orderNo,
  orderName: item.orderName || "宠物上门照护",
  orderRemark: item.orderRemark || "",
  status: item.status,
  publisherName: item.ownerName,
  publisherAvatar: item.ownerAvatar,
  publisherId: "",
  hasApplied: true,
  distanceText: item.distanceText || "--",
  distanceKm: Number(item.distanceText?.replace("km", "")) || 0,
  serviceTime: item.serviceTime,
  petSummary: item.petSummary,
  budgetText: item.budgetText,
  serviceLocation:
    item.serviceLocation || {
      latitude: currentUser.value?.location?.latitude || 0,
      longitude: currentUser.value?.location?.longitude || 0,
      address: currentUser.value?.location?.address || ""
    },
  sitterLocation: currentUser.value?.location || { latitude: 0, longitude: 0, address: "" },
  pets: [
    {
      id: `${item.id}_pet`,
      name: "宠物",
      type: "OTHER",
      avatarUrl: item.petCoverUrl || defaultPetImage,
      coverUrl: item.petCoverUrl || defaultPetImage
    }
  ]
});

const hasHandledFirstLoginAuthPrompt = () => {
  try {
    return Boolean(uni.getStorageSync(FIRST_LOGIN_AUTH_PROMPT_KEY));
  } catch (e) {
    return false;
  }
};

const markFirstLoginAuthPromptHandled = () => {
  try {
    uni.setStorageSync(FIRST_LOGIN_AUTH_PROMPT_KEY, "1");
  } catch (e) {}
};

const maybeShowFirstLoginAuthPrompt = async () => {
  if (showFirstLoginAuthModal.value || authModalLoading.value) return;
  if (!currentUser.value) return;
  if (hasHandledFirstLoginAuthPrompt()) return;
  try {
    const binding = await pawsApi.getWechatBindingInfo();
    if (binding.isBound) {
      markFirstLoginAuthPromptHandled();
      return;
    }
  } catch (e) {}
  showFirstLoginAuthModal.value = true;
};

const skipFirstLoginAuth = () => {
  showFirstLoginAuthModal.value = false;
  markFirstLoginAuthPromptHandled();
};

const confirmFirstLoginAuth = async () => {
  if (authModalLoading.value) return;
  const getUserProfile = (uni as any)?.getUserProfile;
  if (typeof getUserProfile !== "function") {
    uni.showToast({ title: "Current version does not support this authorization method", icon: "none" });
    return;
  }

  authModalLoading.value = true;
  try {
    const profile = await new Promise<{ nickName: string; avatarUrl: string }>((resolve, reject) => {
      getUserProfile({
        desc: "Sync WeChat avatar and nickname",
        success: (res: any) =>
          resolve({
            nickName: String(res?.userInfo?.nickName || "").trim(),
            avatarUrl: String(res?.userInfo?.avatarUrl || "").trim()
          }),
        fail: (error: any) => reject(error)
      });
    });

    const result = await pawsApi.bindCurrentUserWechatProfile({
      nickName: profile.nickName,
      avatarUrl: profile.avatarUrl
    });
    currentUser.value = result.user;
    showFirstLoginAuthModal.value = false;
    markFirstLoginAuthPromptHandled();
    uni.$emit("profile-updated");
    uni.showToast({ title: "Synced WeChat avatar and nickname", icon: "none" });
  } catch (error: any) {
    const message = String(error?.errMsg || error?.message || "");
    if (!message.includes("deny") && !message.includes("cancel")) {
      uni.showToast({ title: message || "Authorization failed, please retry", icon: "none" });
    }
  } finally {
    authModalLoading.value = false;
  }
};

const loadData = async () => {
  loading.value = true;
  try {
    avatarLoadFailedMap.value = {};
    currentUser.value = await pawsApi.getCurrentUser();
    if (currentUser.value.role === "OWNER") {
      ownerCards.value = await pawsApi.getOwnerOrderList();
      ownerStatusFilter.value = "ALL";
      sitterCards.value = [];
    } else {
      const [requirements, board] = await Promise.all([
        pawsApi.getSitterHomeRequirements(),
        pawsApi.getSitterOrderBoard()
      ]);
      sitterCards.value = requirements.length
        ? requirements
        : [...board.accepted, ...board.applied].map(toRequirementFromOrderItem);
      sitterPetFilter.value = "ALL";
      ownerCards.value = [];
    }
    applyThemeToTabbar();
    await maybeShowFirstLoginAuthPrompt();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "加载失败", icon: "none" });
  } finally {
    loading.value = false;
  }
};

const petTypeLabel = (type: "CAT" | "DOG" | "OTHER") => {
  if (type === "CAT") return "猫";
  if (type === "DOG") return "狗";
  return "其他";
};

const buildSitterTags = (item: RequirementCard) => {
  const typeSet = Array.from(new Set(item.pets.map((pet) => pet.type))).map((t) => `${petTypeLabel(t)}类`);
  const petNames = item.pets.slice(0, 2).map((pet) => pet.name);
  const tags = [...typeSet, ...petNames, "上门喂养"];
  return tags.slice(0, 4);
};

const isSelfPublishedOrder = (item: RequirementCard) =>
  Boolean(currentUser.value && item.publisherId && item.publisherId === currentUser.value.id);

onShow(loadData);

const refreshByEvent = () => loadData();

onLoad(() => {
  uni.$on("role-updated", refreshByEvent);
  uni.$on("location-updated", refreshByEvent);
  uni.$on("profile-updated", refreshByEvent);
});

onUnload(() => {
  uni.$off("role-updated", refreshByEvent);
  uni.$off("location-updated", refreshByEvent);
  uni.$off("profile-updated", refreshByEvent);
});

const goPublish = () => uni.navigateTo({ url: "/pages/publish/index" });
const goOrderDetail = (id: string) => uni.navigateTo({ url: `/pages/order/detail?id=${id}` });
const goLocationEdit = () => uni.navigateTo({ url: "/pages/profile/location" });

const applyOrder = async (item: RequirementCard) => {
  if (item.hasApplied || !item.publisherId || isSelfPublishedOrder(item)) return;
  await pawsApi.applyOrder(item.id, "我在附近，可以马上上门");
  uni.showToast({ title: "申请已提交", icon: "none" });
  loadData();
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
</script>

<style scoped>
.home-page {
  min-height: 100vh;
  padding: 24rpx;
  background: transparent;
  box-sizing: border-box;
}

.theme-owner {
  --accent: #f67280;
  --accent-soft: #fff1f4;
  --shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
  --greet-bg: linear-gradient(135deg, #fff6f8, #ffffff);
}

.theme-sitter {
  --accent: #c06c84;
  --accent-soft: #f7eef9;
  --shadow: 0 4px 12px rgba(224, 187, 228, 0.25);
  --greet-bg: linear-gradient(135deg, #faf3ff, #ffffff);
}

.greet-bar {
  background: var(--greet-bg);
  border-radius: 12rpx;
  padding: 16rpx 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: var(--shadow);
}

.greet-left {
  display: flex;
  align-items: center;
  min-width: 0;
}

.greet-avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 14rpx;
  background: #f3e3e9;
}

.greet-texts {
  margin-left: 12rpx;
  min-width: 0;
}

.greet-line {
  display: block;
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.greet-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.publish-btn {
  margin-top: 14rpx;
  border-radius: 999rpx;
  background: #f67280;
}

.stats-float {
  margin-top: 14rpx;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 18rpx;
  display: flex;
  gap: 10rpx;
  box-shadow: var(--shadow);
}

.stat-cell {
  flex: 1;
}

.stat-value {
  display: block;
  font-size: 36rpx;
  color: #355c7d;
  font-weight: 800;
}

.stat-label {
  display: block;
  margin-top: 4rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.owner-filter-row {
  margin-top: 12rpx;
  display: flex;
  gap: 10rpx;
  flex-wrap: wrap;
}

.owner-filter-pill {
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  font-size: 28rpx;
  color: #6d7f97;
  background: #ffffff;
  border: 1rpx solid #f0f1f2;
}

.owner-filter-pill.active {
  background: #fff0f3;
  color: #f67280;
  border-color: #ffd1dc;
}

.location-row {
  margin-top: 14rpx;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 12rpx 14rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.04);
}

.location-title {
  font-size: 28rpx;
  color: #355c7d;
}

.location-btn {
  border-radius: 999rpx;
  background: #ffffff;
  color: var(--accent);
}

.placeholder {
  margin-top: 16rpx;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 36rpx 24rpx;
  text-align: center;
  color: #6d7f97;
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.04);
}

.card-list {
  margin-top: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.biz-card {
  background: #ffffff;
  border-radius: 12rpx;
  box-shadow: 0 2px 10px rgba(17, 24, 39, 0.05);
}

.owner-card {
  padding: 16rpx 16rpx 10rpx;
}

.owner-top {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}

.pet-mini-avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 999rpx;
  background: #f3e3e9;
  border: 2rpx solid #fff1f4;
  flex-shrink: 0;
}

.owner-main {
  flex: 1;
  min-width: 0;
}

.owner-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.owner-head-title {
  font-size: 28rpx;
  color: #355c7d;
  font-weight: 700;
}

.status-pill {
  font-size: 26rpx;
  border-radius: 999rpx;
  padding: 4rpx 12rpx;
  flex-shrink: 0;
}

.card-title {
  margin-top: 8rpx;
  display: block;
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.card-sub {
  margin-top: 4rpx;
  display: block;
  font-size: 28rpx;
  color: #6d7f97;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-foot {
  margin-top: 10rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-foot-right {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.price {
  font-size: 36rpx;
  color: #ff8a5b;
  font-weight: 800;
}

.soft-tag {
  font-size: 26rpx;
  color: #6d7f97;
  background: #fff6f8;
  border-radius: 999rpx;
  padding: 4rpx 12rpx;
}

.sitter-filter-scroll {
  margin-top: 12rpx;
  white-space: nowrap;
}

.sitter-filter-row {
  display: inline-flex;
  gap: 10rpx;
  padding-right: 10rpx;
}

.sitter-filter-pill {
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  font-size: 28rpx;
  color: #666666;
  background: #ffffff;
  border: 1rpx solid #f0f1f2;
}

.sitter-filter-pill.active {
  background: #fff0f3;
  color: #c06c84;
  border-color: #ffd1dc;
}

.sitter-card {
  padding: 16rpx;
}

.line-1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pet-main-avatar {
  width: 62rpx;
  height: 62rpx;
  border-radius: 999rpx;
  background: #f3e3e9;
  flex-shrink: 0;
}

.line-1-main {
  margin-left: 12rpx;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.sitter-title {
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.sitter-price {
  font-size: 36rpx;
  color: #ff7a9e;
  font-weight: 800;
}

.line-2 {
  margin-top: 10rpx;
  display: block;
}

.core-meta {
  flex: 1;
  min-width: 0;
}

.meta-text {
  display: block;
  font-size: 28rpx;
  color: #666666;
  margin-top: 4rpx;
}

.line-3 {
  margin-top: 10rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.tag-chip {
  font-size: 26rpx;
  color: #c06c84;
  background: #fff0f3;
  border-radius: 999rpx;
  padding: 4rpx 12rpx;
}

.line-4 {
  margin-top: 12rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.line-4-right {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.publisher-info {
  display: flex;
  align-items: center;
}

.owner-avatar {
  width: 42rpx;
  height: 42rpx;
  border-radius: 999rpx;
  background: #f3e3e9;
  margin-right: 8rpx;
}

.owner-name {
  font-size: 28rpx;
  color: #355c7d;
  font-weight: 600;
}

.distance {
  font-size: 27rpx;
  color: #666666;
}

.addr-btn {
  border-radius: 999rpx;
  background: #fff1f4;
  color: var(--accent);
  font-size: 26rpx;
  line-height: 1.6;
}

.actions {
  margin-top: 10rpx;
  display: flex;
  gap: 10rpx;
}

.apply-btn,
.chat-btn {
  flex: 1;
  border-radius: 12rpx;
}

.chat-btn {
  background: #fff1f4;
  color: var(--accent);
}

.auth-modal-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28rpx;
  box-sizing: border-box;
}

.auth-modal-card {
  width: 100%;
  max-width: 620rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 28rpx 24rpx;
}

.auth-modal-title {
  display: block;
  font-size: 34rpx;
  color: #355c7d;
  font-weight: 700;
}

.auth-modal-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 28rpx;
  color: #6d7f97;
  line-height: 1.6;
}

.auth-modal-actions {
  margin-top: 24rpx;
  display: flex;
  gap: 12rpx;
}

.auth-modal-btn {
  flex: 1;
  border-radius: 12rpx;
}

.auth-modal-btn.ghost {
  color: #355c7d;
  background: #f5f7fb;
}
</style>



