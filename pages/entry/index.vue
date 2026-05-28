<template>
  <view class="entry-page">
    <view class="hero-card">
      <text class="hero-title">咕噜上门</text>
      <text class="hero-desc">请选择进入身份</text>
    </view>

    <view class="entry-actions">
      <button class="entry-btn owner" :loading="submittingRole === 'OWNER'" @click="enterAsOwner">
        我是主人
      </button>
      <button class="entry-btn sitter" :loading="submittingRole === 'SITTER'" @click="enterAsSitter">
        我是托管师
      </button>
    </view>

    <view class="admin-panel">
      <text class="admin-title">后台入口</text>
      <button class="admin-btn" @click="goAdminLogin">我是管理员</button>
    </view>
  </view>
</template>

<script>
import { pawsApi } from "../../services/paws-api";

export default {
  data() {
    return {
      submittingRole: ""
    };
  },
  methods: {
    async enterUserFlow(role) {
      if (this.submittingRole) return;
      this.submittingRole = role;
      try {
        await pawsApi.setCurrentUserRole(role);
        uni.switchTab({ url: "/pages/index/index" });
      } catch (error) {
        uni.showToast({
          title: (error && error.message) || "进入失败",
          icon: "none"
        });
      } finally {
        this.submittingRole = "";
      }
    },
    enterAsOwner() {
      this.enterUserFlow("OWNER");
    },
    enterAsSitter() {
      this.enterUserFlow("SITTER");
    },
    goAdminLogin() {
      uni.navigateTo({ url: "/pages/admin/login" });
    }
  }
};
</script>

<style scoped>
.entry-page {
  min-height: 100vh;
  padding: 32rpx 28rpx;
  box-sizing: border-box;
  background:
    radial-gradient(circle at top left, rgba(246, 114, 128, 0.18), transparent 36%),
    radial-gradient(circle at bottom right, rgba(53, 92, 125, 0.18), transparent 38%),
    linear-gradient(160deg, #fff8f8, #fff2f5 55%, #fdfdfd);
}

.hero-card,
.admin-panel {
  background: rgba(255, 255, 255, 0.92);
  border-radius: 28rpx;
  padding: 28rpx 24rpx;
  box-shadow: 0 16rpx 40rpx rgba(53, 92, 125, 0.08);
}

.hero-title {
  display: block;
  font-size: 42rpx;
  color: #355c7d;
  font-weight: 800;
}

.hero-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.entry-actions {
  margin-top: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.entry-btn {
  height: 96rpx;
  line-height: 96rpx;
  border-radius: 999rpx;
  font-size: 32rpx;
  font-weight: 700;
  border: none;
}

.entry-btn.owner {
  color: #ffffff;
  background: linear-gradient(135deg, #f67280, #ff9070);
}

.entry-btn.sitter {
  color: #ffffff;
  background: linear-gradient(135deg, #355c7d, #6c5b7b);
}

.admin-panel {
  margin-top: 40rpx;
}

.admin-title {
  display: block;
  font-size: 28rpx;
  color: #6d7f97;
}

.admin-btn {
  margin-top: 18rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 20rpx;
  background: #f4f7fb;
  color: #355c7d;
  font-size: 30rpx;
  font-weight: 700;
}
</style>
