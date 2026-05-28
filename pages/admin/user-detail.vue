<template>
  <view class="admin-user-detail-page" v-if="detail">
    <view class="card">
      <text class="section-title">用户基础信息</text>
      <view class="form-grid">
        <input v-model="userForm.nickName" class="input" placeholder="昵称" />
        <picker :range="roleOptions" range-key="label" @change="onRoleChange">
          <view class="picker-box">当前身份：{{ currentRoleLabel }}</view>
        </picker>
        <input v-model="userForm.contactPhone" class="input" placeholder="手机号" />
        <input v-model="userForm.contactWechat" class="input" placeholder="微信号" />
        <input v-model="userForm.address" class="input" placeholder="地址" />
        <input v-model="userForm.latitude" class="input" placeholder="纬度" />
        <input v-model="userForm.longitude" class="input" placeholder="经度" />
        <textarea v-model="userForm.resume" class="textarea" placeholder="托管简介" />
      </view>
      <button class="primary-btn" :loading="savingUser" @click="saveUser">保存用户信息</button>
    </view>

    <view class="card">
      <view class="row-between">
        <text class="section-title no-margin">宠物档案管理</text>
        <button class="ghost-btn" size="mini" @click="openCreatePet">新增宠物</button>
      </view>
      <view v-if="detail.pets.length === 0" class="placeholder">暂无宠物档案</view>
      <view v-else class="list-block">
        <view class="pet-card" v-for="pet in detail.pets" :key="pet.id">
          <text class="card-title">{{ pet.name }}</text>
          <text class="card-line">类型：{{ pet.type }} / 年龄：{{ pet.age || '-' }} / 体重：{{ pet.weight || '-' }}</text>
          <text class="card-line">特殊需求：{{ pet.specialNeeds || '-' }}</text>
          <view class="action-row">
            <button class="ghost-btn" size="mini" @click="openEditPet(pet)">编辑</button>
            <button class="danger-btn" size="mini" @click="deletePet(pet.id)">删除</button>
          </view>
        </view>
      </view>
    </view>

    <view class="card">
      <text class="section-title">概览</text>
      <view class="stats-grid">
        <view class="stat-box" v-for="item in summaryStats" :key="item.label">
          <text class="stat-value">{{ item.value }}</text>
          <text class="stat-label">{{ item.label }}</text>
        </view>
      </view>
    </view>

    <view
      v-if="petPopupVisible"
      class="popup-mask"
      catchtouchmove="true"
      @touchmove.stop.prevent
      @tap.stop
    >
      <view class="popup-card" @tap.stop>
        <view class="popup-head">
          <text class="section-title no-margin">{{ editingPetId ? '编辑宠物' : '新增宠物' }}</text>
          <button class="close-btn" size="mini" @click="closePetPopup">关闭</button>
        </view>
        <scroll-view scroll-y class="popup-body">
          <view class="form-grid">
            <input v-model="petForm.name" class="input" placeholder="宠物名称" />
            <picker :range="petTypeOptions" range-key="label" @change="onPetTypeChange">
              <view class="picker-box">宠物类型：{{ currentPetTypeLabel }}</view>
            </picker>
            <input v-model="petForm.age" class="input" placeholder="年龄" />
            <input v-model="petForm.weight" class="input" placeholder="体重" />
            <textarea v-model="petForm.specialNeeds" class="textarea" placeholder="特殊需求" />
          </view>
        </scroll-view>
        <view class="popup-actions">
          <button class="ghost-btn inline-btn" @click="closePetPopup">取消</button>
          <button class="primary-btn inline-btn" :loading="savingPet" @click="savePet">保存</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { computed, reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { AdminUserDetail, PetProfile, UserRole } from "../../types/paws";

const userId = ref("");
const detail = ref<AdminUserDetail | null>(null);
const savingUser = ref(false);
const savingPet = ref(false);
const petPopupVisible = ref(false);
const editingPetId = ref("");

const roleOptions = [
  { label: "主人", value: "OWNER" },
  { label: "托管师", value: "SITTER" }
] as const;
const petTypeOptions = [
  { label: "猫", value: "CAT" },
  { label: "狗", value: "DOG" },
  { label: "其他", value: "OTHER" }
] as const;

const userForm = reactive({
  nickName: "",
  role: "OWNER" as UserRole,
  contactPhone: "",
  contactWechat: "",
  address: "",
  latitude: "",
  longitude: "",
  resume: ""
});

const petForm = reactive({
  name: "",
  type: "OTHER" as PetProfile["type"],
  age: "",
  weight: "",
  specialNeeds: ""
});

const currentRoleLabel = computed(() => roleOptions.find((item) => item.value === userForm.role)?.label || "主人");
const currentPetTypeLabel = computed(
  () => petTypeOptions.find((item) => item.value === petForm.type)?.label || "其他"
);

const summaryStats = computed(() => {
  if (!detail.value) return [];
  return [
    { label: "宠物", value: detail.value.summary.petCount },
    { label: "发单", value: detail.value.summary.ownerOrderCount },
    { label: "接单", value: detail.value.summary.sitterSelectedOrderCount },
    { label: "申请", value: detail.value.summary.sitterApplicationCount },
    { label: "帖子", value: detail.value.summary.communityPostCount },
    { label: "消息", value: detail.value.summary.messageCount }
  ];
});

const syncUserForm = () => {
  if (!detail.value) return;
  const user = detail.value.user;
  userForm.nickName = user.nickName || "";
  userForm.role = user.role;
  userForm.contactPhone = user.contactPhone || "";
  userForm.contactWechat = user.contactWechat || "";
  userForm.address = user.location?.address || "";
  userForm.latitude = String(user.location?.latitude || "");
  userForm.longitude = String(user.location?.longitude || "");
  userForm.resume = user.sitterProfile?.resume || "";
};

const loadDetail = async () => {
  if (!userId.value) return;
  try {
    detail.value = await pawsApi.getAdminUserDetail(userId.value);
    syncUserForm();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "加载失败", icon: "none" });
  }
};

const onRoleChange = (event: any) => {
  const index = Number(event?.detail?.value || 0);
  userForm.role = roleOptions[index]?.value || "OWNER";
};

const onPetTypeChange = (event: any) => {
  const index = Number(event?.detail?.value || 0);
  petForm.type = petTypeOptions[index]?.value || "OTHER";
};

const saveUser = async () => {
  if (!detail.value || savingUser.value) return;
  if (!userForm.nickName.trim()) {
    uni.showToast({ title: "请输入昵称", icon: "none" });
    return;
  }
  savingUser.value = true;
  try {
    await pawsApi.updateAdminUser(userId.value, {
      nickName: userForm.nickName.trim(),
      role: userForm.role,
      contactWechat: userForm.contactWechat.trim(),
      contactPhone: userForm.contactPhone.trim(),
      location: {
        address: userForm.address.trim(),
        latitude: Number(userForm.latitude || 0),
        longitude: Number(userForm.longitude || 0)
      },
      resume: userForm.resume.trim()
    });
    uni.showToast({ title: "保存成功", icon: "none" });
    await loadDetail();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "保存失败", icon: "none" });
  } finally {
    savingUser.value = false;
  }
};

const resetPetForm = () => {
  petForm.name = "";
  petForm.type = "OTHER";
  petForm.age = "";
  petForm.weight = "";
  petForm.specialNeeds = "";
};

const openCreatePet = () => {
  editingPetId.value = "";
  resetPetForm();
  petPopupVisible.value = true;
};

const openEditPet = (pet: PetProfile) => {
  editingPetId.value = pet.id;
  petForm.name = pet.name || "";
  petForm.type = pet.type || "OTHER";
  petForm.age = pet.age || "";
  petForm.weight = pet.weight || "";
  petForm.specialNeeds = pet.specialNeeds || "";
  petPopupVisible.value = true;
};

const closePetPopup = () => {
  petPopupVisible.value = false;
};

const savePet = async () => {
  if (savingPet.value) return;
  if (!petForm.name.trim()) {
    uni.showToast({ title: "请输入宠物名称", icon: "none" });
    return;
  }
  savingPet.value = true;
  try {
    const payload = {
      name: petForm.name.trim(),
      type: petForm.type || "OTHER",
      avatarUrl: "",
      photoUrls: [],
      age: petForm.age.trim(),
      weight: petForm.weight.trim(),
      specialNeeds: petForm.specialNeeds.trim()
    };
    if (editingPetId.value) {
      await pawsApi.updateAdminPet(userId.value, editingPetId.value, payload);
    } else {
      await pawsApi.createAdminPet(userId.value, payload);
    }
    uni.showToast({ title: "保存成功", icon: "none" });
    closePetPopup();
    await loadDetail();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "保存宠物失败", icon: "none" });
  } finally {
    savingPet.value = false;
  }
};

const deletePet = (petId: string) => {
  uni.showModal({
    title: "删除宠物",
    content: "确认删除这个宠物档案吗？",
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await pawsApi.deleteAdminPet(userId.value, petId);
        uni.showToast({ title: "删除成功", icon: "none" });
        await loadDetail();
      } catch (error: any) {
        uni.showToast({ title: error?.message || "删除宠物失败", icon: "none" });
      }
    }
  });
};

onLoad((query) => {
  userId.value = String(query?.id || "").trim();
  loadDetail();
});
</script>

<style scoped>
.admin-user-detail-page {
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

.no-margin {
  margin-bottom: 0;
}

.form-grid,
.list-block {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.input,
.picker-box {
  height: 82rpx;
  line-height: 82rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  background: #f4f7fb;
  font-size: 28rpx;
  color: #1f3147;
}

.textarea {
  min-height: 180rpx;
  padding: 20rpx;
  border-radius: 18rpx;
  background: #f4f7fb;
  font-size: 28rpx;
  box-sizing: border-box;
}

.primary-btn {
  margin-top: 16rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 18rpx;
  background: #355c7d;
  color: #ffffff;
  font-size: 30rpx;
}

.inline-btn {
  flex: 1;
  margin-top: 0;
}

.ghost-btn {
  background: #edf3f8;
  color: #355c7d;
  border-radius: 999rpx;
}

.danger-btn {
  background: #fff1f4;
  color: #d94b67;
  border-radius: 999rpx;
}

.placeholder {
  text-align: center;
  color: #7f90a7;
  font-size: 28rpx;
}

.row-between,
.action-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
}

.pet-card {
  padding: 18rpx;
  border-radius: 20rpx;
  background: #f8fafc;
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
  line-height: 1.5;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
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

.popup-mask {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(16, 24, 40, 0.35);
  display: flex;
  align-items: flex-end;
  justify-content: stretch;
  padding: 0;
  box-sizing: border-box;
}

.popup-card {
  width: 100%;
  max-height: 78vh;
  background: #ffffff;
  border-radius: 28rpx 28rpx 0 0;
  padding: 24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  box-shadow: 0 -12rpx 36rpx rgba(16, 24, 40, 0.12);
}

.popup-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.popup-body {
  max-height: 52vh;
  margin-top: 18rpx;
}

.popup-actions {
  display: flex;
  gap: 12rpx;
  margin-top: 18rpx;
}

.close-btn {
  background: #edf3f8;
  color: #355c7d;
  border-radius: 999rpx;
}
</style>
