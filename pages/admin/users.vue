<template>
  <view class="admin-page">
    <view class="top-bar">
      <view>
        <text class="page-title">后台管理</text>
        <text class="page-desc">按业务对象管理用户、订单和社区内容</text>
      </view>
      <button class="ghost-btn" size="mini" @click="goAccounts">管理员账户</button>
    </view>

    <view class="module-tabs">
      <view
        v-for="item in moduleTabs"
        :key="item.value"
        class="module-tab"
        :class="{ active: activeModule === item.value }"
        @click="activeModule = item.value"
      >
        {{ item.label }}
      </view>
    </view>

    <view v-if="activeModule === 'users'" class="card">
      <text class="section-title">用户信息管理</text>
      <input
        v-model="userKeyword"
        class="input"
        placeholder="搜索昵称 / 手机号 / 微信号"
        confirm-type="search"
        @confirm="loadUsers"
      />
      <view class="filter-row">
        <view
          v-for="item in userRoleFilters"
          :key="item.value"
          class="filter-pill"
          :class="{ active: userRoleFilter === item.value }"
          @click="changeUserRole(item.value)"
        >
          {{ item.label }}
        </view>
      </view>
      <view v-if="userLoading" class="placeholder">加载中...</view>
      <view v-else-if="users.length === 0" class="placeholder">暂无用户</view>
      <view v-else class="list-block">
        <view class="list-card" v-for="item in users" :key="item.id" @click="goUserDetail(item.id)">
          <view class="row-between">
            <view>
              <text class="card-title">{{ item.nickName || '未命名用户' }}</text>
              <text class="card-sub">{{ item.role === 'OWNER' ? '主人' : '托管师' }} / {{ item.id }}</text>
            </view>
            <text class="link-text">编辑</text>
          </view>
          <text class="card-line">{{ item.location?.address || '未设置地址' }}</text>
          <text class="card-line">{{ item.contactPhone || '未填手机号' }} / {{ item.contactWechat || '未填微信号' }}</text>
          <view class="stats-row">
            <text class="mini-tag">宠物 {{ item.stats.petCount }}</text>
            <text class="mini-tag">发单 {{ item.stats.ownerOrderCount }}</text>
            <text class="mini-tag">完成 {{ item.stats.completedServiceCount }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-else-if="activeModule === 'orders'" class="card">
      <text class="section-title">订单信息管理</text>
      <input
        v-model="orderKeyword"
        class="input"
        placeholder="搜索订单号 / 主人 / 托管师 / 宠物"
        confirm-type="search"
        @confirm="loadOrders"
      />
      <view class="filter-row">
        <view
          v-for="item in orderStatusFilters"
          :key="item.value"
          class="filter-pill"
          :class="{ active: orderStatusFilter === item.value }"
          @click="changeOrderStatus(item.value)"
        >
          {{ item.label }}
        </view>
      </view>
      <view v-if="orderLoading" class="placeholder">加载中...</view>
      <view v-else-if="orders.length === 0" class="placeholder">暂无订单</view>
      <view v-else class="list-block">
        <view class="list-card" v-for="item in orders" :key="item.id" @click="goOrderDetail(item.id)">
          <view class="row-between">
            <view>
              <text class="card-title">{{ item.orderNo }}</text>
              <text class="card-sub">{{ item.orderName }}</text>
            </view>
            <text class="status-tag">{{ item.status }}</text>
          </view>
          <text class="card-line">主人：{{ item.ownerName || '-' }} / {{ item.ownerId || '-' }}</text>
          <text class="card-line">托管师：{{ item.selectedSitterName || '未分配' }} / {{ item.selectedSitterId || '-' }}</text>
          <text class="card-line">宠物：{{ item.petNames.join('、') || '未关联' }}</text>
          <text class="card-line">{{ item.serviceTime }} / {{ item.budget || '-' }}</text>
        </view>
      </view>
    </view>

    <view v-else class="card">
      <text class="section-title">社区帖子管理</text>
      <input
        v-model="postKeyword"
        class="input"
        placeholder="搜索标题 / 内容 / 发帖人"
        confirm-type="search"
        @confirm="loadPosts"
      />
      <view v-if="postLoading" class="placeholder">加载中...</view>
      <view v-else-if="posts.length === 0" class="placeholder">暂无帖子</view>
      <view v-else class="list-block">
        <view class="list-card" v-for="item in posts" :key="item.id">
          <view class="row-between top-align">
            <view class="flex-1">
              <text class="card-title">{{ item.title || '无标题' }}</text>
              <text class="card-sub">{{ item.authorName }} / {{ item.authorId }}</text>
            </view>
            <button class="danger-btn" size="mini" @click.stop="deletePost(item)">删除</button>
          </view>
          <text class="card-line clamp-2">{{ item.content }}</text>
          <text class="card-line">{{ item.createTime }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { AdminOrderListItem, AdminUserListItem, CommunityPostModel } from "../../types/paws";

const userLoading = ref(false);
const orderLoading = ref(false);
const postLoading = ref(false);

const userKeyword = ref("");
const userRoleFilter = ref<"ALL" | "OWNER" | "SITTER">("ALL");
const users = ref<AdminUserListItem[]>([]);

const orderKeyword = ref("");
const orderStatusFilter = ref("ALL");
const orders = ref<AdminOrderListItem[]>([]);

const postKeyword = ref("");
const posts = ref<CommunityPostModel[]>([]);
const activeModule = ref<"users" | "orders" | "posts">("users");

const userRoleFilters = [
  { value: "ALL", label: "全部" },
  { value: "OWNER", label: "主人" },
  { value: "SITTER", label: "托管师" }
] as const;

const moduleTabs = [
  { value: "users", label: "用户管理" },
  { value: "orders", label: "订单管理" },
  { value: "posts", label: "社区帖子" }
] as const;

const orderStatusFilters = [
  { value: "ALL", label: "全部" },
  { value: "PENDING", label: "待接单" },
  { value: "APPLYING", label: "申请中" },
  { value: "MATCHED", label: "已匹配" },
  { value: "IN_PROGRESS", label: "进行中" },
  { value: "COMPLETED", label: "已完成" },
  { value: "CANCELLED", label: "已取消" }
];

const handleAdminError = (error: any, fallback = "加载失败") => {
  const message = error?.message || fallback;
  uni.showToast({ title: message, icon: "none" });
  if (String(message).toLowerCase().includes("admin")) {
    setTimeout(() => {
      uni.redirectTo({ url: "/pages/admin/login" });
    }, 300);
  }
};

const loadUsers = async () => {
  userLoading.value = true;
  try {
    users.value = await pawsApi.getAdminUsers({
      keyword: userKeyword.value.trim(),
      role: userRoleFilter.value
    });
  } catch (error: any) {
    handleAdminError(error, "加载用户失败");
  } finally {
    userLoading.value = false;
  }
};

const loadOrders = async () => {
  orderLoading.value = true;
  try {
    orders.value = await pawsApi.getAdminOrders({
      keyword: orderKeyword.value.trim(),
      status: orderStatusFilter.value
    });
  } catch (error: any) {
    handleAdminError(error, "加载订单失败");
  } finally {
    orderLoading.value = false;
  }
};

const loadPosts = async () => {
  postLoading.value = true;
  try {
    posts.value = await pawsApi.getAdminCommunityPosts({
      keyword: postKeyword.value.trim()
    });
  } catch (error: any) {
    handleAdminError(error, "加载帖子失败");
  } finally {
    postLoading.value = false;
  }
};

const loadAll = async () => {
  await Promise.all([loadUsers(), loadOrders(), loadPosts()]);
};

const changeUserRole = (role: "ALL" | "OWNER" | "SITTER") => {
  userRoleFilter.value = role;
  loadUsers();
};

const changeOrderStatus = (status: string) => {
  orderStatusFilter.value = status;
  loadOrders();
};

const goAccounts = () => {
  uni.navigateTo({ url: "/pages/admin/accounts" });
};

const goUserDetail = (id: string) => {
  uni.navigateTo({ url: `/pages/admin/user-detail?id=${id}` });
};

const goOrderDetail = (id: string) => {
  uni.navigateTo({ url: `/pages/admin/order-detail?id=${id}` });
};

const deletePost = (item: CommunityPostModel) => {
  uni.showModal({
    title: "删除帖子",
    content: `确认删除帖子“${item.title || '无标题'}”吗？`,
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await pawsApi.deleteAdminCommunityPost(item.id);
        uni.showToast({ title: "删除成功", icon: "none" });
        await loadPosts();
      } catch (error: any) {
        handleAdminError(error, "删除帖子失败");
      }
    }
  });
};

onShow(loadAll);
</script>

<style scoped>
.admin-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: linear-gradient(180deg, #edf3f8, #f8fafc 40%, #ffffff);
}

.top-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.page-title {
  display: block;
  font-size: 40rpx;
  color: #1f3147;
  font-weight: 800;
}

.page-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  color: #6d7f97;
}

.ghost-btn {
  background: #ffffff;
  color: #355c7d;
  border-radius: 999rpx;
  border: 1rpx solid #d9e4f0;
}

.module-tabs {
  display: flex;
  gap: 12rpx;
  margin-bottom: 16rpx;
  padding: 10rpx;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 24rpx;
  box-shadow: 0 10rpx 28rpx rgba(53, 92, 125, 0.06);
}

.module-tab {
  flex: 1;
  text-align: center;
  padding: 18rpx 12rpx;
  border-radius: 18rpx;
  font-size: 28rpx;
  color: #6d7f97;
  background: transparent;
  transition: all 0.2s ease;
}

.module-tab.active {
  color: #ffffff;
  background: linear-gradient(135deg, #355c7d, #6c5b7b);
  font-weight: 700;
}

.card {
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

.input {
  height: 82rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  background: #f4f7fb;
  font-size: 28rpx;
}

.filter-row {
  margin-top: 16rpx;
  display: flex;
  gap: 10rpx;
  flex-wrap: wrap;
}

.filter-pill {
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background: #f4f7fb;
  color: #6d7f97;
  font-size: 26rpx;
}

.filter-pill.active {
  background: #355c7d;
  color: #ffffff;
}

.placeholder {
  margin-top: 20rpx;
  text-align: center;
  color: #7f90a7;
  font-size: 28rpx;
}

.list-block {
  margin-top: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.list-card {
  padding: 18rpx;
  border-radius: 20rpx;
  background: #f8fafc;
}

.row-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
}

.top-align {
  align-items: flex-start;
}

.flex-1 {
  flex: 1;
  min-width: 0;
}

.card-title {
  display: block;
  font-size: 30rpx;
  color: #1f3147;
  font-weight: 700;
}

.card-sub,
.card-line {
  display: block;
  margin-top: 8rpx;
  font-size: 25rpx;
  color: #6d7f97;
  line-height: 1.5;
}

.link-text {
  color: #355c7d;
  font-size: 26rpx;
}

.status-tag,
.mini-tag {
  display: inline-block;
  padding: 6rpx 12rpx;
  border-radius: 999rpx;
  background: #edf3f8;
  color: #355c7d;
  font-size: 22rpx;
}

.stats-row {
  margin-top: 12rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.danger-btn {
  background: #fff1f4;
  color: #d94b67;
  border-radius: 999rpx;
}

.clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
