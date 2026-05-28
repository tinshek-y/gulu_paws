import type { UserRole } from "../types/paws";

const ROLE_STORAGE_KEY = "current_user_role";
const OWNER_BG = "#F46786";
const SITTER_BG = "#E0BBE4";

const normalizeRole = (role?: string | null): UserRole => {
  return String(role || "").toUpperCase() === "SITTER" ? "SITTER" : "OWNER";
};

export const getRolePageBackground = (role?: string | null) => {
  return normalizeRole(role) === "SITTER" ? SITTER_BG : OWNER_BG;
};

export const readCachedRole = (): UserRole => {
  try {
    return normalizeRole(uni.getStorageSync(ROLE_STORAGE_KEY));
  } catch (e) {
    return "OWNER";
  }
};

export const cacheCurrentRole = (role?: string | null): UserRole => {
  const normalized = normalizeRole(role);
  try {
    uni.setStorageSync(ROLE_STORAGE_KEY, normalized);
  } catch (e) {}
  return normalized;
};

export const applyRolePageBackground = (role?: string | null) => {
  const normalized = role ? normalizeRole(role) : readCachedRole();
  const color = getRolePageBackground(normalized);
  try {
    uni.setBackgroundColor({
      backgroundColor: color,
      backgroundColorTop: color,
      backgroundColorBottom: color
    });
  } catch (e) {}
  return color;
};

export const syncRoleTheme = (role?: string | null) => {
  const normalized = cacheCurrentRole(role);
  applyRolePageBackground(normalized);
  return normalized;
};

