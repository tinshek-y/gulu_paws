const crypto = require("crypto");
const https = require("https");

let cloud = null;
let db = null;
let _ = null;
let initError = "";

try {
  cloud = require("wx-server-sdk");
  cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
  db = cloud.database();
  _ = db.command;
} catch (e) {
  initError = e && e.message ? e.message : String(e);
  console.error("PAWS_EVENT_INIT_ERROR", initError);
}

const API_PREFIX = "/api/v1";
const PAGE_SIZE = 200;
const DEFAULT_AVATAR = "/static/default_avatar.png";
const DEFAULT_PET_IMAGE = "/static/logo.png";
const AUTH_TOKEN_TTL_SECONDS = Number(process.env.AUTH_TOKEN_TTL_SECONDS || 30 * 24 * 3600);
const AUTH_TOKEN_SECRET = String(process.env.AUTH_TOKEN_SECRET || "").trim();
const ADMIN_TOKEN_TTL_SECONDS = Number(process.env.ADMIN_TOKEN_TTL_SECONDS || 7 * 24 * 3600);
const ADMIN_BOOTSTRAP_USERNAME = String(process.env.ADMIN_DEFAULT_USERNAME || "admin").trim() || "admin";
const ADMIN_BOOTSTRAP_PASSWORD = String(process.env.ADMIN_DEFAULT_PASSWORD || "");
const WECHAT_APP_ID = String(process.env.WECHAT_APP_ID || process.env.MP_APP_ID || "");
const WECHAT_APP_SECRET = String(process.env.WECHAT_APP_SECRET || process.env.MP_APP_SECRET || "");
const asObj = (v) => (v && typeof v === "object" ? v : {});
const normalizeImageUrl = (url, fallback) => {
  const fb = fallback !== undefined ? fallback : DEFAULT_AVATAR;
  let s = String(url || "").trim();
  if (!s) return fb;
  s = s.replace(/\s+/g, "");
  if (s.includes("default_avatar")) return DEFAULT_AVATAR;
  if (s.startsWith("wxfile://") || s.startsWith("file://")) return fb;
  if (s.startsWith("http://") || s.startsWith("https://") || s.startsWith("cloud://")) return s;
  if (s.startsWith("./static/")) return s.slice(1);
  if (s.startsWith("static/")) return `/${s}`;
  return s;
};
const MAX_AVATAR_BYTES = 4 * 1024 * 1024;
const MAX_PET_MEDIA_BYTES = 6 * 1024 * 1024;
const MAX_RECORD_MEDIA_BYTES = 8 * 1024 * 1024;
const COMMUNITY_BLOCKED_KEYWORDS = [
  "炸药",
  "爆炸物",
  "雷管",
  "自制炸弹",
  "枪支",
  "手枪",
  "步枪",
  "弹药",
  "制毒",
  "贩毒",
  "冰毒",
  "海洛因",
  "毒品交易",
  "吸毒",
  "走私",
  "偷渡",
  "洗钱",
  "诈骗",
  "电信诈骗",
  "银行卡盗刷",
  "盗号",
  "黑客入侵",
  "木马病毒",
  "勒索软件",
  "伪造证件",
  "假币",
  "买凶",
  "雇凶",
  "绑架",
  "拐卖人口",
  "抢劫",
  "纵火",
  "恐怖袭击",
  "极端组织",
  "暴恐",
  "杀人",
  "爆破",
  "开锁入室",
  "非法集资",
  "网络赌博",
  "开设赌场",
  "贩卖枪支",
  "非法持枪",
  "出售个人信息"
];
const normalizeForBlockedCheck = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, "");
const hitCommunityBlockedKeyword = (value) => {
  const text = normalizeForBlockedCheck(value);
  if (!text) return "";
  for (const keyword of COMMUNITY_BLOCKED_KEYWORDS) {
    if (text.includes(normalizeForBlockedCheck(keyword))) return keyword;
  }
  return "";
};
const sanitizeFileExt = (ext) => {
  const e = String(ext || "")
    .trim()
    .toLowerCase();
  if (["png", "jpg", "jpeg", "webp", "mp4", "mov", "m4v"].includes(e)) {
    if (e === "jpeg") return "jpg";
    return e;
  }
  return "jpg";
};
const parseBase64Data = (input) => {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const commaIndex = raw.indexOf(",");
  if (raw.startsWith("data:") && commaIndex > -1) {
    return raw.slice(commaIndex + 1).trim();
  }
  return raw;
};
const uploadBase64ToCloud = async (base64, ext, cloudPathPrefix, maxBytes) => {
  let fileContent = null;
  try {
    fileContent = Buffer.from(base64, "base64");
  } catch (e) {
    throw new Error("invalid fileBase64");
  }
  if (!fileContent || !fileContent.length) throw new Error("file is empty");
  if (fileContent.length > maxBytes) throw new Error("file too large");
  const finalExt = sanitizeFileExt(ext);
  const cloudPath = `${cloudPathPrefix}/${Date.now()}_${Math.floor(Math.random() * 10000)}.${finalExt}`;
  const uploadRes = await cloud.uploadFile({ cloudPath, fileContent });
  if (!uploadRes || !uploadRes.fileID) throw new Error("upload file failed");
  return uploadRes.fileID;
};

const http = (payload, statusCode = 200) => ({
  isBase64Encoded: false,
  statusCode,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*"
  },
  body: JSON.stringify(payload)
});
const ok = (data) => http({ code: 0, message: "ok", data });
const fail = (message, code = 1) => http({ code, message, data: null });
const nextId = (prefix) => `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const nowString = () => {
  const n = new Date();
  // 强制按北京时间（UTC+8）输出，避免云函数运行时区差异导致时间偏移
  const cn = new Date(n.getTime() + 8 * 60 * 60 * 1000);
  const y = cn.getUTCFullYear();
  const m = `${cn.getUTCMonth() + 1}`.padStart(2, "0");
  const d = `${cn.getUTCDate()}`.padStart(2, "0");
  const hh = `${cn.getUTCHours()}`.padStart(2, "0");
  const mm = `${cn.getUTCMinutes()}`.padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
};

const nowTimestampSeconds = () => Math.floor(Date.now() / 1000);
const timestampToDateTime = (sec) => {
  const n = new Date(Number(sec || 0) * 1000);
  if (!Number.isFinite(n.getTime())) return "";
  const y = n.getFullYear();
  const m = `${n.getMonth() + 1}`.padStart(2, "0");
  const d = `${n.getDate()}`.padStart(2, "0");
  const hh = `${n.getHours()}`.padStart(2, "0");
  const mm = `${n.getMinutes()}`.padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
};

const toRad = (deg) => (deg * Math.PI) / 180;
const calcDistanceKm = (a, b) => {
  if (!a || !b) return 0;
  const R = 6371;
  const dLat = toRad((b.latitude || 0) - (a.latitude || 0));
  const dLng = toRad((b.longitude || 0) - (a.longitude || 0));
  const lat1 = toRad(a.latitude || 0);
  const lat2 = toRad(b.latitude || 0);
  const s = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin(dLat / 2), 2) + Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin(dLng / 2), 2)));
  return R * s;
};
const formatDistance = (km) => (km < 1 ? `${Math.max(100, Math.round(km * 1000))}m` : `${km.toFixed(1)}km`);

const normalizeLocation = (loc = {}) => ({
  latitude: Number(loc.latitude || 0),
  longitude: Number(loc.longitude || 0),
  address: String(loc.address || "")
});

const normalizeUser = (doc) => {
  const d = asObj(doc);
  return ({
  id: d._id || d.id || "",
  nickName: d.nickName || "",
  avatarUrl: normalizeImageUrl(d.avatarUrl, DEFAULT_AVATAR),
  role: d.role || "OWNER",
  contactWechat: d.contactWechat || "",
  contactPhone: d.contactPhone || "",
  location: normalizeLocation(d.location),
  sitterProfile: {
    score: Number(d.sitterProfile && d.sitterProfile.score != null ? d.sitterProfile.score : 5),
    orderCount: Number(d.sitterProfile && d.sitterProfile.orderCount != null ? d.sitterProfile.orderCount : 0),
    resume: String(d.sitterProfile && d.sitterProfile.resume ? d.sitterProfile.resume : "")
  }
});
};

const normalizePet = (doc) => {
  const d = asObj(doc);
  return ({
  id: d._id || d.id || "",
  ownerId: d.ownerId || "",
  name: d.name || "",
  type: d.type || "OTHER",
  avatarUrl: normalizeImageUrl(d.avatarUrl, DEFAULT_PET_IMAGE),
  photoUrls: Array.isArray(d.photoUrls) && d.photoUrls.length
    ? d.photoUrls.map((i) => normalizeImageUrl(i, DEFAULT_PET_IMAGE))
    : [DEFAULT_PET_IMAGE],
  weight: d.weight || "",
  age: d.age || "",
  specialNeeds: d.specialNeeds || ""
});
};

const normalizeOrder = (doc) => {
  const d = asObj(doc);
  const orderName = String(d.orderName || d.title || "").trim() || "宠物上门照护";
  const orderRemark = String(d.orderRemark || d.remark || "").trim();
  return ({
  id: d._id || d.id || "",
  orderNo: d.orderNo || "",
  orderName,
  orderRemark,
  ownerId: d.ownerId || "",
  selectedSitterId: d.selectedSitterId || "",
  petIds: Array.isArray(d.petIds) ? d.petIds : [],
  serviceTime: d.serviceTime || "",
  budget: d.budget || "",
  locationInfo: d.locationInfo || "",
  serviceLocation: normalizeLocation(d.serviceLocation),
  distanceText: d.distanceText || "",
  status: d.status || "PENDING",
  cancelReason: String(d.cancelReason || ""),
  cancelByUserId: String(d.cancelByUserId || ""),
  cancelByRole: String(d.cancelByRole || ""),
  cancelTime: String(d.cancelTime || ""),
  cancelFromStatus: String(d.cancelFromStatus || "")
});
};

const normalizeReview = (doc) => {
  const d = asObj(doc);
  return ({
  id: d._id || d.id || "",
  orderId: d.orderId || "",
  orderNo: d.orderNo || "",
  sitterId: d.sitterId || "",
  ownerId: d.ownerId || "",
  ownerName: d.ownerName || "",
  ownerAvatar: normalizeImageUrl(d.ownerAvatar, DEFAULT_AVATAR),
  rating: Number(d.rating || 5),
  content: d.content || "",
  createTime: d.createTime || ""
});
};

const normalizeRecord = (doc) => {
  const d = asObj(doc);
  return ({
  id: d._id || d.id || "",
  orderId: d.orderId || "",
  sitterId: d.sitterId || "",
  recordType: d.recordType || "TEXT",
  mediaUrls: Array.isArray(d.mediaUrls) ? d.mediaUrls.map((i) => normalizeImageUrl(i, "")).filter(Boolean) : [],
  timestamp: d.timestamp || "",
  description: d.description || ""
});
};

const normalizeCommunityPost = (doc) => {
  const d = asObj(doc);
  return ({
  id: d._id || d.id || "",
  authorId: String(d.authorId || ""),
  authorName: String(d.authorName || "未知用户"),
  authorAvatar: normalizeImageUrl(d.authorAvatar, DEFAULT_AVATAR),
  title: String(d.title || ""),
  content: String(d.content || ""),
  images: Array.isArray(d.images) ? d.images.map((i) => normalizeImageUrl(i, "")).filter(Boolean) : [],
  likeCount: Number(d.likeCount || 0),
  commentCount: Number(d.commentCount || 0),
  createTime: String(d.createTime || ""),
  updateTime: String(d.updateTime || d.createTime || "")
});
};

const isDevTmpHttpPath = (input) =>
  /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/__tmp__\//i.test(String(input || "").trim());

const cleanupDevTempMediaCollection = async (collectionName, patcher) => {
  const rows = await getList(collectionName, {});
  let updated = 0;
  for (const row of rows) {
    const id = getDocId(row);
    if (!id) continue;
    const patch = patcher(row);
    if (!patch) continue;
    await db.collection(collectionName).doc(id).update({ data: patch });
    updated += 1;
  }
  return updated;
};

const parseBody = (body, isBase64Encoded) => {
  if (!body) return {};
  let raw = body;
  if (isBase64Encoded && typeof raw === "string") {
    raw = Buffer.from(raw, "base64").toString("utf8");
  }
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
};

const parseReq = (event = {}, context = {}) => {
  const method = String(event.httpMethod || event.requestContext?.httpMethod || context.httpContext?.httpMethod || "GET").toUpperCase();
  let path = String(event.path || event.requestContext?.path || event.rawPath || "/");
  path = decodeURIComponent(path.split("?")[0]);
  if (path.startsWith(API_PREFIX)) path = path.slice(API_PREFIX.length) || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return {
    method,
    path,
    query: event.queryStringParameters || event.query || {},
    headers: event.headers || {},
    body: parseBody(event.body, event.isBase64Encoded)
  };
};

const getList = async (collection, where = {}) => {
  const result = await db.collection(collection).where(where).limit(PAGE_SIZE).get();
  return result.data || [];
};

const getDocId = (doc) => String((doc && (doc.id || doc._id)) || "");

const getById = async (collection, id) => {
  if (!id) return null;
  try {
    const result = await db.collection(collection).doc(id).get();
    return result.data || null;
  } catch (e) {
    const list = await getList(collection, { id: String(id) });
    return list[0] || null;
  }
};

const uniqueIds = (ids) =>
  [...new Set((Array.isArray(ids) ? ids : []).map((id) => String(id || "").trim()).filter(Boolean))];

const getDocMapByIds = async (collection, ids) => {
  const idList = uniqueIds(ids);
  if (!idList.length) return new Map();
  const rows = await Promise.all(idList.map((id) => getById(collection, id)));
  const map = new Map();
  rows.forEach((row) => {
    if (!row) return;
    const id = getDocId(row);
    if (!id) return;
    map.set(id, row);
  });
  return map;
};

const routeParams = (path, pattern) => {
  const m = path.match(pattern);
  return m ? m.slice(1) : null;
};

const sortDesc = (arr, key) => [...arr].sort((a, b) => String(b[key] || "").localeCompare(String(a[key] || "")));
const sortAsc = (arr, key) => [...arr].sort((a, b) => String(a[key] || "").localeCompare(String(b[key] || "")));

const base64UrlEncode = (input) =>
  Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
const base64UrlDecode = (input) => {
  const src = String(input || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = src.length % 4 === 0 ? "" : "=".repeat(4 - (src.length % 4));
  return Buffer.from(src + pad, "base64").toString("utf8");
};
const signTokenPayload = (payloadBase64) =>
  crypto.createHmac("sha256", requireAuthTokenSecret()).update(payloadBase64).digest("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const requireAuthTokenSecret = () => {
  if (!AUTH_TOKEN_SECRET) throw new Error("missing AUTH_TOKEN_SECRET");
  return AUTH_TOKEN_SECRET;
};
const createAuthToken = (payloadObj) => {
  const payloadBase64 = base64UrlEncode(JSON.stringify(payloadObj));
  const signature = signTokenPayload(payloadBase64);
  return `${payloadBase64}.${signature}`;
};
const parseAuthToken = (token) => {
  const raw = String(token || "").trim();
  if (!raw || !raw.includes(".")) return null;
  const [payloadBase64, signature] = raw.split(".");
  if (!payloadBase64 || !signature) return null;
  if (signTokenPayload(payloadBase64) !== signature) return null;
  let payload = null;
  try {
    payload = JSON.parse(base64UrlDecode(payloadBase64));
  } catch (e) {
    return null;
  }
  if (!payload || typeof payload !== "object") return null;
  const exp = Number(payload.exp || 0);
  if (!exp || exp <= nowTimestampSeconds()) return null;
  return payload;
};
const parseBoolean = (input) => {
  if (typeof input === "boolean") return input;
  const s = String(input || "").trim().toLowerCase();
  return ["1", "true", "yes", "y", "on"].includes(s);
};
const getAuthTokenFromReq = (req) => {
  const header = req.headers["authorization"] || req.headers["Authorization"] || "";
  const raw = String(header || "").trim();
  if (!raw) return "";
  const m = raw.match(/^Bearer\s+(.+)$/i);
  return (m ? m[1] : raw).trim();
};
const maskOpenId = (openId) => {
  const v = String(openId || "").trim();
  if (!v) return "";
  if (v.length <= 6) return `${v.slice(0, 2)}***`;
  return `${v.slice(0, 3)}***${v.slice(-3)}`;
};
const normalizeWechatBindingInfo = (userDoc) => {
  const d = asObj(userDoc);
  const openId = String(d.wxOpenId || d._openid || "").trim();
  return {
    isBound: Boolean(openId),
    openIdMasked: maskOpenId(openId),
    wxNickName: String(d.wxNickName || ""),
    wxAvatarUrl: String(d.wxAvatarUrl || "").trim(),
    bindTime: String(d.wxBindTime || ""),
    lastLoginTime: String(d.wxLastLoginTime || "")
  };
};
const httpGetJson = (url) =>
  new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(raw || "{}"));
          } catch (e) {
            reject(new Error("wechat response parse failed"));
          }
        });
      })
      .on("error", (err) => reject(err));
  });
const fetchOpenIdByCode = async (code) => {
  const loginCode = String(code || "").trim();
  if (!loginCode) throw new Error("wechat login code required");
  if (!WECHAT_APP_ID || !WECHAT_APP_SECRET) {
    throw new Error("missing WECHAT_APP_ID / WECHAT_APP_SECRET");
  }
  const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${encodeURIComponent(
    WECHAT_APP_ID
  )}&secret=${encodeURIComponent(WECHAT_APP_SECRET)}&js_code=${encodeURIComponent(
    loginCode
  )}&grant_type=authorization_code`;
  const json = asObj(await httpGetJson(url));
  if (!json.openid) {
    throw new Error(json.errmsg || "wechat openid not found");
  }
  return {
    openId: String(json.openid || ""),
    unionId: String(json.unionid || ""),
    sessionKey: String(json.session_key || "")
  };
};
const resolveOpenIdFromRequest = async (req, context) => {
  try {
    if (cloud && typeof cloud.getWXContext === "function") {
      const wxCtx = cloud.getWXContext();
      const openFromCtx = String((wxCtx && wxCtx.OPENID) || "").trim();
      if (openFromCtx) return { openId: openFromCtx, unionId: "", sessionKey: "" };
    }
  } catch (e) {}
  const code = String(req.body.code || req.query.code || "").trim();
  if (code) {
    return fetchOpenIdByCode(code);
  }
  const debugOpenId = String(req.body.debugOpenId || req.query.debugOpenId || "").trim();
  if (debugOpenId) return { openId: debugOpenId, unionId: "", sessionKey: "" };
  throw new Error("openid resolve failed");
};
const findUserByOpenId = async (openId) => {
  const oid = String(openId || "").trim();
  if (!oid) return null;
  try {
    const rows = await db
      .collection("users")
      .where(_.or([{ wxOpenId: oid }, { _openid: oid }]))
      .limit(1)
      .get();
    const list = rows.data || [];
    if (list[0]) return list[0];
  } catch (e) {}
  const rows = await db.collection("users").where({ wxOpenId: oid }).limit(1).get();
  const list = rows.data || [];
  return list[0] || null;
};
const saveWechatBindingToUser = async (userId, payload = {}) => {
  const now = nowString();
  const updateData = {
    wxOpenId: String(payload.openId || "").trim(),
    wxUnionId: String(payload.unionId || "").trim(),
    wxBindTime: String(payload.bindTime || now),
    wxLastLoginTime: now,
    wxNickName: String(payload.wxNickName || "").trim(),
    wxAvatarUrl: normalizeImageUrl(payload.wxAvatarUrl || "", ""),
    updateTime: now
  };
  const nickName = String(payload.syncNickName || "").trim();
  const avatarUrl = String(payload.syncAvatarUrl || "").trim();
  if (nickName) updateData.nickName = nickName;
  if (avatarUrl) updateData.avatarUrl = normalizeImageUrl(avatarUrl, DEFAULT_AVATAR);
  await db.collection("users").doc(userId).update({ data: updateData });
};
const buildAuthResult = async (userDoc, isNewUser = false) => {
  const user = normalizeUser(userDoc);
  const exp = nowTimestampSeconds() + AUTH_TOKEN_TTL_SECONDS;
  const token = createAuthToken({
    uid: user.id,
    oid: String(userDoc.wxOpenId || userDoc._openid || ""),
    exp
  });
  return {
    token,
    expiresAt: timestampToDateTime(exp),
    user,
    isNewUser
  };
};
const hashAdminPassword = (password) =>
  crypto.createHash("sha256").update(String(password || "").trim()).digest("hex");
const buildAdminAuthResult = (adminDoc) => {
  const doc = asObj(adminDoc);
  const exp = nowTimestampSeconds() + ADMIN_TOKEN_TTL_SECONDS;
  const token = createAuthToken({
    adminId: String(doc._id || doc.id || ""),
    username: String(doc.username || ""),
    scope: "admin",
    exp
  });
  return {
    token,
    expiresAt: timestampToDateTime(exp),
    admin: {
      id: String(doc._id || doc.id || ""),
      username: String(doc.username || ""),
      displayName: String(doc.displayName || doc.username || ""),
      status: String(doc.status || "ACTIVE")
    }
  };
};
const findAdminByUsername = async (username) => {
  const value = String(username || "").trim();
  if (!value) return null;
  const rows = await db.collection("admins").where({ username: value }).limit(1).get();
  const list = rows.data || [];
  return list[0] || null;
};
const ensureBootstrapAdmin = async () => {
  const exists = await findAdminByUsername(ADMIN_BOOTSTRAP_USERNAME);
  if (exists) return exists;
  if (!ADMIN_BOOTSTRAP_PASSWORD) {
    throw new Error("missing ADMIN_DEFAULT_PASSWORD");
  }
  const now = nowString();
  const id = nextId("admin");
  const doc = {
    _id: id,
    id,
    username: ADMIN_BOOTSTRAP_USERNAME,
    passwordHash: hashAdminPassword(ADMIN_BOOTSTRAP_PASSWORD),
    displayName: "系统管理员",
    status: "ACTIVE",
    createdAt: now,
    updatedAt: now,
    lastLoginAt: ""
  };
  await db.collection("admins").add({ data: doc });
  return doc;
};
const ensureCurrentAdmin = async (req) => {
  const token = getAuthTokenFromReq(req);
  if (!token) throw new Error("admin token missing");
  const payload = parseAuthToken(token);
  if (!payload || payload.scope !== "admin" || !payload.adminId) {
    throw new Error("admin token invalid");
  }
  const adminDoc = await getById("admins", String(payload.adminId));
  if (!adminDoc) throw new Error("admin user not found");
  if (String(adminDoc.status || "ACTIVE") !== "ACTIVE") throw new Error("admin disabled");
  return {
    id: String(adminDoc._id || adminDoc.id || ""),
    username: String(adminDoc.username || ""),
    displayName: String(adminDoc.displayName || adminDoc.username || ""),
    status: String(adminDoc.status || "ACTIVE")
  };
};
const toAdminAccount = (adminDoc) => {
  const doc = asObj(adminDoc);
  return {
    id: String(doc._id || doc.id || ""),
    username: String(doc.username || ""),
    displayName: String(doc.displayName || doc.username || ""),
    status: String(doc.status || "ACTIVE"),
    createdAt: String(doc.createdAt || ""),
    updatedAt: String(doc.updatedAt || ""),
    lastLoginAt: String(doc.lastLoginAt || "")
  };
};
const toAdminOrderListItem = async (orderDoc) => {
  const order = normalizeOrder(orderDoc);
  const owner = normalizeUser(await getById("users", order.ownerId));
  const sitter = order.selectedSitterId ? normalizeUser(await getById("users", order.selectedSitterId)) : null;
  const orderPets = (
    await Promise.all((order.petIds || []).map((id) => getById("pets", id)))
  )
    .filter(Boolean)
    .map(normalizePet);
  return {
    id: order.id,
    orderNo: order.orderNo || "",
    orderName: order.orderName || "",
    orderRemark: order.orderRemark || "",
    ownerId: order.ownerId || "",
    ownerName: owner.nickName || "",
    selectedSitterId: order.selectedSitterId || "",
    selectedSitterName: sitter?.nickName || "",
    petIds: order.petIds || [],
    petNames: orderPets.map((item) => item.name || "").filter(Boolean),
    serviceTime: order.serviceTime || "",
    budget: order.budget || "",
    locationInfo: order.locationInfo || "",
    serviceLocation: order.serviceLocation,
    status: order.status || "PENDING",
    createTime: String(orderDoc.createTime || orderDoc.createdAt || ""),
    updateTime: String(orderDoc.updateTime || orderDoc.updatedAt || "")
  };
};
const toAdminUserListItem = async (userDoc) => {
  const user = normalizeUser(userDoc);
  const uid = user.id;
  const userOrders = (await getList("orders", { ownerId: uid })).map(normalizeOrder);
  const sitterAppliedRows = await getList("applications", { sitterId: uid });
  const selectedRows = (await getList("orders", { selectedSitterId: uid })).map(normalizeOrder);
  const userPets = (await getList("pets", { ownerId: uid })).map(normalizePet);
  const posts = await getList("community_posts", { authorId: uid });
  return {
    id: uid,
    nickName: user.nickName || "",
    avatarUrl: user.avatarUrl || DEFAULT_AVATAR,
    role: user.role || "OWNER",
    contactWechat: user.contactWechat || "",
    contactPhone: user.contactPhone || "",
    location: user.location,
    hasWechatBound: Boolean(String(userDoc.wxOpenId || userDoc._openid || "").trim()),
    createTime: String(userDoc.createTime || userDoc.createdAt || ""),
    updateTime: String(userDoc.updateTime || userDoc.updatedAt || ""),
    stats: {
      petCount: userPets.length,
      ownerOrderCount: userOrders.length,
      sitterApplicationCount: sitterAppliedRows.length,
      sitterSelectedCount: selectedRows.length,
      completedServiceCount: selectedRows.filter((item) => item.status === "COMPLETED").length,
      communityPostCount: posts.length
    }
  };
};
const buildAdminUserDetail = async (userId) => {
  const userDoc = await getById("users", userId);
  if (!userDoc) throw new Error("user not found");
  const user = normalizeUser(userDoc);
  const pets = sortDesc((await getList("pets", { ownerId: user.id })).map(normalizePet), "id");
  const ownerOrders = sortDesc((await getList("orders", { ownerId: user.id })).map(normalizeOrder), "serviceTime");
  const sitterSelectedOrders = sortDesc(
    (await getList("orders", { selectedSitterId: user.id })).map(normalizeOrder),
    "serviceTime"
  );
  const applications = sortDesc(await getList("applications", { sitterId: user.id }), "createTime");
  const reviews = sortDesc((await getList("reviews", { sitterId: user.id })).map(normalizeReview), "createTime");
  const posts = sortDesc((await getList("community_posts", { authorId: user.id })).map(normalizeCommunityPost), "createTime");
  const conversations = await getList("conversations", { participantIds: _.all([user.id]) });
  const messages = sortDesc(await getList("messages", { senderId: user.id }), "sendTime");
  const ownerOrderStatusCount = ownerOrders.reduce((acc, item) => {
    const key = String(item.status || "UNKNOWN");
    acc[key] = Number(acc[key] || 0) + 1;
    return acc;
  }, {});
  return {
    user: {
      ...user,
      hasWechatBound: Boolean(String(userDoc.wxOpenId || userDoc._openid || "").trim()),
      createTime: String(userDoc.createTime || userDoc.createdAt || ""),
      updateTime: String(userDoc.updateTime || userDoc.updatedAt || "")
    },
    pets,
    summary: {
      ownerOrderCount: ownerOrders.length,
      sitterSelectedOrderCount: sitterSelectedOrders.length,
      sitterApplicationCount: applications.length,
      completedServiceCount: sitterSelectedOrders.filter((item) => item.status === "COMPLETED").length,
      reviewCount: reviews.length,
      communityPostCount: posts.length,
      conversationCount: conversations.length,
      messageCount: messages.length,
      petCount: pets.length,
      ownerOrderStatusCount
    },
    recentOwnerOrders: ownerOrders.slice(0, 10),
    recentSitterOrders: sitterSelectedOrders.slice(0, 10),
    recentApplications: applications.slice(0, 10).map((row) => ({
      id: String(row._id || row.id || ""),
      orderId: String(row.orderId || ""),
      sitterId: String(row.sitterId || ""),
      applyMessage: String(row.applyMessage || ""),
      createTime: String(row.createTime || "")
    })),
    recentReviews: reviews.slice(0, 10),
    recentCommunityPosts: posts.slice(0, 10)
  };
};
const buildAdminOrderDetail = async (orderId) => {
  const orderDoc = await getById("orders", orderId);
  if (!orderDoc) throw new Error("order not found");
  const order = normalizeOrder(orderDoc);
  const owner = order.ownerId ? normalizeUser(await getById("users", order.ownerId)) : null;
  const sitter = order.selectedSitterId ? normalizeUser(await getById("users", order.selectedSitterId)) : null;
  const pets = (
    await Promise.all((order.petIds || []).map((id) => getById("pets", id)))
  )
    .filter(Boolean)
    .map(normalizePet);
  const applications = await getList("applications", { orderId: order.id });
  const serviceRecords = await getList("service_records", { orderId: order.id });
  const reviews = await getList("reviews", { orderId: order.id });
  const conversations = await getList("conversations", { orderId: order.id });
  return {
    order: {
      ...order,
      createTime: String(orderDoc.createTime || orderDoc.createdAt || ""),
      updateTime: String(orderDoc.updateTime || orderDoc.updatedAt || "")
    },
    owner: owner && owner.id ? owner : null,
    sitter: sitter && sitter.id ? sitter : null,
    pets,
    stats: {
      applicationCount: applications.length,
      serviceRecordCount: serviceRecords.length,
      reviewCount: reviews.length,
      conversationCount: conversations.length
    }
  };
};
const loginOrBindByWechat = async (params = {}) => {
  const openId = String(params.openId || "").trim();
  if (!openId) throw new Error("openid is empty");
  const unionId = String(params.unionId || "").trim();
  const bindUserId = String(params.bindUserId || "").trim();
  const forceRebind = Boolean(params.forceRebind);
  const syncNickName = String(params.nickName || "").trim();
  const syncAvatarUrl = String(params.avatarUrl || "").trim();
  const openUser = await findUserByOpenId(openId);

  if (bindUserId) {
    const targetDoc = await getById("users", bindUserId);
    if (!targetDoc) throw new Error("bindUserId not found");
    const targetId = getDocId(targetDoc) || bindUserId;
    const openUserId = getDocId(openUser);
    if (openUser && openUserId && openUserId !== targetId) {
      if (!forceRebind) throw new Error("该微信已绑定其他账号");
      await db.collection("users").doc(openUserId).update({
        data: {
          wxOpenId: "",
          wxUnionId: "",
          wxLastLoginTime: nowString(),
          updateTime: nowString()
        }
      });
    }
    await saveWechatBindingToUser(targetId, {
      openId,
      unionId,
      bindTime: targetDoc.wxBindTime || nowString(),
      wxNickName: syncNickName || targetDoc.wxNickName || targetDoc.nickName || "",
      wxAvatarUrl: syncAvatarUrl || targetDoc.wxAvatarUrl || targetDoc.avatarUrl || "",
      syncNickName,
      syncAvatarUrl
    });
    const finalDoc = await getById("users", targetId);
    return buildAuthResult(finalDoc, false);
  }

  if (openUser) {
    const userId = getDocId(openUser);
    if (!userId) throw new Error("wechat bind user invalid");
    await saveWechatBindingToUser(userId, {
      openId,
      unionId,
      bindTime: openUser.wxBindTime || nowString(),
      wxNickName: syncNickName || openUser.wxNickName || openUser.nickName || "",
      wxAvatarUrl: syncAvatarUrl || openUser.wxAvatarUrl || openUser.avatarUrl || "",
      syncNickName,
      syncAvatarUrl
    });
    const finalDoc = await getById("users", userId);
    return buildAuthResult(finalDoc, false);
  }

  const id = nextId("user");
  const createTime = nowString();
  await db.collection("users").add({
    data: {
      _id: id,
      id,
      role: "OWNER",
      nickName: syncNickName || "微信用户",
      avatarUrl: normalizeImageUrl(syncAvatarUrl || "", DEFAULT_AVATAR),
      contactWechat: "",
      contactPhone: "",
      location: normalizeLocation({}),
      sitterProfile: {
        score: 5,
        orderCount: 0,
        resume: ""
      },
      createTime,
      updateTime: createTime,
      wxOpenId: openId,
      wxUnionId: unionId,
      wxBindTime: createTime,
      wxLastLoginTime: createTime,
      wxNickName: syncNickName || "",
      wxAvatarUrl: normalizeImageUrl(syncAvatarUrl || "", "")
    }
  });
  const newDoc = await getById("users", id);
  return buildAuthResult(newDoc, true);
};

const ensureCurrentUser = async (req) => {
  const token = getAuthTokenFromReq(req);
  if (!token) throw new Error("auth token missing");
  const payload = parseAuthToken(token);
  if (!payload || !payload.uid) {
    throw new Error("auth token invalid");
  }
  const userDoc = await getById("users", String(payload.uid));
  if (!userDoc) throw new Error("auth user not found");
  return normalizeUser(userDoc);
};

const ensureOrder = async (orderId) => {
  const order = await getById("orders", orderId);
  if (!order) throw new Error(`order not found: ${orderId}`);
  return normalizeOrder(order);
};

const buildPetSummary = (pets) => {
  if (!pets.length) return "未填写宠物";
  const c = { CAT: 0, DOG: 0, OTHER: 0 };
  pets.forEach((p) => { c[p.type] = (c[p.type] || 0) + 1; });
  const arr = [];
  if (c.CAT) arr.push(`${c.CAT}只猫`);
  if (c.DOG) arr.push(`${c.DOG}只狗`);
  if (c.OTHER) arr.push(`${c.OTHER}只其他`);
  return arr.join(" / ");
};

const buildPetCards = (pets) => pets.map((p) => ({
  id: p.id,
  name: p.name,
  type: p.type,
  avatarUrl: p.avatarUrl || DEFAULT_PET_IMAGE,
  coverUrl: p.photoUrls[0] || p.avatarUrl || DEFAULT_PET_IMAGE
}));

const toOrderListItem = (order, roleHint, owner, pets, currentUser, applicantCount = 0) => ({
  id: order.id,
  orderNo: order.orderNo,
  orderName: order.orderName || "宠物上门照护",
  orderRemark: order.orderRemark || "",
  ownerId: order.ownerId || "",
  status: order.status,
  serviceTime: order.serviceTime,
  petSummary: buildPetSummary(pets),
  budgetText: order.budget,
  roleHint,
  ownerName: owner.nickName || "未知主人",
  ownerAvatar: owner.avatarUrl || DEFAULT_AVATAR,
  petCoverUrl: pets[0]?.photoUrls[0] || pets[0]?.avatarUrl || DEFAULT_PET_IMAGE,
  serviceLocation: order.serviceLocation,
  distanceText: currentUser.location ? formatDistance(calcDistanceKm(currentUser.location, order.serviceLocation)) : undefined,
  applicantCount
});

const hasAppliedForOrder = async (orderId, sitterId) => {
  if (!orderId || !sitterId) return false;
  return (await getList("applications", { orderId, sitterId })).length > 0;
};

const isOrderSitterForUser = async (order, userId) => {
  if (!order || !userId) return false;
  if (order.selectedSitterId === userId) return true;
  return hasAppliedForOrder(order.id, userId);
};

const canAccessOrderByCurrentRole = async (order, currentUser) => {
  if (!order || !currentUser) return false;
  if (currentUser.role === "OWNER") return order.ownerId === currentUser.id;
  if (currentUser.role === "SITTER") return isOrderSitterForUser(order, currentUser.id);
  return false;
};

const canOpenConversationByCurrentRole = async (order, currentUser, peerId) => {
  if (!order || !currentUser || !peerId) return false;
  if (currentUser.role === "OWNER") {
    return order.ownerId === currentUser.id && (await isOrderSitterForUser(order, peerId));
  }
  if (currentUser.role === "SITTER") {
    return order.ownerId === peerId && (await isOrderSitterForUser(order, currentUser.id));
  }
  return false;
};
const normalizeMessageType = (v) => {
  const t = String(v || "TEXT").trim().toUpperCase();
  if (t === "IMAGE" || t === "VIDEO") return t;
  return "TEXT";
};
const getMessagePreviewText = (msg) => {
  const m = asObj(msg);
  const type = normalizeMessageType(m.messageType);
  if (type === "IMAGE") return "[Image]";
  if (type === "VIDEO") return "[Video]";
  const text = String(m.content || "").trim();
  return text || "已建立会话";
};

const isOrderOwner = (order, currentUser) =>
  Boolean(order && currentUser && currentUser.role === "OWNER" && order.ownerId === currentUser.id);
const isOrderSelectedSitter = (order, currentUser) =>
  Boolean(
    order &&
      currentUser &&
      currentUser.role === "SITTER" &&
      order.selectedSitterId &&
      order.selectedSitterId === currentUser.id
  );
const canOwnerEditOrderBeforeMatched = (order, currentUser) =>
  Boolean(isOrderOwner(order, currentUser) && ["PENDING", "APPLYING"].includes(order.status));
const canCancelOrderByRoleAndStatus = (order, currentUser) => {
  if (!order || !currentUser) return false;
  const owner = isOrderOwner(order, currentUser);
  const selectedSitter = isOrderSelectedSitter(order, currentUser);
  if (owner && ["PENDING", "APPLYING"].includes(order.status)) return true;
  if (["MATCHED", "IN_PROGRESS"].includes(order.status) && (owner || selectedSitter)) return true;
  return false;
};

const updateSitterStats = async (sitterId) => {
  const userDoc = await getById("users", sitterId);
  if (!userDoc) return;
  const reviews = await getList("reviews", { sitterId });
  const orders = await getList("orders", { selectedSitterId: sitterId });
  const completed = orders.filter((o) => o.status === "COMPLETED").length;
  const score = reviews.length ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)) : 5;
  await db.collection("users").doc(sitterId).update({ data: { sitterProfile: { score, orderCount: completed, resume: userDoc.sitterProfile?.resume || "" } } });
};

exports.main = async (event, context) => {
  try {
    const req = parseReq(event, context);
    console.log("PAWS_EVENT_ROUTE", req.method, req.path);

    if (req.method === "GET" && (req.path === "/" || req.path === "/ping")) {
      return ok({
        pong: "pong_event_v3",
        sdkReady: !initError,
        initError: initError || null
      });
    }

    if (initError) {
      return fail(`sdk init failed: ${initError}`);
    }

    if (req.method === "POST" && req.path === "/auth/silent-login") {
      try {
        const wechatInfo = await resolveOpenIdFromRequest(req, context);
        const result = await loginOrBindByWechat({
          openId: wechatInfo.openId,
          unionId: wechatInfo.unionId,
          bindUserId: req.body.bindUserId || req.query.bindUserId || "",
          forceRebind: parseBoolean(req.body.forceRebind || req.query.forceRebind),
          nickName: req.body.nickName || "",
          avatarUrl: req.body.avatarUrl || ""
        });
        return ok(result);
      } catch (error) {
        return fail(error?.message || "silent login failed", 401);
      }
    }

    if (req.method === "POST" && req.path === "/admin/auth/login") {
      await ensureBootstrapAdmin();
      const username = String(req.body.username || "").trim();
      const password = String(req.body.password || "");
      if (!username || !password) return fail("username/password required");
      const adminDoc = await findAdminByUsername(username);
      if (!adminDoc) return fail("admin account not found", 401);
      if (String(adminDoc.status || "ACTIVE") !== "ACTIVE") return fail("admin disabled", 403);
      if (String(adminDoc.passwordHash || "") !== hashAdminPassword(password)) {
        return fail("username or password invalid", 401);
      }
      try {
        const adminDocId = String(adminDoc._id || adminDoc.id || "");
        if (adminDocId) {
          await db.collection("admins").doc(adminDocId).update({
            data: {
              lastLoginAt: nowString(),
              updatedAt: nowString()
            }
          });
        }
      } catch (e) {}
      return ok(buildAdminAuthResult({
        ...adminDoc,
        lastLoginAt: nowString()
      }));
    }

    if (req.path.startsWith("/admin/")) {
      let currentAdmin = null;
      try {
        currentAdmin = await ensureCurrentAdmin(req);
      } catch (error) {
        const msg = String(error?.message || "admin unauthorized");
        if (msg.includes("admin token") || msg.includes("admin user") || msg.includes("admin disabled")) {
          return fail(msg, 401);
        }
        throw error;
      }

      if (req.method === "GET" && req.path === "/admin/me") {
        return ok(currentAdmin);
      }

      if (req.method === "GET" && req.path === "/admin/accounts") {
        const rows = await getList("admins", {});
        const list = rows
          .map(toAdminAccount)
          .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        return ok(list);
      }

      if (req.method === "POST" && req.path === "/admin/accounts") {
        const username = String(req.body.username || "").trim();
        const password = String(req.body.password || "");
        const displayName = String(req.body.displayName || "").trim();
        if (!username || !password) return fail("username/password required");
        if (password.length < 6) return fail("password too short");
        const exists = await findAdminByUsername(username);
        if (exists) return fail("admin username already exists");
        const now = nowString();
        const id = nextId("admin");
        const doc = {
          _id: id,
          id,
          username,
          passwordHash: hashAdminPassword(password),
          displayName: displayName || username,
          status: "ACTIVE",
          createdAt: now,
          updatedAt: now,
          lastLoginAt: ""
        };
        await db.collection("admins").add({ data: doc });
        return ok(toAdminAccount(doc));
      }

      const adminAccountParams = routeParams(req.path, /^\/admin\/accounts\/([^/]+)$/);
      if (req.method === "PUT" && adminAccountParams) {
        const adminId = adminAccountParams[0];
        const target = await getById("admins", adminId);
        if (!target) return fail("admin not found", 404);
        const username = String(req.body.username || "").trim();
        const displayName = String(req.body.displayName || "").trim();
        const password = String(req.body.password || "");
        const status = String(req.body.status || target.status || "ACTIVE").trim() || "ACTIVE";
        if (!username) return fail("username required");
        const duplicated = await findAdminByUsername(username);
        if (duplicated && String(duplicated._id || duplicated.id || "") !== String(adminId)) {
          return fail("admin username already exists");
        }
        if (password && password.length < 6) return fail("password too short");
        const patch = {
          username,
          displayName: displayName || username,
          status,
          updatedAt: nowString()
        };
        if (password) patch.passwordHash = hashAdminPassword(password);
        await db.collection("admins").doc(adminId).update({ data: patch });
        return ok(toAdminAccount(await getById("admins", adminId)));
      }
      if (req.method === "DELETE" && adminAccountParams) {
        const adminId = adminAccountParams[0];
        if (!adminId) return fail("admin id required");
        if (adminId === currentAdmin.id) return fail("cannot delete current admin");
        const rows = await getList("admins", {});
        if (rows.length <= 1) return fail("cannot delete last admin");
        const target = await getById("admins", adminId);
        if (!target) return fail("admin not found", 404);
        await db.collection("admins").doc(adminId).remove();
        return ok({ success: true });
      }

      if (req.method === "GET" && req.path === "/admin/users") {
        const keyword = String(req.query.keyword || req.body.keyword || "").trim().toLowerCase();
        const role = String(req.query.role || req.body.role || "").trim().toUpperCase();
        const rows = await getList("users", {});
        const filtered = rows.filter((row) => {
          const nickName = String(row.nickName || "").toLowerCase();
          const phone = String(row.contactPhone || "").toLowerCase();
          const wechat = String(row.contactWechat || "").toLowerCase();
          const matchedKeyword =
            !keyword || nickName.includes(keyword) || phone.includes(keyword) || wechat.includes(keyword);
          const matchedRole = !role || role === "ALL" || String(row.role || "").toUpperCase() === role;
          return matchedKeyword && matchedRole;
        });
        const list = await Promise.all(filtered.map((row) => toAdminUserListItem(row)));
        list.sort((a, b) => String(b.createTime || "").localeCompare(String(a.createTime || "")));
        return ok(list);
      }

      const adminUserParams = routeParams(req.path, /^\/admin\/users\/([^/]+)$/);
      if (req.method === "GET" && adminUserParams) {
        return ok(await buildAdminUserDetail(adminUserParams[0]));
      }
      if (req.method === "PUT" && adminUserParams) {
        const userId = adminUserParams[0];
        const userDoc = await getById("users", userId);
        if (!userDoc) return fail("user not found", 404);
        const nickName = String(req.body.nickName || "").trim();
        const role = String(req.body.role || "OWNER").trim().toUpperCase();
        const contactWechat = String(req.body.contactWechat || "").trim();
        const contactPhone = String(req.body.contactPhone || "").trim();
        const resume = String(req.body.resume || "").trim();
        if (!nickName) return fail("nickName required");
        if (!["OWNER", "SITTER"].includes(role)) return fail("invalid role");
        await db.collection("users").doc(userId).update({
          data: {
            nickName,
            role,
            contactWechat,
            contactPhone,
            location: normalizeLocation(req.body.location),
            sitterProfile: {
              score: Number(userDoc.sitterProfile?.score != null ? userDoc.sitterProfile.score : 5),
              orderCount: Number(userDoc.sitterProfile?.orderCount != null ? userDoc.sitterProfile.orderCount : 0),
              resume
            },
            updateTime: nowString()
          }
        });
        return ok(normalizeUser(await getById("users", userId)));
      }

      const adminUserPetParams = routeParams(req.path, /^\/admin\/users\/([^/]+)\/pets\/([^/]+)$/);
      if (req.method === "PUT" && adminUserPetParams) {
        const userId = adminUserPetParams[0];
        const petId = adminUserPetParams[1];
        const petDoc = await getById("pets", petId);
        if (!petDoc || String(petDoc.ownerId || "") !== String(userId)) return fail("pet not found", 404);
        await db.collection("pets").doc(petId).update({
          data: {
            name: String(req.body.name || "").trim(),
            type: String(req.body.type || "OTHER").trim() || "OTHER",
            avatarUrl: String(req.body.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE,
            photoUrls:
              Array.isArray(req.body.photoUrls) && req.body.photoUrls.length
                ? req.body.photoUrls.map((item) => String(item || "").trim()).filter(Boolean)
                : [String(req.body.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE],
            weight: String(req.body.weight || "").trim(),
            age: String(req.body.age || "").trim(),
            specialNeeds: String(req.body.specialNeeds || "").trim()
          }
        });
        return ok(normalizePet(await getById("pets", petId)));
      }
      if (req.method === "DELETE" && adminUserPetParams) {
        const userId = adminUserPetParams[0];
        const petId = adminUserPetParams[1];
        const petDoc = await getById("pets", petId);
        if (!petDoc || String(petDoc.ownerId || "") !== String(userId)) return fail("pet not found", 404);
        await db.collection("pets").doc(petId).remove();
        const ordersRows = await getList("orders", {});
        await Promise.all(
          ordersRows
            .filter((row) => Array.isArray(row.petIds) && row.petIds.includes(petId))
            .map((row) =>
              db.collection("orders").doc(getDocId(row)).update({
                data: {
                  petIds: (row.petIds || []).filter((id) => String(id) !== String(petId)),
                  updateTime: nowString()
                }
              })
            )
        );
        return ok({ success: true });
      }
      const adminUserPetsParams = routeParams(req.path, /^\/admin\/users\/([^/]+)\/pets$/);
      if (req.method === "POST" && adminUserPetsParams) {
        const userId = adminUserPetsParams[0];
        const userDoc = await getById("users", userId);
        if (!userDoc) return fail("user not found", 404);
        const id = nextId("pet");
        const avatarUrl = String(req.body.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE;
        await db.collection("pets").add({
          data: {
            _id: id,
            ownerId: userId,
            name: String(req.body.name || "").trim(),
            type: String(req.body.type || "OTHER").trim() || "OTHER",
            avatarUrl,
            photoUrls:
              Array.isArray(req.body.photoUrls) && req.body.photoUrls.length
                ? req.body.photoUrls.map((item) => String(item || "").trim()).filter(Boolean)
                : [avatarUrl],
            weight: String(req.body.weight || "").trim(),
            age: String(req.body.age || "").trim(),
            specialNeeds: String(req.body.specialNeeds || "").trim()
          }
        });
        return ok(normalizePet(await getById("pets", id)));
      }

      if (req.method === "GET" && req.path === "/admin/orders") {
        const keyword = String(req.query.keyword || req.body.keyword || "").trim().toLowerCase();
        const status = String(req.query.status || req.body.status || "").trim().toUpperCase();
        const rows = await getList("orders", {});
        const list = [];
        for (const row of rows) {
          const item = await toAdminOrderListItem(row);
          const haystack = [
            item.orderNo,
            item.orderName,
            item.orderRemark,
            item.ownerName,
            item.ownerId,
            item.selectedSitterName,
            item.selectedSitterId,
            item.petNames.join(" ")
          ]
            .join(" ")
            .toLowerCase();
          const matchedKeyword = !keyword || haystack.includes(keyword);
          const matchedStatus = !status || status === "ALL" || String(item.status || "").toUpperCase() === status;
          if (matchedKeyword && matchedStatus) list.push(item);
        }
        list.sort((a, b) => String(b.serviceTime || "").localeCompare(String(a.serviceTime || "")));
        return ok(list);
      }
      const adminOrderParams = routeParams(req.path, /^\/admin\/orders\/([^/]+)$/);
      if (req.method === "GET" && adminOrderParams) {
        return ok(await buildAdminOrderDetail(adminOrderParams[0]));
      }
      if (req.method === "PUT" && adminOrderParams) {
        const orderId = adminOrderParams[0];
        const orderDoc = await getById("orders", orderId);
        if (!orderDoc) return fail("order not found", 404);
        await db.collection("orders").doc(orderId).update({
          data: {
            orderName: String(req.body.orderName || "").trim(),
            orderRemark: String(req.body.orderRemark || "").trim(),
            ownerId: String(req.body.ownerId || "").trim(),
            selectedSitterId: String(req.body.selectedSitterId || "").trim(),
            petIds: Array.isArray(req.body.petIds)
              ? req.body.petIds.map((item) => String(item || "").trim()).filter(Boolean)
              : [],
            serviceTime: String(req.body.serviceTime || "").trim(),
            budget: String(req.body.budget || "").trim(),
            locationInfo: String(req.body.locationInfo || "").trim(),
            serviceLocation: normalizeLocation(req.body.serviceLocation),
            status: String(req.body.status || "PENDING").trim() || "PENDING",
            updateTime: nowString()
          }
        });
        return ok(normalizeOrder(await getById("orders", orderId)));
      }
      if (req.method === "DELETE" && adminOrderParams) {
        const orderId = adminOrderParams[0];
        const orderDoc = await getById("orders", orderId);
        if (!orderDoc) return fail("order not found", 404);
        await db.collection("orders").doc(orderId).remove();
        const cleanupTasks = [
          ["applications", "orderId"],
          ["service_records", "orderId"],
          ["reviews", "orderId"],
          ["conversations", "orderId"]
        ];
        for (const [collectionName, field] of cleanupTasks) {
          const rows = await getList(collectionName, { [field]: orderId });
          for (const row of rows) {
            const rowId = getDocId(row);
            if (!rowId) continue;
            await db.collection(collectionName).doc(rowId).remove();
          }
        }
        const messages = await getList("messages", { orderId });
        for (const row of messages) {
          const rowId = getDocId(row);
          if (!rowId) continue;
          await db.collection("messages").doc(rowId).remove();
        }
        return ok({ success: true });
      }

      if (req.method === "GET" && req.path === "/admin/community-posts") {
        const keyword = String(req.query.keyword || req.body.keyword || "").trim().toLowerCase();
        const rows = sortDesc((await getList("community_posts", {})).map(normalizeCommunityPost), "createTime");
        const list = rows.filter((item) => {
          if (!keyword) return true;
          return [item.title, item.content, item.authorName, item.authorId]
            .join(" ")
            .toLowerCase()
            .includes(keyword);
        });
        return ok(list);
      }
      const adminCommunityPostParams = routeParams(req.path, /^\/admin\/community-posts\/([^/]+)$/);
      if (req.method === "DELETE" && adminCommunityPostParams) {
        const postId = adminCommunityPostParams[0];
        const post = await getById("community_posts", postId);
        if (!post) return fail("post not found", 404);
        await db.collection("community_posts").doc(postId).remove();
        return ok({ success: true });
      }

      return fail(`route not implemented: ${req.method} ${req.path}`, 404);
    }

    let currentUser = null;
    try {
      currentUser = await ensureCurrentUser(req);
    } catch (error) {
      const msg = String(error?.message || "unauthorized");
      if (msg.includes("auth token") || msg.includes("auth user")) return fail(msg, 401);
      throw error;
    }

    if (req.method === "POST" && req.path === "/auth/wechat/bind") {
      try {
        const wechatInfo = await resolveOpenIdFromRequest(req, context);
        const result = await loginOrBindByWechat({
          openId: wechatInfo.openId,
          unionId: wechatInfo.unionId,
          bindUserId: req.body.bindUserId || currentUser.id,
          forceRebind: parseBoolean(req.body.forceRebind || req.query.forceRebind),
          nickName: req.body.nickName || "",
          avatarUrl: req.body.avatarUrl || ""
        });
        return ok(result);
      } catch (error) {
        return fail(error?.message || "wechat bind failed");
      }
    }

    if (req.method === "POST" && req.path === "/auth/wechat/unbind") {
      const doc = await getById("users", currentUser.id);
      if (!doc) return fail("user not found");
      await db.collection("users").doc(currentUser.id).update({
        data: {
          wxOpenId: "",
          wxUnionId: "",
          wxLastLoginTime: nowString(),
          updateTime: nowString()
        }
      });
      return ok({ success: true });
    }

    if (req.method === "GET" && req.path === "/me/wechat-binding") {
      const doc = await getById("users", currentUser.id);
      return ok(normalizeWechatBindingInfo(doc || {}));
    }

    if (req.method === "POST" && req.path === "/files/avatar") {
      const base64 = parseBase64Data(req.body.fileBase64);
      if (!base64) return fail("fileBase64 required");
      try {
        const fileId = await uploadBase64ToCloud(
          base64,
          req.body.ext,
          `avatars/${currentUser.id}`,
          MAX_AVATAR_BYTES
        );
        return ok(fileId);
      } catch (e) {
        return fail(e?.message || "upload avatar failed");
      }
    }

    if (req.method === "POST" && req.path === "/files/pet-media") {
      const base64 = parseBase64Data(req.body.fileBase64);
      if (!base64) return fail("fileBase64 required");
      try {
        const fileId = await uploadBase64ToCloud(
          base64,
          req.body.ext,
          `pets/${currentUser.id}`,
          MAX_PET_MEDIA_BYTES
        );
        return ok(fileId);
      } catch (e) {
        return fail(e?.message || "upload pet media failed");
      }
    }

    if (req.method === "POST" && req.path === "/files/record-media") {
      const base64 = parseBase64Data(req.body.fileBase64);
      if (!base64) return fail("fileBase64 required");
      try {
        const fileId = await uploadBase64ToCloud(
          base64,
          req.body.ext,
          `service_records/${currentUser.id}`,
          MAX_RECORD_MEDIA_BYTES
        );
        return ok(fileId);
      } catch (e) {
        return fail(e?.message || "upload record media failed");
      }
    }

    if (req.method === "POST" && req.path === "/maintenance/cleanup-dev-temp-media") {
      const usersUpdated = await cleanupDevTempMediaCollection("users", (row) => {
        const avatar = String(row.avatarUrl || "").trim();
        if (!isDevTmpHttpPath(avatar)) return null;
        return { avatarUrl: DEFAULT_AVATAR, updateTime: nowString() };
      });

      const petsUpdated = await cleanupDevTempMediaCollection("pets", (row) => {
        const avatar = String(row.avatarUrl || "").trim();
        const photos = Array.isArray(row.photoUrls) ? row.photoUrls : [];
        const nextAvatar = isDevTmpHttpPath(avatar) ? DEFAULT_PET_IMAGE : avatar;
        const nextPhotos = photos.map((url) => (isDevTmpHttpPath(url) ? DEFAULT_PET_IMAGE : url));
        const avatarChanged = nextAvatar !== avatar;
        const photosChanged =
          nextPhotos.length !== photos.length || nextPhotos.some((url, idx) => url !== photos[idx]);
        if (!avatarChanged && !photosChanged) return null;
        return {
          avatarUrl: nextAvatar || DEFAULT_PET_IMAGE,
          photoUrls: nextPhotos.length ? nextPhotos : [nextAvatar || DEFAULT_PET_IMAGE]
        };
      });

      const communityPostsUpdated = await cleanupDevTempMediaCollection("community_posts", (row) => {
        const authorAvatar = String(row.authorAvatar || "").trim();
        const images = Array.isArray(row.images) ? row.images : [];
        const nextAuthorAvatar = isDevTmpHttpPath(authorAvatar) ? DEFAULT_AVATAR : authorAvatar;
        const nextImages = images.map((url) => (isDevTmpHttpPath(url) ? "" : url)).filter(Boolean);
        const avatarChanged = nextAuthorAvatar !== authorAvatar;
        const imagesChanged =
          nextImages.length !== images.length || nextImages.some((url, idx) => url !== images[idx]);
        if (!avatarChanged && !imagesChanged) return null;
        return {
          authorAvatar: nextAuthorAvatar || DEFAULT_AVATAR,
          images: nextImages
        };
      });

      const serviceRecordsUpdated = await cleanupDevTempMediaCollection("service_records", (row) => {
        const media = Array.isArray(row.mediaUrls) ? row.mediaUrls : [];
        const nextMedia = media.map((url) => (isDevTmpHttpPath(url) ? "" : url)).filter(Boolean);
        const changed =
          nextMedia.length !== media.length || nextMedia.some((url, idx) => url !== media[idx]);
        if (!changed) return null;
        return { mediaUrls: nextMedia };
      });

      const messagesUpdated = await cleanupDevTempMediaCollection("messages", (row) => {
        const mediaUrl = String(row.mediaUrl || "").trim();
        const coverUrl = String(row.coverUrl || "").trim();
        const nextMediaUrl = isDevTmpHttpPath(mediaUrl) ? "" : mediaUrl;
        const nextCoverUrl = isDevTmpHttpPath(coverUrl) ? "" : coverUrl;
        if (nextMediaUrl === mediaUrl && nextCoverUrl === coverUrl) return null;
        return { mediaUrl: nextMediaUrl, coverUrl: nextCoverUrl };
      });

      return ok({
        users: usersUpdated,
        pets: petsUpdated,
        communityPosts: communityPostsUpdated,
        serviceRecords: serviceRecordsUpdated,
        messages: messagesUpdated,
        total:
          usersUpdated + petsUpdated + communityPostsUpdated + serviceRecordsUpdated + messagesUpdated
      });
    }

    if (req.method === "GET" && req.path === "/me") return ok(currentUser);

    if (req.method === "PATCH" && req.path === "/me/profile") {
      const nickName = String(req.body.nickName || "").trim();
      if (!nickName) return fail("nickName required");
      await db.collection("users").doc(currentUser.id).update({
        data: {
          nickName,
          avatarUrl: normalizeImageUrl(req.body.avatarUrl || currentUser.avatarUrl, DEFAULT_AVATAR)
        }
      });
      return ok(normalizeUser(await getById("users", currentUser.id)));
    }

    if (req.method === "PATCH" && req.path === "/me/contact") {
      await db.collection("users").doc(currentUser.id).update({
        data: {
          contactWechat: String(req.body.contactWechat || "").trim(),
          contactPhone: String(req.body.contactPhone || "").trim()
        }
      });
      return ok(normalizeUser(await getById("users", currentUser.id)));
    }

    if (req.method === "PATCH" && req.path === "/me/location") {
      await db.collection("users").doc(currentUser.id).update({ data: { location: normalizeLocation(req.body) } });
      return ok(normalizeUser(await getById("users", currentUser.id)));
    }

    if (req.method === "PATCH" && req.path === "/me/sitter-profile") {
      const doc = await getById("users", currentUser.id);
      await db.collection("users").doc(currentUser.id).update({
        data: {
          sitterProfile: {
            score: Number(doc?.sitterProfile?.score ?? 5),
            orderCount: Number(doc?.sitterProfile?.orderCount ?? 0),
            resume: String(req.body.resume || "").trim()
          }
        }
      });
      return ok(normalizeUser(await getById("users", currentUser.id)));
    }

    if (req.method === "POST" && req.path === "/me/role/switch") {
      const doc = await getById("users", currentUser.id);
      const nextRole = currentUser.role === "OWNER" ? "SITTER" : "OWNER";
      await db.collection("users").doc(currentUser.id).update({
        data: {
          role: nextRole,
          sitterProfile: {
            score: Number(doc?.sitterProfile?.score ?? 5),
            orderCount: Number(doc?.sitterProfile?.orderCount ?? 0),
            resume: String(doc?.sitterProfile?.resume || "")
          }
        }
      });
      return ok(normalizeUser(await getById("users", currentUser.id)));
    }

    if (req.method === "POST" && req.path === "/me/role/set") {
      const role = String(req.body.role || "").trim().toUpperCase();
      if (!["OWNER", "SITTER"].includes(role)) return fail("invalid role");
      const doc = await getById("users", currentUser.id);
      await db.collection("users").doc(currentUser.id).update({
        data: {
          role,
          sitterProfile: {
            score: Number(doc?.sitterProfile?.score ?? 5),
            orderCount: Number(doc?.sitterProfile?.orderCount ?? 0),
            resume: String(doc?.sitterProfile?.resume || "")
          }
        }
      });
      return ok(normalizeUser(await getById("users", currentUser.id)));
    }

    if (req.method === "GET" && req.path === "/home/owner/requirements") {
      const orders = (await getList("orders", { ownerId: currentUser.id }))
        .map(normalizeOrder)
        .filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status));
      const sortedOrders = sortDesc(orders, "serviceTime");
      const petMap = new Map(
        (await Promise.all(
          uniqueIds(sortedOrders.flatMap((order) => order.petIds || [])).map(async (petId) => [
            petId,
            normalizePet(await getById("pets", petId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );

      const appMap = new Map(
        await Promise.all(
          sortedOrders.map(async (order) => {
            const rows = sortDesc(
              (await getList("applications", { orderId: order.id })).map((a) => ({
                id: a._id,
                orderId: a.orderId,
                sitterId: a.sitterId,
                applyMessage: a.applyMessage || "",
                createTime: a.createTime || ""
              })),
              "createTime"
            );
            return [String(order.id || ""), rows];
          })
        )
      );
      const allApps = [...appMap.values()].flat();

      const sitterMap = new Map(
        (await Promise.all(
          uniqueIds(allApps.map((a) => a.sitterId)).map(async (sitterId) => [
            sitterId,
            normalizeUser(await getById("users", sitterId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );

      const data = sortedOrders.map((order) => {
        const pets = (order.petIds || []).map((id) => petMap.get(String(id))).filter(Boolean);
        const apps = appMap.get(order.id) || [];
        const latestApplicants = apps.slice(0, 2).map((app) => {
          const sitter = sitterMap.get(String(app.sitterId)) || normalizeUser({});
          return {
            sitterId: app.sitterId,
            sitterName: sitter.nickName,
            sitterAvatar: sitter.avatarUrl,
            applyMessage: app.applyMessage,
            createTime: app.createTime,
            distanceText: formatDistance(calcDistanceKm(order.serviceLocation, sitter.location)),
            sitterLocation: sitter.location
          };
        });
        return {
          id: order.id,
          orderNo: order.orderNo,
          orderName: order.orderName || "宠物上门照护",
          orderRemark: order.orderRemark || "",
          status: order.status,
          serviceTime: order.serviceTime,
          serviceLocation: order.serviceLocation,
          budgetText: order.budget,
          petSummary: buildPetSummary(pets),
          petCoverUrl: pets[0]?.photoUrls[0] || pets[0]?.avatarUrl || DEFAULT_PET_IMAGE,
          applicantCount: apps.length,
          latestApplicants
        };
      });
      return ok(data);
    }

    if (req.method === "GET" && req.path === "/home/sitter/requirements") {
      const orders = (await getList("orders"))
        .map(normalizeOrder)
        .filter((o) => ["PENDING", "APPLYING"].includes(o.status));
      const ownerMap = new Map(
        (await Promise.all(
          uniqueIds(orders.map((order) => order.ownerId)).map(async (ownerId) => [
            ownerId,
            normalizeUser(await getById("users", ownerId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const petMap = new Map(
        (await Promise.all(
          uniqueIds(orders.flatMap((order) => order.petIds || [])).map(async (petId) => [
            petId,
            normalizePet(await getById("pets", petId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const appliedRows = await getList("applications", { sitterId: currentUser.id });
      const appliedOrderIdSet = new Set(appliedRows.map((row) => String(row.orderId || "")).filter(Boolean));

      const data = [];
      for (const order of orders) {
        const owner = ownerMap.get(String(order.ownerId)) || normalizeUser({});
        const pets = (order.petIds || []).map((id) => petMap.get(String(id))).filter(Boolean);
        const hasApplied = appliedOrderIdSet.has(String(order.id || ""));
        const distanceKm = calcDistanceKm(currentUser.location, order.serviceLocation);
        data.push({
          id: order.id,
          orderNo: order.orderNo || "",
          orderName: order.orderName || "宠物上门照护",
          orderRemark: order.orderRemark || "",
          status: order.status,
          publisherName: owner.nickName || "未知用户",
          publisherAvatar: owner.avatarUrl || DEFAULT_AVATAR,
          publisherId: owner.id,
          hasApplied,
          distanceText: formatDistance(distanceKm),
          distanceKm,
          serviceTime: order.serviceTime,
          petSummary: buildPetSummary(pets),
          budgetText: order.budget,
          serviceLocation: order.serviceLocation,
          sitterLocation: currentUser.location,
          pets: buildPetCards(pets)
        });
      }
      data.sort((a, b) => a.distanceKm - b.distanceKm);
      return ok(data);
    }

    if (req.method === "GET" && req.path === "/community/posts") {
      const page = Math.max(1, Number(req.body.page || req.query.page || 1));
      const pageSize = Math.min(50, Math.max(1, Number(req.body.pageSize || req.query.pageSize || 20)));
      const skip = (page - 1) * pageSize;
      const rows = await db
        .collection("community_posts")
        .where({ status: "PUBLISHED", visibility: "PUBLIC" })
        .orderBy("createTime", "desc")
        .skip(skip)
        .limit(pageSize)
        .get();
      const list = (rows.data || []).map(normalizeCommunityPost);
      return ok(list);
    }

    const communityPostParams = routeParams(req.path, /^\/community\/posts\/([^/]+)$/);
    if (req.method === "GET" && communityPostParams) {
      const post = await getById("community_posts", communityPostParams[0]);
      if (!post) return ok(null);
      const status = String(post.status || "");
      const visibility = String(post.visibility || "");
      if (status !== "PUBLISHED" || visibility !== "PUBLIC") return ok(null);
      return ok(normalizeCommunityPost(post));
    }

    if (req.method === "POST" && req.path === "/community/posts") {
      if (currentUser.role !== "OWNER") return fail("only owner can publish community post");
      const content = String(req.body.content || "").trim();
      const title = String(req.body.title || "").trim();
      const images = Array.isArray(req.body.images)
        ? req.body.images.map((i) => normalizeImageUrl(i, "")).filter(Boolean).slice(0, 9)
        : [];
      if (!content) return fail("content required");
      if (content.length > 2000) return fail("content too long");
      if (title.length > 60) return fail("title too long");
      const hitKeyword = hitCommunityBlockedKeyword(`${title}\n${content}`);
      if (hitKeyword) return fail("发送的帖子内容不合规，请修改后重试");
      const id = nextId("post");
      const createTime = nowString();
      await db.collection("community_posts").add({
        data: {
          _id: id,
          authorId: currentUser.id,
          authorName: currentUser.nickName || "未知用户",
          authorAvatar: currentUser.avatarUrl || DEFAULT_AVATAR,
          title,
          content,
          images,
          visibility: "PUBLIC",
          status: "PUBLISHED",
          likeCount: 0,
          commentCount: 0,
          createTime,
          updateTime: createTime
        }
      });
      return ok(normalizeCommunityPost(await getById("community_posts", id)));
    }

    if (req.method === "GET" && req.path === "/pets") {
      return ok((await getList("pets", { ownerId: currentUser.id })).map(normalizePet));
    }

    const petParams = routeParams(req.path, /^\/pets\/([^/]+)$/);
    if (req.method === "GET" && petParams) {
      const pet = await getById("pets", petParams[0]);
      if (!pet || pet.ownerId !== currentUser.id) return ok(null);
      return ok(normalizePet(pet));
    }

    if (req.method === "POST" && req.path === "/pets") {
      const id = nextId("pet");
      await db.collection("pets").add({ data: { _id: id, ownerId: currentUser.id, name: String(req.body.name || "").trim(), type: req.body.type || "OTHER", avatarUrl: String(req.body.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE, photoUrls: Array.isArray(req.body.photoUrls) && req.body.photoUrls.length ? req.body.photoUrls : [DEFAULT_PET_IMAGE], weight: String(req.body.weight || "").trim(), age: String(req.body.age || "").trim(), specialNeeds: String(req.body.specialNeeds || "").trim() } });
      return ok(normalizePet(await getById("pets", id)));
    }

    if (req.method === "PUT" && petParams) {
      const id = petParams[0];
      const pet = await getById("pets", id);
      if (!pet || pet.ownerId !== currentUser.id) return fail("pet not found");
      await db.collection("pets").doc(id).update({ data: { name: String(req.body.name || "").trim(), type: req.body.type || "OTHER", avatarUrl: String(req.body.avatarUrl || DEFAULT_PET_IMAGE).trim() || DEFAULT_PET_IMAGE, photoUrls: Array.isArray(req.body.photoUrls) && req.body.photoUrls.length ? req.body.photoUrls : [DEFAULT_PET_IMAGE], weight: String(req.body.weight || "").trim(), age: String(req.body.age || "").trim(), specialNeeds: String(req.body.specialNeeds || "").trim() } });
      return ok(normalizePet(await getById("pets", id)));
    }

    if (req.method === "DELETE" && petParams) {
      await db.collection("pets").doc(petParams[0]).remove();
      return ok({ success: true });
    }

    if (req.method === "POST" && req.path === "/orders") {
      const id = nextId("order");
      const serviceLocation = normalizeLocation(req.body.serviceLocation || {});
      await db.collection("orders").add({
        data: {
          _id: id,
          orderNo: `ORD-${Date.now()}`,
          orderName: String(req.body.orderName || "").trim() || "宠物上门照护",
          orderRemark: String(req.body.orderRemark || "").trim(),
          ownerId: currentUser.id,
          selectedSitterId: "",
          petIds: Array.isArray(req.body.petIds) ? req.body.petIds : [],
          serviceTime: String(req.body.serviceTime || "").trim(),
          budget: String(req.body.budget || "").trim(),
          locationInfo: serviceLocation.address,
          serviceLocation,
          distanceText: "0km",
          status: "PENDING",
          cancelReason: "",
          cancelByUserId: "",
          cancelByRole: "",
          cancelTime: "",
          cancelFromStatus: ""
        }
      });
      return ok(normalizeOrder(await getById("orders", id)));
    }

    const editOrderParams = routeParams(req.path, /^\/orders\/([^/]+)$/);
    if (req.method === "PUT" && editOrderParams) {
      const orderId = editOrderParams[0];
      const order = await ensureOrder(orderId);
      if (!canOwnerEditOrderBeforeMatched(order, currentUser)) {
        return fail("only owner can edit order before matched");
      }
      const orderName = String(req.body.orderName || "").trim();
      const serviceTime = String(req.body.serviceTime || "").trim();
      const budget = String(req.body.budget || "").trim();
      const serviceLocation = normalizeLocation(req.body.serviceLocation || {});
      const petIds = Array.isArray(req.body.petIds) ? req.body.petIds.filter(Boolean) : [];
      if (!orderName || !serviceTime || !budget || !serviceLocation.address) {
        return fail("order fields required");
      }
      if (!petIds.length) return fail("petIds required");
      await db.collection("orders").doc(orderId).update({
        data: {
          orderName,
          orderRemark: String(req.body.orderRemark || "").trim(),
          petIds,
          serviceTime,
          budget,
          serviceLocation,
          locationInfo: serviceLocation.address
        }
      });
      return ok(normalizeOrder(await getById("orders", orderId)));
    }

    const applyParams = routeParams(req.path, /^\/orders\/([^/]+)\/apply$/);
    if (req.method === "POST" && applyParams) {
      const orderId = applyParams[0];
      const orderDoc = await getById("orders", orderId);
      if (!orderDoc) return fail("order not found");
      if (orderDoc.ownerId === currentUser.id) return fail("cannot apply own order");
      const exists = await getList("applications", { orderId, sitterId: currentUser.id });
      if (!exists.length) {
        await db.collection("applications").add({ data: { _id: nextId("app"), orderId, sitterId: currentUser.id, applyMessage: String(req.body.applyMessage || "").trim() || "我在附近，可快速上门", createTime: nowString() } });
      }
      if (orderDoc.status === "PENDING") await db.collection("orders").doc(orderId).update({ data: { status: "APPLYING" } });
      return ok({ success: true });
    }

    if (req.method === "GET" && req.path === "/orders/owner") {
      const orders = (await getList("orders", { ownerId: currentUser.id })).map(normalizeOrder);
      const owner = normalizeUser(await getById("users", currentUser.id));
      const petMap = new Map(
        (await Promise.all(
          uniqueIds(orders.flatMap((order) => order.petIds || [])).map(async (petId) => [
            petId,
            normalizePet(await getById("pets", petId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const appCountMap = new Map(
        await Promise.all(
          orders.map(async (order) => [
            String(order.id || ""),
            (await getList("applications", { orderId: order.id })).length
          ])
        )
      );

      const data = [];
      for (const order of orders) {
        const pets = (order.petIds || []).map((id) => petMap.get(String(id))).filter(Boolean);
        const appCount = Number(appCountMap.get(String(order.id || "")) || 0);
        data.push(toOrderListItem(order, "我发布的需求", owner, pets, currentUser, appCount));
      }
      return ok(data);
    }

    if (req.method === "GET" && req.path === "/orders/sitter/board") {
      if (currentUser.role !== "SITTER") {
        return ok({ accepted: [], applied: [], completed: [], communicated: [] });
      }
      const all = (await getList("orders")).map(normalizeOrder);
      const orderMap = new Map(all.map((order) => [String(order.id || ""), order]));
      const ownerMap = new Map(
        (await Promise.all(
          uniqueIds(all.map((order) => order.ownerId)).map(async (ownerId) => [
            ownerId,
            normalizeUser(await getById("users", ownerId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const petMap = new Map(
        (await Promise.all(
          uniqueIds(all.flatMap((order) => order.petIds || [])).map(async (petId) => [
            petId,
            normalizePet(await getById("pets", petId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const appRows = await getList("applications", { sitterId: currentUser.id });
      const appliedOrderIdSet = new Set(appRows.map((row) => String(row.orderId || "")).filter(Boolean));

      const completed = [];
      const accepted = [];
      for (const order of all.filter((o) => o.selectedSitterId === currentUser.id && o.ownerId !== currentUser.id)) {
        const owner = ownerMap.get(String(order.ownerId)) || normalizeUser({});
        const pets = (order.petIds || []).map((id) => petMap.get(String(id))).filter(Boolean);
        const card = toOrderListItem(order, "我承接的订单", owner, pets, currentUser);
        if (order.status === "COMPLETED") {
          completed.push({ ...card, roleHint: "我已完成的订单" });
        } else if (order.status === "CANCELLED") {
          const roleHint = order.cancelByUserId === currentUser.id ? "我取消的订单" : "已取消订单";
          completed.push({ ...card, roleHint });
        } else if (order.status !== "CANCELLED") {
          accepted.push(card);
        }
      }
      const acceptedIds = new Set([...accepted, ...completed].map((i) => i.id));
      const applied = [];
      for (const app of appRows) {
        if (acceptedIds.has(app.orderId)) continue;
        const order = orderMap.get(String(app.orderId || ""));
        if (!order) continue;
        if (order.ownerId === currentUser.id) continue;
        const owner = ownerMap.get(String(order.ownerId)) || normalizeUser({});
        const pets = (order.petIds || []).map((id) => petMap.get(String(id))).filter(Boolean);
        applied.push(toOrderListItem(order, "我申请中的订单", owner, pets, currentUser));
      }
      const convs = await getList("conversations", { participantIds: _.all([currentUser.id]) });
      const msgGroup = new Map();
      await Promise.all(
        convs.map(async (conv) => {
          const convId = String(getDocId(conv) || "");
          if (!convId) return;
          const rows = sortAsc(
            (await getList("messages", { conversationId: convId })).map((m) => ({
              id: getDocId(m),
              conversationId: convId,
              content: m.content || "",
              messageType: normalizeMessageType(m.messageType),
              sendTime: m.sendTime || ""
            })),
            "sendTime"
          );
          msgGroup.set(convId, rows);
        })
      );
      msgGroup.forEach((arr) => arr.sort((a, b) => String(a.sendTime).localeCompare(String(b.sendTime))));
      const peerMap = new Map(
        (await Promise.all(
          uniqueIds(
            convs.map((conv) => ((conv.participantIds || []).find((id) => id !== currentUser.id) || ""))
          ).map(async (peerId) => [peerId, normalizeUser(await getById("users", peerId))])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const communicated = [];
      for (const conv of convs) {
        const convId = getDocId(conv);
        if (!convId) continue;
        const peerId = (conv.participantIds || []).find((id) => id !== currentUser.id) || "";
        const peer = peerMap.get(String(peerId)) || normalizeUser({});
        const order = orderMap.get(String(conv.orderId || ""));
        if (!order) continue;
        const canAccess = order.selectedSitterId === currentUser.id || appliedOrderIdSet.has(String(order.id || ""));
        if (!canAccess) continue;
        const msgs = msgGroup.get(String(convId)) || [];
        const last = msgs[msgs.length - 1];
        communicated.push({
          conversationId: convId,
          orderId: conv.orderId,
          orderNo: order.orderNo || "",
          orderName: order.orderName || "宠物上门照护",
          peerId,
          peerName: peer.nickName || "未知用户",
          peerAvatar: peer.avatarUrl || DEFAULT_AVATAR,
          lastMessage: getMessagePreviewText(last),
          lastTime: last?.sendTime || conv.createTime || ""
        });
      }
      communicated.sort((a, b) => String(b.lastTime).localeCompare(String(a.lastTime)));
      return ok({ accepted, applied, completed, communicated });
    }

    if (req.method === "GET" && req.path === "/orders") {
      if (currentUser.role === "OWNER") {
        const r = await exports.main({ ...event, path: `${API_PREFIX}/orders/owner` }, context);
        return r;
      }
      const r = await exports.main({ ...event, path: `${API_PREFIX}/orders/sitter/board` }, context);
      if (r.statusCode !== 200) return r;
      const payload = JSON.parse(r.body || "{}");
      if (payload.code !== 0) return r;
      return ok([...(payload.data.accepted || []), ...(payload.data.completed || []), ...(payload.data.applied || [])]);
    }

    const confirmParams = routeParams(req.path, /^\/orders\/([^/]+)\/confirm$/);
    if (req.method === "POST" && confirmParams) {
      const orderId = confirmParams[0];
      const sitterId = String(req.body.sitterId || "").trim();
      if (!sitterId) return fail("missing sitterId");
      const order = await ensureOrder(orderId);
      if (!isOrderOwner(order, currentUser)) return fail("only owner can confirm sitter");
      if (!["PENDING", "APPLYING"].includes(order.status)) return fail("order status not allowed");
      if (!(await hasAppliedForOrder(orderId, sitterId))) return fail("sitter has not applied");
      await db.collection("orders").doc(orderId).update({
        data: {
          selectedSitterId: sitterId,
          status: "MATCHED",
          cancelReason: "",
          cancelByUserId: "",
          cancelByRole: "",
          cancelTime: "",
          cancelFromStatus: "",
          updateTime: nowString()
        }
      });
      return ok(normalizeOrder(await getById("orders", orderId)));
    }

    const statusParams = routeParams(req.path, /^\/orders\/([^/]+)\/status$/);
    if (req.method === "PATCH" && statusParams) {
      const orderId = statusParams[0];
      const status = String(req.body.status || "").trim();
      if (!status) return fail("missing status");
      const order = await ensureOrder(orderId);
      const updateData = {
        status,
        updateTime: nowString()
      };
      const isSelectedSitter =
        currentUser.role === "SITTER" &&
        String(order.selectedSitterId || "") === String(currentUser.id || "") &&
        String(order.selectedSitterId || "").trim() !== "";
      if (status === "IN_PROGRESS") {
        if (!isSelectedSitter || order.status !== "MATCHED") {
          return fail("only selected sitter can start matched order");
        }
      } else if (status === "COMPLETED") {
        if (!isSelectedSitter || order.status !== "IN_PROGRESS") {
          return fail("only selected sitter can complete in-progress order");
        }
      } else if (status === "CANCELLED") {
        if (!canCancelOrderByRoleAndStatus(order, currentUser)) {
          return fail("current role/status cannot cancel this order");
        }
        const cancelReason = String(req.body.cancelReason || "").trim();
        if (!cancelReason) return fail("cancelReason required");
        updateData.cancelReason = cancelReason;
        updateData.cancelByUserId = currentUser.id;
        updateData.cancelByRole = currentUser.role === "OWNER" ? "OWNER" : "SITTER";
        updateData.cancelTime = nowString();
        updateData.cancelFromStatus = order.status || "";
      } else {
        return fail("unsupported status");
      }
      await db.collection("orders").doc(orderId).update({ data: updateData });
      const nextOrder = normalizeOrder(await getById("orders", orderId));
      if (order.selectedSitterId) await updateSitterStats(order.selectedSitterId);
      return ok(nextOrder);
    }

    const orderParams = routeParams(req.path, /^\/orders\/([^/]+)$/);
    if (req.method === "GET" && orderParams) {
      const order = await ensureOrder(orderParams[0]);
      const owner = normalizeUser(await getById("users", order.ownerId));
      const sitterDoc = await getById("users", order.selectedSitterId);
      const sitter = sitterDoc ? normalizeUser(sitterDoc) : null;
      const pets = (await Promise.all(order.petIds.map((id) => getById("pets", id)))).filter(Boolean).map(normalizePet);
      const appsRaw = await getList("applications", { orderId: order.id });
      const applications = [];
      for (const a of appsRaw) {
        const sitterUser = normalizeUser(await getById("users", a.sitterId));
        const sitterReviews = sortDesc((await getList("reviews", { sitterId: a.sitterId })).map(normalizeReview), "createTime").slice(0, 5);
        applications.push({
          id: a._id,
          orderId: a.orderId,
          sitterId: a.sitterId,
          applyMessage: a.applyMessage || "",
          createTime: a.createTime || "",
          sitterName: sitterUser.nickName || "未知托管师",
          sitterAvatar: sitterUser.avatarUrl || DEFAULT_AVATAR,
          sitterScore: Number(sitterUser.sitterProfile.score || 5),
          sitterOrderCount: Number(sitterUser.sitterProfile.orderCount || 0),
          sitterResume: sitterUser.sitterProfile.resume || "",
          sitterReviews
        });
      }
      const serviceRecords = sortAsc((await getList("service_records", { orderId: order.id })).map(normalizeRecord), "timestamp");
      const reviewDoc = (await getList("reviews", { orderId: order.id, sitterId: order.selectedSitterId || "__none__" }))[0];
      const involved = currentUser.id === order.ownerId || currentUser.id === order.selectedSitterId;
      const canShowContact = involved && ["MATCHED", "IN_PROGRESS", "COMPLETED"].includes(order.status);
      return ok({
        order,
        owner,
        sitter,
        pets,
        applications,
        serviceRecords,
        canShowContact,
        review: reviewDoc ? normalizeReview(reviewDoc) : null
      });
    }

    const orderRecordsParams = routeParams(req.path, /^\/orders\/([^/]+)\/records$/);
    if (req.method === "GET" && orderRecordsParams) {
      const order = await ensureOrder(orderRecordsParams[0]);
      const involved = currentUser.id === order.ownerId || currentUser.id === order.selectedSitterId;
      if (!involved) return fail("forbidden");
      const records = sortAsc((await getList("service_records", { orderId: order.id })).map(normalizeRecord), "timestamp");
      return ok(records);
    }

    if (req.method === "POST" && orderRecordsParams) {
      const order = await ensureOrder(orderRecordsParams[0]);
      if (order.selectedSitterId !== currentUser.id) return fail("only selected sitter can add records");
      if (!["MATCHED", "IN_PROGRESS"].includes(order.status)) return fail("order status not allowed");
      const recordType = String(req.body.recordType || "TEXT").trim().toUpperCase();
      const normalizedType = ["TEXT", "PHOTO", "VIDEO"].includes(recordType) ? recordType : "TEXT";
      const mediaUrls = Array.isArray(req.body.mediaUrls)
        ? req.body.mediaUrls.map((i) => normalizeImageUrl(i, "")).filter(Boolean)
        : [];
      if (normalizedType !== "TEXT" && mediaUrls.length === 0) return fail("mediaUrls required");
      const id = nextId("record");
      await db.collection("service_records").add({
        data: {
          _id: id,
          orderId: order.id,
          sitterId: currentUser.id,
          recordType: normalizedType,
          mediaUrls,
          timestamp: nowString(),
          description: String(req.body.description || "").trim() || (normalizedType === "TEXT" ? "文字打卡" : "媒体打卡")
        }
      });
      return ok(normalizeRecord(await getById("service_records", id)));
    }

    const reviewParams = routeParams(req.path, /^\/orders\/([^/]+)\/review$/);
    if (req.method === "POST" && reviewParams) {
      const order = await ensureOrder(reviewParams[0]);
      if (order.ownerId !== currentUser.id) return fail("only owner can review");
      if (order.status !== "COMPLETED") return fail("order must be completed");
      if (!order.selectedSitterId) return fail("selected sitter missing");
      const exists = await getList("reviews", { orderId: order.id, sitterId: order.selectedSitterId });
      if (exists.length) return fail("already reviewed");
      const rating = Number(req.body.rating || 0);
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) return fail("invalid rating");
      const id = nextId("review");
      await db.collection("reviews").add({ data: { _id: id, orderId: order.id, orderNo: order.orderNo, sitterId: order.selectedSitterId, ownerId: currentUser.id, ownerName: currentUser.nickName, ownerAvatar: currentUser.avatarUrl || DEFAULT_AVATAR, rating: Number(rating.toFixed(1)), content: String(req.body.content || "").trim(), createTime: nowString() } });
      await updateSitterStats(order.selectedSitterId);
      return ok(normalizeReview(await getById("reviews", id)));
    }

    if (req.method === "GET" && req.path === "/applications/me") {
      const rows = await getList("applications", { sitterId: currentUser.id });
      const data = [];
      for (const row of rows) {
        const order = normalizeOrder(await getById("orders", row.orderId));
        const owner = normalizeUser(await getById("users", order.ownerId));
        data.push({
          id: row._id,
          orderId: row.orderId,
          orderNo: order.orderNo || "-",
          ownerName: owner.nickName || "未知主人",
          serviceTime: order.serviceTime || "-",
          budgetText: order.budget || "-",
          status: order.status || "CANCELLED",
          applyMessage: row.applyMessage || "",
          createTime: row.createTime || ""
        });
      }
      return ok(data);
    }

    if (req.method === "POST" && req.path === "/conversations/open") {
      const orderId = String(req.body.orderId || "").trim();
      const peerId = String(req.body.peerId || "").trim();
      if (!orderId || !peerId) return fail("missing orderId/peerId");
      if (peerId === currentUser.id) return fail("peer invalid");
      const order = await ensureOrder(orderId);
      const canChat = await canOpenConversationByCurrentRole(order, currentUser, peerId);
      if (!canChat) return fail("当前状态不允许和该用户聊天");
      const exists = (await getList("conversations", { orderId, participantIds: _.all([currentUser.id, peerId]) }))[0];
      if (exists) return ok({ conversationId: getDocId(exists) });
      const id = nextId("conv");
      await db.collection("conversations").add({
        data: {
          _id: id,
          id,
          orderId,
          ownerId: order.ownerId,
          sitterId: order.ownerId === currentUser.id ? peerId : currentUser.id,
          participantIds: [currentUser.id, peerId],
          createTime: nowString(),
          schemaVersion: 2
        }
      });
      return ok({ conversationId: id });
    }

    if (req.method === "GET" && req.path === "/conversations") {
      const convs = await getList("conversations", { participantIds: _.all([currentUser.id]) });
      const orderMap = new Map(
        (await Promise.all(
          uniqueIds(convs.map((conv) => conv.orderId)).map(async (orderId) => [
            orderId,
            normalizeOrder(await getById("orders", orderId))
          ])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const peerMap = new Map(
        (await Promise.all(
          uniqueIds(
            convs.map((conv) => ((conv.participantIds || []).find((id) => id !== currentUser.id) || ""))
          ).map(async (peerId) => [peerId, normalizeUser(await getById("users", peerId))])
        )).filter((entry) => entry && entry[1] && entry[1].id)
      );
      const msgGroup = new Map();
      await Promise.all(
        convs.map(async (conv) => {
          const convId = String(getDocId(conv) || "");
          if (!convId) return;
          const rows = sortAsc(
            (await getList("messages", { conversationId: convId })).map((m) => ({
              id: getDocId(m),
              conversationId: convId,
              content: m.content || "",
              messageType: normalizeMessageType(m.messageType),
              sendTime: m.sendTime || ""
            })),
            "sendTime"
          );
          msgGroup.set(convId, rows);
        })
      );

      let appliedOrderSet = new Set();
      if (currentUser.role === "SITTER") {
        appliedOrderSet = new Set(
          (await getList("applications", { sitterId: currentUser.id }))
            .map((row) => String(row.orderId || ""))
            .filter(Boolean)
        );
      }

      const list = [];
      for (const conv of convs) {
        const convId = getDocId(conv);
        if (!convId) continue;
        const peerId = (conv.participantIds || []).find((id) => id !== currentUser.id) || "";
        const peer = peerMap.get(String(peerId)) || normalizeUser({});
        const order = orderMap.get(String(conv.orderId || ""));
        if (!order) continue;
        const canAccess =
          currentUser.role === "OWNER"
            ? order.ownerId === currentUser.id
            : order.selectedSitterId === currentUser.id || appliedOrderSet.has(String(order.id || ""));
        if (!canAccess) continue;
        const msgs = msgGroup.get(String(convId)) || [];
        const last = msgs[msgs.length - 1];
        list.push({
          conversationId: convId,
          orderId: conv.orderId,
          orderNo: order.orderNo || "",
          orderName: order.orderName || "宠物上门照护",
          peerId,
          peerName: peer.nickName || "未知用户",
          peerAvatar: peer.avatarUrl || DEFAULT_AVATAR,
          lastMessage: getMessagePreviewText(last),
          lastTime: last?.sendTime || conv.createTime || ""
        });
      }
      list.sort((a, b) => String(b.lastTime).localeCompare(String(a.lastTime)));
      return ok(list);
    }

    const convParams = routeParams(req.path, /^\/conversations\/([^/]+)$/);
    if (req.method === "GET" && convParams) {
      const id = convParams[0];
      const conv = await getById("conversations", id);
      if (!conv) return fail("conversation not found");
      if (!(conv.participantIds || []).includes(currentUser.id)) return fail("forbidden");
      const convId = getDocId(conv);
      if (!convId) return fail("conversation invalid");
      const peerId = (conv.participantIds || []).find((uid) => uid !== currentUser.id) || "";
      const peer = normalizeUser(await getById("users", peerId));
      const order = normalizeOrder(await getById("orders", conv.orderId));
      const canAccess = await canAccessOrderByCurrentRole(order, currentUser);
      if (!canAccess) return fail("forbidden");
      const messages = sortAsc(
        (await getList("messages", { conversationId: convId })).map((m) => ({
          id: getDocId(m),
          conversationId: m.conversationId,
          senderId: m.senderId,
          content: m.content || "",
          messageType: normalizeMessageType(m.messageType),
          mediaUrl: normalizeImageUrl(m.mediaUrl || "", ""),
          coverUrl: normalizeImageUrl(m.coverUrl || "", ""),
          sendTime: m.sendTime || ""
        })),
        "sendTime"
      );
      return ok({ conversationId: convId, orderId: conv.orderId, orderNo: order.orderNo || "", peerId, peerName: peer.nickName || "未知用户", peerAvatar: peer.avatarUrl || DEFAULT_AVATAR, messages });
    }

    const msgParams = routeParams(req.path, /^\/conversations\/([^/]+)\/messages$/);
    if (req.method === "POST" && msgParams) {
      const conversationId = msgParams[0];
      const conv = await getById("conversations", conversationId);
      if (!conv) return fail("conversation not found");
      if (!(conv.participantIds || []).includes(currentUser.id)) return fail("forbidden");
      const convId = getDocId(conv);
      if (!convId) return fail("conversation invalid");
      const order = normalizeOrder(await getById("orders", conv.orderId));
      const canAccess = await canAccessOrderByCurrentRole(order, currentUser);
      if (!canAccess) return fail("forbidden");
      const messageType = normalizeMessageType(req.body.messageType || "TEXT");
      const content = String(req.body.content || "").trim();
      const mediaUrl = normalizeImageUrl(req.body.mediaUrl || "", "");
      const coverUrl = normalizeImageUrl(req.body.coverUrl || "", "");
      if (messageType === "TEXT" && !content) return fail("content empty");
      if ((messageType === "IMAGE" || messageType === "VIDEO") && !mediaUrl) return fail("mediaUrl empty");
      const id = nextId("msg");
      const sendTime = nowString();
      const senderRole = currentUser.id === order.ownerId ? "OWNER" : "SITTER";
      await db.collection("messages").add({
        data: {
          _id: id,
          id,
          conversationId: convId,
          orderId: order.id,
          ownerId: order.ownerId,
          sitterId: order.selectedSitterId || conv.sitterId || "",
          senderId: currentUser.id,
          senderRole,
          content,
          messageType,
          mediaUrl,
          coverUrl,
          sendTime,
          schemaVersion: 2
        }
      });
      return ok({
        id,
        conversationId: convId,
        senderId: currentUser.id,
        content,
        messageType,
        mediaUrl,
        coverUrl,
        sendTime
      });
    }

    return fail(`route not implemented: ${req.method} ${req.path}`, 404);
  } catch (error) {
    console.error("PAWS_EVENT_ERROR", error);
    return fail(error?.message || "internal error");
  }
};
