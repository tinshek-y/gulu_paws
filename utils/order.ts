import type { OrderStatus } from "../types/paws";

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "招募中",
  APPLYING: "选人中",
  MATCHED: "已匹配",
  IN_PROGRESS: "服务中",
  COMPLETED: "已完成",
  CANCELLED: "已取消"
};

const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  PENDING: "#2F80ED",
  APPLYING: "#F59E0B",
  MATCHED: "#10B981",
  IN_PROGRESS: "#3B82F6",
  COMPLETED: "#6366F1",
  CANCELLED: "#9CA3AF"
};

export const getOrderStatusLabel = (status: OrderStatus) => ORDER_STATUS_LABEL[status];

export const getOrderStatusColor = (status: OrderStatus) => ORDER_STATUS_COLOR[status];
