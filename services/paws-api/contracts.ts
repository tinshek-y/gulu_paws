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
  LocationPoint,
  PetProfile,
  PetType,
  RequirementCard,
  ServiceRecordModel,
  SilentLoginResult,
  SitterReviewModel,
  SitterOrderBoard,
  UserProfile,
  WechatBindingInfo
} from "../../types/paws";

export interface PawsApi {
  silentLogin(payload?: {
    bindUserId?: string;
    nickName?: string;
    avatarUrl?: string;
    forceRebind?: boolean;
  }): Promise<SilentLoginResult>;
  bindCurrentUserWechatProfile(payload?: {
    nickName?: string;
    avatarUrl?: string;
    forceRebind?: boolean;
  }): Promise<SilentLoginResult>;
  getWechatBindingInfo(): Promise<WechatBindingInfo>;
  unbindWechat(): Promise<{ success: boolean }>;

  uploadAvatar(filePath: string): Promise<string>;
  uploadPetMedia(filePath: string): Promise<string>;
  uploadRecordMedia(filePath: string): Promise<string>;
  getCurrentUser(): Promise<UserProfile>;
  updateCurrentUserProfile(payload: { nickName: string; avatarUrl?: string }): Promise<UserProfile>;
  updateCurrentUserContact(payload: { contactWechat: string; contactPhone: string }): Promise<UserProfile>;
  updateCurrentUserLocation(payload: LocationPoint): Promise<UserProfile>;
  updateCurrentUserSitterProfile(payload: { resume: string }): Promise<UserProfile>;
  switchCurrentUserRole(): Promise<UserProfile>;
  setCurrentUserRole(role: "OWNER" | "SITTER"): Promise<UserProfile>;

  adminLogin(payload: { username: string; password: string }): Promise<AdminLoginResult>;
  getCurrentAdmin(): Promise<AdminProfile>;
  getAdminAccounts(): Promise<AdminAccount[]>;
  createAdminAccount(payload: { username: string; password: string; displayName?: string }): Promise<AdminAccount>;
  updateAdminAccount(
    adminId: string,
    payload: { username: string; displayName?: string; password?: string; status?: string }
  ): Promise<AdminAccount>;
  deleteAdminAccount(adminId: string): Promise<{ success: boolean }>;
  getAdminUsers(params?: { keyword?: string; role?: "ALL" | "OWNER" | "SITTER" }): Promise<AdminUserListItem[]>;
  getAdminUserDetail(userId: string): Promise<AdminUserDetail>;
  updateAdminUser(
    userId: string,
    payload: {
      nickName: string;
      role: "OWNER" | "SITTER";
      contactWechat: string;
      contactPhone: string;
      location: LocationPoint;
      resume?: string;
    }
  ): Promise<UserProfile>;
  createAdminPet(
    userId: string,
    payload: {
      name: string;
      type: PetType;
      avatarUrl: string;
      photoUrls: string[];
      weight: string;
      age: string;
      specialNeeds: string;
    }
  ): Promise<PetProfile>;
  updateAdminPet(
    userId: string,
    petId: string,
    payload: {
      name: string;
      type: PetType;
      avatarUrl: string;
      photoUrls: string[];
      weight: string;
      age: string;
      specialNeeds: string;
    }
  ): Promise<PetProfile>;
  deleteAdminPet(userId: string, petId: string): Promise<{ success: boolean }>;
  getAdminOrders(params?: { keyword?: string; status?: string }): Promise<AdminOrderListItem[]>;
  getAdminOrderDetail(orderId: string): Promise<AdminOrderDetail>;
  updateAdminOrder(
    orderId: string,
    payload: {
      orderName: string;
      orderRemark: string;
      ownerId: string;
      selectedSitterId: string;
      petIds: string[];
      serviceTime: string;
      budget: string;
      locationInfo: string;
      serviceLocation: LocationPoint;
      status: OrderStatus;
    }
  ): Promise<OrderModel>;
  deleteAdminOrder(orderId: string): Promise<{ success: boolean }>;
  getAdminCommunityPosts(params?: { keyword?: string }): Promise<CommunityPostModel[]>;
  deleteAdminCommunityPost(postId: string): Promise<{ success: boolean }>;

  getRequirementHall(): Promise<RequirementCard[]>;
  getOwnerHomeRequirements(): Promise<OwnerHomeRequirementCard[]>;
  getSitterHomeRequirements(): Promise<RequirementCard[]>;
  applyOrder(orderId: string, applyMessage: string): Promise<{ success: boolean }>;

  getMyPets(): Promise<PetProfile[]>;
  getPetById(petId: string): Promise<PetProfile | null>;
  savePet(payload: {
    id?: string;
    name: string;
    type: PetType;
    avatarUrl: string;
    photoUrls: string[];
    weight: string;
    age: string;
    specialNeeds: string;
  }): Promise<PetProfile>;
  deletePet(petId: string): Promise<{ success: boolean }>;

  createOrder(payload: {
    orderName: string;
    orderRemark: string;
    petIds: string[];
    serviceTime: string;
    budget: string;
    serviceLocation: LocationPoint;
  }): Promise<OrderModel>;
  updateOrder(
    orderId: string,
    payload: {
      orderName: string;
      orderRemark: string;
      petIds: string[];
      serviceTime: string;
      budget: string;
      serviceLocation: LocationPoint;
    }
  ): Promise<OrderModel>;

  getOrderList(): Promise<OrderListItem[]>;
  getOwnerOrderList(): Promise<OrderListItem[]>;
  getSitterOrderBoard(): Promise<SitterOrderBoard>;
  getOrderDetail(orderId: string): Promise<OrderDetail>;
  confirmSitter(orderId: string, sitterId: string): Promise<OrderModel>;
  updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    payload?: {
      cancelReason?: string;
    }
  ): Promise<OrderModel>;
  createOrderReview(
    orderId: string,
    payload: { rating: number; content: string }
  ): Promise<SitterReviewModel>;
  createOrderServiceRecord(
    orderId: string,
    payload: {
      recordType: "TEXT" | "PHOTO" | "VIDEO";
      mediaUrls?: string[];
      description?: string;
    }
  ): Promise<ServiceRecordModel>;

  getMyApplications(): Promise<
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
  >;

  openConversation(orderId: string, peerId: string): Promise<{ conversationId: string }>;
  getConversationList(): Promise<ConversationListItem[]>;
  getConversationDetail(conversationId: string): Promise<ConversationDetail>;
  sendMessage(
    conversationId: string,
    payload: {
      content?: string;
      messageType?: "TEXT" | "IMAGE" | "VIDEO";
      mediaUrl?: string;
      coverUrl?: string;
    }
  ): Promise<ChatMessageModel>;
  getCommunityPosts(params?: { page?: number; pageSize?: number }): Promise<CommunityPostModel[]>;
  getCommunityPostById(postId: string): Promise<CommunityPostModel | null>;
  createCommunityPost(payload: {
    title?: string;
    content: string;
    images?: string[];
  }): Promise<CommunityPostModel>;
  cleanupDevTempMedia(): Promise<{
    users: number;
    pets: number;
    communityPosts: number;
    serviceRecords: number;
    messages: number;
    total: number;
  }>;

  getPetTypeLabel(type: PetType): string;
}
