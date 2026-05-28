<template>
  <view class="pet-form-page">
    <view class="card">
      <text class="label">宠物名称</text>
      <input v-model="form.name" class="input" placeholder="例如：雪球" />
    </view>

    <view class="card">
      <text class="label">宠物类型</text>
      <picker :range="typeLabels" :value="typeIndex" @change="onTypeChange">
        <view class="picker-value">{{ typeLabels[typeIndex] }}</view>
      </picker>
    </view>

    <view class="card">
      <text class="label">宠物头像（点击头像更换，可手动裁剪）</text>
      <view class="avatar-wrap">
        <image
          class="avatar"
          :src="avatarLoadFailed ? DEFAULT_PET_IMAGE : form.avatarUrl || DEFAULT_PET_IMAGE"
          mode="aspectFill"
          @error="onAvatarError"
          @click="chooseAvatar"
        />
        <button v-if="form.avatarUrl" size="mini" class="mini-btn ghost" @click="form.avatarUrl = ''">清空</button>
      </view>
    </view>

    <view class="card">
      <view class="label-row">
        <text class="label">宠物照片（最多5张）</text>
        <button size="mini" class="mini-btn" @click="choosePhotos" :disabled="form.photoUrls.length >= 5">
          {{ form.photoUrls.length >= 5 ? "已满5张" : "添加照片" }}
        </button>
      </view>

      <view class="photo-grid" v-if="form.photoUrls.length">
        <view class="photo-item" v-for="(url, idx) in form.photoUrls" :key="`${url}-${idx}`">
          <image class="photo" :src="url" mode="aspectFill" @click="previewPhoto(idx)" />
          <view class="photo-actions">
            <text class="link" @click="setAvatarFromPhoto(url)">设为头像</text>
            <text class="link danger" @click="removePhoto(idx)">删除</text>
          </view>
        </view>
      </view>
      <text v-else class="tip">暂未添加照片</text>
    </view>

    <view class="preview-card">
      <image :src="previewCover" mode="aspectFill" class="preview-cover" />
      <view class="preview-meta">
        <text class="preview-name">{{ form.name || "宠物名称" }}</text>
        <text class="preview-type">{{ typeLabels[typeIndex] }}</text>
      </view>
    </view>

    <view class="card">
      <text class="label">年龄</text>
      <input v-model="form.age" class="input" placeholder="例如：2岁" />
    </view>

    <view class="card">
      <text class="label">体重</text>
      <input v-model="form.weight" class="input" placeholder="例如：4kg" />
    </view>

    <view class="card">
      <text class="label">特殊照护说明</text>
      <textarea v-model="form.specialNeeds" class="textarea" placeholder="例如：肠胃敏感，少量多餐" />
    </view>

    <button class="submit-btn" type="primary" @click="submitPet">
      {{ petId ? "保存修改" : "新增宠物" }}
    </button>

    <canvas
      canvas-id="petAvatarCropCanvas"
      style="position: fixed; left: -9999px; top: -9999px; width: 300px; height: 300px;"
    />
  </view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { computed, getCurrentInstance, reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { PetType } from "../../types/paws";
import { openManualImageCropper } from "../../utils/image-cropper";

const DEFAULT_PET_IMAGE = "/static/logo.png";
const MAX_PHOTOS = 5;
const vm = getCurrentInstance();

const petId = ref("");
const petTypes: PetType[] = ["CAT", "DOG", "OTHER"];
const typeLabels = ["猫", "狗", "其他"];

const form = reactive({
  name: "",
  type: "CAT" as PetType,
  avatarUrl: "",
  photoUrls: [] as string[],
  weight: "",
  age: "",
  specialNeeds: ""
});
const avatarLoadFailed = ref(false);
const onAvatarError = () => {
  avatarLoadFailed.value = true;
};

const typeIndex = computed(() => Math.max(0, petTypes.findIndex((item) => item === form.type)));
const previewCover = computed(() => form.photoUrls[0] || form.avatarUrl || DEFAULT_PET_IMAGE);

const onTypeChange = (event: any) => {
  const index = Number(event.detail.value || 0);
  form.type = petTypes[index] || "CAT";
};

const cropImageToSquare = (src: string, size = 512) =>
  new Promise<string>((resolve, reject) => {
    uni.getImageInfo({
      src,
      success: (info) => {
        const side = Math.min(info.width || size, info.height || size);
        const sx = Math.max(0, ((info.width || side) - side) / 2);
        const sy = Math.max(0, ((info.height || side) - side) / 2);
        const ctx = uni.createCanvasContext("petAvatarCropCanvas", vm?.proxy as any);
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(src, sx, sy, side, side, 0, 0, size, size);
        ctx.draw(false, () => {
          uni.canvasToTempFilePath(
            {
              canvasId: "petAvatarCropCanvas",
              x: 0,
              y: 0,
              width: size,
              height: size,
              destWidth: size,
              destHeight: size,
              fileType: "jpg",
              quality: 0.92,
              success: (res) => resolve(res.tempFilePath),
              fail: reject
            },
            vm?.proxy as any
          );
        });
      },
      fail: reject
    });
  });

const compressPhotoForUpload = (src: string, maxSide = 1280, quality = 80) =>
  new Promise<string>((resolve) => {
    uni.getImageInfo({
      src,
      success: (info) => {
        const width = Number(info.width || 0);
        const height = Number(info.height || 0);
        if (!width || !height) {
          resolve(src);
          return;
        }
        const scale = Math.min(1, maxSide / Math.max(width, height));
        const compressedWidth = Math.max(1, Math.round(width * scale));
        const compressedHeight = Math.max(1, Math.round(height * scale));
        uni.compressImage({
          src,
          quality,
          compressedWidth,
          compressedHeight,
          success: (res) => resolve(String((res as any)?.tempFilePath || src)),
          fail: () => resolve(src)
        });
      },
      fail: () => resolve(src)
    });
  });

const isRemoteOrStaticMedia = (src: string) => {
  const value = String(src || "").trim();
  if (!value) return true;
  if (isCloudTempHttpUrl(value)) return false;
  if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("cloud://")) return true;
  if (value.startsWith("/static/") || value.startsWith("static/") || value.startsWith("./static/")) return true;
  return false;
};

const isCloudTempHttpUrl = (src: string) => {
  const value = String(src || "").trim();
  if (!/^https?:\/\//i.test(value)) return false;
  return /(tcb\.qcloud\.la|tcb-api\.tcloudbaseapp\.com|cloudbaseapp\.com)/i.test(value);
};

const isDevTmpHttpPath = (src: string) =>
  /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/__tmp__\//i.test(String(src || "").trim());

const downloadToLocalTempFile = (url: string) =>
  new Promise<string>((resolve) => {
    const target = String(url || "").trim();
    if (!target) {
      resolve("");
      return;
    }
    uni.downloadFile({
      url: target,
      success: (res) => {
        const local = String((res as any)?.tempFilePath || "").trim();
        resolve(local || target);
      },
      fail: () => resolve(target)
    });
  });

const chooseAvatar = () => {
  uni.chooseImage({
    count: 1,
    sizeType: ["compressed"],
    sourceType: ["album", "camera"],
    success: async (res) => {
      const file = res.tempFilePaths?.[0];
      if (!file) return;
      try {
        form.avatarUrl = await openManualImageCropper(file, 512);
        avatarLoadFailed.value = false;
      } catch (e) {
        const message = String((e as any)?.message || "");
        if (!message.includes("crop cancelled")) {
          form.avatarUrl = file;
          avatarLoadFailed.value = false;
          uni.showToast({ title: "裁剪失败，已使用原图", icon: "none" });
        }
      }
    }
  });
};

const choosePhotos = () => {
  const remain = MAX_PHOTOS - form.photoUrls.length;
  if (remain <= 0) {
    uni.showToast({ title: "最多5张照片", icon: "none" });
    return;
  }
  uni.chooseImage({
    count: remain,
    sizeType: ["compressed"],
    sourceType: ["album", "camera"],
    success: async (res) => {
      const list = (res.tempFilePaths || []).filter(Boolean);
      if (!list.length) return;
      uni.showLoading({ title: "处理中...", mask: true });
      try {
        const processed: string[] = [];
        for (const src of list) {
          processed.push(await compressPhotoForUpload(src, 1280, 80));
        }
        form.photoUrls = [...form.photoUrls, ...processed].slice(0, MAX_PHOTOS);
      } finally {
        uni.hideLoading();
      }
    }
  });
};

const removePhoto = (index: number) => {
  form.photoUrls.splice(index, 1);
};

const setAvatarFromPhoto = async (url: string) => {
  try {
    form.avatarUrl = await openManualImageCropper(url, 512);
    avatarLoadFailed.value = false;
    uni.showToast({ title: "头像已更新", icon: "none" });
  } catch (e) {
    const message = String((e as any)?.message || "");
    if (!message.includes("crop cancelled")) {
      form.avatarUrl = url;
      avatarLoadFailed.value = false;
      uni.showToast({ title: "裁剪失败，已直接设置", icon: "none" });
    }
  }
};

const previewPhoto = (index: number) => {
  uni.previewImage({
    current: form.photoUrls[index],
    urls: form.photoUrls
  });
};

const shouldUploadPetMedia = (src: string) => {
  const value = String(src || "").trim().replace(/\s+/g, "");
  if (!value) return false;
  if (isDevTmpHttpPath(value)) return false;
  return !isRemoteOrStaticMedia(value);
};

onLoad(async (query) => {
  petId.value = (query?.id as string) || "";
  if (!petId.value) return;

  const pet = await pawsApi.getPetById(petId.value);
  if (!pet) {
    uni.showToast({ title: "宠物不存在", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
    return;
  }

  form.name = pet.name;
  form.type = pet.type;
  form.avatarUrl = String(pet.avatarUrl || "").trim().replace(/\s+/g, "");
  avatarLoadFailed.value = false;
  form.photoUrls = (pet.photoUrls || []).slice(0, MAX_PHOTOS);
  form.weight = pet.weight;
  form.age = pet.age;
  form.specialNeeds = pet.specialNeeds;
});

const submitPet = async () => {
  if (!form.name.trim()) {
    uni.showToast({ title: "请输入宠物名称", icon: "none" });
    return;
  }

  uni.showLoading({ title: "保存中...", mask: true });
  try {
    if (isDevTmpHttpPath(form.avatarUrl)) {
      throw new Error("当前头像是开发工具临时文件，请重新选择后再保存");
    }
    if (form.photoUrls.some((url) => isDevTmpHttpPath(url))) {
      throw new Error("有图片是开发工具临时文件，请重新选择后再保存");
    }

    const uploadCache = new Map<string, string>();
    const uploadPetMediaIfNeeded = async (src: string, square = false) => {
      const value = String(src || "").trim().replace(/\s+/g, "");
      if (!shouldUploadPetMedia(value)) return value;
      const cacheKey = `${square ? "sq" : "raw"}:${value}`;
      if (uploadCache.has(cacheKey)) return String(uploadCache.get(cacheKey) || "");
      let local = value;
      if (/^https?:\/\//i.test(local)) {
        local = await downloadToLocalTempFile(local);
      }
      if (square) {
        local = await cropImageToSquare(local, 512).catch(() => local);
      } else {
        local = await compressPhotoForUpload(local, 1280, 80);
      }
      const uploaded = await pawsApi.uploadPetMedia(local);
      if (!uploaded) {
        throw new Error("宠物图片上传失败：未拿到文件地址");
      }
      uploadCache.set(cacheKey, uploaded);
      return uploaded;
    };

    let avatarUrl = String(form.avatarUrl || DEFAULT_PET_IMAGE).trim().replace(/\s+/g, "");
    avatarUrl = await uploadPetMediaIfNeeded(avatarUrl, true);

    const photoUrlsRaw = form.photoUrls.slice(0, MAX_PHOTOS);
    const photoUrls: string[] = [];
    for (const src of photoUrlsRaw) {
      const uploaded = await uploadPetMediaIfNeeded(src, false);
      if (uploaded) photoUrls.push(uploaded);
    }

    await pawsApi.savePet({
      id: petId.value || undefined,
      name: form.name.trim(),
      type: form.type,
      avatarUrl,
      photoUrls: photoUrls.length ? photoUrls : [avatarUrl],
      weight: form.weight.trim(),
      age: form.age.trim(),
      specialNeeds: form.specialNeeds.trim()
    });

    uni.showToast({ title: petId.value ? "保存成功" : "创建成功", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
  } catch (error: any) {
    uni.showToast({ title: error?.message || "保存失败", icon: "none" });
  } finally {
    uni.hideLoading();
  }
};
</script>

<style scoped>
.pet-form-page {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
}

.card,
.preview-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 16rpx;
}

.label {
  display: block;
  font-size: 30rpx;
  color: #355c7d;
  margin-bottom: 12rpx;
  font-weight: 600;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.input,
.picker-value {
  min-height: 72rpx;
  line-height: 72rpx;
  font-size: 30rpx;
}

.textarea {
  width: 100%;
  min-height: 180rpx;
  font-size: 30rpx;
  line-height: 1.6;
}

.avatar-wrap {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 12rpx;
  background: #f3e3e9;
}

.mini-btn {
  font-size: 26rpx;
  line-height: 1.8;
}

.mini-btn.ghost {
  color: #355c7d;
  background: #fceef2;
}

.tip {
  display: block;
  margin-top: 10rpx;
  font-size: 28rpx;
  color: #6d7f97;
}

.photo-grid {
  margin-top: 10rpx;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12rpx;
}

.photo-item {
  background: #fff6f8;
  border-radius: 12rpx;
  padding: 8rpx;
}

.photo {
  width: 100%;
  height: 220rpx;
  border-radius: 10rpx;
  background: #f3e3e9;
}

.photo-actions {
  margin-top: 8rpx;
  display: flex;
  justify-content: space-between;
}

.link {
  font-size: 28rpx;
  color: #f67280;
}

.link.danger {
  color: #f67280;
}

.preview-card {
  display: flex;
  align-items: center;
}

.preview-cover {
  width: 120rpx;
  height: 120rpx;
  border-radius: 12rpx;
  background: #f3e3e9;
  flex-shrink: 0;
}

.preview-meta {
  margin-left: 18rpx;
}

.preview-name {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: #355c7d;
}

.preview-type {
  display: block;
  margin-top: 8rpx;
  font-size: 28rpx;
  color: #f67280;
}

.submit-btn {
  margin-top: 24rpx;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 12rpx;
  font-size: 32rpx;
}
</style>
