export type UserRole = "OWNER" | "SITTER";
export type CancelByRole = UserRole | "";

export type OrderStatus =
  | "PENDING"
  | "APPLYING"
  | "MATCHED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type PetType = "CAT" | "DOG" | "OTHER";

export interface LocationPoint {
  latitude: number;
  longitude: number;
  address: string;
}

export interface UserProfile {
  id: string;
  nickName: string;
  avatarUrl: string;
  role: UserRole;
  contactWechat: string;
  contactPhone: string;
  location: LocationPoint;
  sitterProfile: {
    score: number;
    orderCount: number;
    resume: string;
  };
}

export interface WechatBindingInfo {
  isBound: boolean;
  openIdMasked: string;
  wxNickName: string;
  wxAvatarUrl: string;
  bindTime: string;
  lastLoginTime: string;
}

export interface SilentLoginResult {
  token: string;
  expiresAt: string;
  user: UserProfile;
  isNewUser: boolean;
}

export interface PetProfile {
  id: string;
  ownerId: string;
  name: string;
  type: PetType;
  avatarUrl: string;
  photoUrls: string[];
  weight: string;
  age: string;
  specialNeeds: string;
}

export interface OrderModel {
  id: string;
  orderNo: string;
  orderName: string;
  orderRemark: string;
  ownerId: string;
  selectedSitterId: string;
  petIds: string[];
  serviceTime: string;
  budget: string;
  locationInfo: string;
  serviceLocation: LocationPoint;
  distanceText: string;
  status: OrderStatus;
  cancelReason?: string;
  cancelByUserId?: string;
  cancelByRole?: CancelByRole;
  cancelTime?: string;
  cancelFromStatus?: OrderStatus | "";
}

export interface ApplicationModel {
  id: string;
  orderId: string;
  sitterId: string;
  applyMessage: string;
  createTime: string;
}

export interface SitterReviewModel {
  id: string;
  orderId: string;
  orderNo: string;
  sitterId: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  rating: number;
  content: string;
  createTime: string;
}

export interface ServiceRecordModel {
  id: string;
  orderId: string;
  sitterId: string;
  recordType: "PHOTO" | "VIDEO" | "TEXT";
  mediaUrls: string[];
  timestamp: string;
  description: string;
}

export interface RequirementCard {
  id: string;
  orderNo: string;
  orderName: string;
  orderRemark: string;
  status: OrderStatus;
  publisherName: string;
  publisherAvatar: string;
  publisherId: string;
  hasApplied: boolean;
  distanceText: string;
  distanceKm: number;
  serviceTime: string;
  petSummary: string;
  budgetText: string;
  serviceLocation: LocationPoint;
  sitterLocation: LocationPoint;
  pets: Array<{
    id: string;
    name: string;
    type: PetType;
    avatarUrl: string;
    coverUrl: string;
  }>;
}

export interface OrderListItem {
  id: string;
  orderNo: string;
  orderName: string;
  orderRemark: string;
  ownerId: string;
  status: OrderStatus;
  serviceTime: string;
  petSummary: string;
  budgetText: string;
  roleHint: string;
  ownerName: string;
  ownerAvatar: string;
  petCoverUrl: string;
  serviceLocation?: LocationPoint;
  distanceText?: string;
  applicantCount?: number;
}

export interface OrderDetail {
  order: OrderModel;
  owner: UserProfile | null;
  sitter: UserProfile | null;
  pets: PetProfile[];
  applications: Array<
    ApplicationModel & {
      sitterName: string;
      sitterAvatar: string;
      sitterScore: number;
      sitterOrderCount: number;
      sitterResume: string;
      sitterReviews: SitterReviewModel[];
    }
  >;
  serviceRecords: ServiceRecordModel[];
  canShowContact: boolean;
  review: SitterReviewModel | null;
}

export interface OwnerHomeRequirementCard {
  id: string;
  orderNo: string;
  orderName: string;
  orderRemark: string;
  status: OrderStatus;
  serviceTime: string;
  serviceLocation: LocationPoint;
  budgetText: string;
  petSummary: string;
  petCoverUrl: string;
  applicantCount: number;
  latestApplicants: Array<{
    sitterId: string;
    sitterName: string;
    sitterAvatar: string;
    applyMessage: string;
    createTime: string;
    distanceText: string;
    sitterLocation: LocationPoint;
  }>;
}

export interface SitterOrderBoard {
  accepted: OrderListItem[];
  applied: OrderListItem[];
  completed: OrderListItem[];
  communicated: ConversationListItem[];
}

export interface ConversationModel {
  id: string;
  orderId: string;
  participantIds: string[];
  createTime: string;
}

export interface ChatMessageModel {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  sendTime: string;
  messageType?: "TEXT" | "IMAGE" | "VIDEO";
  mediaUrl?: string;
  coverUrl?: string;
}

export interface ConversationListItem {
  conversationId: string;
  orderId: string;
  orderNo: string;
  orderName: string;
  peerId: string;
  peerName: string;
  peerAvatar: string;
  lastMessage: string;
  lastTime: string;
}

export interface ConversationDetail {
  conversationId: string;
  orderId: string;
  orderNo: string;
  peerId: string;
  peerName: string;
  peerAvatar: string;
  messages: ChatMessageModel[];
}

export interface CommunityPostModel {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  title: string;
  content: string;
  images: string[];
  likeCount: number;
  commentCount: number;
  createTime: string;
  updateTime: string;
}

export interface AdminProfile {
  id: string;
  username: string;
  displayName: string;
  status: string;
}

export interface AdminAccount extends AdminProfile {
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface AdminLoginResult {
  token: string;
  expiresAt: string;
  admin: AdminProfile;
}

export interface AdminUserListItem {
  id: string;
  nickName: string;
  avatarUrl: string;
  role: UserRole;
  contactWechat: string;
  contactPhone: string;
  location: LocationPoint;
  hasWechatBound: boolean;
  createTime: string;
  updateTime: string;
  stats: {
    petCount: number;
    ownerOrderCount: number;
    sitterApplicationCount: number;
    sitterSelectedCount: number;
    completedServiceCount: number;
    communityPostCount: number;
  };
}

export interface AdminUserDetail {
  user: UserProfile & {
    hasWechatBound: boolean;
    createTime: string;
    updateTime: string;
  };
  pets: PetProfile[];
  summary: {
    ownerOrderCount: number;
    sitterSelectedOrderCount: number;
    sitterApplicationCount: number;
    completedServiceCount: number;
    reviewCount: number;
    communityPostCount: number;
    conversationCount: number;
    messageCount: number;
    petCount: number;
    ownerOrderStatusCount: Record<string, number>;
  };
  recentOwnerOrders: OrderModel[];
  recentSitterOrders: OrderModel[];
  recentApplications: ApplicationModel[];
  recentReviews: SitterReviewModel[];
  recentCommunityPosts: CommunityPostModel[];
}

export interface AdminOrderListItem {
  id: string;
  orderNo: string;
  orderName: string;
  orderRemark: string;
  ownerId: string;
  ownerName: string;
  selectedSitterId: string;
  selectedSitterName: string;
  petIds: string[];
  petNames: string[];
  serviceTime: string;
  budget: string;
  locationInfo: string;
  serviceLocation: LocationPoint;
  status: OrderStatus;
  createTime: string;
  updateTime: string;
}

export interface AdminOrderDetail {
  order: OrderModel & {
    createTime: string;
    updateTime: string;
  };
  owner: UserProfile | null;
  sitter: UserProfile | null;
  pets: PetProfile[];
  stats: {
    applicationCount: number;
    serviceRecordCount: number;
    reviewCount: number;
    conversationCount: number;
  };
}
