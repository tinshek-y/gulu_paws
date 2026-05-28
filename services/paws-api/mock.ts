import type {
  AdminAccount,
  AdminLoginResult,
  AdminOrderDetail,
  AdminOrderListItem,
  AdminProfile,
  AdminUserDetail,
  AdminUserListItem,
  ApplicationModel,
  ChatMessageModel,
  CommunityPostModel,
  ConversationDetail,
  ConversationListItem,
  ConversationModel,
  LocationPoint,
  OrderDetail,
  OrderListItem,
  OrderModel,
  OwnerHomeRequirementCard,
  PetProfile,
  ServiceRecordModel,
  SilentLoginResult,
  SitterReviewModel,
  RequirementCard,
  SitterOrderBoard,
  UserProfile,
  WechatBindingInfo
} from "../../types/paws";
import type { PawsApi } from "./contracts";
import { getPetTypeLabel } from "./shared";
import { syncRoleTheme } from "../../utils/role-theme";
import { getHitCommunityBlockedKeyword } from "../../utils/community-content-guard";

const MOCK_CURRENT_USER_ID = "user_current";
const DEFAULT_AVATAR = "/static/default_avatar.png";
const DEFAULT_PET_IMAGE = "/static/logo.png";
const MOCK_TOKEN = "mock_token_user_current";
const MOCK_ADMIN: AdminProfile = {
  id: "admin_mock",
  username: "admin",
  displayName: "系统管理员",
  status: "ACTIVE"
};
let mockAdminAccounts: AdminAccount[] = [
  {
    id: "admin_mock",
    username: "admin",
    displayName: "系统管理员",
    status: "ACTIVE",
    createdAt: formatNow(),
    updatedAt: formatNow(),
    lastLoginAt: ""
  }
];

let idSeed = 100;
const nextId = (prefix: string) => `${prefix}_${Date.now()}_${idSeed++}`;

const sleep = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = <T>(data: T): T => JSON.parse(JSON.stringify(data));
const toResponse = async <T>(data: T): Promise<T> => {
  await sleep();
  return clone(data);
};

function formatNow() {
  const now = new Date();
  const y = now.getFullYear();
  const m = `${now.getMonth() + 1}`.padStart(2, "0");
  const d = `${now.getDate()}`.padStart(2, "0");
  const hh = `${now.getHours()}`.padStart(2, "0");
  const mm = `${now.getMinutes()}`.padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

const wechatBindings: Record<
  string,
  { openId: string; wxNickName: string; wxAvatarUrl: string; bindTime: string; lastLoginTime: string }
> = {};

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const calcDistanceKm = (a: LocationPoint, b: LocationPoint) => {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const s =
    2 *
    Math.asin(
      Math.sqrt(
        Math.pow(Math.sin(dLat / 2), 2) +
          Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin(dLng / 2), 2)
      )
    );
  return EARTH_RADIUS_KM * s;
};
const formatDistance = (km: number) => {
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))}m`;
  return `${km.toFixed(1)}km`;
};

let users: UserProfile[] = [
  {
    id: MOCK_CURRENT_USER_ID,
    nickName: "Yuki",
    avatarUrl: DEFAULT_AVATAR,
    role: "OWNER",
    contactWechat: "yuki_paws",
    contactPhone: "13800001111",
    location: {
      latitude: 39.9892,
      longitude: 116.4714,
      address: "北京市朝阳区望京 SOHO"
    },
    sitterProfile: {
      score: 5,
      orderCount: 0,
      resume:
        "养宠 4 年，熟悉猫狗喂养、遛狗与基础清洁。可按要求图文打卡，沟通及时。"
    }
  },
  {
    id: "user_owner_2",
    nickName: "小鱼",
    avatarUrl: DEFAULT_AVATAR,
    role: "OWNER",
    contactWechat: "xiaoyu-cat",
    contactPhone: "13900002222",
    location: {
      latitude: 39.9688,
      longitude: 116.4892,
      address: "北京市朝阳区酒仙桥"
    },
    sitterProfile: {
      score: 5,
      orderCount: 0,
      resume: ""
    }
  },
  {
    id: "user_sitter_2",
    nickName: "阿杰",
    avatarUrl: DEFAULT_AVATAR,
    role: "SITTER",
    contactWechat: "ajie-care",
    contactPhone: "13700003333",
    location: {
      latitude: 39.9781,
      longitude: 116.4563,
      address: "北京市朝阳区太阳宫"
    },
    sitterProfile: {
      score: 4.8,
      orderCount: 0,
      resume:
        "2 年上门托管经验，擅长胆小猫安抚、喂药协助和居家卫生维护。支持每 15 分钟打卡。"
    }
  },
  {
    id: "user_sitter_3",
    nickName: "Luna",
    avatarUrl: DEFAULT_AVATAR,
    role: "SITTER",
    contactWechat: "luna-pet",
    contactPhone: "13600004444",
    location: {
      latitude: 39.9618,
      longitude: 116.5026,
      address: "北京市朝阳区将台"
    },
    sitterProfile: {
      score: 4.7,
      orderCount: 0,
      resume:
        "可照顾幼猫、老年犬，熟悉定时喂食和简单训练。服务前会先沟通宠物习惯。"
    }
  }
];

let pets: PetProfile[] = [
  {
    id: "pet_current_1",
    ownerId: MOCK_CURRENT_USER_ID,
    name: "雪球",
    type: "CAT",
    avatarUrl: DEFAULT_PET_IMAGE,
    photoUrls: [DEFAULT_PET_IMAGE],
    weight: "4kg",
    age: "2岁",
    specialNeeds: "肠胃敏感，少量多餐"
  },
  {
    id: "pet_current_2",
    ownerId: MOCK_CURRENT_USER_ID,
    name: "元宝",
    type: "DOG",
    avatarUrl: DEFAULT_PET_IMAGE,
    photoUrls: [DEFAULT_PET_IMAGE],
    weight: "9kg",
    age: "1岁",
    specialNeeds: "见陌生人会兴奋"
  },
  {
    id: "pet_other_1",
    ownerId: "user_owner_2",
    name: "奶盖",
    type: "CAT",
    avatarUrl: DEFAULT_PET_IMAGE,
    photoUrls: [DEFAULT_PET_IMAGE],
    weight: "3.5kg",
    age: "3岁",
    specialNeeds: "有点怕生"
  }
];

let communityPosts: CommunityPostModel[] = [
  {
    id: "post_1",
    authorId: MOCK_CURRENT_USER_ID,
    authorName: "Yuki",
    authorAvatar: DEFAULT_AVATAR,
    title: "新手猫砂怎么选",
    content:
      "我家用的是豆腐猫砂和矿砂混合，先少量替换，猫咪适应会更快。大家有更稳的方案吗？",
    images: [],
    likeCount: 3,
    commentCount: 0,
    createTime: "2026-05-01 09:20",
    updateTime: "2026-05-01 09:20"
  },
  {
    id: "post_2",
    authorId: "user_owner_2",
    authorName: "小鱼",
    authorAvatar: DEFAULT_AVATAR,
    title: "胆小猫上门喂养注意点",
    content:
      "开门前先轻声说话，别直视，食盆和水分开摆。第一次尽量让猫自己观察你，不要追着摸。",
    images: [],
    likeCount: 5,
    commentCount: 1,
    createTime: "2026-05-02 20:35",
    updateTime: "2026-05-02 20:35"
  }
];

let orders: OrderModel[] = [
  {
    id: "order_1",
    orderNo: "ORD-20260304-001",
    orderName: "晚间上门喂猫",
    orderRemark: "胆小猫咪，先轻声沟通再进门。",
    ownerId: "user_owner_2",
    selectedSitterId: "",
    petIds: ["pet_other_1"],
    serviceTime: "2026-03-04 19:00 - 20:00",
    budget: "50元/次",
    locationInfo: "酒仙桥某小区 5 号楼",
    serviceLocation: {
      latitude: 39.9695,
      longitude: 116.4866,
      address: "北京市朝阳区酒仙桥某小区 5 号楼"
    },
    distanceText: "1.2km",
    status: "PENDING"
  },
  {
    id: "order_2",
    orderNo: "ORD-20260304-002",
    orderName: "清晨喂养+猫砂清理",
    orderRemark: "需要带走垃圾并拍照打卡。",
    ownerId: "user_owner_2",
    selectedSitterId: "",
    petIds: ["pet_other_1"],
    serviceTime: "2026-03-05 08:30 - 09:30",
    budget: "80元/次",
    locationInfo: "将台某小区 2 号楼",
    serviceLocation: {
      latitude: 39.9651,
      longitude: 116.5007,
      address: "北京市朝阳区将台某小区 2 号楼"
    },
    distanceText: "2.8km",
    status: "PENDING"
  },
  {
    id: "order_3",
    orderNo: "ORD-20260304-003",
    orderName: "下班后喂猫",
    orderRemark: "注意少量多餐，结束后补水。",
    ownerId: MOCK_CURRENT_USER_ID,
    selectedSitterId: "",
    petIds: ["pet_current_1"],
    serviceTime: "2026-03-05 18:00 - 19:00",
    budget: "60元/次",
    locationInfo: "望京某公寓",
    serviceLocation: {
      latitude: 39.9891,
      longitude: 116.471,
      address: "北京市朝阳区望京某公寓"
    },
    distanceText: "0.8km",
    status: "APPLYING"
  },
  {
    id: "order_4",
    orderNo: "ORD-20260303-004",
    orderName: "中午遛狗",
    orderRemark: "出门前戴胸背，避免追车。",
    ownerId: MOCK_CURRENT_USER_ID,
    selectedSitterId: "user_sitter_2",
    petIds: ["pet_current_2"],
    serviceTime: "2026-03-04 12:00 - 13:00",
    budget: "70元/次",
    locationInfo: "酒仙桥某小区",
    serviceLocation: {
      latitude: 39.969,
      longitude: 116.489,
      address: "北京市朝阳区酒仙桥某小区"
    },
    distanceText: "1.9km",
    status: "MATCHED"
  },
  {
    id: "order_5",
    orderNo: "ORD-20260302-005",
    orderName: "晚间双宠照护",
    orderRemark: "猫狗分开喂食，记录进食状态。",
    ownerId: MOCK_CURRENT_USER_ID,
    selectedSitterId: "user_sitter_2",
    petIds: ["pet_current_1", "pet_current_2"],
    serviceTime: "2026-03-02 19:00 - 20:00",
    budget: "90元/次",
    locationInfo: "朝阳门某小区",
    serviceLocation: {
      latitude: 39.9332,
      longitude: 116.4424,
      address: "北京市东城区朝阳门某小区"
    },
    distanceText: "2.2km",
    status: "IN_PROGRESS"
  },
  {
    id: "order_6",
    orderNo: "ORD-20260301-006",
    orderName: "上门遛狗",
    orderRemark: "遛狗后擦脚并补水。",
    ownerId: "user_owner_2",
    selectedSitterId: MOCK_CURRENT_USER_ID,
    petIds: ["pet_other_1"],
    serviceTime: "2026-03-01 19:00 - 20:00",
    budget: "65元/次",
    locationInfo: "东坝某小区",
    serviceLocation: {
      latitude: 39.9595,
      longitude: 116.5312,
      address: "北京市朝阳区东坝某小区"
    },
    distanceText: "3.1km",
    status: "COMPLETED"
  },
  {
    id: "order_7",
    orderNo: "ORD-20260225-007",
    orderName: "夜间喂猫",
    orderRemark: "按配方粮定量喂食。",
    ownerId: "user_owner_2",
    selectedSitterId: "user_sitter_2",
    petIds: ["pet_other_1"],
    serviceTime: "2026-02-25 20:00 - 21:00",
    budget: "70元/次",
    locationInfo: "太阳宫某小区",
    serviceLocation: {
      latitude: 39.9788,
      longitude: 116.4575,
      address: "北京市朝阳区太阳宫某小区"
    },
    distanceText: "1.0km",
    status: "COMPLETED"
  }
];

let applications: ApplicationModel[] = [
  {
    id: "app_1",
    orderId: "order_3",
    sitterId: "user_sitter_2",
    applyMessage: "晚上时间稳定，可全程图文打卡。",
    createTime: "2026-03-04 10:30"
  },
  {
    id: "app_2",
    orderId: "order_3",
    sitterId: "user_sitter_3",
    applyMessage: "有 2 年上门经验，熟悉猫狗照护。",
    createTime: "2026-03-04 11:02"
  },
  {
    id: "app_3",
    orderId: "order_1",
    sitterId: "user_sitter_2",
    applyMessage: "我在附近，10 分钟内可到达。",
    createTime: "2026-03-04 12:45"
  },
  {
    id: "app_4",
    orderId: "order_2",
    sitterId: MOCK_CURRENT_USER_ID,
    applyMessage: "早上可准时到达，支持照片打卡。",
    createTime: "2026-03-04 13:20"
  }
];

let serviceRecords: ServiceRecordModel[] = [
  {
    id: "record_1",
    orderId: "order_5",
    sitterId: "user_sitter_2",
    recordType: "TEXT",
    mediaUrls: [],
    timestamp: "2026-03-02 19:02",
    description: "已到达住处，开始清理猫砂并准备喂食。"
  },
  {
    id: "record_2",
    orderId: "order_5",
    sitterId: "user_sitter_2",
    recordType: "PHOTO",
    mediaUrls: [],
    timestamp: "2026-03-02 19:18",
    description: "猫咪进食正常，精神状态良好。"
  },
  {
    id: "record_3",
    orderId: "order_6",
    sitterId: MOCK_CURRENT_USER_ID,
    recordType: "TEXT",
    mediaUrls: [],
    timestamp: "2026-03-01 19:15",
    description: "遛狗 20 分钟完成，饮水正常。"
  }
];

let reviews: SitterReviewModel[] = [
  {
    id: "review_1",
    orderId: "order_7",
    orderNo: "ORD-20260225-007",
    sitterId: "user_sitter_2",
    ownerId: "user_owner_2",
    ownerName: "小鱼",
    ownerAvatar: DEFAULT_AVATAR,
    rating: 4.8,
    content: "沟通很及时，猫咪状态很好，打卡完整。",
    createTime: "2026-02-25 21:30"
  },
  {
    id: "review_2",
    orderId: "order_6",
    orderNo: "ORD-20260301-006",
    sitterId: MOCK_CURRENT_USER_ID,
    ownerId: "user_owner_2",
    ownerName: "小鱼",
    ownerAvatar: DEFAULT_AVATAR,
    rating: 5,
    content: "很负责，遛狗和喂食都按要求完成。",
    createTime: "2026-03-01 21:10"
  }
];

let conversations: ConversationModel[] = [
  {
    id: "conv_1",
    orderId: "order_3",
    participantIds: [MOCK_CURRENT_USER_ID, "user_sitter_2"],
    createTime: "2026-03-04 10:35"
  },
  {
    id: "conv_2",
    orderId: "order_2",
    participantIds: [MOCK_CURRENT_USER_ID, "user_owner_2"],
    createTime: "2026-03-04 13:28"
  }
];

let chatMessages: ChatMessageModel[] = [
  {
    id: "msg_1",
    conversationId: "conv_1",
    senderId: "user_sitter_2",
    content: "你好，我晚上时间稳定，可以全程图文打卡。",
    sendTime: "2026-03-04 10:36"
  },
  {
    id: "msg_2",
    conversationId: "conv_1",
    senderId: MOCK_CURRENT_USER_ID,
    content: "好的，猫咪有点怕生，到门口先轻声沟通。",
    sendTime: "2026-03-04 10:38"
  },
  {
    id: "msg_3",
    conversationId: "conv_2",
    senderId: MOCK_CURRENT_USER_ID,
    content: "我早上 8 点可以到，先和你确认喂食细节。",
    sendTime: "2026-03-04 13:29"
  }
];

const getCurrentUserRaw = () => users.find((item) => item.id === MOCK_CURRENT_USER_ID)!;
const ensureOrder = (orderId: string) => {
  const order = orders.find((item) => item.id === orderId);
  if (!order) throw new Error("订单不存在");
  return order;
};
const ensureUser = (userId: string) => {
  const user = users.find((item) => item.id === userId);
  if (!user) throw new Error("用户不存在");
  return user;
};
const maskOpenId = (openId: string) => {
  const value = String(openId || "").trim();
  if (!value) return "";
  if (value.length <= 6) return `${value.slice(0, 2)}***`;
  return `${value.slice(0, 3)}***${value.slice(-3)}`;
};
const buildWechatBindingInfo = (userId: string): WechatBindingInfo => {
  const bind = wechatBindings[userId];
  if (!bind) {
    return {
      isBound: false,
      openIdMasked: "",
      wxNickName: "",
      wxAvatarUrl: "",
      bindTime: "",
      lastLoginTime: ""
    };
  }
  return {
    isBound: true,
    openIdMasked: maskOpenId(bind.openId),
    wxNickName: bind.wxNickName,
    wxAvatarUrl: bind.wxAvatarUrl,
    bindTime: bind.bindTime,
    lastLoginTime: bind.lastLoginTime
  };
};

const buildPetSummary = (petIds: string[]) => {
  const items = pets.filter((item) => petIds.includes(item.id));
  if (items.length === 0) return "未填写宠物";
  const counters: Record<string, number> = { CAT: 0, DOG: 0, OTHER: 0 };
  items.forEach((item) => {
    counters[item.type] += 1;
  });
  const parts: string[] = [];
  if (counters.CAT) parts.push(`${counters.CAT}只猫`);
  if (counters.DOG) parts.push(`${counters.DOG}只狗`);
  if (counters.OTHER) parts.push(`${counters.OTHER}只其他`);
  return parts.join(" / ");
};

const buildPetCards = (petIds: string[]) =>
  pets
    .filter((item) => petIds.includes(item.id))
    .map((item) => ({
      id: item.id,
      name: item.name,
      type: item.type,
      avatarUrl: item.avatarUrl || DEFAULT_PET_IMAGE,
      coverUrl: item.photoUrls[0] || item.avatarUrl || DEFAULT_PET_IMAGE
    }));

const findConversationByOrderAndUsers = (orderId: string, userA: string, userB: string) =>
  conversations.find((item) => {
    if (item.orderId !== orderId) return false;
    return item.participantIds.includes(userA) && item.participantIds.includes(userB);
  });

const getSitterReviews = (sitterId: string) =>
  reviews
    .filter((item) => item.sitterId === sitterId)
    .sort((a, b) => b.createTime.localeCompare(a.createTime));

const getSitterCompletedOrderCount = (sitterId: string) =>
  orders.filter((order) => order.selectedSitterId === sitterId && order.status === "COMPLETED").length;

const syncSitterProfile = (userId: string) => {
  const user = users.find((item) => item.id === userId);
  if (!user) return;
  if (!user.sitterProfile) {
    user.sitterProfile = { score: 5, orderCount: 0, resume: "" };
  }
  const reviewList = getSitterReviews(user.id);
  const score = reviewList.length
    ? Number((reviewList.reduce((sum, item) => sum + item.rating, 0) / reviewList.length).toFixed(1))
    : 5;
  user.sitterProfile.score = score;
  user.sitterProfile.orderCount = getSitterCompletedOrderCount(user.id);
  user.sitterProfile.resume = user.sitterProfile.resume || "";
};

const syncAllSitterProfiles = () => {
  users.forEach((user) => syncSitterProfile(user.id));
};

const toOrderListItem = (
  order: OrderModel,
  roleHint: string,
  currentUser?: UserProfile
): OrderListItem => {
  const owner = users.find((item) => item.id === order.ownerId);
  const petCards = buildPetCards(order.petIds);
  const distanceKm = currentUser ? calcDistanceKm(currentUser.location, order.serviceLocation) : 0;
  return {
    id: order.id,
    orderNo: order.orderNo,
    orderName: order.orderName || "宠物上门照护",
    orderRemark: order.orderRemark || "",
    ownerId: order.ownerId,
    status: order.status,
    serviceTime: order.serviceTime,
    petSummary: buildPetSummary(order.petIds),
    budgetText: order.budget,
    roleHint,
    ownerName: owner?.nickName ?? "未知主人",
    ownerAvatar: owner?.avatarUrl ?? DEFAULT_AVATAR,
    petCoverUrl: petCards[0]?.coverUrl ?? DEFAULT_PET_IMAGE,
    serviceLocation: order.serviceLocation,
    distanceText: currentUser ? formatDistance(distanceKm) : undefined,
    applicantCount: applications.filter((item) => item.orderId === order.id).length
  };
};

const hasAppliedForOrder = (orderId: string, sitterId: string) =>
  applications.some((item) => item.orderId === orderId && item.sitterId === sitterId);

const isOrderSitterForUser = (order: OrderModel, userId: string) =>
  order.selectedSitterId === userId || hasAppliedForOrder(order.id, userId);

const canAccessOrderByCurrentRole = (order: OrderModel, current: UserProfile) => {
  if (current.role === "OWNER") return order.ownerId === current.id;
  if (current.role === "SITTER") return isOrderSitterForUser(order, current.id);
  return false;
};

const canOpenConversationByCurrentRole = (order: OrderModel, current: UserProfile, peerId: string) => {
  if (current.role === "OWNER") {
    return order.ownerId === current.id && isOrderSitterForUser(order, peerId);
  }
  if (current.role === "SITTER") {
    return order.ownerId === peerId && isOrderSitterForUser(order, current.id);
  }
  return false;
};

const getMessagePreviewText = (msg?: Partial<ChatMessageModel> | null) => {
  if (!msg) return "已建立会话";
  const type = String(msg.messageType || "TEXT");
  if (type === "IMAGE") return "[Image]";
  if (type === "VIDEO") return "[Video]";
  const text = String(msg.content || "").trim();
  return text || "已建立会话";
};

syncAllSitterProfiles();

export const mockPawsApi: PawsApi = {
  async silentLogin(payload) {
    const bindUserId = String(payload?.bindUserId || MOCK_CURRENT_USER_ID).trim() || MOCK_CURRENT_USER_ID;
    const user = ensureUser(bindUserId);
    const now = formatNow();
    const existed = Boolean(wechatBindings[user.id]);
    wechatBindings[user.id] = {
      openId: `mock_openid_${user.id}`,
      wxNickName: String(payload?.nickName || user.nickName || "").trim(),
      wxAvatarUrl: String(payload?.avatarUrl || user.avatarUrl || DEFAULT_AVATAR).trim() || DEFAULT_AVATAR,
      bindTime: wechatBindings[user.id]?.bindTime || now,
      lastLoginTime: now
    };
    if (payload?.nickName) user.nickName = payload.nickName.trim();
    if (payload?.avatarUrl) user.avatarUrl = payload.avatarUrl.trim() || DEFAULT_AVATAR;
    syncRoleTheme(user.role);
    const result: SilentLoginResult = {
      token: MOCK_TOKEN,
      expiresAt: "2099-12-31 23:59",
      user,
      isNewUser: !existed
    };
    return toResponse(result);
  },

  async bindCurrentUserWechatProfile(payload) {
    const current = getCurrentUserRaw();
    return this.silentLogin({
      bindUserId: current.id,
      nickName: payload?.nickName,
      avatarUrl: payload?.avatarUrl,
      forceRebind: payload?.forceRebind
    });
  },

  async getWechatBindingInfo() {
    const current = getCurrentUserRaw();
    return toResponse(buildWechatBindingInfo(current.id));
  },

  async unbindWechat() {
    const current = getCurrentUserRaw();
    delete wechatBindings[current.id];
    return toResponse({ success: true });
  },

  async uploadAvatar(filePath) {
    const value = String(filePath || "").trim();
    if (!value) throw new Error("头像文件为空");
    return toResponse(value);
  },

  async uploadPetMedia(filePath) {
    const value = String(filePath || "").trim();
    if (!value) throw new Error("pet media file is empty");
    return toResponse(value);
  },

  async uploadRecordMedia(filePath) {
    const value = String(filePath || "").trim();
    if (!value) throw new Error("打卡文件为空");
    return toResponse(value);
  },

  async getCurrentUser() {
    syncAllSitterProfiles();
    const user = getCurrentUserRaw();
    syncRoleTheme(user.role);
    return toResponse(user);
  },

  async updateCurrentUserProfile(payload) {
    const user = getCurrentUserRaw();
    user.nickName = payload.nickName.trim();
    if (payload.avatarUrl !== undefined) {
      user.avatarUrl = payload.avatarUrl.trim() || DEFAULT_AVATAR;
    }
    return toResponse(user);
  },

  async updateCurrentUserContact(payload) {
    const user = getCurrentUserRaw();
    user.contactWechat = payload.contactWechat.trim();
    user.contactPhone = payload.contactPhone.trim();
    return toResponse(user);
  },

  async updateCurrentUserLocation(payload) {
    const user = getCurrentUserRaw();
    user.location = {
      latitude: payload.latitude,
      longitude: payload.longitude,
      address: payload.address.trim()
    };
    return toResponse(user);
  },

  async updateCurrentUserSitterProfile(payload) {
    const user = getCurrentUserRaw();
    user.sitterProfile.resume = payload.resume.trim();
    return toResponse(user);
  },


  async switchCurrentUserRole() {
    const user = getCurrentUserRaw();
    user.role = user.role === "OWNER" ? "SITTER" : "OWNER";
    if (!user.sitterProfile.resume) {
      user.sitterProfile.resume = "请补充你的托管经验、擅长服务和可服务时间。";
    }
    syncSitterProfile(user.id);
    syncRoleTheme(user.role);
    return toResponse(user);
  },
  async setCurrentUserRole(role) {
    const user = getCurrentUserRaw();
    user.role = role;
    syncRoleTheme(user.role);
    return toResponse(user);
  },

  async adminLogin(payload) {
    if (String(payload?.username || "").trim() !== "admin" || String(payload?.password || "") !== "mock-admin-password") {
      throw new Error("username or password invalid");
    }
    const result: AdminLoginResult = {
      token: "mock_admin_token",
      expiresAt: formatNow(),
      admin: MOCK_ADMIN
    };
    return toResponse(result);
  },
  async getCurrentAdmin() {
    return toResponse(MOCK_ADMIN);
  },
  async getAdminAccounts() {
    return toResponse(mockAdminAccounts);
  },
  async createAdminAccount(payload) {
    const username = String(payload?.username || "").trim();
    const password = String(payload?.password || "");
    if (!username || !password) throw new Error("username/password required");
    if (password.length < 6) throw new Error("password too short");
    if (mockAdminAccounts.some((item) => item.username === username)) {
      throw new Error("admin username already exists");
    }
    const item: AdminAccount = {
      id: nextId("admin"),
      username,
      displayName: String(payload?.displayName || "").trim() || username,
      status: "ACTIVE",
      createdAt: formatNow(),
      updatedAt: formatNow(),
      lastLoginAt: ""
    };
    mockAdminAccounts.unshift(item);
    return toResponse(item);
  },
  async updateAdminAccount(adminId, payload) {
    const index = mockAdminAccounts.findIndex((item) => item.id === adminId);
    if (index < 0) throw new Error("admin not found");
    const username = String(payload?.username || "").trim();
    if (!username) throw new Error("username required");
    if (mockAdminAccounts.some((item) => item.username === username && item.id !== adminId)) {
      throw new Error("admin username already exists");
    }
    mockAdminAccounts[index] = {
      ...mockAdminAccounts[index],
      username,
      displayName: String(payload?.displayName || "").trim() || username,
      status: String(payload?.status || "ACTIVE").trim() || "ACTIVE",
      updatedAt: formatNow()
    };
    return toResponse(mockAdminAccounts[index]);
  },
  async deleteAdminAccount(adminId) {
    if (String(adminId || "") === MOCK_ADMIN.id) throw new Error("cannot delete current admin");
    if (mockAdminAccounts.length <= 1) throw new Error("cannot delete last admin");
    mockAdminAccounts = mockAdminAccounts.filter((item) => item.id !== adminId);
    return toResponse({ success: true });
  },
  async getAdminUsers() {
    const list: AdminUserListItem[] = users.map((user) => ({
      id: user.id,
      nickName: user.nickName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      contactWechat: user.contactWechat,
      contactPhone: user.contactPhone,
      location: user.location,
      hasWechatBound: Boolean(wechatBindings[user.id]),
      createTime: formatNow(),
      updateTime: formatNow(),
      stats: {
        petCount: pets.filter((pet) => pet.ownerId === user.id).length,
        ownerOrderCount: orders.filter((order) => order.ownerId === user.id).length,
        sitterApplicationCount: applications.filter((item) => item.sitterId === user.id).length,
        sitterSelectedCount: orders.filter((order) => order.selectedSitterId === user.id).length,
        completedServiceCount: orders.filter(
          (order) => order.selectedSitterId === user.id && order.status === "COMPLETED"
        ).length,
        communityPostCount: communityPosts.filter((post) => post.authorId === user.id).length
      }
    }));
    return toResponse(list);
  },
  async getAdminUserDetail(userId) {
    const user = ensureUser(userId);
    const detail: AdminUserDetail = {
      user: {
        ...user,
        hasWechatBound: Boolean(wechatBindings[user.id]),
        createTime: formatNow(),
        updateTime: formatNow()
      },
      pets: pets.filter((pet) => pet.ownerId === user.id),
      summary: {
        ownerOrderCount: orders.filter((order) => order.ownerId === user.id).length,
        sitterSelectedOrderCount: orders.filter((order) => order.selectedSitterId === user.id).length,
        sitterApplicationCount: applications.filter((item) => item.sitterId === user.id).length,
        completedServiceCount: orders.filter(
          (order) => order.selectedSitterId === user.id && order.status === "COMPLETED"
        ).length,
        reviewCount: reviews.filter((review) => review.sitterId === user.id).length,
        communityPostCount: communityPosts.filter((post) => post.authorId === user.id).length,
        conversationCount: conversations.filter((item) => item.participantIds.includes(user.id)).length,
        messageCount: chatMessages.filter((item) => item.senderId === user.id).length,
        petCount: pets.filter((pet) => pet.ownerId === user.id).length,
        ownerOrderStatusCount: orders
          .filter((order) => order.ownerId === user.id)
          .reduce((acc, item) => {
            acc[item.status] = Number(acc[item.status] || 0) + 1;
            return acc;
          }, {} as Record<string, number>)
      },
      recentOwnerOrders: orders.filter((order) => order.ownerId === user.id).slice(0, 10),
      recentSitterOrders: orders.filter((order) => order.selectedSitterId === user.id).slice(0, 10),
      recentApplications: applications.filter((item) => item.sitterId === user.id).slice(0, 10),
      recentReviews: reviews.filter((review) => review.sitterId === user.id).slice(0, 10),
      recentCommunityPosts: communityPosts.filter((post) => post.authorId === user.id).slice(0, 10)
    };
    return toResponse(detail);
  },
  async updateAdminUser(userId, payload) {
    const user = ensureUser(userId);
    user.nickName = String(payload?.nickName || "").trim();
    user.role = payload?.role || "OWNER";
    user.contactWechat = String(payload?.contactWechat || "").trim();
    user.contactPhone = String(payload?.contactPhone || "").trim();
    user.location = {
      latitude: Number(payload?.location?.latitude || 0),
      longitude: Number(payload?.location?.longitude || 0),
      address: String(payload?.location?.address || "").trim()
    };
    user.sitterProfile.resume = String(payload?.resume || "").trim();
    return toResponse(user);
  },
  async createAdminPet(userId, payload) {
    ensureUser(userId);
    const avatarUrl = String(payload?.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE;
    const pet: PetProfile = {
      id: nextId("pet"),
      ownerId: userId,
      name: String(payload?.name || "").trim(),
      type: payload?.type || "OTHER",
      avatarUrl,
      photoUrls:
        Array.isArray(payload?.photoUrls) && payload.photoUrls.length
          ? payload.photoUrls.map((item) => String(item || "").trim()).filter(Boolean)
          : [avatarUrl],
      weight: String(payload?.weight || "").trim(),
      age: String(payload?.age || "").trim(),
      specialNeeds: String(payload?.specialNeeds || "").trim()
    };
    pets.unshift(pet);
    return toResponse(pet);
  },
  async updateAdminPet(userId, petId, payload) {
    ensureUser(userId);
    const index = pets.findIndex((item) => item.id === petId && item.ownerId === userId);
    if (index < 0) throw new Error("pet not found");
    const avatarUrl = String(payload?.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE;
    pets[index] = {
      ...pets[index],
      name: String(payload?.name || "").trim(),
      type: payload?.type || "OTHER",
      avatarUrl,
      photoUrls:
        Array.isArray(payload?.photoUrls) && payload.photoUrls.length
          ? payload.photoUrls.map((item) => String(item || "").trim()).filter(Boolean)
          : [avatarUrl],
      weight: String(payload?.weight || "").trim(),
      age: String(payload?.age || "").trim(),
      specialNeeds: String(payload?.specialNeeds || "").trim()
    };
    return toResponse(pets[index]);
  },
  async deleteAdminPet(userId, petId) {
    ensureUser(userId);
    pets = pets.filter((item) => !(item.id === petId && item.ownerId === userId));
    orders = orders.map((item) => ({
      ...item,
      petIds: (item.petIds || []).filter((id) => id !== petId)
    }));
    return toResponse({ success: true });
  },
  async getAdminOrders(params) {
    const keyword = String(params?.keyword || "").trim().toLowerCase();
    const status = String(params?.status || "").trim().toUpperCase();
    const list: AdminOrderListItem[] = orders
      .filter((order) => {
        const owner = users.find((item) => item.id === order.ownerId);
        const sitter = users.find((item) => item.id === order.selectedSitterId);
        const petNames = pets
          .filter((item) => (order.petIds || []).includes(item.id))
          .map((item) => item.name)
          .join(" ");
        const haystack = [
          order.orderNo,
          order.orderName,
          order.orderRemark,
          owner?.nickName || "",
          owner?.id || "",
          sitter?.nickName || "",
          sitter?.id || "",
          petNames
        ]
          .join(" ")
          .toLowerCase();
        const matchedKeyword = !keyword || haystack.includes(keyword);
        const matchedStatus = !status || status === "ALL" || String(order.status || "").toUpperCase() === status;
        return matchedKeyword && matchedStatus;
      })
      .map((order) => {
        const owner = users.find((item) => item.id === order.ownerId);
        const sitter = users.find((item) => item.id === order.selectedSitterId);
        const orderPets = pets.filter((item) => (order.petIds || []).includes(item.id));
        return {
          id: order.id,
          orderNo: order.orderNo,
          orderName: order.orderName,
          orderRemark: order.orderRemark,
          ownerId: order.ownerId,
          ownerName: owner?.nickName || "",
          selectedSitterId: order.selectedSitterId,
          selectedSitterName: sitter?.nickName || "",
          petIds: order.petIds || [],
          petNames: orderPets.map((item) => item.name),
          serviceTime: order.serviceTime,
          budget: order.budget,
          locationInfo: order.locationInfo,
          serviceLocation: order.serviceLocation,
          status: order.status,
          createTime: order.serviceTime,
          updateTime: order.serviceTime
        };
      });
    return toResponse(list);
  },
  async getAdminOrderDetail(orderId) {
    const order = ensureOrder(orderId);
    const owner = users.find((item) => item.id === order.ownerId) || null;
    const sitter = users.find((item) => item.id === order.selectedSitterId) || null;
    const orderPets = pets.filter((item) => (order.petIds || []).includes(item.id));
    const detail: AdminOrderDetail = {
      order: {
        ...order,
        createTime: order.serviceTime,
        updateTime: order.serviceTime
      },
      owner,
      sitter,
      pets: orderPets,
      stats: {
        applicationCount: applications.filter((item) => item.orderId === orderId).length,
        serviceRecordCount: serviceRecords.filter((item) => item.orderId === orderId).length,
        reviewCount: reviews.filter((item) => item.orderId === orderId).length,
        conversationCount: conversations.filter((item) => item.orderId === orderId).length
      }
    };
    return toResponse(detail);
  },
  async updateAdminOrder(orderId, payload) {
    const order = ensureOrder(orderId);
    order.orderName = String(payload?.orderName || "").trim();
    order.orderRemark = String(payload?.orderRemark || "").trim();
    order.ownerId = String(payload?.ownerId || "").trim();
    order.selectedSitterId = String(payload?.selectedSitterId || "").trim();
    order.petIds = Array.isArray(payload?.petIds)
      ? payload.petIds.map((item) => String(item || "").trim()).filter(Boolean)
      : [];
    order.serviceTime = String(payload?.serviceTime || "").trim();
    order.budget = String(payload?.budget || "").trim();
    order.locationInfo = String(payload?.locationInfo || "").trim();
    order.serviceLocation = {
      latitude: Number(payload?.serviceLocation?.latitude || 0),
      longitude: Number(payload?.serviceLocation?.longitude || 0),
      address: String(payload?.serviceLocation?.address || "").trim()
    };
    order.status = (payload?.status || "PENDING") as OrderModel["status"];
    return toResponse(order);
  },
  async deleteAdminOrder(orderId) {
    orders = orders.filter((item) => item.id !== orderId);
    applications = applications.filter((item) => item.orderId !== orderId);
    serviceRecords = serviceRecords.filter((item) => item.orderId !== orderId);
    reviews = reviews.filter((item) => item.orderId !== orderId);
    conversations = conversations.filter((item) => item.orderId !== orderId);
    const validConversationIds = new Set(conversations.map((item) => item.id));
    chatMessages = chatMessages.filter((item) => validConversationIds.has(item.conversationId));
    return toResponse({ success: true });
  },
  async getAdminCommunityPosts(params) {
    const keyword = String(params?.keyword || "").trim().toLowerCase();
    const list = communityPosts.filter((item) => {
      if (!keyword) return true;
      return [item.title, item.content, item.authorName].join(" ").toLowerCase().includes(keyword);
    });
    return toResponse(list);
  },
  async deleteAdminCommunityPost(postId) {
    communityPosts = communityPosts.filter((item) => item.id !== postId);
    return toResponse({ success: true });
  },

  async getRequirementHall() {
    return this.getSitterHomeRequirements();
  },

  async getOwnerHomeRequirements() {
    const current = getCurrentUserRaw();
    const list: OwnerHomeRequirementCard[] = orders
      .filter(
        (order) => order.ownerId === current.id && !["COMPLETED", "CANCELLED"].includes(order.status)
      )
      .map((order) => {
        const orderApplications = applications
          .filter((item) => item.orderId === order.id)
          .sort((a, b) => b.createTime.localeCompare(a.createTime));
        const petCards = buildPetCards(order.petIds);

        return {
          id: order.id,
          orderNo: order.orderNo,
          orderName: order.orderName || "宠物上门照护",
          orderRemark: order.orderRemark || "",
          status: order.status,
          serviceTime: order.serviceTime,
          serviceLocation: order.serviceLocation,
          budgetText: order.budget,
          petSummary: buildPetSummary(order.petIds),
          petCoverUrl: petCards[0]?.coverUrl ?? DEFAULT_PET_IMAGE,
          applicantCount: orderApplications.length,
          latestApplicants: orderApplications.slice(0, 2).map((item) => {
            const sitter = users.find((user) => user.id === item.sitterId);
            const sitterLocation = sitter?.location || current.location;
            return {
              sitterId: item.sitterId,
              sitterName: sitter?.nickName ?? "未知托管师",
              sitterAvatar: sitter?.avatarUrl ?? DEFAULT_AVATAR,
              applyMessage: item.applyMessage,
              createTime: item.createTime,
              distanceText: formatDistance(calcDistanceKm(order.serviceLocation, sitterLocation)),
              sitterLocation
            };
          })
        };
      })
      .sort((a, b) => b.serviceTime.localeCompare(a.serviceTime));

    return toResponse(list);
  },

  async getSitterHomeRequirements() {
    const current = getCurrentUserRaw();
    const cards: RequirementCard[] = orders
      .filter((order) => ["PENDING", "APPLYING"].includes(order.status))
      .map((order) => {
        const owner = users.find((item) => item.id === order.ownerId);
        const distanceKm = calcDistanceKm(current.location, order.serviceLocation);
        return {
          id: order.id,
          orderNo: order.orderNo || "",
          orderName: order.orderName || "宠物上门照护",
          orderRemark: order.orderRemark || "",
          status: order.status,
          publisherName: owner?.nickName ?? "未知用户",
          publisherAvatar: owner?.avatarUrl ?? DEFAULT_AVATAR,
          publisherId: order.ownerId,
          hasApplied: applications.some(
            (application) => application.orderId === order.id && application.sitterId === current.id
          ),
          distanceText: formatDistance(distanceKm),
          distanceKm,
          serviceTime: order.serviceTime,
          petSummary: buildPetSummary(order.petIds),
          budgetText: order.budget,
          serviceLocation: order.serviceLocation,
          sitterLocation: current.location,
          pets: buildPetCards(order.petIds)
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return toResponse(cards);
  },

  async applyOrder(orderId, applyMessage) {
    const order = ensureOrder(orderId);
    const current = getCurrentUserRaw();
    if (order.ownerId === current.id) throw new Error("不能申请自己的订单");
    const exists = applications.find(
      (item) => item.orderId === orderId && item.sitterId === current.id
    );
    if (!exists) {
      applications.push({
        id: nextId("app"),
        orderId,
        sitterId: current.id,
        applyMessage: applyMessage.trim() || "我在附近，可快速上门。",
        createTime: formatNow()
      });
    }
    if (order.status === "PENDING") order.status = "APPLYING";
    return toResponse({ success: true });
  },

  async getMyPets() {
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER") return toResponse([]);
    return toResponse(pets.filter((item) => item.ownerId === current.id));
  },

  async getPetById(petId) {
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER") return toResponse(null);
    const pet = pets.find((item) => item.id === petId && item.ownerId === current.id) || null;
    return toResponse(pet);
  },

  async savePet(payload) {
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER") throw new Error("仅主人身份可编辑宠物档案");
    if (payload.id) {
      const target = pets.find((item) => item.id === payload.id && item.ownerId === current.id);
      if (!target) throw new Error("宠物不存在");
      target.name = payload.name.trim();
      target.type = payload.type;
      target.avatarUrl = payload.avatarUrl.trim() || DEFAULT_PET_IMAGE;
      target.photoUrls = payload.photoUrls.length ? payload.photoUrls : [target.avatarUrl];
      target.weight = payload.weight.trim();
      target.age = payload.age.trim();
      target.specialNeeds = payload.specialNeeds.trim();
      return toResponse(target);
    }

    const pet: PetProfile = {
      id: nextId("pet"),
      ownerId: current.id,
      name: payload.name.trim(),
      type: payload.type,
      avatarUrl: payload.avatarUrl.trim() || DEFAULT_PET_IMAGE,
      photoUrls: payload.photoUrls.length ? payload.photoUrls : [payload.avatarUrl || DEFAULT_PET_IMAGE],
      weight: payload.weight.trim(),
      age: payload.age.trim(),
      specialNeeds: payload.specialNeeds.trim()
    };
    pets.push(pet);
    return toResponse(pet);
  },

  async deletePet(petId) {
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER") throw new Error("仅主人身份可删除宠物档案");
    pets = pets.filter((item) => !(item.id === petId && item.ownerId === current.id));
    orders = orders.map((order) => ({ ...order, petIds: order.petIds.filter((id) => id !== petId) }));
    return toResponse({ success: true });
  },

  async createOrder(payload) {
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER") throw new Error("仅主人身份可发布托管需求");
    const serviceLocation = payload.serviceLocation;
    const order: OrderModel = {
      id: nextId("order"),
      orderNo: `ORD-${Date.now()}`,
      orderName: String(payload.orderName || "").trim() || "宠物上门照护",
      orderRemark: String(payload.orderRemark || "").trim(),
      ownerId: current.id,
      selectedSitterId: "",
      petIds: payload.petIds,
      serviceTime: payload.serviceTime.trim(),
      budget: payload.budget.trim(),
      locationInfo: serviceLocation.address.trim(),
      serviceLocation,
      distanceText: "0km",
      status: "PENDING"
    };
    orders.unshift(order);
    return toResponse(order);
  },

  async updateOrder(orderId, payload) {
    const current = getCurrentUserRaw();
    const order = ensureOrder(orderId);
    if (current.role !== "OWNER" || order.ownerId !== current.id) {
      throw new Error("仅订单主人可修改订单");
    }
    if (!["PENDING", "APPLYING"].includes(order.status)) {
      throw new Error("已匹配后不可修改订单信息");
    }
    const orderName = String(payload.orderName || "").trim();
    const serviceTime = String(payload.serviceTime || "").trim();
    const budget = String(payload.budget || "").trim();
    const locationAddress = String(payload.serviceLocation?.address || "").trim();
    if (!orderName || !serviceTime || !budget || !locationAddress) {
      throw new Error("请填写完整订单信息");
    }
    if (!Array.isArray(payload.petIds) || payload.petIds.length === 0) {
      throw new Error("至少选择一个宠物");
    }
    order.orderName = orderName;
    order.orderRemark = String(payload.orderRemark || "").trim();
    order.serviceTime = serviceTime;
    order.budget = budget;
    order.petIds = payload.petIds;
    order.serviceLocation = {
      latitude: Number(payload.serviceLocation?.latitude || 0),
      longitude: Number(payload.serviceLocation?.longitude || 0),
      address: locationAddress
    };
    order.locationInfo = locationAddress;
    return toResponse(order);
  },

  async getOrderList() {
    const current = getCurrentUserRaw();
    if (current.role === "OWNER") return this.getOwnerOrderList();
    const board = await this.getSitterOrderBoard();
    return [...board.accepted, ...board.completed, ...board.applied];
  },

  async getOwnerOrderList() {
    const current = getCurrentUserRaw();
    const list = orders
      .filter((order) => order.ownerId === current.id)
      .map((order) => toOrderListItem(order, "我发布的需求", current));
    return toResponse(list);
  },


  async getSitterOrderBoard() {
    const current = getCurrentUserRaw();
    if (current.role !== "SITTER") {
      return toResponse({ accepted: [], applied: [], completed: [], communicated: [] });
    }

    const completed = orders
      .filter(
        (order) =>
          order.selectedSitterId === current.id &&
          order.ownerId !== current.id &&
          ["COMPLETED", "CANCELLED"].includes(order.status)
      )
      .map((order) => {
        const roleHint =
          order.status === "CANCELLED"
            ? order.cancelByUserId === current.id
              ? "我取消的订单"
              : "已取消订单"
            : "我已完成的订单";
        return toOrderListItem(order, roleHint, current);
      });

    const accepted = orders
      .filter(
        (order) =>
          order.selectedSitterId === current.id &&
          order.ownerId !== current.id &&
          order.status !== "COMPLETED" &&
          order.status !== "CANCELLED"
      )
      .map((order) => toOrderListItem(order, "\u6211\u627f\u63a5\u7684\u8ba2\u5355", current));

    const appliedOrderIds = applications
      .filter((item) => item.sitterId === current.id)
      .map((item) => item.orderId);
    const acceptedIds = new Set([...accepted, ...completed].map((item) => item.id));
    const applied = orders
      .filter(
        (order) =>
          appliedOrderIds.includes(order.id) &&
          !acceptedIds.has(order.id) &&
          order.ownerId !== current.id
      )
      .map((order) => toOrderListItem(order, "\u6211\u7533\u8bf7\u4e2d\u7684\u8ba2\u5355", current));

    const communicated: ConversationListItem[] = conversations
      .filter((conversation) => {
        if (!conversation.participantIds.includes(current.id)) return false;
        const order = ensureOrder(conversation.orderId);
        return canAccessOrderByCurrentRole(order, current);
      })
      .map((conversation) => {
        const peerId = conversation.participantIds.find((id) => id !== current.id) || "";
        const peer = ensureUser(peerId);
        const order = ensureOrder(conversation.orderId);
        const messages = chatMessages
          .filter((msg) => msg.conversationId === conversation.id)
          .sort((a, b) => a.sendTime.localeCompare(b.sendTime));
        const lastMessage = messages[messages.length - 1];

        return {
          conversationId: conversation.id,
          orderId: conversation.orderId,
          orderNo: order.orderNo,
          orderName: order.orderName || "\u5ba0\u7269\u4e0a\u95e8\u7167\u62a4",
          peerId: peer.id,
          peerName: peer.nickName,
          peerAvatar: peer.avatarUrl,
          lastMessage: lastMessage?.content ?? "\u5df2\u5efa\u7acb\u4f1a\u8bdd",
          lastTime: lastMessage?.sendTime ?? conversation.createTime
        };
      })
      .sort((a, b) => b.lastTime.localeCompare(a.lastTime));

    return toResponse({
      accepted,
      applied,
      completed,
      communicated
    });
  },

  async getOrderDetail(orderId) {
    syncAllSitterProfiles();
    const order = ensureOrder(orderId);
    const owner = users.find((item) => item.id === order.ownerId) || null;
    const sitter = users.find((item) => item.id === order.selectedSitterId) || null;
    const orderPets = pets.filter((item) => order.petIds.includes(item.id));
    const orderApplications = applications
      .filter((item) => item.orderId === order.id)
      .map((item) => {
        const sitterUser = users.find((user) => user.id === item.sitterId);
        const sitterReviews = getSitterReviews(item.sitterId);
        return {
          ...item,
          sitterName: sitterUser?.nickName ?? "未知托管师",
          sitterAvatar: sitterUser?.avatarUrl ?? DEFAULT_AVATAR,
          sitterScore: sitterUser?.sitterProfile?.score ?? 5,
          sitterOrderCount: sitterUser?.sitterProfile?.orderCount ?? 0,
          sitterResume: sitterUser?.sitterProfile?.resume ?? "",
          sitterReviews: sitterReviews.slice(0, 5)
        };
      });

    const review =
      reviews.find(
        (item) => item.orderId === order.id && item.sitterId === order.selectedSitterId
      ) || null;

    const current = getCurrentUserRaw();
    const involved = current.id === order.ownerId || current.id === order.selectedSitterId;
    const canShowContact = involved && ["MATCHED", "IN_PROGRESS", "COMPLETED"].includes(order.status);

    return toResponse({
      order,
      owner,
      sitter,
      pets: orderPets,
      applications: orderApplications,
      serviceRecords: serviceRecords.filter((item) => item.orderId === order.id),
      canShowContact,
      review
    });
  },

  async confirmSitter(orderId, sitterId) {
    const order = ensureOrder(orderId);
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER" || order.ownerId !== current.id) {
      throw new Error("仅订单主人可确认托管师");
    }
    if (!["PENDING", "APPLYING"].includes(order.status)) {
      throw new Error("当前订单状态不可确认托管师");
    }
    const hasApplied = applications.some((item) => item.orderId === orderId && item.sitterId === sitterId);
    if (!hasApplied) throw new Error("该托管师未申请此订单");
    order.selectedSitterId = sitterId;
    order.status = "MATCHED";
    return toResponse(order);
  },

  async updateOrderStatus(orderId, status, payload) {
    const order = ensureOrder(orderId);
    const current = getCurrentUserRaw();
    const isOwner = current.id === order.ownerId && current.role === "OWNER";
    const isSelectedSitter =
      current.role === "SITTER" &&
      current.id === order.selectedSitterId &&
      order.selectedSitterId !== "";

    if (status === "IN_PROGRESS") {
      if (!isSelectedSitter || order.status !== "MATCHED") {
        throw new Error("仅已确认托管师可开始服务");
      }
    } else if (status === "COMPLETED") {
      if (!isSelectedSitter || order.status !== "IN_PROGRESS") {
        throw new Error("仅已确认托管师可完成服务");
      }
    } else if (status === "CANCELLED") {
      const ownerCanCancelBeforeMatched = isOwner && ["PENDING", "APPLYING"].includes(order.status);
      const bothCanCancelAfterMatched =
        ["MATCHED", "IN_PROGRESS"].includes(order.status) && (isOwner || isSelectedSitter);
      if (!ownerCanCancelBeforeMatched && !bothCanCancelAfterMatched) {
        throw new Error("当前状态不允许取消订单");
      }
      const cancelReason = String(payload?.cancelReason || "").trim();
      if (!cancelReason) throw new Error("请选择取消原因");
      order.cancelReason = cancelReason;
      order.cancelByUserId = current.id;
      order.cancelByRole = isOwner ? "OWNER" : "SITTER";
      order.cancelTime = formatNow();
      order.cancelFromStatus = order.status;
    } else {
      throw new Error("不支持的状态变更");
    }

    order.status = status;
    if (order.selectedSitterId) {
      syncSitterProfile(order.selectedSitterId);
    }
    return toResponse(order);
  },

  async createOrderReview(orderId, payload) {
    const order = ensureOrder(orderId);
    const current = getCurrentUserRaw();
    if (order.ownerId !== current.id) throw new Error("只有订单主人可以评价托管师");
    if (order.status !== "COMPLETED") throw new Error("订单完成后才可评价");
    if (!order.selectedSitterId) throw new Error("订单还未匹配托管师");

    const exists = reviews.find(
      (item) => item.orderId === order.id && item.sitterId === order.selectedSitterId
    );
    if (exists) throw new Error("该订单已评价");

    const rating = Number(payload.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      throw new Error("评分需在 1 到 5 之间");
    }

    const owner = ensureUser(current.id);
    const review: SitterReviewModel = {
      id: nextId("review"),
      orderId: order.id,
      orderNo: order.orderNo,
      sitterId: order.selectedSitterId,
      ownerId: owner.id,
      ownerName: owner.nickName,
      ownerAvatar: owner.avatarUrl || DEFAULT_AVATAR,
      rating: Number(rating.toFixed(1)),
      content: payload.content.trim(),
      createTime: formatNow()
    };
    reviews.unshift(review);
    syncSitterProfile(order.selectedSitterId);
    return toResponse(review);
  },

  async createOrderServiceRecord(orderId, payload) {
    const order = ensureOrder(orderId);
    const current = getCurrentUserRaw();
    if (order.selectedSitterId !== current.id) throw new Error("仅该订单托管师可打卡");
    if (!["IN_PROGRESS", "MATCHED"].includes(order.status)) throw new Error("当前订单状态不可打卡");
    const recordType =
      payload.recordType === "PHOTO" || payload.recordType === "VIDEO" ? payload.recordType : "TEXT";
    const mediaUrls = Array.isArray(payload.mediaUrls)
      ? payload.mediaUrls.map((i) => String(i || "").trim()).filter(Boolean)
      : [];
    if (recordType !== "TEXT" && mediaUrls.length === 0) throw new Error("请先上传打卡图片/视频");
    const description = String(payload.description || "").trim();
    const record: ServiceRecordModel = {
      id: nextId("record"),
      orderId: order.id,
      sitterId: current.id,
      recordType,
      mediaUrls,
      timestamp: formatNow(),
      description: description || (recordType === "TEXT" ? "文字打卡" : "媒体打卡")
    };
    serviceRecords.unshift(record);
    return toResponse(record);
  },

  async getMyApplications() {
    const current = getCurrentUserRaw();
    const list = applications
      .filter((item) => item.sitterId === current.id)
      .map((item) => {
        const order = orders.find((orderItem) => orderItem.id === item.orderId);
        const owner = users.find((user) => user.id === order?.ownerId);
        return {
          id: item.id,
          orderId: item.orderId,
          orderNo: order?.orderNo ?? "-",
          ownerName: owner?.nickName ?? "未知主人",
          serviceTime: order?.serviceTime ?? "-",
          budgetText: order?.budget ?? "-",
          status: order?.status ?? "CANCELLED",
          applyMessage: item.applyMessage,
          createTime: item.createTime
        };
      });
    return toResponse(list);
  },

  async openConversation(orderId, peerId) {
    const current = getCurrentUserRaw();
    const order = ensureOrder(orderId);
    ensureUser(peerId);
    if (peerId === current.id) throw new Error("不能和自己聊天");
    const canChat = canOpenConversationByCurrentRole(order, current, peerId);
    if (!canChat) throw new Error("当前状态不允许和该用户聊天");

    let conversation = findConversationByOrderAndUsers(orderId, current.id, peerId);
    if (!conversation) {
      conversation = {
        id: nextId("conv"),
        orderId,
        participantIds: [current.id, peerId],
        createTime: formatNow()
      };
      conversations.push(conversation);
    }

    return toResponse({ conversationId: conversation.id });
  },

  async getConversationList() {
    const current = getCurrentUserRaw();
    const list: ConversationListItem[] = conversations
      .filter((conversation) => {
        if (!conversation.participantIds.includes(current.id)) return false;
        const order = ensureOrder(conversation.orderId);
        return canAccessOrderByCurrentRole(order, current);
      })
      .map((conversation) => {
        const peerId = conversation.participantIds.find((id) => id !== current.id) || "";
        const peer = ensureUser(peerId);
        const order = ensureOrder(conversation.orderId);
        const messages = chatMessages
          .filter((msg) => msg.conversationId === conversation.id)
          .sort((a, b) => a.sendTime.localeCompare(b.sendTime));
        const lastMessage = messages[messages.length - 1];

        return {
          conversationId: conversation.id,
          orderId: conversation.orderId,
          orderNo: order.orderNo,
          orderName: order.orderName || "宠物上门照护",
          peerId: peer.id,
          peerName: peer.nickName,
          peerAvatar: peer.avatarUrl,
          lastMessage: getMessagePreviewText(lastMessage),
          lastTime: lastMessage?.sendTime ?? conversation.createTime
        };
      })
      .sort((a, b) => b.lastTime.localeCompare(a.lastTime));

    return toResponse(list);
  },

  async getConversationDetail(conversationId) {
    const current = getCurrentUserRaw();
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation) throw new Error("会话不存在");
    if (!conversation.participantIds.includes(current.id)) throw new Error("无权查看该会话");
    const order = ensureOrder(conversation.orderId);
    if (!canAccessOrderByCurrentRole(order, current)) throw new Error("无权查看该会话");

    const peerId = conversation.participantIds.find((id) => id !== current.id) || "";
    const peer = ensureUser(peerId);
    const messages = chatMessages
      .filter((item) => item.conversationId === conversation.id)
      .sort((a, b) => a.sendTime.localeCompare(b.sendTime));

    return toResponse({
      conversationId: conversation.id,
      orderId: conversation.orderId,
      orderNo: order.orderNo,
      peerId: peer.id,
      peerName: peer.nickName,
      peerAvatar: peer.avatarUrl,
      messages
    });
  },

  async sendMessage(conversationId, payload) {
    const current = getCurrentUserRaw();
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation) throw new Error("会话不存在");
    if (!conversation.participantIds.includes(current.id)) throw new Error("无权发送消息");
    const order = ensureOrder(conversation.orderId);
    if (!canAccessOrderByCurrentRole(order, current)) throw new Error("无权发送消息");
    const messageTypeRaw = String(payload?.messageType || "TEXT").toUpperCase();
    const messageType = messageTypeRaw === "IMAGE" || messageTypeRaw === "VIDEO" ? messageTypeRaw : "TEXT";
    const content = String(payload?.content || "").trim();
    const mediaUrl = String(payload?.mediaUrl || "").trim();
    const coverUrl = String(payload?.coverUrl || "").trim();
    if (messageType === "TEXT" && !content) throw new Error("消息不能为空");
    if ((messageType === "IMAGE" || messageType === "VIDEO") && !mediaUrl) {
      throw new Error("请先上传媒体文件");
    }

    const message: ChatMessageModel = {
      id: nextId("msg"),
      conversationId,
      senderId: current.id,
      content,
      messageType,
      mediaUrl,
      coverUrl,
      sendTime: formatNow()
    };
    chatMessages.push(message);
    return toResponse(message);
  },

  async getCommunityPosts(params) {
    const page = Math.max(1, Number(params?.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(params?.pageSize || 20)));
    const sorted = [...communityPosts].sort((a, b) => String(b.createTime).localeCompare(a.createTime));
    const start = (page - 1) * pageSize;
    return toResponse(sorted.slice(start, start + pageSize));
  },

  async getCommunityPostById(postId) {
    const id = String(postId || "").trim();
    if (!id) return toResponse(null);
    const item = communityPosts.find((p) => p.id === id) || null;
    return toResponse(item);
  },

  async createCommunityPost(payload) {
    const current = getCurrentUserRaw();
    if (current.role !== "OWNER") throw new Error("仅主人身份可发布社区帖子");
    const content = String(payload?.content || "").trim();
    const title = String(payload?.title || "").trim();
    const images = Array.isArray(payload?.images)
      ? payload.images.map((i) => String(i || "").trim()).filter(Boolean).slice(0, 9)
      : [];
    if (!content) throw new Error("帖子内容不能为空");
    if (content.length > 2000) throw new Error("帖子内容不能超过2000字");
    const hitKeyword = getHitCommunityBlockedKeyword(`${title}\n${content}`);
    if (hitKeyword) throw new Error("发送的帖子内容不合规，请修改后重试");
    const now = formatNow();
    const item: CommunityPostModel = {
      id: nextId("post"),
      authorId: current.id,
      authorName: current.nickName || "未知用户",
      authorAvatar: current.avatarUrl || DEFAULT_AVATAR,
      title,
      content,
      images,
      likeCount: 0,
      commentCount: 0,
      createTime: now,
      updateTime: now
    };
    communityPosts.unshift(item);
    return toResponse(item);
  },

  async cleanupDevTempMedia() {
    const isDevTmpHttp = (value: string) =>
      /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/__tmp__\//i.test(String(value || "").trim());

    let usersCount = 0;
    let petsCount = 0;
    let communityPostsCount = 0;
    let serviceRecordsCount = 0;
    let messagesCount = 0;

    users = users.map((item) => {
      const avatar = String(item.avatarUrl || "").trim();
      if (!isDevTmpHttp(avatar)) return item;
      usersCount += 1;
      return { ...item, avatarUrl: DEFAULT_AVATAR };
    });

    pets = pets.map((item) => {
      let changed = false;
      const nextAvatar = isDevTmpHttp(item.avatarUrl) ? DEFAULT_PET_IMAGE : item.avatarUrl;
      if (nextAvatar !== item.avatarUrl) changed = true;
      const prevPhotos = Array.isArray(item.photoUrls) ? item.photoUrls : [];
      const nextPhotos = prevPhotos.map((url) => (isDevTmpHttp(url) ? DEFAULT_PET_IMAGE : url));
      if (!changed && nextPhotos.every((url, idx) => url === prevPhotos[idx])) return item;
      petsCount += 1;
      return {
        ...item,
        avatarUrl: nextAvatar || DEFAULT_PET_IMAGE,
        photoUrls: nextPhotos.length ? nextPhotos : [nextAvatar || DEFAULT_PET_IMAGE]
      };
    });

    communityPosts = communityPosts.map((item) => {
      let changed = false;
      const nextAuthorAvatar = isDevTmpHttp(item.authorAvatar) ? DEFAULT_AVATAR : item.authorAvatar;
      if (nextAuthorAvatar !== item.authorAvatar) changed = true;
      const prevImages = Array.isArray(item.images) ? item.images : [];
      const nextImages = prevImages.map((url) => (isDevTmpHttp(url) ? "" : url)).filter(Boolean) as string[];
      if (!changed && nextImages.length === prevImages.length && nextImages.every((url, idx) => url === prevImages[idx])) {
        return item;
      }
      communityPostsCount += 1;
      return { ...item, authorAvatar: nextAuthorAvatar || DEFAULT_AVATAR, images: nextImages };
    });

    serviceRecords = serviceRecords.map((item) => {
      const prevMedia = Array.isArray(item.mediaUrls) ? item.mediaUrls : [];
      const nextMedia = prevMedia.map((url) => (isDevTmpHttp(url) ? "" : url)).filter(Boolean) as string[];
      if (nextMedia.length === prevMedia.length && nextMedia.every((url, idx) => url === prevMedia[idx])) {
        return item;
      }
      serviceRecordsCount += 1;
      return { ...item, mediaUrls: nextMedia };
    });

    chatMessages = chatMessages.map((item) => {
      const prevMediaUrl = String(item.mediaUrl || "");
      const prevCoverUrl = String(item.coverUrl || "");
      const nextMediaUrl = isDevTmpHttp(prevMediaUrl) ? "" : prevMediaUrl;
      const nextCoverUrl = isDevTmpHttp(prevCoverUrl) ? "" : prevCoverUrl;
      if (nextMediaUrl === prevMediaUrl && nextCoverUrl === prevCoverUrl) return item;
      messagesCount += 1;
      return { ...item, mediaUrl: nextMediaUrl, coverUrl: nextCoverUrl };
    });

    return toResponse({
      users: usersCount,
      pets: petsCount,
      communityPosts: communityPostsCount,
      serviceRecords: serviceRecordsCount,
      messages: messagesCount,
      total: usersCount + petsCount + communityPostsCount + serviceRecordsCount + messagesCount
    });
  },

  getPetTypeLabel
};
