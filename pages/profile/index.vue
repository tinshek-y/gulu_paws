<template>
  <view class="profile-page">
    <view class="user-card" :class="isSitter ? 'user-card-sitter' : 'user-card-owner'">
      <view class="head-left">
        <image
          class="avatar"
          :src="displayAvatarSrc"
          mode="aspectFill"
          @error="onAvatarError"
          @click="goProfileEdit"
        />
        <view class="user-meta">
          <text class="nick-name">{{ userInfo.nickName || "未设置昵称" }}</text>
          <text class="edit-tip">点击头像编辑资料{{ isSitter ? " / 简历" : "" }}</text>
        </view>
      </view>
      <view class="head-right">
        <text class="role-tag">{{ roleLabel }}身份</text>
        <button class="switch-role-btn" size="mini" @click.stop="switchRole">
          {{ isSitter ? "切换主人" : "切换托管师" }}
        </button>
      </view>
    </view>

    <view class="identity-card">
      <view class="identity-header">
        <text class="identity-title">身份信息</text>
      </view>

      <view v-if="isSitter" class="stats-row">
        <view class="stat-item">
          <text class="stat-value">{{ userInfo.sitterProfile.score.toFixed(1) }}</text>
          <text class="stat-label">历史评分</text>
        </view>
        <view class="stat-item">
          <text class="stat-value">{{ userInfo.sitterProfile.orderCount }}</text>
          <text class="stat-label">接单量</text>
        </view>
      </view>

      <text class="identity-desc">常用地址：{{ userInfo.location.address || "未设置" }}</text>
      <text v-if="isSitter" class="identity-desc">
        简历：{{ userInfo.sitterProfile.resume || "请完善简历，让主人更了解你" }}
      </text>
    </view>

    <view class="action-list">
      <view v-if="!isSitter" class="action-item" @click="goPetList">
        <text class="action-title">我的宠物档案</text>
        <text class="action-arrow"></text>
      </view>
      <view class="action-item" @click="handleWechatBind">
        <view class="action-main">
          <text class="action-title">微信绑定与资料同步</text>
          <text class="action-sub">{{ wechatBindingLabel }}</text>
        </view>
        <text class="action-arrow"></text>
      </view>
      <view v-if="wechatBinding.isBound" class="action-item action-item-danger" @click="handleWechatUnbind">
        <text class="action-title">解除微信绑定</text>
        <text class="action-arrow"></text>
      </view>
      <view class="action-item" @click="goContactEdit">
        <text class="action-title">联系方式（微信 / 手机）</text>
        <text class="action-arrow"></text>
      </view>
      <view class="action-item" @click="goLocationEdit">
        <text class="action-title">地址与地图位置</text>
        <text class="action-arrow"></text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onHide, onShow } from "@dcloudio/uni-app";
import { computed, ref, watch } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { UserProfile, WechatBindingInfo } from "../../types/paws";
import { normalizeImageSrc } from "../../utils/media";

const defaultAvatar = "/static/default_avatar.png";

const userInfo = ref<UserProfile>({
  id: "",
  nickName: "",
  avatarUrl: "",
  role: "OWNER",
  contactWechat: "",
  contactPhone: "",
  location: { latitude: 0, longitude: 0, address: "" },
  sitterProfile: { score: 5, orderCount: 0, resume: "" }
});
const wechatBinding = ref<WechatBindingInfo>({
  isBound: false,
  openIdMasked: "",
  wxNickName: "",
  wxAvatarUrl: "",
  bindTime: "",
  lastLoginTime: ""
});
const bindingLoading = ref(false);
const pageLoadingVisible = ref(false);

const avatarSrc = computed(() => normalizeImageSrc(userInfo.value.avatarUrl, defaultAvatar));
const avatarLoadFailed = ref(false);
const displayAvatarSrc = computed(() => (avatarLoadFailed.value ? defaultAvatar : avatarSrc.value));
watch(avatarSrc, () => {
  avatarLoadFailed.value = false;
});

const isSitter = computed(() => userInfo.value.role === "SITTER");
const roleLabel = computed(() => (isSitter.value ? "托管师" : "主人"));
const wechatBindingLabel = computed(() => {
  if (!wechatBinding.value.isBound) return "未绑定，点击后可绑定并同步头像昵称";
  const openIdText = wechatBinding.value.openIdMasked ? `（${wechatBinding.value.openIdMasked}）` : "";
  return `已绑定${openIdText}，点击可重新同步`;
});

const loadWechatBinding = async () => {
  try {
    wechatBinding.value = await pawsApi.getWechatBindingInfo();
  } catch (error) {
    wechatBinding.value = {
      isBound: false,
      openIdMasked: "",
      wxNickName: "",
      wxAvatarUrl: "",
      bindTime: "",
      lastLoginTime: ""
    };
  }
};

const loadUser = async () => {
  userInfo.value = await pawsApi.getCurrentUser();
  try {
    uni.setTabBarItem({ index: 1, text: userInfo.value.role === "OWNER" ? "沟通" : "订单" });
  } catch (e) {}
  await loadWechatBinding();
};

onShow(() => {
  loadUser();
});

onHide(() => {
  hidePageLoading();
  bindingLoading.value = false;
});

const goProfileEdit = () => uni.navigateTo({ url: "/pages/profile/edit" });
const goPetList = () => uni.navigateTo({ url: "/pages/pet/index" });
const goContactEdit = () => uni.navigateTo({ url: "/pages/profile/contact" });
const goLocationEdit = () => uni.navigateTo({ url: "/pages/profile/location" });

const showPageLoading = (title: string) => {
  if (pageLoadingVisible.value) return;
  pageLoadingVisible.value = true;
  uni.showLoading({ title, mask: true });
};

const hidePageLoading = () => {
  if (!pageLoadingVisible.value) return;
  pageLoadingVisible.value = false;
  uni.hideLoading();
};

const tryGetWechatProfile = async () => {
  const getUserProfile = (uni as any)?.getUserProfile;
  if (typeof getUserProfile !== "function") {
    return { nickName: "", avatarUrl: "" };
  }
  try {
    const res = await new Promise<any>((resolve, reject) => {
      getUserProfile({
        desc: "用于同步微信头像和昵称到当前账号",
        success: (v: any) => resolve(v),
        fail: (e: any) => reject(e)
      });
    });
    return {
      nickName: String(res?.userInfo?.nickName || "").trim(),
      avatarUrl: String(res?.userInfo?.avatarUrl || "").trim()
    };
  } catch (error) {
    return { nickName: "", avatarUrl: "" };
  }
};

const handleWechatBind = async () => {
  if (bindingLoading.value) return;
  bindingLoading.value = true;
  try {
    const profile = await tryGetWechatProfile();
    showPageLoading("绑定中...");
    const result = await pawsApi.bindCurrentUserWechatProfile({
      nickName: profile.nickName,
      avatarUrl: profile.avatarUrl
    });
    userInfo.value = result.user;
    await loadWechatBinding();
    uni.showToast({ title: "微信绑定成功", icon: "none" });
  } catch (error: any) {
    uni.showToast({ title: error?.message || "微信绑定失败", icon: "none" });
  } finally {
    bindingLoading.value = false;
    hidePageLoading();
  }
};

const handleWechatUnbind = () => {
  if (bindingLoading.value) return;
  uni.showModal({
    title: "解除绑定",
    content: "确定要解除当前账号的微信绑定吗？",
    success: async (res) => {
      if (!res.confirm) return;
      bindingLoading.value = true;
      showPageLoading("处理中...");
      try {
        await pawsApi.unbindWechat();
        await loadWechatBinding();
        uni.showToast({ title: "已解除绑定", icon: "none" });
      } catch (error: any) {
        uni.showToast({ title: error?.message || "解除失败", icon: "none" });
      } finally {
        bindingLoading.value = false;
        hidePageLoading();
      }
    }
  });
};

const switchRole = async () => {
  const nextRoleLabel = userInfo.value.role === "OWNER" ? "托管师" : "主人";
  uni.showModal({
    title: "切换身份",
    content: `确定切换到${nextRoleLabel}身份吗？`,
    success: async (res) => {
      if (!res.confirm) return;
      try {
        userInfo.value = await pawsApi.switchCurrentUserRole();
        try {
          uni.setTabBarItem({ index: 1, text: userInfo.value.role === "OWNER" ? "沟通" : "订单" });
        } catch (e) {}
        uni.$emit("role-updated", userInfo.value.role);
        uni.showToast({
          title: userInfo.value.role === "SITTER" ? "已切换为托管师" : "已切换为主人",
          icon: "none"
        });
      } catch (error: any) {
        uni.showToast({ title: error?.message || "切换失败，请稍后重试", icon: "none" });
      }
    }
  });
};

const onAvatarError = () => {
  avatarLoadFailed.value = true;
};
</script>

<style scoped>
.profile-page {
  min-height: 100vh;
  padding: 24rpx;
  background: transparent;
  box-sizing: border-box;
}

.user-card {
  border-radius: 24rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 10rpx 24rpx rgba(246, 114, 128, 0.2);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.user-card-owner {
  background: linear-gradient(140deg, #f46786, #ff7da0);
}

.user-card-sitter {
  background: linear-gradient(140deg, #c06c84, #e0bbe4);
}

.head-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
}

.head-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10rpx;
}

.avatar {
  width: 108rpx;
  height: 108rpx;
  border-radius: 16rpx;
  background: rgba(255, 255, 255, 0.4);
  border: 2rpx solid rgba(255, 255, 255, 0.5);
  flex-shrink: 0;
}

.user-meta {
  margin-left: 18rpx;
  min-width: 0;
}

.nick-name {
  display: block;
  font-size: 34rpx;
  color: #ffffff;
  font-weight: 700;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.edit-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.9);
}

.role-tag {
  font-size: 28rpx;
  color: #ffffff;
  background: rgba(255, 255, 255, 0.22);
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  border-radius: 999rpx;
  padding: 6rpx 14rpx;
}

.switch-role-btn {
  border-radius: 999rpx;
  background: #ffffff;
  color: #c06c84;
  font-size: 26rpx;
  line-height: 1.6;
  padding: 0 16rpx;
}

.identity-card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
}

.identity-header {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  margin-bottom: 14rpx;
}

.identity-title {
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.stats-row {
  display: flex;
  gap: 10rpx;
  margin-bottom: 10rpx;
}

.stat-item {
  flex: 1;
  padding: 14rpx;
  border-radius: 16rpx;
  background: #fff6f8;
}

.stat-value {
  display: block;
  font-size: 32rpx;
  color: #355c7d;
  font-weight: 700;
}

.stat-label,
.identity-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.action-list {
  background: #ffffff;
  border-radius: 24rpx;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
  overflow: hidden;
}

.action-item {
  min-height: 96rpx;
  padding: 0 22rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.action-main {
  min-width: 0;
  flex: 1;
}

.action-title {
  font-size: 30rpx;
  color: #355c7d;
}

.action-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 28rpx;
  color: #9aa9bc;
}

.action-item-danger .action-title {
  color: #f46786;
}

.action-arrow {
  width: 14rpx;
  height: 14rpx;
  border-top: 3rpx solid #9aa9bc;
  border-right: 3rpx solid #9aa9bc;
  transform: rotate(45deg);
  box-sizing: border-box;
  flex-shrink: 0;
}
</style>


