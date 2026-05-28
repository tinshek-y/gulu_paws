<template>
  <view class="detail-page" v-if="detail">
    <view class="card overview-card">
      <view class="top-row">
        <text class="order-no">{{ detail.order.orderName || "宠物上门照护" }}</text>
        <text class="status-pill" :style="{ color: getOrderStatusColor(detail.order.status) }">
          {{ getOrderStatusLabel(detail.order.status) }}
        </text>
      </view>
      <text class="order-id">订单号：{{ detail.order.orderNo }}</text>
      <view class="overview-grid">
        <view class="overview-item">
          <text class="overview-label">服务时间</text>
          <text class="overview-value">{{ detail.order.serviceTime }}</text>
        </view>
        <view class="overview-item">
          <text class="overview-label">预算</text>
          <text class="overview-value highlight">{{ detail.order.budget }}</text>
        </view>
      </view>
      <view class="address-row">
        <text class="line address-text">地址：{{ detail.order.serviceLocation.address || detail.order.locationInfo }}</text>
        <button class="small-btn light" size="mini" @click="openAddressInMap(detail.order.serviceLocation)">地图导航</button>
      </view>
      <text v-if="detail.order.orderRemark" class="line">备注：{{ detail.order.orderRemark }}</text>
      <text class="line">宠物：{{ petSummary }}</text>
    </view>

    <view class="card">
      <view class="section-head">
        <text class="section-title">宠物档案</text>
        <button class="section-mini-btn" size="mini" @click="openOwnerPetPhotoModal">查看照片</button>
      </view>
      <view v-if="detail.pets.length === 0" class="line secondary">暂无宠物档案</view>
      <view v-else class="pet-postcard" v-for="pet in detail.pets" :key="pet.id">
        <image class="pet-cover" :src="pet.photoUrls[0] || pet.avatarUrl || defaultAvatar" mode="aspectFill" @click="previewPetImages(pet)" />
        <view class="pet-meta">
          <text class="pet-name">{{ pet.name }}（{{ pawsApi.getPetTypeLabel(pet.type) }}）</text>
          <text class="line secondary">年龄：{{ pet.age || "-" }}　体重：{{ pet.weight || "-" }}</text>
          <text class="line">照护说明：{{ pet.specialNeeds || "无" }}</text>
        </view>
      </view>
    </view>

    <view class="card contact-card" v-if="detail.canShowContact">
      <view class="section-head">
        <text class="section-title">联系方式（匹配后可见）</text>
        <text class="section-tip">点击可复制</text>
      </view>
      <view class="contact-list">
        <view class="contact-item">
          <view class="contact-meta">
            <text class="contact-label">主人微信</text>
            <text class="contact-value">{{ detail.owner?.contactWechat || "-" }}</text>
          </view>
          <button class="copy-btn" size="mini" :disabled="!canCopyValue(detail.owner?.contactWechat)" @click="copyContact('主人微信', detail.owner?.contactWechat)">复制</button>
        </view>
        <view class="contact-item">
          <view class="contact-meta">
            <text class="contact-label">主人电话</text>
            <text class="contact-value">{{ detail.owner?.contactPhone || "-" }}</text>
          </view>
          <button class="copy-btn" size="mini" :disabled="!canCopyValue(detail.owner?.contactPhone)" @click="copyContact('主人电话', detail.owner?.contactPhone)">复制</button>
        </view>
        <view class="contact-item">
          <view class="contact-meta">
            <text class="contact-label">托管师微信</text>
            <text class="contact-value">{{ detail.sitter?.contactWechat || "-" }}</text>
          </view>
          <button class="copy-btn" size="mini" :disabled="!canCopyValue(detail.sitter?.contactWechat)" @click="copyContact('托管师微信', detail.sitter?.contactWechat)">复制</button>
        </view>
        <view class="contact-item">
          <view class="contact-meta">
            <text class="contact-label">托管师电话</text>
            <text class="contact-value">{{ detail.sitter?.contactPhone || "-" }}</text>
          </view>
          <button class="copy-btn" size="mini" :disabled="!canCopyValue(detail.sitter?.contactPhone)" @click="copyContact('托管师电话', detail.sitter?.contactPhone)">复制</button>
        </view>
      </view>
    </view>

    <view class="card" v-if="showCancelInfo">
      <text class="section-title">取消信息</text>
      <text class="line">状态：已取消</text>
      <text class="line">取消方：{{ cancelByDisplay }}</text>
      <text class="line">取消阶段：{{ cancelFromStatusLabel }}</text>
      <text class="line">取消原因：{{ detail.order.cancelReason || "-" }}</text>
      <text class="line secondary">取消时间：{{ detail.order.cancelTime || "-" }}</text>
    </view>

    <view class="card" v-if="showApplicationBlock">
      <text class="section-title">接单申请</text>
      <view class="application-item" v-for="item in detail.applications" :key="item.id">
        <view class="app-top">
          <image class="app-avatar" :src="avatarLoadFailedMap[`app-avatar-${item.id}`] ? defaultAvatar : item.sitterAvatar || defaultAvatar" mode="aspectFill" @error="markAvatarError(`app-avatar-${item.id}`)" />
          <view class="app-head-main">
            <text class="line app-name">{{ item.sitterName }}</text>
            <text class="line secondary">评分 {{ item.sitterScore.toFixed(1) }} / 5.0 · 历史接单 {{ item.sitterOrderCount }}</text>
          </view>
        </view>
        <text class="line">申请留言：{{ item.applyMessage || "无" }}</text>
        <text class="line">托管师简历：{{ item.sitterResume || "暂未填写" }}</text>
        <view class="review-list">
          <text class="review-title">历史评价</text>
          <view v-if="item.sitterReviews.length === 0" class="line secondary">暂无历史评价</view>
          <view v-else class="review-item" v-for="review in item.sitterReviews" :key="review.id">
            <text class="line secondary">{{ review.ownerName }} · {{ review.createTime }} · {{ review.rating.toFixed(1) }} 分</text>
            <text class="line">{{ review.content || "用户未填写文字评价" }}</text>
          </view>
        </view>
        <view class="inline-actions">
          <button class="small-btn light" size="mini" @click="openChatWithPeer(item.sitterId)">先沟通</button>
          <button class="small-btn" size="mini" @click="confirm(item.sitterId)">确认 Ta</button>
        </view>
      </view>
      <text v-if="detail.applications.length === 0" class="line secondary">暂无申请</text>
    </view>

    <view class="card communication-card" v-if="communicationCard">
      <view class="section-head">
        <text class="section-title">沟通窗口</text>
        <text class="section-tip">先聊再决定</text>
      </view>
      <view class="communication-main">
        <image class="communication-avatar" :src="avatarLoadFailedMap['communication-avatar'] ? defaultAvatar : communicationCard.peerAvatar || defaultAvatar" mode="aspectFill" @error="markAvatarError('communication-avatar')" />
        <view class="communication-texts">
          <view class="communication-name-row">
            <text class="communication-name">{{ communicationCard.peerName }}</text>
            <text class="communication-role">{{ communicationCard.roleLabel }}</text>
          </view>
          <text class="line secondary">{{ communicationCard.tip }}</text>
        </view>
      </view>
      <button class="small-btn communication-btn" size="mini" @click="openChatWithPeer(communicationCard.peerId)">{{ communicationCard.actionText }}</button>
    </view>

    <view class="card" v-if="canReview">
      <text class="section-title">订单评价</text>
      <text class="line">评价对象：{{ detail.sitter?.nickName || "托管师" }}（当前均分 {{ detail.sitter?.sitterProfile.score?.toFixed(1) || "5.0" }}）</text>
      <view class="stars">
        <text v-for="star in 5" :key="star" class="star" :class="{ active: star <= reviewForm.rating, readonly: !!detail.review }" @click="setRating(star)">★</text>
        <text class="score-text">{{ reviewForm.rating.toFixed(1) }} / 5.0</text>
      </view>
      <textarea v-model="reviewForm.content" class="review-input" maxlength="200" :disabled="!!detail.review" placeholder="可填写本单服务评价（选填）" />
      <button v-if="!detail.review" class="small-btn" @click="submitReview">提交评价</button>
      <text v-else class="line secondary">你已完成本单评价：{{ detail.review.createTime }}</text>
    </view>

    <view class="card" v-if="canRecordCheckin">
      <text class="section-title">服务打卡</text>
      <textarea v-model="recordForm.description" class="review-input" maxlength="200" placeholder="填写本次上门服务情况（可选）" />
      <view class="inline-actions">
        <button class="small-btn light" :disabled="recordSubmitting" @click="submitTextRecord">文字打卡</button>
        <button class="small-btn" :disabled="recordSubmitting" @click="submitPhotoRecord">图片打卡</button>
      </view>
    </view>

    <view class="card">
      <text class="section-title">履约打卡记录</text>
      <view v-if="detail.serviceRecords.length === 0" class="line secondary">暂无打卡记录</view>
      <view v-else class="record-item" v-for="record in detail.serviceRecords" :key="record.id">
        <text class="line">{{ record.timestamp }}</text>
        <text class="line secondary">类型：{{ recordTypeLabel(record.recordType) }}</text>
        <text class="line secondary">{{ record.description }}</text>
        <view v-if="record.mediaUrls && record.mediaUrls.length" class="record-media-list">
          <image v-for="(url, idx) in record.mediaUrls" :key="`${record.id}-${idx}`" class="record-media" :src="url" mode="aspectFill" @click="previewRecordMedia(record.mediaUrls, idx)" />
        </view>
      </view>
    </view>

    <view v-if="hasAnyAction" class="action-row">
      <button v-if="canEditOrder" class="action-btn edit" @click="goEditOrder">修改订单</button>
      <button v-if="canCancel" class="action-btn cancel" @click="handleCancelOrder">取消订单</button>
      <button v-if="canStart" class="action-btn" type="primary" @click="changeStatus('IN_PROGRESS')">开始服务</button>
      <button v-if="canComplete" class="action-btn" type="primary" @click="changeStatus('COMPLETED')">完成服务</button>
    </view>

    <view v-if="petPhotoModalVisible" class="pet-photo-modal-mask" @click="closeOwnerPetPhotoModal">
      <view class="pet-photo-modal" @click.stop>
        <view class="pet-photo-modal-head">
          <text class="pet-photo-modal-title">主人上传的宠物照片</text>
          <text class="pet-photo-modal-close" @click="closeOwnerPetPhotoModal">关闭</text>
        </view>
        <scroll-view class="pet-photo-modal-body" scroll-y>
          <view v-if="ownerPetPhotos.length === 0" class="pet-photo-empty">当前还没有上传宠物照片</view>
          <view v-else class="pet-photo-grid">
            <view class="pet-photo-item" v-for="(item, idx) in ownerPetPhotos" :key="`${item.petId}-${idx}`">
              <image class="pet-photo-image" :src="item.url" mode="aspectFill" @click="previewOwnerPetPhoto(item.url)" />
              <text class="pet-photo-name">{{ item.petName }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad, onShow } from "@dcloudio/uni-app";
import { computed, reactive, ref } from "vue";
import { pawsApi } from "../../services/paws-api";
import type { OrderDetail, OrderStatus, PetProfile, UserProfile } from "../../types/paws";
import { getOrderStatusColor, getOrderStatusLabel } from "../../utils/order";

const orderId = ref("");
const currentUser = ref<UserProfile | null>(null);
const detail = ref<OrderDetail | null>(null);
const defaultAvatar = "/static/default_avatar.png";
const avatarLoadFailedMap = ref<Record<string, boolean>>({});
const markAvatarError = (key: string) => {
  if (!key) return;
  avatarLoadFailedMap.value[key] = true;
};
const reviewForm = reactive({ rating: 5, content: "" });
const recordForm = reactive({ description: "" });
const recordSubmitting = ref(false);
const petPhotoModalVisible = ref(false);
const CANCEL_REASON_OPTIONS = [
  "临时有事，无法继续服务",
  "双方时间协商失败",
  "宠物状态变化，暂不需要托管",
  "服务地点或需求有变更",
  "沟通后决定取消",
  "其他原因"
];

const isOwner = computed(() => Boolean(detail.value && currentUser.value?.role === "OWNER" && detail.value.order.ownerId === currentUser.value.id));
const showApplicationBlock = computed(() => Boolean(detail.value && isOwner.value && detail.value.order.status === "APPLYING"));
const petSummary = computed(() => {
  if (!detail.value) return "-";
  return detail.value.pets.map((item) => `${item.name}(${pawsApi.getPetTypeLabel(item.type)})`).join(" / ") || "-";
});
const ownerPetPhotos = computed(() => {
  if (!detail.value) return [] as Array<{ petId: string; petName: string; url: string }>;
  const defaultUrls = new Set(["/static/logo.png", "static/logo.png", "./static/logo.png"]);
  const seen = new Set<string>();
  const list: Array<{ petId: string; petName: string; url: string }> = [];
  detail.value.pets.forEach((pet) => {
    const petName = String(pet?.name || "宠物").trim() || "宠物";
    (Array.isArray(pet?.photoUrls) ? pet.photoUrls : []).forEach((rawUrl) => {
      const url = String(rawUrl || "").trim();
      if (!url || defaultUrls.has(url) || seen.has(url)) return;
      seen.add(url);
      list.push({ petId: String(pet?.id || ""), petName, url });
    });
  });
  return list;
});

const isSelectedSitterForCurrent = computed(
  () =>
    Boolean(
      detail.value &&
        currentUser.value?.role === "SITTER" &&
        detail.value.order.selectedSitterId === currentUser.value.id
    )
);
const canStart = computed(
  () => Boolean(isSelectedSitterForCurrent.value && detail.value?.order.status === "MATCHED")
);
const canComplete = computed(
  () => Boolean(isSelectedSitterForCurrent.value && detail.value?.order.status === "IN_PROGRESS")
);
const canEditOrder = computed(() => Boolean(isOwner.value && detail.value && ["PENDING", "APPLYING"].includes(detail.value.order.status)));
const canCancel = computed(() => {
  if (!detail.value || !currentUser.value) return false;
  const status = detail.value.order.status;
  if (["COMPLETED", "CANCELLED"].includes(status)) return false;
  if (isOwner.value && ["PENDING", "APPLYING"].includes(status)) return true;
  const isSelectedSitter =
    currentUser.value.role === "SITTER" && detail.value.order.selectedSitterId === currentUser.value.id;
  return Boolean(["MATCHED", "IN_PROGRESS"].includes(status) && (isOwner.value || isSelectedSitter));
});
const hasAnyAction = computed(() => Boolean(canEditOrder.value || canCancel.value || canStart.value || canComplete.value));
const showCancelInfo = computed(() => Boolean(detail.value && detail.value.order.status === "CANCELLED"));
const cancelFromStatusLabel = computed(() => {
  if (!detail.value) return "-";
  const source = String(detail.value.order.cancelFromStatus || "");
  if (!source) return "-";
  const valid: OrderStatus[] = ["PENDING", "APPLYING", "MATCHED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
  return valid.includes(source as OrderStatus) ? getOrderStatusLabel(source as OrderStatus) : source;
});
const cancelByDisplay = computed(() => {
  if (!detail.value) return "-";
  const byRole = String(detail.value.order.cancelByRole || "");
  const byUserId = String(detail.value.order.cancelByUserId || "");
  if (byRole === "OWNER") return `主人${detail.value.owner?.nickName ? `（${detail.value.owner.nickName}）` : ""}`;
  if (byRole === "SITTER") return `托管师${detail.value.sitter?.nickName ? `（${detail.value.sitter.nickName}）` : ""}`;
  if (byUserId && byUserId === detail.value.order.ownerId) return `主人${detail.value.owner?.nickName ? `（${detail.value.owner.nickName}）` : ""}`;
  if (byUserId && byUserId === detail.value.order.selectedSitterId) return `托管师${detail.value.sitter?.nickName ? `（${detail.value.sitter.nickName}）` : ""}`;
  return "未知";
});
const canReview = computed(() => Boolean(isOwner.value && detail.value?.order.status === "COMPLETED" && detail.value?.order.selectedSitterId));
const canRecordCheckin = computed(() => Boolean(detail.value && currentUser.value?.role === "SITTER" && detail.value.order.selectedSitterId === currentUser.value.id && detail.value.order.status === "IN_PROGRESS"));
const canTalkWithOwner = computed(() => {
  if (!detail.value || !currentUser.value || isOwner.value) return false;
  if (currentUser.value.role !== "SITTER") return false;
  if (detail.value.order.ownerId === currentUser.value.id) return false;
  if (detail.value.order.status === "CANCELLED") return false;
  if (detail.value.applications.some((item) => item.sitterId === currentUser.value?.id)) return true;
  return Boolean(["MATCHED", "IN_PROGRESS", "COMPLETED"].includes(detail.value.order.status) && detail.value.order.selectedSitterId === currentUser.value.id);
});
const canTalkWithSelectedSitter = computed(() => Boolean(detail.value && currentUser.value && isOwner.value && detail.value.order.selectedSitterId && detail.value.order.status !== "CANCELLED"));
const communicationCard = computed(() => {
  if (!detail.value) return null;
  if (canTalkWithOwner.value) {
    return {
      peerId: detail.value.order.ownerId,
      peerName: detail.value.owner?.nickName || "主人",
      peerAvatar: detail.value.owner?.avatarUrl || defaultAvatar,
      roleLabel: "订单主人",
      tip: "可以先沟通宠物习惯、到达时间和注意事项，再决定是否确认。",
      actionText: "去和主人沟通"
    };
  }
  if (canTalkWithSelectedSitter.value) {
    return {
      peerId: detail.value.order.selectedSitterId,
      peerName: detail.value.sitter?.nickName || "托管师",
      peerAvatar: detail.value.sitter?.avatarUrl || defaultAvatar,
      roleLabel: "本单托管师",
      tip: "建议沟通上门细节、钥匙交接和打卡频率，避免服务中临时变更。",
      actionText: "去和托管师沟通"
    };
  }
  return null;
});

const loadDetail = async () => {
  if (!orderId.value) return;
  avatarLoadFailedMap.value = {};
  currentUser.value = await pawsApi.getCurrentUser();
  detail.value = await pawsApi.getOrderDetail(orderId.value);
  if (detail.value.review) {
    reviewForm.rating = detail.value.review.rating;
    reviewForm.content = detail.value.review.content || "";
  } else {
    reviewForm.rating = 5;
    reviewForm.content = "";
  }
};

onLoad(async (query) => {
  orderId.value = (query?.id as string) || "";
  if (!orderId.value) {
    uni.showToast({ title: "订单参数缺失", icon: "none" });
    setTimeout(() => uni.navigateBack(), 300);
    return;
  }
  await loadDetail();
});
onShow(() => {
  if (orderId.value) loadDetail();
});

const setRating = (rating: number) => {
  if (detail.value?.review) return;
  reviewForm.rating = rating;
};
const normalizeCopyValue = (value?: string | null) => String(value || "").trim();
const canCopyValue = (value?: string | null) => Boolean(normalizeCopyValue(value) && normalizeCopyValue(value) !== "-");
const copyContact = (label: string, value?: string | null) => {
  const text = normalizeCopyValue(value);
  if (!text || text === "-") {
    uni.showToast({ title: `${label}为空`, icon: "none" });
    return;
  }
  uni.setClipboardData({
    data: text,
    success: () => uni.showToast({ title: `${label}已复制`, icon: "none" }),
    fail: () => uni.showToast({ title: "复制失败，请重试", icon: "none" })
  });
};
const openChatWithPeer = async (peerId: string) => {
  if (!peerId) return;
  if (currentUser.value?.id && peerId === currentUser.value.id) {
    uni.showToast({ title: "不能和自己聊天", icon: "none" });
    return;
  }
  try {
    const result = await pawsApi.openConversation(orderId.value, peerId);
    uni.navigateTo({ url: `/pages/chat/index?conversationId=${result.conversationId}` });
  } catch (error: any) {
    uni.showToast({ title: error?.message || "暂时无法聊天", icon: "none" });
  }
};
const confirm = async (sitterId: string) => {
  await pawsApi.confirmSitter(orderId.value, sitterId);
  uni.showToast({ title: "已确认托管师", icon: "none" });
  loadDetail();
};
const goEditOrder = () => {
  if (!canEditOrder.value || !orderId.value) return;
  uni.navigateTo({ url: `/pages/publish/index?id=${orderId.value}` });
};
const changeStatus = async (status: OrderStatus) => {
  await pawsApi.updateOrderStatus(orderId.value, status);
  uni.showToast({ title: "状态已更新", icon: "none" });
  loadDetail();
};
const handleCancelOrder = () => {
  if (!canCancel.value) return;
  uni.showActionSheet({
    itemList: CANCEL_REASON_OPTIONS,
    success: async (res) => {
      const reason = CANCEL_REASON_OPTIONS[res.tapIndex] || "";
      if (!reason) return;
      try {
        await pawsApi.updateOrderStatus(orderId.value, "CANCELLED", { cancelReason: reason });
        uni.showToast({ title: "订单已取消", icon: "none" });
        await loadDetail();
      } catch (error: any) {
        uni.showToast({ title: error?.message || "取消失败", icon: "none" });
      }
    }
  });
};
const submitReview = async () => {
  if (!canReview.value) return;
  try {
    await pawsApi.createOrderReview(orderId.value, { rating: reviewForm.rating, content: reviewForm.content });
    uni.showToast({ title: "评价已提交", icon: "none" });
    loadDetail();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "评价提交失败", icon: "none" });
  }
};
const recordTypeLabel = (type: string) => (type === "PHOTO" ? "图片" : type === "VIDEO" ? "视频" : "文字");
const submitTextRecord = async () => {
  if (!canRecordCheckin.value || recordSubmitting.value) return;
  recordSubmitting.value = true;
  try {
    await pawsApi.createOrderServiceRecord(orderId.value, { recordType: "TEXT", description: recordForm.description.trim() });
    recordForm.description = "";
    uni.showToast({ title: "打卡成功", icon: "none" });
    await loadDetail();
  } catch (error: any) {
    uni.showToast({ title: error?.message || "打卡失败", icon: "none" });
  } finally {
    recordSubmitting.value = false;
  }
};
const submitPhotoRecord = async () => {
  if (!canRecordCheckin.value || recordSubmitting.value) return;
  uni.chooseImage({
    count: 1,
    sizeType: ["compressed"],
    sourceType: ["album", "camera"],
    success: async (res) => {
      const file = res.tempFilePaths?.[0];
      if (!file) return;
      recordSubmitting.value = true;
      uni.showLoading({ title: "上传中...", mask: true });
      try {
        const mediaUrl = await pawsApi.uploadRecordMedia(file);
        await pawsApi.createOrderServiceRecord(orderId.value, {
          recordType: "PHOTO",
          mediaUrls: [mediaUrl],
          description: recordForm.description.trim()
        });
        recordForm.description = "";
        uni.showToast({ title: "打卡成功", icon: "none" });
        await loadDetail();
      } catch (error: any) {
        uni.showToast({ title: error?.message || "打卡失败", icon: "none" });
      } finally {
        recordSubmitting.value = false;
        uni.hideLoading();
      }
    }
  });
};
const openAddressInMap = (point?: { latitude: number; longitude: number; address: string }) => {
  if (!point || !point.latitude || !point.longitude) return;
  uni.openLocation({ latitude: Number(point.latitude), longitude: Number(point.longitude), name: point.address || "服务地址", address: point.address || "", scale: 18 });
};
const previewPetImages = (pet: PetProfile) => {
  const urls = (pet.photoUrls && pet.photoUrls.length ? pet.photoUrls : [pet.avatarUrl]).filter(Boolean);
  if (!urls.length) return;
  uni.previewImage({ current: urls[0], urls });
};
const openOwnerPetPhotoModal = () => {
  petPhotoModalVisible.value = true;
};
const closeOwnerPetPhotoModal = () => {
  petPhotoModalVisible.value = false;
};
const previewOwnerPetPhoto = (url: string) => {
  const current = String(url || "").trim();
  if (!current) return;
  const urls = ownerPetPhotos.value.map((item) => item.url).filter(Boolean);
  uni.previewImage({ current, urls: urls.length ? urls : [current] });
};
const previewRecordMedia = (urls: string[], index = 0) => {
  const list = (urls || []).filter(Boolean);
  if (!list.length) return;
  uni.previewImage({ current: list[index] || list[0], urls: list });
};
</script>

<style scoped>
.detail-page { min-height: 100vh; padding: 24rpx; box-sizing: border-box; background: transparent; }
.card { background: #fff; border-radius: 24rpx; padding: 22rpx 24rpx; margin-bottom: 16rpx; box-shadow: 0 6px 14px rgba(255, 209, 220, 0.22); }
.overview-card { border: 1rpx solid #ffe3ec; }
.top-row { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.order-no { font-size: 32rpx; font-weight: 700; color: #355c7d; flex: 1; min-width: 0; }
.status-pill { font-size: 26rpx; font-weight: 700; padding: 6rpx 14rpx; border-radius: 999rpx; background: #fff1f4; flex-shrink: 0; }
.order-id { display: block; margin-top: 8rpx; font-size: 26rpx; color: #9aa9bc; }
.overview-grid { margin-top: 12rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.overview-item { background: #fff6f8; border-radius: 14rpx; padding: 12rpx; }
.overview-label { display: block; font-size: 24rpx; color: #9aa9bc; }
.overview-value { display: block; margin-top: 6rpx; font-size: 28rpx; color: #355c7d; font-weight: 600; }
.overview-value.highlight { color: #f67280; }
.address-row { margin-top: 12rpx; display: flex; align-items: center; gap: 12rpx; }
.address-text { flex: 1; min-width: 0; }
.section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8rpx; }
.section-title { display: block; font-size: 30rpx; color: #355c7d; font-weight: 700; }
.section-tip { font-size: 24rpx; color: #f67280; background: #fff1f4; border-radius: 999rpx; padding: 4rpx 12rpx; }
.section-mini-btn { border-radius: 999rpx; font-size: 24rpx; color: #f67280; background: #fff1f4; line-height: 1.7; padding: 0 14rpx; }
.line { display: block; font-size: 28rpx; color: #355c7d; line-height: 1.6; }
.secondary { color: #6d7f97; }
.pet-postcard { display: flex; gap: 12rpx; padding: 12rpx; border-radius: 16rpx; background: #fff6f8; }
.pet-postcard + .pet-postcard { margin-top: 10rpx; }
.pet-cover { width: 120rpx; height: 120rpx; border-radius: 12rpx; background: #f3e3e9; flex-shrink: 0; }
.pet-meta { flex: 1; min-width: 0; }
.pet-name { display: block; font-size: 30rpx; color: #355c7d; font-weight: 700; }
.contact-list { display: flex; flex-direction: column; gap: 10rpx; }
.contact-item { display: flex; align-items: center; gap: 10rpx; background: #fff6f8; border-radius: 14rpx; padding: 12rpx; }
.contact-meta { flex: 1; min-width: 0; }
.contact-label { display: block; font-size: 24rpx; color: #9aa9bc; }
.contact-value { display: block; margin-top: 4rpx; font-size: 28rpx; color: #355c7d; font-weight: 600; word-break: break-all; }
.copy-btn { flex-shrink: 0; min-width: 92rpx; border-radius: 999rpx; font-size: 24rpx; background: #ffe9f0; color: #f67280; line-height: 1.7; }
.copy-btn[disabled] { opacity: 0.45; }
.application-item { border-radius: 16rpx; padding: 14rpx; margin-bottom: 12rpx; background: #fff6f8; }
.app-top { display: flex; align-items: center; margin-bottom: 8rpx; }
.app-avatar { width: 64rpx; height: 64rpx; border-radius: 12rpx; margin-right: 12rpx; }
.app-head-main { flex: 1; min-width: 0; }
.app-name { font-weight: 700; }
.review-list { background: #fff; border-radius: 12rpx; padding: 10rpx; margin-top: 8rpx; }
.review-title { display: block; font-size: 28rpx; color: #355c7d; margin-bottom: 6rpx; }
.review-item + .review-item { margin-top: 8rpx; }
.communication-card { border: 1rpx solid #ffd9e6; background: linear-gradient(180deg, #fff, #fff7fa); }
.communication-main { display: flex; gap: 12rpx; align-items: flex-start; }
.communication-avatar { width: 76rpx; height: 76rpx; border-radius: 18rpx; background: #f3e3e9; flex-shrink: 0; }
.communication-texts { flex: 1; min-width: 0; }
.communication-name-row { display: flex; align-items: center; gap: 10rpx; margin-bottom: 4rpx; }
.communication-name { font-size: 30rpx; color: #355c7d; font-weight: 700; }
.communication-role { font-size: 24rpx; color: #f67280; background: #ffe9f0; border-radius: 999rpx; padding: 4rpx 10rpx; }
.communication-btn { margin-top: 12rpx; width: 100%; }
.inline-actions { margin-top: 10rpx; display: flex; gap: 10rpx; }
.small-btn { font-size: 28rpx; border-radius: 999rpx; }
.inline-actions .small-btn { flex: 1; }
.address-row .small-btn { flex-shrink: 0; }
.small-btn.light { color: #f67280; background: #fff1f4; }
.stars { display: flex; align-items: center; margin: 10rpx 0 14rpx; }
.star { font-size: 44rpx; margin-right: 8rpx; color: #fad0c4; }
.star.active { color: #f67280; }
.score-text { margin-left: 8rpx; font-size: 28rpx; color: #355c7d; }
.review-input { width: 100%; min-height: 140rpx; background: #fff6f8; border-radius: 12rpx; padding: 12rpx; box-sizing: border-box; margin-bottom: 12rpx; font-size: 28rpx; }
.record-item { background: #fff6f8; border-radius: 12rpx; padding: 12rpx; }
.record-item + .record-item { margin-top: 8rpx; }
.record-media-list { margin-top: 8rpx; display: flex; gap: 8rpx; flex-wrap: wrap; }
.record-media { width: 132rpx; height: 132rpx; border-radius: 10rpx; background: #f3e3e9; }
.pet-photo-modal-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.42); z-index: 999; display: flex; align-items: center; justify-content: center; padding: 32rpx; box-sizing: border-box; }
.pet-photo-modal { width: 100%; max-height: 76vh; background: #fff; border-radius: 22rpx; overflow: hidden; }
.pet-photo-modal-head { display: flex; align-items: center; justify-content: space-between; padding: 18rpx 20rpx; border-bottom: 1rpx solid #f0e6ec; }
.pet-photo-modal-title { font-size: 30rpx; color: #355c7d; font-weight: 700; }
.pet-photo-modal-close { font-size: 26rpx; color: #f67280; padding: 4rpx 8rpx; }
.pet-photo-modal-body { max-height: 64vh; padding: 16rpx 18rpx 20rpx; box-sizing: border-box; }
.pet-photo-empty { text-align: center; font-size: 28rpx; color: #9aa9bc; padding: 36rpx 0; }
.pet-photo-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12rpx; }
.pet-photo-item { background: #fff6f8; border-radius: 14rpx; overflow: hidden; }
.pet-photo-image { width: 100%; height: 220rpx; display: block; background: #f3e3e9; }
.pet-photo-name { display: block; font-size: 24rpx; color: #355c7d; padding: 8rpx 10rpx 10rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.action-row { display: flex; gap: 10rpx; margin-bottom: 20rpx; }
.action-btn { flex: 1; border-radius: 999rpx; }
.cancel { color: #f67280; background: #fff1f4; }
.edit { color: #7a5cff; background: #f2edff; }
</style>
