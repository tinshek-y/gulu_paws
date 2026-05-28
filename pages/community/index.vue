<template>
  <view class="community-page">
    <view class="composer-card" v-if="isOwner">
      <textarea
        v-model="draft.content"
        class="composer-input"
        maxlength="2000"
        placeholder="分享你的养宠经验、踩坑总结或实用清单..."
      />
      <input
        v-model="draft.title"
        class="composer-title"
        maxlength="60"
        placeholder="可选标题（最多60字）"
      />
      <view class="composer-foot">
        <text class="counter">{{ draft.content.length }}/2000</text>
        <button class="publish-btn" size="mini" type="primary" :disabled="submitting" @click="submitPost">
          {{ submitting ? "发布中" : "发布" }}
        </button>
      </view>
    </view>

    <view v-else class="readonly-tip">当前身份为托管师，仅可浏览社区内容。</view>

    <view v-if="loading" class="placeholder">加载中...</view>
    <view v-else-if="posts.length === 0" class="placeholder">还没有帖子，快来发第一条吧</view>

    <view v-else class="post-list">
      <view class="post-card" v-for="item in posts" :key="item.id">
        <view class="post-head">
          <image class="avatar" :src="item.authorAvatar || defaultAvatar" mode="aspectFill" />
          <view class="meta">
            <text class="name">{{ item.authorName }}</text>
            <text class="time">{{ item.createTime }}</text>
          </view>
        </view>
        <text v-if="item.title" class="title">{{ item.title }}</text>
        <text class="content">{{ item.content }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { CommunityPostModel } from "../../types/paws";
import { getHitCommunityBlockedKeyword } from "../../utils/community-content-guard";

const defaultAvatar = "/static/default_avatar.png";
const loading = ref(false);
const submitting = ref(false);
const isOwner = ref(false);
const posts = ref<CommunityPostModel[]>([]);
const draft = reactive({
  title: "",
  content: ""
});

const loadData = async () => {
  loading.value = true;
  try {
    const user = await pawsApi.getCurrentUser();
    isOwner.value = user.role === "OWNER";
    posts.value = await pawsApi.getCommunityPosts({ page: 1, pageSize: 50 });
  } catch (error: any) {
    uni.showToast({ title: error?.message || "加载社区失败", icon: "none" });
  } finally {
    loading.value = false;
  }
};

const submitPost = async () => {
  if (!isOwner.value || submitting.value) return;
  const content = String(draft.content || "").trim();
  const title = String(draft.title || "").trim();
  if (!content) {
    uni.showToast({ title: "请输入帖子内容", icon: "none" });
    return;
  }
  const hitKeyword = getHitCommunityBlockedKeyword(`${title}\n${content}`);
  if (hitKeyword) {
    uni.showModal({
      title: "内容不合规",
      content: "发送的帖子内容不合规，请修改后重试",
      showCancel: false
    });
    return;
  }
  submitting.value = true;
  try {
    await pawsApi.createCommunityPost({ title, content, images: [] });
    draft.title = "";
    draft.content = "";
    uni.showToast({ title: "发布成功", icon: "none" });
    await loadData();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "发布失败", icon: "none" });
  } finally {
    submitting.value = false;
  }
};

onShow(() => {
  loadData();
});
</script>

<style scoped>
.community-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: transparent;
}

.composer-card,
.post-card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 20rpx;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
}

.composer-input {
  width: 100%;
  min-height: 180rpx;
  font-size: 30rpx;
  line-height: 1.6;
}

.composer-title {
  margin-top: 12rpx;
  height: 68rpx;
  line-height: 68rpx;
  font-size: 28rpx;
  background: #fff6f8;
  border-radius: 10rpx;
  padding: 0 14rpx;
}

.composer-foot {
  margin-top: 12rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.counter {
  font-size: 26rpx;
  color: #9aa9bc;
}

.publish-btn {
  border-radius: 999rpx;
  background: #f67280;
}

.readonly-tip {
  background: #fff1f4;
  color: #c06c84;
  border-radius: 16rpx;
  padding: 16rpx;
  font-size: 28rpx;
}

.placeholder {
  margin-top: 20rpx;
  text-align: center;
  color: #9aa9bc;
}

.post-list {
  margin-top: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.post-head {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.avatar {
  width: 60rpx;
  height: 60rpx;
  border-radius: 999rpx;
  background: #f3e3e9;
}

.meta {
  min-width: 0;
}

.name {
  display: block;
  font-size: 28rpx;
  color: #355c7d;
  font-weight: 700;
}

.time {
  display: block;
  margin-top: 2rpx;
  font-size: 24rpx;
  color: #9aa9bc;
}

.title {
  display: block;
  margin-top: 10rpx;
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 700;
}

.content {
  display: block;
  margin-top: 8rpx;
  font-size: 28rpx;
  color: #4a5f7a;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
