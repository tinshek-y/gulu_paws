import type { PawsApi } from "./contracts";
import { getPetTypeLabel } from "./shared";
import { syncRoleTheme } from "../../utils/role-theme";
import { getHitCommunityBlockedKeyword } from "../../utils/community-content-guard";
import type {
  AdminAccount,
  AdminLoginResult,
  AdminOrderDetail,
  AdminOrderListItem,
  AdminProfile,
  AdminUserDetail,
  AdminUserListItem,
  ChatMessageModel,
  CommunityPostModel,
  ConversationDetail,
  ConversationListItem,
  OrderDetail,
  OrderListItem,
  OrderModel,
  OrderStatus,
  OwnerHomeRequirementCard,
  PetProfile,
  RequirementCard,
  ServiceRecordModel,
  SilentLoginResult,
  SitterReviewModel,
  SitterOrderBoard,
  UserProfile,
  WechatBindingInfo
} from "../../types/paws";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  requireAuth?: boolean;
  retryOnUnauthorized?: boolean;
  headers?: Record<string, string>;
}

const API_BASE_URL = "https://YOUR_CLOUDBASE_API_DOMAIN/api/v1";
const AUTH_TOKEN_KEY = "PAWS_AUTH_TOKEN";
const ADMIN_AUTH_TOKEN_KEY = "PAWS_ADMIN_AUTH_TOKEN";
const CURRENT_USER_CACHE_KEY = "PAWS_CURRENT_USER_CACHE";
const CURRENT_USER_CACHE_TTL_MS = 15000;

let authTokenCache = "";
let adminAuthTokenCache = "";
let silentLoginTask: Promise<void> | null = null;
let currentUserMemoryCache: { ts: number; user: UserProfile } | null = null;

const deepClone = <T>(data: T): T => JSON.parse(JSON.stringify(data));

const readCurrentUserCache = () => {
  if (currentUserMemoryCache) return currentUserMemoryCache;
  try {
    const raw = uni.getStorageSync(CURRENT_USER_CACHE_KEY);
    if (!raw || typeof raw !== "object") return null;
    const ts = Number((raw as any).ts || 0);
    const user = (raw as any).user as UserProfile;
    if (!ts || !user) return null;
    currentUserMemoryCache = { ts, user };
    return currentUserMemoryCache;
  } catch (e) {
    return null;
  }
};

const cacheCurrentUser = (user: UserProfile) => {
  const payload = {
    ts: Date.now(),
    user: deepClone(user)
  };
  currentUserMemoryCache = payload;
  try {
    uni.setStorageSync(CURRENT_USER_CACHE_KEY, payload);
  } catch (e) {}
  return payload.user;
};

const clearCurrentUserCache = () => {
  currentUserMemoryCache = null;
  try {
    uni.removeStorageSync(CURRENT_USER_CACHE_KEY);
  } catch (e) {}
};

const detectUploadExt = (filePath: string, apiPath: string) => {
  const clean = String(filePath || "")
    .split("?")[0]
    .toLowerCase();
  if (apiPath === "/files/record-media") {
    if (clean.endsWith(".mp4")) return "mp4";
    if (clean.endsWith(".mov")) return "mov";
    if (clean.endsWith(".m4v")) return "m4v";
  }
  if (clean.endsWith(".png")) return "png";
  if (clean.endsWith(".webp")) return "webp";
  if (clean.endsWith(".jpeg")) return "jpg";
  if (clean.endsWith(".jpg")) return "jpg";
  return apiPath === "/files/record-media" ? "mp4" : "jpg";
};

const readAuthToken = () => {
  if (authTokenCache) return authTokenCache;
  const token = String(uni.getStorageSync(AUTH_TOKEN_KEY) || "").trim();
  authTokenCache = token;
  return token;
};

const writeAuthToken = (token: string) => {
  authTokenCache = String(token || "").trim();
  if (authTokenCache) {
    uni.setStorageSync(AUTH_TOKEN_KEY, authTokenCache);
    return;
  }
  uni.removeStorageSync(AUTH_TOKEN_KEY);
};

const clearAuthToken = () => {
  writeAuthToken("");
  clearCurrentUserCache();
};

const readAdminAuthToken = () => {
  if (adminAuthTokenCache) return adminAuthTokenCache;
  const token = String(uni.getStorageSync(ADMIN_AUTH_TOKEN_KEY) || "").trim();
  adminAuthTokenCache = token;
  return token;
};

const writeAdminAuthToken = (token: string) => {
  adminAuthTokenCache = String(token || "").trim();
  if (adminAuthTokenCache) {
    uni.setStorageSync(ADMIN_AUTH_TOKEN_KEY, adminAuthTokenCache);
    return;
  }
  uni.removeStorageSync(ADMIN_AUTH_TOKEN_KEY);
};

const clearAdminAuthToken = () => {
  writeAdminAuthToken("");
};

const fetchWechatLoginCode = () =>
  new Promise<string>((resolve, reject) => {
    uni.login({
      success: (res) => {
        const code = String((res as any)?.code || "").trim();
        if (!code) {
          reject(new Error("寰俊鐧诲綍code涓虹┖"));
          return;
        }
        resolve(code);
      },
      fail: (error) => reject(error)
    });
  });

const parseServerBody = (raw: any) => {
  let body = raw;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = { code: -1, message: body };
    }
  }
  if (body && typeof body?.body === "string") {
    try {
      body = JSON.parse(body.body);
    } catch (e) {}
  }
  return body || {};
};

const callRequest = (
  path: string,
  method: HttpMethod,
  data?: Record<string, unknown>,
  headers?: Record<string, string>
) =>
  new Promise<{ statusCode: number; body: any }>((resolve, reject) => {
    if (!API_BASE_URL) {
      reject(new Error("REAL API 鏈厤缃細璇峰厛濉啓 API_BASE_URL"));
      return;
    }
    uni.request({
      url: `${API_BASE_URL}${path}`,
      method,
      data,
      header: headers || {},
      dataType: "json",
      success: (res) =>
        resolve({
          statusCode: Number(res.statusCode || 0),
          body: parseServerBody(res.data)
        }),
      fail: (error) => reject(error)
    });
  });

const runSilentLogin = async (payload?: {
  bindUserId?: string;
  nickName?: string;
  avatarUrl?: string;
  forceRebind?: boolean;
}) => {
  const code = await fetchWechatLoginCode();
  const result = await requestRaw<SilentLoginResult>(
    "/auth/silent-login",
    "POST",
    {
      code,
      bindUserId: payload?.bindUserId,
      nickName: payload?.nickName,
      avatarUrl: payload?.avatarUrl,
      forceRebind: Boolean(payload?.forceRebind)
    },
    { requireAuth: false, retryOnUnauthorized: false }
  );
  writeAuthToken(result.token);
  syncRoleTheme(result.user.role);
  cacheCurrentUser(result.user);
  return result;
};

const ensureSilentLogin = async (force = false) => {
  const hasToken = Boolean(readAuthToken());
  if (!force && hasToken) return;
  if (silentLoginTask) {
    await silentLoginTask;
    return;
  }
  silentLoginTask = (async () => {
    try {
      await runSilentLogin();
    } catch (error) {
      console.warn("silent login failed, fallback to legacy mode", error);
      clearAuthToken();
    }
  })();
  try {
    await silentLoginTask;
  } finally {
    silentLoginTask = null;
  }
};

const requestRaw = async <T>(
  path: string,
  method: HttpMethod,
  data?: Record<string, unknown>,
  options?: RequestOptions
): Promise<T> => {
  const requireAuth = options?.requireAuth !== false;
  const retryOnUnauthorized = options?.retryOnUnauthorized !== false;

  if (requireAuth) {
    await ensureSilentLogin(false);
  }

  const token = readAuthToken();
  const headers: Record<string, string> = {
    ...(options?.headers || {})
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await callRequest(path, method, data, headers);
  const body = res.body || {};

  if (res.statusCode >= 200 && res.statusCode < 300 && body.code === 0) {
    return body.data as T;
  }

  if (requireAuth && retryOnUnauthorized && Number(body.code) === 401) {
    clearAuthToken();
    await ensureSilentLogin(true);
    return requestRaw(path, method, data, {
      ...options,
      retryOnUnauthorized: false
    });
  }

  throw new Error(body?.message || `HTTP ${res.statusCode}`);
};

const request = <T>(path: string, method: HttpMethod, data?: Record<string, unknown>) =>
  requestRaw<T>(path, method, data, { requireAuth: true, retryOnUnauthorized: true });

const adminRequestRaw = async <T>(
  path: string,
  method: HttpMethod,
  data?: Record<string, unknown>,
  retryOnUnauthorized = true
): Promise<T> => {
  const token = readAdminAuthToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await callRequest(path, method, data, headers);
  const body = res.body || {};
  if (res.statusCode >= 200 && res.statusCode < 300 && body.code === 0) {
    return body.data as T;
  }
  if (retryOnUnauthorized && Number(body.code) === 401) {
    clearAdminAuthToken();
  }
  throw new Error(body?.message || `HTTP ${res.statusCode}`);
};

const adminRequest = <T>(path: string, method: HttpMethod, data?: Record<string, unknown>) =>
  adminRequestRaw<T>(path, method, data, true);

const CLOUD_FILE_PREFIX = "cloud://";
const CLOUD_TEMP_URL_CACHE_MS = 50 * 60 * 1000;
const MAX_GET_TEMP_FILE_URL_BATCH = 50;
const cloudFileTempUrlCache = new Map<string, { url: string; expireAt: number }>();

const isCloudFileId = (value: unknown): value is string =>
  typeof value === "string" && String(value || "").trim().startsWith(CLOUD_FILE_PREFIX);

const getWxCloud = () => {
  // #ifdef MP-WEIXIN
  const wxAny = (globalThis as any)?.wx;
  if (wxAny?.cloud) {
    return wxAny.cloud;
  }
  // #endif
  return null;
};

const callWxCloudUploadFile = (cloud: any, cloudPath: string, filePath: string) =>
  new Promise<any>((resolve, reject) => {
    try {
      cloud.uploadFile({
        cloudPath,
        filePath,
        success: (res: any) => resolve(res),
        fail: (err: any) => reject(err)
      });
    } catch (e) {
      reject(e);
    }
  });

const callWxCloudGetTempFileURL = (cloud: any, fileList: Array<{ fileID: string; maxAge: number }>) =>
  new Promise<any>((resolve, reject) => {
    try {
      cloud.getTempFileURL({
        fileList,
        success: (res: any) => resolve(res),
        fail: (err: any) => reject(err)
      });
    } catch (e) {
      reject(e);
    }
  });

const getCurrentUserIdForUpload = async () => {
  const cached = readCurrentUserCache();
  if (cached?.user?.id) return String(cached.user.id || "").trim();
  try {
    const user = await request<UserProfile>("/me", "GET");
    const normalized = cacheCurrentUser(user);
    return String(normalized?.id || "").trim();
  } catch (e) {
    return "";
  }
};

const getCloudUploadPathPrefix = (apiPath: string) => {
  if (apiPath === "/files/avatar") return "avatars";
  if (apiPath === "/files/pet-media") return "pets";
  if (apiPath === "/files/record-media") return "service_records";
  return "misc";
};

const sanitizeCloudPathSegment = (value: string) => {
  const cleaned = String(value || "")
    .trim()
    .replace(/[^\u4e00-\u9fa5a-zA-Z0-9_\-!.*]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || "anonymous";
};

const uploadLocalFileByWxCloud = async (filePath: string, apiPath: string) => {
  const cloud = getWxCloud();
  if (!cloud || typeof cloud.uploadFile !== "function") return "";
  const localPath = String(filePath || "").trim();
  if (!localPath) return "";
  const ownerId = sanitizeCloudPathSegment((await getCurrentUserIdForUpload()) || "anonymous");
  const prefix = getCloudUploadPathPrefix(apiPath);
  const ext = detectUploadExt(localPath, apiPath);
  const cloudPath = `${prefix}/${ownerId}/${Date.now()}_${Math.floor(Math.random() * 10000)}.${ext}`;
  const result = await callWxCloudUploadFile(cloud, cloudPath, localPath);
  return String((result as any)?.fileID || "").trim();
};

const chunkArray = <T>(list: T[], size: number) => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) {
    out.push(list.slice(i, i + size));
  }
  return out;
};

const collectCloudFileIds = (node: any, bucket: Set<string>) => {
  if (!node) return;
  if (typeof node === "string") {
    const value = node.trim();
    if (isCloudFileId(value)) bucket.add(value);
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item) => collectCloudFileIds(item, bucket));
    return;
  }
  if (typeof node === "object") {
    Object.keys(node).forEach((key) => collectCloudFileIds(node[key], bucket));
  }
};

const replaceCloudFileIds = (node: any, urlMap: Map<string, string>): any => {
  if (!node) return node;
  if (typeof node === "string") {
    const value = node.trim();
    if (!isCloudFileId(value)) return node;
    return urlMap.get(value) || value;
  }
  if (Array.isArray(node)) return node.map((item) => replaceCloudFileIds(item, urlMap));
  if (typeof node === "object") {
    const out: Record<string, unknown> = {};
    Object.keys(node).forEach((key) => {
      out[key] = replaceCloudFileIds(node[key], urlMap);
    });
    return out;
  }
  return node;
};

const resolveCloudFileIdMap = async (fileIds: string[]) => {
  const map = new Map<string, string>();
  const now = Date.now();
  const pending: string[] = [];
  fileIds.forEach((id) => {
    const key = String(id || "").trim();
    if (!key) return;
    const cached = cloudFileTempUrlCache.get(key);
    if (cached && cached.expireAt > now && cached.url) {
      map.set(key, cached.url);
      return;
    }
    pending.push(key);
  });

  if (!pending.length) return map;

  const cloud = getWxCloud();
  if (!cloud) {
    pending.forEach((id) => map.set(id, id));
    return map;
  }

  const batches = chunkArray([...new Set(pending)], MAX_GET_TEMP_FILE_URL_BATCH);
  for (const batch of batches) {
    try {
      const res = await callWxCloudGetTempFileURL(
        cloud,
        batch.map((fileID) => ({ fileID, maxAge: 60 * 60 }))
      );
      const list = Array.isArray((res as any)?.fileList) ? (res as any).fileList : [];
      list.forEach((item: any) => {
        const fileID = String(item?.fileID || "").trim();
        const tempFileURL = String(item?.tempFileURL || "").trim();
        if (!fileID) return;
        if (Number(item?.status) === 0 && tempFileURL) {
          map.set(fileID, tempFileURL);
          cloudFileTempUrlCache.set(fileID, {
            url: tempFileURL,
            expireAt: Date.now() + CLOUD_TEMP_URL_CACHE_MS
          });
          return;
        }
        map.set(fileID, fileID);
      });
    } catch (e) {
      batch.forEach((id) => map.set(id, id));
    }
  }

  pending.forEach((id) => {
    if (!map.has(id)) map.set(id, id);
  });
  return map;
};

const resolveCloudFileUrlsDeep = async <T>(input: T): Promise<T> => {
  if (!input) return input;
  const idSet = new Set<string>();
  collectCloudFileIds(input, idSet);
  if (!idSet.size) return input;
  const urlMap = await resolveCloudFileIdMap([...idSet]);
  return replaceCloudFileIds(input, urlMap) as T;
};

const requestWithResolvedMedia = async <T>(
  path: string,
  method: HttpMethod,
  data?: Record<string, unknown>
) => {
  const payload = await request<T>(path, method, data);
  return resolveCloudFileUrlsDeep(payload);
};

const adminRequestWithResolvedMedia = async <T>(
  path: string,
  method: HttpMethod,
  data?: Record<string, unknown>
) => {
  const payload = await adminRequest<T>(path, method, data);
  return resolveCloudFileUrlsDeep(payload);
};

const readFileAsBase64 = (filePath: string) =>
  new Promise<string>((resolve, reject) => {
    const fs = (uni as any).getFileSystemManager?.();
    if (!fs || typeof fs.readFile !== "function") {
      reject(new Error("当前平台不支持读取本地文件"));
      return;
    }
    fs.readFile({
      filePath,
      encoding: "base64",
      success: (res: any) => {
        resolve(String(res?.data || ""));
      },
      fail: (err: any) => reject(err)
    });
  });

const getLocalFileSize = (filePath: string) =>
  new Promise<number>((resolve) => {
    uni.getFileInfo({
      filePath,
      success: (res: any) => resolve(Number(res?.size || 0)),
      fail: () => resolve(0)
    });
  });

const CLOUDFUNCTION_REQUEST_BODY_MAX_BYTES = 6 * 1024 * 1024;
const estimateBase64PayloadBytes = (rawBytes: number) => {
  if (!Number.isFinite(rawBytes) || rawBytes <= 0) return 0;
  // base64 ~= 4/3 * raw, plus small JSON envelope overhead
  return Math.ceil(rawBytes / 3) * 4 + 2 * 1024;
};

const mapWxCloudUploadErrorMessage = (error: any, apiPath: string) => {
  const raw = String(error?.errMsg || error?.message || "").trim();
  const lower = raw.toLowerCase();
  const errCode = Number(error?.errCode || 0);

  if (lower.includes("exceed") || errCode === -403001) {
    return apiPath === "/files/record-media"
      ? "Video too large for cloud upload. Please shorten/compress and retry."
      : "Image too large. Please choose a smaller one.";
  }
  if (lower.includes("please call wx.cloud.init first") || lower.includes("cloud api isn't enabled")) {
    return "Cloud API not initialized. Please reopen Mini Program and retry.";
  }
  if (lower.includes("invalid env") || errCode === -501005) {
    return "Cloud environment invalid. Please verify Mini Program is bound to this cloud env.";
  }
  if (
    lower.includes("storage permission denied") ||
    lower.includes("no permission") ||
    errCode === -503002 ||
    errCode === -601004 ||
    errCode === -401001
  ) {
    return "Cloud upload permission denied. Please check cloud storage permissions and env binding.";
  }
  if (apiPath === "/files/record-media") {
    return "Cloud video upload failed, please retry.";
  }
  return raw || "Cloud upload failed";
};

const uploadLocalFile = async (filePath: string, apiPath: string) => {
  const localPath = String(filePath || "").trim();
  if (!localPath) throw new Error("No file selected");
  const isRecordMedia = apiPath === "/files/record-media";
  // 优先走小程序云直传，避免 base64 请求体过大导致 exceed/413
  try {
    const cloudFileId = await uploadLocalFileByWxCloud(localPath, apiPath);
    if (cloudFileId) return cloudFileId;
    if (isRecordMedia) {
      throw new Error("Empty cloud fileID");
    }
    console.warn(`wx.cloud.uploadFile returned empty fileID for ${apiPath}, fallback to base64`);
  } catch (error: any) {
    if (isRecordMedia) {
      console.warn(`wx.cloud.uploadFile failed for ${apiPath}`, error);
      throw new Error(mapWxCloudUploadErrorMessage(error, apiPath));
    }
    console.warn(`wx.cloud.uploadFile failed for ${apiPath}, fallback to base64`, error);
  }
  if (isRecordMedia) {
    throw new Error("Cloud video upload failed, please retry.");
  }

  // 兜底方案：base64 + JSON
  const size = await getLocalFileSize(localPath);
  const maxFileBytes =
    apiPath === "/files/avatar"
      ? 2.5 * 1024 * 1024
      : apiPath === "/files/pet-media"
      ? 3 * 1024 * 1024
      : apiPath === "/files/record-media"
      ? 4.5 * 1024 * 1024
      : 3 * 1024 * 1024;
  if (size > maxFileBytes) {
    if (apiPath === "/files/record-media") {
      throw new Error("Video too large. Please compress and retry.");
    }
    throw new Error("Image too large. Please choose a smaller one.");
  }
  if (apiPath === "/files/record-media") {
    const estimatedPayload = estimateBase64PayloadBytes(size);
    if (estimatedPayload >= CLOUDFUNCTION_REQUEST_BODY_MAX_BYTES) {
      throw new Error("Video too large for fallback upload. Please shorten/compress and retry.");
    }
  }
  let fileBase64 = "";
  try {
    fileBase64 = await readFileAsBase64(localPath);
  } catch (error) {
    console.warn(`read file failed for ${apiPath}`, error);
    if (apiPath === "/files/record-media") {
      throw new Error("Read video failed, please retry");
    }
    throw new Error("Read image failed, please retry");
  }
  if (!fileBase64) {
    if (apiPath === "/files/record-media") {
      throw new Error("Empty video file");
    }
    throw new Error("Empty image file");
  }
  try {
    return await request<string>(apiPath, "POST", {
      fileBase64,
      ext: detectUploadExt(localPath, apiPath)
    });
  } catch (error: any) {
    console.warn(`upload failed for ${apiPath}`, error);
    const message = String(error?.message || "Upload failed");
    const normalized = message.toLowerCase();
    if (
      message.includes("413") ||
      normalized.includes("exceed max request payload size") ||
      normalized.includes("exceed_max_payload_size")
    ) {
      if (apiPath === "/files/record-media") {
        throw new Error("Video too large. Please compress and retry.");
      }
      throw new Error("Image too large. Please compress and retry.");
    }
    throw new Error(message);
  }
};

export const realPawsApi: PawsApi = {
  silentLogin(payload) {
    return runSilentLogin(payload);
  },

  async bindCurrentUserWechatProfile(payload) {
    const current = await request<UserProfile>("/me", "GET");
    const code = await fetchWechatLoginCode();
    const result = await requestRaw<SilentLoginResult>(
      "/auth/wechat/bind",
      "POST",
      {
        code,
        bindUserId: current.id,
        nickName: payload?.nickName,
        avatarUrl: payload?.avatarUrl,
        forceRebind: Boolean(payload?.forceRebind)
      },
      { requireAuth: true, retryOnUnauthorized: true }
    );
    writeAuthToken(result.token);
    syncRoleTheme(result.user.role);
    cacheCurrentUser(result.user);
    return result;
  },

  getWechatBindingInfo() {
    return request<WechatBindingInfo>("/me/wechat-binding", "GET");
  },

  async unbindWechat() {
    return request<{ success: boolean }>("/auth/wechat/unbind", "POST");
  },

  async uploadAvatar(filePath) {
    return uploadLocalFile(filePath, "/files/avatar");
  },

  async uploadPetMedia(filePath) {
    return uploadLocalFile(filePath, "/files/pet-media");
  },

  async uploadRecordMedia(filePath) {
    return uploadLocalFile(filePath, "/files/record-media");
  },

  getCurrentUser: async () => {
    const cached = readCurrentUserCache();
    const now = Date.now();
    if (cached && now - cached.ts <= CURRENT_USER_CACHE_TTL_MS) {
      syncRoleTheme(cached.user.role);
      return deepClone(cached.user);
    }
    const user = await requestWithResolvedMedia<UserProfile>("/me", "GET");
    syncRoleTheme(user.role);
    return deepClone(cacheCurrentUser(user));
  },
  updateCurrentUserProfile: async (payload) => {
    const user = await request<UserProfile>("/me/profile", "PATCH", payload);
    return deepClone(cacheCurrentUser(user));
  },
  updateCurrentUserContact: async (payload) => {
    const user = await request<UserProfile>("/me/contact", "PATCH", payload);
    return deepClone(cacheCurrentUser(user));
  },
  updateCurrentUserLocation: async (payload) => {
    const user = await request<UserProfile>("/me/location", "PATCH", payload);
    return deepClone(cacheCurrentUser(user));
  },
  updateCurrentUserSitterProfile: async (payload) => {
    const user = await request<UserProfile>("/me/sitter-profile", "PATCH", payload);
    return deepClone(cacheCurrentUser(user));
  },
  switchCurrentUserRole: async () => {
    const user = await request<UserProfile>("/me/role/switch", "POST");
    syncRoleTheme(user.role);
    return deepClone(cacheCurrentUser(user));
  },
  setCurrentUserRole: async (role) => {
    const user = await request<UserProfile>("/me/role/set", "POST", { role });
    syncRoleTheme(user.role);
    return deepClone(cacheCurrentUser(user));
  },

  adminLogin: async (payload) => {
    const result = await requestRaw<AdminLoginResult>(
      "/admin/auth/login",
      "POST",
      {
        username: String(payload?.username || "").trim(),
        password: String(payload?.password || "")
      },
      { requireAuth: false, retryOnUnauthorized: false }
    );
    writeAdminAuthToken(result.token);
    return deepClone(result);
  },
  getCurrentAdmin: () => adminRequest<AdminProfile>("/admin/me", "GET"),
  getAdminAccounts: () => adminRequest<AdminAccount[]>("/admin/accounts", "GET"),
  createAdminAccount: (payload) =>
    adminRequest<AdminAccount>("/admin/accounts", "POST", {
      username: String(payload?.username || "").trim(),
      password: String(payload?.password || ""),
      displayName: String(payload?.displayName || "").trim()
    }),
  updateAdminAccount: (adminId, payload) =>
    adminRequest<AdminAccount>(`/admin/accounts/${adminId}`, "PUT", {
      username: String(payload?.username || "").trim(),
      displayName: String(payload?.displayName || "").trim(),
      password: String(payload?.password || ""),
      status: String(payload?.status || "").trim()
    }),
  deleteAdminAccount: (adminId) => adminRequest<{ success: boolean }>(`/admin/accounts/${adminId}`, "DELETE"),
  getAdminUsers: (params) =>
    adminRequest<AdminUserListItem[]>("/admin/users", "GET", {
      keyword: String(params?.keyword || "").trim(),
      role: String(params?.role || "ALL").trim()
    }),
  getAdminUserDetail: (userId) =>
    adminRequestWithResolvedMedia<AdminUserDetail>(`/admin/users/${userId}`, "GET"),
  updateAdminUser: (userId, payload) =>
    adminRequestWithResolvedMedia<UserProfile>(`/admin/users/${userId}`, "PUT", {
      nickName: String(payload?.nickName || "").trim(),
      role: payload?.role || "OWNER",
      contactWechat: String(payload?.contactWechat || "").trim(),
      contactPhone: String(payload?.contactPhone || "").trim(),
      location: payload?.location,
      resume: String(payload?.resume || "").trim()
    }),
  createAdminPet: (userId, payload) =>
    adminRequestWithResolvedMedia<PetProfile>(`/admin/users/${userId}/pets`, "POST", payload),
  updateAdminPet: (userId, petId, payload) =>
    adminRequestWithResolvedMedia<PetProfile>(`/admin/users/${userId}/pets/${petId}`, "PUT", payload),
  deleteAdminPet: (userId, petId) =>
    adminRequest<{ success: boolean }>(`/admin/users/${userId}/pets/${petId}`, "DELETE"),
  getAdminOrders: (params) =>
    adminRequestWithResolvedMedia<AdminOrderListItem[]>("/admin/orders", "GET", {
      keyword: String(params?.keyword || "").trim(),
      status: String(params?.status || "").trim()
    }),
  getAdminOrderDetail: (orderId) =>
    adminRequestWithResolvedMedia<AdminOrderDetail>(`/admin/orders/${orderId}`, "GET"),
  updateAdminOrder: (orderId, payload) =>
    adminRequestWithResolvedMedia<OrderModel>(`/admin/orders/${orderId}`, "PUT", payload),
  deleteAdminOrder: (orderId) =>
    adminRequest<{ success: boolean }>(`/admin/orders/${orderId}`, "DELETE"),
  getAdminCommunityPosts: (params) =>
    adminRequestWithResolvedMedia<CommunityPostModel[]>("/admin/community-posts", "GET", {
      keyword: String(params?.keyword || "").trim()
    }),
  deleteAdminCommunityPost: (postId) =>
    adminRequest<{ success: boolean }>(`/admin/community-posts/${postId}`, "DELETE"),

  getRequirementHall: () => requestWithResolvedMedia<RequirementCard[]>("/home/sitter/requirements", "GET"),
  getOwnerHomeRequirements: () =>
    requestWithResolvedMedia<OwnerHomeRequirementCard[]>("/home/owner/requirements", "GET"),
  getSitterHomeRequirements: () =>
    requestWithResolvedMedia<RequirementCard[]>("/home/sitter/requirements", "GET"),
  applyOrder: (orderId, applyMessage) =>
    request<{ success: boolean }>(`/orders/${orderId}/apply`, "POST", { applyMessage }),

  getMyPets: () => requestWithResolvedMedia<PetProfile[]>("/pets", "GET"),
  getPetById: (petId) => requestWithResolvedMedia<PetProfile | null>(`/pets/${petId}`, "GET"),
  savePet: (payload) => {
    if (payload.id) {
      return requestWithResolvedMedia<PetProfile>(`/pets/${payload.id}`, "PUT", payload);
    }
    return requestWithResolvedMedia<PetProfile>("/pets", "POST", payload);
  },
  deletePet: (petId) => request<{ success: boolean }>(`/pets/${petId}`, "DELETE"),

  createOrder: (payload) => request<OrderModel>("/orders", "POST", payload),
  updateOrder: (orderId, payload) => request<OrderModel>(`/orders/${orderId}`, "PUT", payload),

  getOrderList: () => requestWithResolvedMedia<OrderListItem[]>("/orders", "GET"),
  getOwnerOrderList: () => requestWithResolvedMedia<OrderListItem[]>("/orders/owner", "GET"),
  getSitterOrderBoard: () => requestWithResolvedMedia<SitterOrderBoard>("/orders/sitter/board", "GET"),
  getOrderDetail: (orderId) => requestWithResolvedMedia<OrderDetail>(`/orders/${orderId}`, "GET"),
  confirmSitter: (orderId, sitterId) =>
    request<OrderModel>(`/orders/${orderId}/confirm`, "POST", { sitterId }),
  updateOrderStatus: (orderId, status, payload) =>
    request<OrderModel>(`/orders/${orderId}/status`, "PATCH", {
      status: status as OrderStatus,
      cancelReason: payload?.cancelReason || ""
    }),
  createOrderReview: (orderId, payload) =>
    requestWithResolvedMedia<SitterReviewModel>(`/orders/${orderId}/review`, "POST", payload),
  createOrderServiceRecord: (orderId, payload) =>
    requestWithResolvedMedia<ServiceRecordModel>(`/orders/${orderId}/records`, "POST", payload),

  getMyApplications: () =>
    request<
      Array<{
        id: string;
        orderId: string;
        orderNo: string;
        ownerName: string;
        serviceTime: string;
        budgetText: string;
        status: OrderStatus;
        applyMessage: string;
        createTime: string;
      }>
    >("/applications/me", "GET"),

  openConversation: (orderId, peerId) =>
    request<{ conversationId: string }>(`/conversations/open`, "POST", {
      orderId,
      peerId
    }),
  getConversationList: () => requestWithResolvedMedia<ConversationListItem[]>("/conversations", "GET"),
  getConversationDetail: (conversationId) =>
    requestWithResolvedMedia<ConversationDetail>(`/conversations/${conversationId}`, "GET"),
  sendMessage: (conversationId, payload) =>
    requestWithResolvedMedia<ChatMessageModel>(`/conversations/${conversationId}/messages`, "POST", {
      content: String(payload?.content || ""),
      messageType: payload?.messageType || "TEXT",
      mediaUrl: String(payload?.mediaUrl || ""),
      coverUrl: String(payload?.coverUrl || "")
    }),
  getCommunityPosts: (params) =>
    requestWithResolvedMedia<CommunityPostModel[]>("/community/posts", "GET", {
      page: Number(params?.page || 1),
      pageSize: Number(params?.pageSize || 20)
    }),
  getCommunityPostById: (postId) =>
    requestWithResolvedMedia<CommunityPostModel | null>(`/community/posts/${postId}`, "GET"),
  createCommunityPost: (payload) =>
    (() => {
      const title = String(payload?.title || "");
      const content = String(payload?.content || "");
      const hitKeyword = getHitCommunityBlockedKeyword(`${title}\n${content}`);
      if (hitKeyword) {
        throw new Error("鍙戦€佺殑甯栧瓙鍐呭涓嶅悎瑙勶紝璇蜂慨鏀瑰悗閲嶈瘯");
      }
      return requestWithResolvedMedia<CommunityPostModel>("/community/posts", "POST", {
        title,
        content,
        images: Array.isArray(payload?.images) ? payload.images : []
      });
    })(),
  cleanupDevTempMedia: () =>
    request<{
      users: number;
      pets: number;
      communityPosts: number;
      serviceRecords: number;
      messages: number;
      total: number;
    }>("/maintenance/cleanup-dev-temp-media", "POST"),

  getPetTypeLabel
};

