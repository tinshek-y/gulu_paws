<template>
  <view class="admin-accounts-page">
    <view class="card">
      <text class="section-title">新增管理员</text>
      <view class="form-grid">
        <input v-model="createForm.username" class="input" placeholder="账号" maxlength="30" />
        <input v-model="createForm.displayName" class="input" placeholder="显示名称（可选）" maxlength="30" />
        <input v-model="createForm.password" class="input" placeholder="密码，至少 6 位" password maxlength="30" />
      </view>
      <button class="primary-btn" :loading="creating" @click="createAccount">新增管理员</button>
    </view>

    <view class="card">
      <text class="section-title">管理员列表</text>
      <view v-if="loading" class="placeholder">加载中...</view>
      <view v-else-if="accounts.length === 0" class="placeholder">暂无管理员</view>
      <view v-else class="list-block">
        <view class="account-card" v-for="item in accounts" :key="item.id">
          <view class="row-between top-align">
            <view class="flex-1">
              <text class="card-title">{{ item.displayName || item.username }}</text>
              <text class="card-line">账号：{{ item.username }}</text>
              <text class="card-line">状态：{{ item.status }}</text>
              <text class="card-line">最近登录：{{ item.lastLoginAt || '暂无' }}</text>
            </view>
            <button class="danger-btn" size="mini" @click="deleteAccount(item)">删除</button>
          </view>

          <view class="edit-grid" v-if="editForms[item.id]">
            <input v-model="editForms[item.id].username" class="input" placeholder="账号" maxlength="30" />
            <input v-model="editForms[item.id].displayName" class="input" placeholder="显示名称" maxlength="30" />
            <input v-model="editForms[item.id].password" class="input" placeholder="重置密码，不填则不修改" password maxlength="30" />
          </view>
          <button class="ghost-btn" size="mini" @click="updateAccount(item.id)">保存修改</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { AdminAccount } from "../../types/paws";

const loading = ref(false);
const creating = ref(false);
const accounts = ref<AdminAccount[]>([]);
const editForms = reactive<Record<string, { username: string; displayName: string; password: string }>>({});

const createForm = reactive({
  username: "",
  displayName: "",
  password: ""
});

const handleAdminError = (error: any, fallback = "操作失败") => {
  const message = error?.message || fallback;
  uni.showToast({ title: message, icon: "none" });
  if (String(message).toLowerCase().includes("admin")) {
    setTimeout(() => {
      uni.redirectTo({ url: "/pages/admin/login" });
    }, 300);
  }
};

const syncEditForms = () => {
  accounts.value.forEach((item) => {
    editForms[item.id] = {
      username: item.username || "",
      displayName: item.displayName || "",
      password: ""
    };
  });
};

const loadAccounts = async () => {
  loading.value = true;
  try {
    accounts.value = await pawsApi.getAdminAccounts();
    syncEditForms();
  } catch (error: any) {
    handleAdminError(error, "加载管理员失败");
  } finally {
    loading.value = false;
  }
};

const createAccount = async () => {
  if (creating.value) return;
  if (!createForm.username.trim() || !createForm.password) {
    uni.showToast({ title: "请输入账号和密码", icon: "none" });
    return;
  }
  if (createForm.password.length < 6) {
    uni.showToast({ title: "密码至少 6 位", icon: "none" });
    return;
  }
  creating.value = true;
  try {
    await pawsApi.createAdminAccount({
      username: createForm.username.trim(),
      displayName: createForm.displayName.trim(),
      password: createForm.password
    });
    createForm.username = "";
    createForm.displayName = "";
    createForm.password = "";
    uni.showToast({ title: "新增成功", icon: "none" });
    await loadAccounts();
  } catch (error: any) {
    handleAdminError(error, "新增管理员失败");
  } finally {
    creating.value = false;
  }
};

const updateAccount = async (adminId: string) => {
  const form = editForms[adminId];
  if (!form || !form.username.trim()) {
    uni.showToast({ title: "账号不能为空", icon: "none" });
    return;
  }
  if (form.password && form.password.length < 6) {
    uni.showToast({ title: "密码至少 6 位", icon: "none" });
    return;
  }
  try {
    await pawsApi.updateAdminAccount(adminId, {
      username: form.username.trim(),
      displayName: form.displayName.trim(),
      password: form.password,
      status: "ACTIVE"
    });
    uni.showToast({ title: "保存成功", icon: "none" });
    await loadAccounts();
  } catch (error: any) {
    handleAdminError(error, "保存管理员失败");
  }
};

const deleteAccount = (item: AdminAccount) => {
  uni.showModal({
    title: "删除管理员",
    content: `确认删除管理员账号 ${item.username} 吗？`,
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await pawsApi.deleteAdminAccount(item.id);
        uni.showToast({ title: "删除成功", icon: "none" });
        await loadAccounts();
      } catch (error: any) {
        handleAdminError(error, "删除管理员失败");
      }
    }
  });
};

onShow(loadAccounts);
</script>

<style scoped>
.admin-accounts-page {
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

.form-grid,
.edit-grid {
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

.primary-btn {
  margin-top: 14rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 18rpx;
  background: #355c7d;
  color: #ffffff;
  font-size: 30rpx;
}

.ghost-btn {
  margin-top: 14rpx;
  background: #edf3f8;
  color: #355c7d;
  border-radius: 999rpx;
}

.placeholder {
  text-align: center;
  color: #7f90a7;
  font-size: 28rpx;
}

.list-block {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.account-card {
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

.card-line {
  display: block;
  margin-top: 8rpx;
  font-size: 25rpx;
  color: #6d7f97;
}

.danger-btn {
  background: #fff1f4;
  color: #d94b67;
  border-radius: 999rpx;
}
</style>
