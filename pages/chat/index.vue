<template>
  <view class="chat-page" :class="isOwnerRole ? 'theme-owner' : 'theme-sitter'" v-if="detail">
    <view class="chat-shell">
      <view class="chat-header">
        <text class="header-title">{{ orderMeta.orderName || "订单沟通" }}</text>
        <text class="header-line">服务时间：{{ orderMeta.serviceTime || "-" }}</text>
        <text class="header-line">预算：{{ orderMeta.budget || "-" }}</text>
        <text class="header-line">宠物：{{ orderMeta.petSummary || "-" }}</text>
      </view>

      <scroll-view class="message-list" scroll-y :scroll-into-view="scrollToId" :scroll-with-animation="true">
        <view v-for="item in sortedMessages" :key="item.id" :id="`msg-${item.id}`" class="message-row" :class="{ mine: isMine(item) }">
          <image class="msg-avatar" :src="isMine(item) ? currentUserAvatar : peerAvatar" mode="aspectFill" @error="onMessageAvatarError(isMine(item) ? 'mine' : 'peer')" />
          <view class="msg-content-wrap">
            <text v-if="!isMine(item)" class="sender-name">{{ detail.peerName }}</text>
            <view class="bubble" :class="{ mine: isMine(item) }">
              <template v-if="isImageMessage(item)">
                <image class="msg-image" :src="item.mediaUrl" mode="aspectFill" @click="previewImage(item.mediaUrl || '')" />
              </template>
              <template v-else-if="isVideoMessage(item)">
                <view class="video-wrap">
                  <video class="msg-video" :src="item.mediaUrl || ''" controls object-fit="cover" :show-center-play-btn="true" />
                </view>
              </template>
              <template v-else>
                <text class="bubble-text">{{ item.content }}</text>
              </template>
            </view>
            <text class="time">{{ formatMessageTime(item.sendTime) }}</text>
          </view>
        </view>
      </scroll-view>

      <view class="input-row">
        <button class="tool-btn" @click="chooseAndSendImage" :disabled="sendingMedia">图片</button>
        <button class="tool-btn" @click="chooseAndSendVideo" :disabled="sendingMedia">视频</button>
        <input v-model="draft" class="msg-input" placeholder="输入消息..." confirm-type="send" @confirm="sendText" />
        <button class="send-btn" type="primary" :disabled="sendingText || !draft.trim()" @click="sendText">
          {{ sendingText ? "发送中" : "发送" }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { computed, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { ChatMessageModel, ConversationDetail, OrderDetail, UserProfile } from "../../types/paws";
import { normalizeImageSrc } from "../../utils/media";

const conversationId = ref("");
const currentUser = ref<UserProfile | null>(null);
const detail = ref<ConversationDetail | null>(null);
const orderMeta = ref({ orderName: "", serviceTime: "", budget: "", petSummary: "" });
const draft = ref("");
const scrollToId = ref("");
const sendingText = ref(false);
const sendingMedia = ref(false);
const avatarLoadState = ref({ mineFailed: false, peerFailed: false });
const CHAT_VIDEO_MAX_BYTES = 4 * 1024 * 1024;

const defaultAvatar = "/static/default_avatar.png";
const currentUserAvatar = computed(() => avatarLoadState.value.mineFailed ? defaultAvatar : normalizeImageSrc(currentUser.value?.avatarUrl, defaultAvatar));
const peerAvatar = computed(() => avatarLoadState.value.peerFailed ? defaultAvatar : normalizeImageSrc(detail.value?.peerAvatar, defaultAvatar));
const currentUserId = computed(() => currentUser.value?.id || "");
const currentUserRole = computed(() => currentUser.value?.role || "UNKNOWN");
const isOwnerRole = computed(() => currentUser.value?.role !== "SITTER");

const pad2 = (num: number) => `${num}`.padStart(2, "0");
const isUtcLikeText = (text: string) => /z$/i.test(text) || /[+\-]\d{2}:?\d{2}$/.test(text);
const parseMessageTimeMs = (value?: string) => {
  const text = String(value || "").trim();
  if (!text) return 0;

  if (/^\d{10,13}$/.test(text)) {
    const raw = Number(text);
    if (!Number.isFinite(raw)) return 0;
    return text.length === 10 ? raw * 1000 : raw;
  }

  const localMatch = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (localMatch) {
    const [, y, m, d, hh, mm, ss] = localMatch;
    let ms = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss || "0")
    ).getTime();
    if (!Number.isFinite(ms)) return 0;

    // 兼容后端在 UTC 环境下输出 "YYYY-MM-DD HH:mm"（无时区）导致前端本地解析偏移的问题。
    // 当与当前时间差接近 8 小时时，优先按 UTC 解析后再本地显示。
    const utcMs = Date.UTC(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss || "0")
    );
    const delta = Math.abs(ms - Date.now());
    const utcDelta = Math.abs(utcMs - Date.now());
    const eightHoursMs = 8 * 60 * 60 * 1000;
    if (Math.abs(delta - eightHoursMs) <= 3 * 60 * 1000 && utcDelta < delta) {
      ms = utcMs;
    }
    return ms;
  }

  const normalized = text.replace(" ", "T");
  const parsed = Date.parse(normalized);
  if (Number.isFinite(parsed)) return parsed;

  if (!isUtcLikeText(normalized)) {
    const parsedUtc = Date.parse(`${normalized}Z`);
    if (Number.isFinite(parsedUtc)) return parsedUtc;
  }
  return 0;
};

const sortedMessages = computed(() => {
  const list = detail.value?.messages || [];
  return [...list].sort((a, b) => {
    const msA = parseMessageTimeMs(a.sendTime);
    const msB = parseMessageTimeMs(b.sendTime);
    const t = msA - msB;
    if (t !== 0) return t;
    const raw = String(a.sendTime || "").localeCompare(String(b.sendTime || ""));
    if (raw !== 0) return raw;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
});

const isMine = (item: ChatMessageModel) => item.senderId === currentUserId.value;
const isImageMessage = (item: ChatMessageModel) => String(item.messageType || "TEXT").toUpperCase() === "IMAGE";
const isVideoMessage = (item: ChatMessageModel) => String(item.messageType || "TEXT").toUpperCase() === "VIDEO";
const onMessageAvatarError = (type: "mine" | "peer") => {
  if (type === "mine") avatarLoadState.value.mineFailed = true;
  else avatarLoadState.value.peerFailed = true;
};

const formatMessageTime = (value?: string) => {
  const ms = parseMessageTimeMs(value);
  if (!ms) return String(value || "").trim();
  const d = new Date(ms);
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(
    d.getMinutes()
  )}`;
};

const updateScroll = () => {
  if (sortedMessages.value.length === 0) return;
  const last = sortedMessages.value[sortedMessages.value.length - 1];
  scrollToId.value = `msg-${last.id}`;
};

const getLocalFileSize = (filePath: string) =>
  new Promise<number>((resolve) => {
    uni.getFileInfo({
      filePath,
      success: (res: any) => resolve(Number(res?.size || 0)),
      fail: () => resolve(0)
    });
  });

const getConversationReadMapStorageKey = () => {
  const uid = currentUserId.value || "guest";
  const role = currentUserRole.value || "UNKNOWN";
  return `conversation_read_map_${uid}_${role}`;
};

const markConversationRead = () => {
  if (!conversationId.value || !currentUserId.value) return;
  const last = sortedMessages.value[sortedMessages.value.length - 1];
  const lastTime = String(last?.sendTime || "");
  if (!lastTime) return;
  try {
    const key = getConversationReadMapStorageKey();
    const raw = uni.getStorageSync(key);
    const map = raw && typeof raw === "object" ? raw : {};
    const prev = String((map as any)[conversationId.value] || "");
    if (parseMessageTimeMs(prev) >= parseMessageTimeMs(lastTime)) return;
    (map as any)[conversationId.value] = lastTime;
    uni.setStorageSync(key, map);
  } catch (e) {}
};

const buildPetSummary = (orderDetail: OrderDetail) => {
  const list = Array.isArray(orderDetail?.pets) ? orderDetail.pets : [];
  return list.map((pet) => `${pet.name}(${pawsApi.getPetTypeLabel(pet.type)})`).join(" / ") || "-";
};

const fillOrderMeta = async (orderId: string) => {
  if (!orderId) return;
  try {
    const orderDetail = await pawsApi.getOrderDetail(orderId);
    orderMeta.value = {
      orderName: orderDetail.order.orderName || "瀹犵墿涓婇棬鐓ф姢",
      serviceTime: orderDetail.order.serviceTime || "-",
      budget: orderDetail.order.budget || "-",
      petSummary: buildPetSummary(orderDetail)
    };
  } catch (error) {
    orderMeta.value = {
      orderName: orderMeta.value.orderName || "订单沟通",
      serviceTime: orderMeta.value.serviceTime || "-",
      budget: orderMeta.value.budget || "-",
      petSummary: orderMeta.value.petSummary || "-"
    };
  }
};

const loadData = async (options?: { withOrderMeta?: boolean }) => {
  if (!currentUser.value) currentUser.value = await pawsApi.getCurrentUser();
  detail.value = await pawsApi.getConversationDetail(conversationId.value);
  avatarLoadState.value.mineFailed = false;
  avatarLoadState.value.peerFailed = false;
  if (detail.value && (options?.withOrderMeta || !orderMeta.value.orderName)) {
    await fillOrderMeta(detail.value.orderId);
  }
  updateScroll();
  markConversationRead();
};

const withLoading = async (title: string, fn: () => Promise<void>) => {
  uni.showLoading({ title, mask: true });
  try {
    await fn();
  } finally {
    uni.hideLoading();
  }
};

const formatMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)}MB`;

const sendText = async () => {
  const content = draft.value.trim();
  if (!content || sendingText.value) return;
  sendingText.value = true;
  try {
    await pawsApi.sendMessage(conversationId.value, { content, messageType: "TEXT" });
    draft.value = "";
    await loadData();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "发送失败", icon: "none" });
  } finally {
    sendingText.value = false;
  }
};

const sendMedia = async (type: "IMAGE" | "VIDEO", filePath: string) => {
  if (!filePath || sendingMedia.value) return;
  sendingMedia.value = true;
  try {
    await withLoading("上传中...", async () => {
      const mediaUrl = await pawsApi.uploadRecordMedia(filePath);
      if (!mediaUrl) {
        throw new Error("媒体上传失败：未拿到文件地址");
      }
      await pawsApi.sendMessage(conversationId.value, { messageType: type, mediaUrl, content: "" });
    });
    await loadData();
  } catch (error: any) {
    console.warn("sendMedia failed:", error);
    uni.showToast({ title: error?.message || "发送失败", icon: "none" });
  } finally {
    sendingMedia.value = false;
  }
};

const chooseAndSendImage = () => {
  if (sendingMedia.value) return;
  uni.chooseImage({
    count: 1,
    sizeType: ["compressed"],
    sourceType: ["album", "camera"],
    success: async (res) => {
      const filePath = res.tempFilePaths?.[0] || "";
      await sendMedia("IMAGE", filePath);
    }
  });
};

const chooseAndSendVideo = () => {
  if (sendingMedia.value) return;
  uni.chooseVideo({
    sourceType: ["album", "camera"],
    compressed: true,
    maxDuration: 60,
    success: async (res) => {
      const pickedPath = String((res as any)?.tempFilePath || "");
      const pickedSize = Number((res as any)?.size || 0);
      if (!pickedPath) return;
      try {
        const compressed = await new Promise<{ path: string; size: number }>((resolve) => {
          uni.compressVideo({
            src: pickedPath,
            quality: "low",
            success: (result: any) => {
              resolve({
                path: String(result?.tempFilePath || pickedPath),
                size: Number(result?.size || 0)
              });
            },
            fail: () => resolve({ path: pickedPath, size: pickedSize })
          });
        });
        const finalPath = compressed.path || pickedPath;
        const fileInfoSize = await getLocalFileSize(finalPath);
        const finalSize = compressed.size > 0 ? compressed.size : fileInfoSize > 0 ? fileInfoSize : pickedSize;
        if (finalSize <= 0) {
          uni.showToast({ title: "无法识别视频大小，请重试", icon: "none" });
          return;
        }
        if (finalSize > CHAT_VIDEO_MAX_BYTES) {
          uni.showToast({
            title: `视频${formatMb(finalSize)}，超过${formatMb(CHAT_VIDEO_MAX_BYTES)}`,
            icon: "none"
          });
          return;
        }
        await sendMedia("VIDEO", finalPath);
      } catch (error: any) {
        uni.showToast({ title: error?.message || "视频发送失败", icon: "none" });
      }
    },
    fail: (error: any) => {
      const message = String(error?.errMsg || error?.message || "");
      console.warn("chooseVideo failed:", message, error);
      if (message.includes("exceed")) {
        uni.showToast({ title: "视频超出限制，请缩短时长或压缩后重试", icon: "none" });
        return;
      }
      if (!message.includes("cancel")) {
        uni.showToast({ title: "选择视频失败，请重试", icon: "none" });
      }
    }
  });
};

const previewImage = (url: string) => {
  const target = String(url || "").trim();
  if (!target) return;
  uni.previewImage({ current: target, urls: [target] });
};

onLoad(async (query) => {
  conversationId.value = (query?.conversationId as string) || "";
  if (!conversationId.value) {
    uni.showToast({ title: "会话ID缺失", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
    return;
  }
  try {
    await loadData({ withOrderMeta: true });
  } catch (error: any) {
    uni.showToast({ title: error?.message || "打开聊天失败", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
  }
});
</script>

<style scoped>
.chat-page { min-height: 100vh; padding: 12rpx; box-sizing: border-box; background: transparent; }
.chat-shell { min-height: calc(100vh - 24rpx); display: flex; flex-direction: column; border-radius: 28rpx; overflow: hidden; background: #f7f7f7; }
.chat-header { background: #ffffff; padding: 16rpx 24rpx 12rpx; border-bottom: 1rpx solid #f1e4eb; }
.chat-page.theme-owner .chat-header { background: linear-gradient(135deg, #f46786, #ff7da0); border-bottom-color: rgba(255, 255, 255, 0.28); }
.chat-page.theme-sitter .chat-header { background: linear-gradient(135deg, #c06c84, #e0bbe4); border-bottom-color: rgba(255, 255, 255, 0.28); }
.header-title { display: block; font-size: 30rpx; color: #355c7d; font-weight: 700; }
.header-line { display: block; font-size: 24rpx; color: #6d7f97; margin-top: 4rpx; }
.chat-page.theme-owner .header-title, .chat-page.theme-sitter .header-title { color: #ffffff; }
.chat-page.theme-owner .header-line, .chat-page.theme-sitter .header-line { color: rgba(255, 255, 255, 0.92); }
.message-list { flex: 1; padding: 20rpx 16rpx 12rpx; box-sizing: border-box; }
.message-row { margin-bottom: 22rpx; display: flex; align-items: flex-start; gap: 10rpx; }
.message-row.mine { flex-direction: row-reverse; }
.msg-avatar { width: 66rpx; height: 66rpx; border-radius: 14rpx; background: #f3e3e9; flex-shrink: 0; }
.msg-content-wrap { max-width: calc(100% - 92rpx); display: flex; flex-direction: column; }
.sender-name { font-size: 24rpx; color: #9aa9bc; margin: 0 0 4rpx 4rpx; }
.message-row.mine .msg-content-wrap { align-items: flex-end; }
.bubble { max-width: 100%; background: #ffffff; border: 1rpx solid #f0e6ec; border-radius: 14rpx; padding: 14rpx 16rpx; box-sizing: border-box; }
.bubble.mine { background: #95ec69; border-color: #95ec69; }
.bubble-text { font-size: 30rpx; color: #1f2d3d; line-height: 1.5; word-break: break-all; }
.msg-image { width: 300rpx; height: 300rpx; border-radius: 12rpx; background: #f3e3e9; }
.video-wrap { width: 300rpx; border-radius: 12rpx; overflow: hidden; background: #000000; }
.msg-video { width: 300rpx; height: 220rpx; display: block; }
.time { margin-top: 8rpx; font-size: 21rpx; color: #9aa9bc; }
.input-row { display: flex; align-items: center; gap: 10rpx; padding: 12rpx 14rpx calc(env(safe-area-inset-bottom) + 12rpx); background: #f7f7f7; border-top: 1rpx solid #ece4e9; }
.tool-btn { width: 86rpx; height: 68rpx; line-height: 68rpx; border-radius: 12rpx; font-size: 22rpx; color: #355c7d; background: #ffffff; border: 1rpx solid #e7dde4; padding: 0; }
.msg-input { flex: 1; min-width: 0; height: 68rpx; background: #ffffff; border-radius: 10rpx; padding: 0 16rpx; font-size: 28rpx; box-sizing: border-box; }
.send-btn { min-width: 148rpx; width: auto; padding: 0 20rpx; height: 68rpx; line-height: 68rpx; border-radius: 10rpx; font-size: 26rpx; white-space: nowrap; overflow: visible; }
.chat-page.theme-owner .send-btn { background: #f46786; border-color: #f46786; }
.chat-page.theme-sitter .send-btn { background: #c06c84; border-color: #c06c84; }
.send-btn[disabled] { opacity: 0.6; }
</style>

