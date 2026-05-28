<template>
  <view class="pet-page">
    <view v-if="isSitter" class="placeholder">
      托管师身份不展示宠物档案。
      <text class="sub">切换回主人身份后可查看与编辑。</text>
    </view>

    <template v-else>
      <button class="add-btn" type="primary" @click="goCreate">+ 新增宠物档案</button>
      <view v-if="petList.length === 0" class="placeholder">你还没有添加宠物档案</view>
      <view v-else class="pet-list">
        <view class="pet-card" v-for="pet in petList" :key="pet.id">
          <image class="pet-cover" :src="pet.photoUrls[0] || pet.avatarUrl || defaultPetImage" mode="aspectFill" />
          <view class="pet-main">
            <view class="card-top">
              <view class="pet-title">
                <image class="pet-avatar" :src="avatarLoadFailedMap[`pet-avatar-${pet.id}`] ? defaultPetImage : pet.avatarUrl || defaultPetImage" mode="aspectFill" @error="markAvatarError(`pet-avatar-${pet.id}`)" />
                <text class="pet-name">{{ pet.name }}</text>
              </view>
              <text class="pet-type">{{ pawsApi.getPetTypeLabel(pet.type) }}</text>
            </view>
            <text class="line">年龄：{{ pet.age }} · 体重：{{ pet.weight }}</text>
            <text class="line">特殊说明：{{ pet.specialNeeds || "无" }}</text>
            <view class="actions">
              <text class="action-text" @click="goEdit(pet.id)">编辑</text>
              <text class="action-text danger" @click="removePet(pet.id)">删除</text>
            </view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { PetProfile, UserProfile } from "../../types/paws";

const defaultPetImage = "/static/logo.png";
const petList = ref<PetProfile[]>([]);
const isSitter = ref(false);
const avatarLoadFailedMap = ref<Record<string, boolean>>({});
const markAvatarError = (key: string) => {
  if (!key) return;
  avatarLoadFailedMap.value[key] = true;
};

const loadPets = async () => {
  avatarLoadFailedMap.value = {};
  const user = (await pawsApi.getCurrentUser()) as UserProfile;
  isSitter.value = user.role === "SITTER";
  if (isSitter.value) {
    petList.value = [];
    return;
  }
  petList.value = await pawsApi.getMyPets();
};

onShow(() => {
  loadPets();
});

const goCreate = () => {
  uni.navigateTo({ url: "/pages/pet/form" });
};
const goEdit = (id: string) => {
  uni.navigateTo({ url: `/pages/pet/form?id=${id}` });
};
const removePet = (id: string) => {
  uni.showModal({
    title: "确认删除",
    content: "删除后会从关联订单中移除该宠物，是否继续？",
    success: async (res) => {
      if (!res.confirm) return;
      await pawsApi.deletePet(id);
      uni.showToast({ title: "已删除", icon: "none" });
      loadPets();
    }
  });
};
</script>

<style scoped>
.pet-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; }
.add-btn { margin-bottom: 18rpx; border-radius: 12rpx; height: 84rpx; line-height: 84rpx; }
.placeholder { display: block; background: #fff; border-radius: 16rpx; padding: 36rpx 24rpx; text-align: center; font-size: 30rpx; color: #6d7f97; }
.sub { display: block; margin-top: 10rpx; font-size: 28rpx; color: #9aa9bc; }
.pet-list { display: flex; flex-direction: column; gap: 16rpx; }
.pet-card { background: #fff; border-radius: 16rpx; overflow: hidden; }
.pet-cover { width: 100%; height: 220rpx; background: #f3e3e9; }
.pet-main { padding: 20rpx 24rpx; }
.card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10rpx; }
.pet-title { display: flex; align-items: center; }
.pet-avatar { width: 52rpx; height: 52rpx; border-radius: 10rpx; background: #f3e3e9; margin-right: 10rpx; }
.pet-name { font-size: 32rpx; color: #355c7d; font-weight: 600; }
.pet-type { font-size: 28rpx; color: #f67280; background: #fff1f4; border-radius: 999rpx; padding: 6rpx 14rpx; }
.line { display: block; font-size: 28rpx; color: #355c7d; margin-bottom: 8rpx; }
.actions { margin-top: 6rpx; display: flex; justify-content: flex-end; gap: 26rpx; }
.action-text { font-size: 29rpx; color: #f67280; }
.action-text.danger { color: #f67280; }
</style>
