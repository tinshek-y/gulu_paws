<template>
  <view class="profile-page">
    <view class="user-card">
      <image class="avatar" :src="userInfo.avatarUrl || defaultAvatar" mode="aspectFill" />
      <view class="user-meta">
        <text class="nick-name">{{ userInfo.nickName }}</text>
        <button class="login-btn" size="mini" type="primary" @click="handleLoginOrEdit">
          点击登录 / 完善资料
        </button>
      </view>
    </view>

    <view class="identity-card">
      <view class="identity-header">
        <text class="identity-title">当前身份</text>
        <text class="role-tag">{{ roleLabel }}</text>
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

      <text v-else class="identity-desc">你当前是主人身份，可申请切换为托管师。</text>
    </view>

    <uni-list :border="false" class="action-list">
      <uni-list-item title="我的宠物档案" clickable showArrow @click="goPetList" />
      <uni-list-item v-if="isSitter" title="我的接单申请" clickable showArrow @click="goApplyList" />
      <uni-list-item title="⚙️ 完善联系方式（微信号）" clickable showArrow @click="goContactEdit" />
      <uni-list-item
        title="切换身份（申请成为托管师）"
        :rightText="isSitter ? '当前：托管师' : '当前：主人'"
        clickable
        showArrow
        @click="switchRole"
      />
    </uni-list>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

type UserRole = 'OWNER' | 'SITTER';

interface UserInfo {
  nickName: string;
  avatarUrl: string;
  role: UserRole;
  sitterProfile: {
    score: number;
    orderCount: number;
  };
}

const defaultAvatar = '/static/default_avatar.png';

const userInfo = ref<UserInfo>({
  nickName: '未登录',
  avatarUrl: '',
  role: 'OWNER',
  sitterProfile: {
    score: 4.9,
    orderCount: 28
  }
});

const isSitter = computed(() => userInfo.value.role === 'SITTER');
const roleLabel = computed(() => (isSitter.value ? '托管师' : '主人'));

const handleLoginOrEdit = () => {
  uni.showToast({ title: 'Mock：点击登录/完善资料', icon: 'none' });
};

const goPetList = () => {
  uni.navigateTo({ url: '/pages/pet/index' });
};

const goApplyList = () => {
  uni.navigateTo({ url: '/pages/apply/index' });
};

const goContactEdit = () => {
  uni.navigateTo({ url: '/pages/profile/contact' });
};

const switchRole = () => {
  userInfo.value.role = isSitter.value ? 'OWNER' : 'SITTER';
  uni.showToast({
    title: `Mock：已切换为${userInfo.value.role === 'SITTER' ? '托管师' : '主人'}`,
    icon: 'none'
  });
};
</script>

<style scoped>
.profile-page {
  min-height: 100vh;
  padding: 24rpx;
  background: #f5f6f8;
  box-sizing: border-box;
}

.user-card,
.identity-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 28rpx;
  margin-bottom: 20rpx;
}

.user-card {
  display: flex;
  align-items: center;
}

.avatar {
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  background: #eceff3;
  flex-shrink: 0;
}

.user-meta {
  margin-left: 24rpx;
  display: flex;
  flex-direction: column;
}

.nick-name {
  font-size: 34rpx;
  color: #1f2937;
  font-weight: 600;
  margin-bottom: 16rpx;
}

.login-btn {
  margin: 0;
  line-height: 1.6;
}

.identity-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.identity-title {
  font-size: 30rpx;
  color: #111827;
  font-weight: 600;
}

.role-tag {
  font-size: 24rpx;
  color: #2f80ed;
  background: #edf4ff;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
}

.stats-row {
  display: flex;
  gap: 20rpx;
}

.stat-item {
  flex: 1;
  background: #f8fbff;
  border-radius: 12rpx;
  padding: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-value {
  font-size: 34rpx;
  color: #1f2937;
  font-weight: 700;
}

.stat-label,
.identity-desc {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #6b7280;
}

.action-list {
  border-radius: 16rpx;
  overflow: hidden;
}
</style>
