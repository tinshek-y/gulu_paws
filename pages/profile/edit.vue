<template>
  <view class="edit-page">
    <view class="card">
      <text class="label">昵称</text>
      <input v-model="form.nickName" class="input" placeholder="请输入昵称" />
    </view>

    <view class="card">
      <text class="label">头像（点击更换）</text>
      <image
        class="avatar"
        :src="avatarLoadFailed ? defaultAvatar : avatarPreview"
        mode="aspectFill"
        @error="onAvatarError"
        @click="chooseAvatar"
      />
    </view>

    <view v-if="isSitter" class="card">
      <text class="label">托管师简历</text>
      <textarea
        v-model="form.resume"
        class="textarea"
        maxlength="500"
        placeholder="介绍你的经验、擅长宠物类型和可服务时段"
      />
      <text class="counter">{{ form.resume.length }}/500</text>
    </view>

    <button class="save-btn" type="primary" @click="saveProfile">保存</button>
  </view>
</template>

<script setup lang="ts">
import { onShow } from "@dcloudio/uni-app";
import { computed, reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { UserProfile } from "../../types/paws";
import { normalizeImageSrc } from "../../utils/media";
import { openManualImageCropper } from "../../utils/image-cropper";

const defaultAvatar = "/static/default_avatar.png";

const form = reactive({
  nickName: "",
  avatarUrl: "",
  resume: "",
  role: "OWNER" as UserProfile["role"]
});

const isSitter = computed(() => form.role === "SITTER");
const avatarPreview = computed(() => normalizeImageSrc(form.avatarUrl, defaultAvatar));
const uploadingAvatar = ref(false);
const avatarLoadFailed = ref(false);
const isLocalTempPath = (value: string) => /^(wxfile|file):\/\//i.test(String(value || "").trim());
const onAvatarError = () => {
  avatarLoadFailed.value = true;
};

const loadData = async () => {
  const user = await pawsApi.getCurrentUser();
  form.nickName = user.nickName;
  form.avatarUrl = normalizeImageSrc(user.avatarUrl, defaultAvatar);
  avatarLoadFailed.value = false;
  form.resume = user.sitterProfile?.resume || "";
  form.role = user.role;
};

onShow(() => loadData());

const chooseAvatar = () => {
  if (uploadingAvatar.value) return;
  uni.chooseImage({
    count: 1,
    sizeType: ["compressed"],
    sourceType: ["album", "camera"],
    success: async (res) => {
      const file = res.tempFilePaths?.[0];
      if (!file) return;
      let uploadError = "";
      let loadingVisible = false;
      try {
        const croppedFile = await openManualImageCropper(file, 512);
        uploadingAvatar.value = true;
        loadingVisible = true;
        uni.showLoading({ title: "上传中...", mask: true });
        const cloudFileId = await pawsApi.uploadAvatar(croppedFile);
        form.avatarUrl = normalizeImageSrc(cloudFileId, defaultAvatar);
      } catch (e: any) {
        const message = String(e?.message || "");
        if (message.includes("crop cancelled")) {
          uploadError = "";
        } else {
          uploadError = message || "上传失败，请重试";
        }
      } finally {
        if (loadingVisible) {
          uploadingAvatar.value = false;
          uni.hideLoading();
        }
        if (uploadError) {
          uni.showToast({ title: uploadError, icon: "none" });
        }
      }
    }
  });
};

const saveProfile = async () => {
  if (uploadingAvatar.value) {
    uni.showToast({ title: "头像上传中，请稍后", icon: "none" });
    return;
  }
  if (!form.nickName.trim()) {
    uni.showToast({ title: "昵称不能为空", icon: "none" });
    return;
  }
  const normalizedAvatar = normalizeImageSrc(form.avatarUrl, defaultAvatar);
  if (isLocalTempPath(normalizedAvatar)) {
    uni.showToast({ title: "头像未上传成功，请重新上传", icon: "none" });
    return;
  }

  try {
    await pawsApi.updateCurrentUserProfile({
      nickName: form.nickName.trim(),
      avatarUrl: normalizedAvatar
    });

    if (isSitter.value) {
      await pawsApi.updateCurrentUserSitterProfile({
        resume: form.resume.trim()
      });
    }

    uni.$emit("profile-updated");
    uni.showToast({ title: "保存成功", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
  } catch (error: any) {
    uni.showToast({ title: error?.message || "保存失败", icon: "none" });
  }
};

</script>

<style scoped>
.edit-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: transparent;
}

.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 4px 12px rgba(255, 209, 220, 0.2);
}

.label {
  display: block;
  font-size: 30rpx;
  color: #355c7d;
  font-weight: 600;
  margin-bottom: 12rpx;
}

.input {
  height: 72rpx;
  line-height: 72rpx;
  font-size: 30rpx;
}

.avatar {
  width: 110rpx;
  height: 110rpx;
  border-radius: 16rpx;
  background: #f3e3e9;
}

.textarea {
  width: 100%;
  height: 220rpx;
  font-size: 30rpx;
  line-height: 1.6;
}

.counter {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  font-size: 28rpx;
  color: #9aa9bc;
}

.save-btn {
  margin-top: 20rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 999rpx;
  background: #f67280;
}
</style>
