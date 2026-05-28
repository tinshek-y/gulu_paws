<template>
  <view class="crop-page">
    <view class="crop-tip">拖动并缩放图片，调整到合适位置</view>

    <view class="crop-shell">
      <movable-area class="crop-area" :style="areaStyle">
        <movable-view
          class="crop-movable"
          direction="all"
          :style="imageStyle"
          :x="moveX"
          :y="moveY"
          :out-of-bounds="false"
          @change="onMoveChange"
        >
          <image class="crop-image" :src="src" :style="imageStyle" mode="scaleToFill" />
        </movable-view>
      </movable-area>
    </view>

    <view class="zoom-row">
      <text class="zoom-label">缩放</text>
      <slider
        class="zoom-slider"
        :value="sliderValue"
        :min="100"
        :max="400"
        :step="1"
        activeColor="#2F80ED"
        @changing="onScaleChanging"
        @change="onScaleChanging"
      />
    </view>

    <view class="action-row">
      <button class="btn ghost" @click="cancelCrop">取消</button>
      <button class="btn primary" type="primary" @click="confirmCrop">确定</button>
    </view>

    <canvas
      canvas-id="manualImageCropCanvas"
      style="position: fixed; left: -9999px; top: -9999px; width: 300px; height: 300px;"
    />
  </view>
</template>

<script setup lang="ts">
import { onLoad, onUnload } from "@dcloudio/uni-app";
import { computed, getCurrentInstance, ref } from "vue";

const vm = getCurrentInstance();
const src = ref("");
const token = ref("");
const outputSize = ref(512);
const cropAreaSize = ref(300);

const naturalWidth = ref(0);
const naturalHeight = ref(0);
const baseWidth = ref(300);
const baseHeight = ref(300);
const scale = ref(1);

const moveX = ref(0);
const moveY = ref(0);
const hasEmittedResult = ref(false);

const areaStyle = computed(() => `width:${cropAreaSize.value}px;height:${cropAreaSize.value}px;`);
const displayWidth = computed(() => baseWidth.value * scale.value);
const displayHeight = computed(() => baseHeight.value * scale.value);
const imageStyle = computed(
  () => `width:${displayWidth.value}px;height:${displayHeight.value}px;`
);
const sliderValue = computed(() => Math.max(100, Math.min(400, Math.round(scale.value * 100))));

const clampMove = (x: number, y: number, scaleValue = scale.value) => {
  const width = baseWidth.value * scaleValue;
  const height = baseHeight.value * scaleValue;
  const minX = cropAreaSize.value - width;
  const minY = cropAreaSize.value - height;
  const clampedX = Math.min(0, Math.max(minX, x));
  const clampedY = Math.min(0, Math.max(minY, y));
  return { x: clampedX, y: clampedY };
};

const updatePositionForScale = (nextScale: number) => {
  const prevWidth = baseWidth.value * scale.value;
  const prevHeight = baseHeight.value * scale.value;
  const nextWidth = baseWidth.value * nextScale;
  const nextHeight = baseHeight.value * nextScale;

  const centerX = -moveX.value + cropAreaSize.value / 2;
  const centerY = -moveY.value + cropAreaSize.value / 2;

  const centerRatioX = prevWidth > 0 ? centerX / prevWidth : 0.5;
  const centerRatioY = prevHeight > 0 ? centerY / prevHeight : 0.5;

  const rawX = -(centerRatioX * nextWidth - cropAreaSize.value / 2);
  const rawY = -(centerRatioY * nextHeight - cropAreaSize.value / 2);
  const next = clampMove(rawX, rawY, nextScale);
  moveX.value = next.x;
  moveY.value = next.y;
  scale.value = nextScale;
};

const onMoveChange = (event: any) => {
  const detail = event?.detail || {};
  const next = clampMove(Number(detail.x || 0), Number(detail.y || 0));
  moveX.value = next.x;
  moveY.value = next.y;
};

const onScaleChanging = (event: any) => {
  const rawValue = Number(event?.detail?.value || 100);
  const nextScale = Math.max(1, Math.min(4, rawValue / 100));
  updatePositionForScale(nextScale);
};

const emitAndBack = (path: string) => {
  hasEmittedResult.value = true;
  if (token.value) {
    uni.$emit(token.value, { path: String(path || "") });
  }
  uni.navigateBack();
};

const cancelCrop = () => emitAndBack("");

const confirmCrop = () => {
  if (!src.value || !naturalWidth.value || !naturalHeight.value) {
    emitAndBack("");
    return;
  }

  const dw = displayWidth.value;
  const dh = displayHeight.value;
  if (!dw || !dh) {
    emitAndBack("");
    return;
  }

  const sx = Math.max(0, (-moveX.value / dw) * naturalWidth.value);
  const sy = Math.max(0, (-moveY.value / dh) * naturalHeight.value);
  const sw = Math.min(naturalWidth.value - sx, (cropAreaSize.value / dw) * naturalWidth.value);
  const sh = Math.min(naturalHeight.value - sy, (cropAreaSize.value / dh) * naturalHeight.value);

  uni.showLoading({ title: "裁剪中...", mask: true });
  const ctx = uni.createCanvasContext("manualImageCropCanvas", vm?.proxy as any);
  ctx.clearRect(0, 0, outputSize.value, outputSize.value);
  ctx.drawImage(src.value, sx, sy, sw, sh, 0, 0, outputSize.value, outputSize.value);
  ctx.draw(false, () => {
    uni.canvasToTempFilePath(
      {
        canvasId: "manualImageCropCanvas",
        x: 0,
        y: 0,
        width: outputSize.value,
        height: outputSize.value,
        destWidth: outputSize.value,
        destHeight: outputSize.value,
        fileType: "jpg",
        quality: 0.92,
        success: (res) => {
          uni.hideLoading();
          emitAndBack(String(res?.tempFilePath || ""));
        },
        fail: () => {
          uni.hideLoading();
          emitAndBack("");
        }
      },
      vm?.proxy as any
    );
  });
};

onLoad((query: any) => {
  src.value = decodeURIComponent(String(query?.src || ""));
  token.value = decodeURIComponent(String(query?.token || ""));
  outputSize.value = Math.max(256, Math.min(2048, Number(query?.size || 512) || 512));

  const sys = uni.getSystemInfoSync();
  cropAreaSize.value = Math.max(240, Math.min(340, Number(sys?.windowWidth || 375) - 48));

  if (!src.value) {
    emitAndBack("");
    return;
  }

  uni.getImageInfo({
    src: src.value,
    success: (info) => {
      naturalWidth.value = Number(info.width || 0);
      naturalHeight.value = Number(info.height || 0);
      if (!naturalWidth.value || !naturalHeight.value) {
        emitAndBack("");
        return;
      }

      const fitScale = Math.max(
        cropAreaSize.value / naturalWidth.value,
        cropAreaSize.value / naturalHeight.value
      );
      baseWidth.value = naturalWidth.value * fitScale;
      baseHeight.value = naturalHeight.value * fitScale;
      scale.value = 1;

      const init = clampMove(
        (cropAreaSize.value - baseWidth.value) / 2,
        (cropAreaSize.value - baseHeight.value) / 2,
        1
      );
      moveX.value = init.x;
      moveY.value = init.y;
    },
    fail: () => emitAndBack("")
  });
});

onUnload(() => {
  if (!hasEmittedResult.value && token.value) {
    uni.$emit(token.value, { path: "" });
  }
});
</script>

<style scoped>
.crop-page {
  min-height: 100vh;
  background: #0f1115;
  color: #ffffff;
  padding: 24rpx;
  box-sizing: border-box;
}

.crop-tip {
  text-align: center;
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.9);
  margin: 18rpx 0 28rpx;
}

.crop-shell {
  display: flex;
  justify-content: center;
}

.crop-area {
  border-radius: 16rpx;
  overflow: hidden;
  background: #222733;
  border: 2rpx solid rgba(255, 255, 255, 0.25);
}

.crop-movable {
  position: relative;
}

.crop-image {
  display: block;
}

.zoom-row {
  margin-top: 28rpx;
}

.zoom-label {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.86);
}

.zoom-slider {
  margin-top: 8rpx;
}

.action-row {
  margin-top: 24rpx;
  display: flex;
  gap: 16rpx;
}

.btn {
  flex: 1;
  border-radius: 14rpx;
}

.btn.ghost {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}
</style>
