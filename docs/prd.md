
# PRD: 邻里宠托 (PawsConnect) - 个人开发者开源版

## 1. 项目概述 (Project Overview)

* **项目名称**: PawsConnect (邻里宠托)
* **项目定位**: 基于 LBS 的宠物上门喂养“信息撮合社区 + 履约打卡工具”。平台不参与资金交易，仅提供供需匹配与服务过程的记录监督。
* **平台**: 微信小程序 (纯个人主体，无微信支付，无手机号快捷获取权限)
* **技术栈**:
* 前端: Uni-app (Vue3 组合式 API) + TypeScript + uView UI / uni-ui
* 后端: 微信小程序云开发 (CloudBase) -> 云函数 (Node.js) + 云数据库 (NoSQL) + 云存储



## 2. 核心状态机设计 (State Machine)

AI 需严格依据以下订单 (`order_status`) 状态机编写业务流转逻辑：

1. `PENDING`: 招募中 (主人发布需求与预算，等待托管师申请)
2. `APPLYING`: 选人中 (有托管师提交了接单申请，主人正在挑选)
3. `MATCHED`: 撮合成功 (主人确认人选，系统解锁并展示双方联系方式，双方转入线下沟通与结算)
4. `IN_PROGRESS`: 服务打卡中 (托管师到达现场，使用小程序进行拍照/视频打卡)
5. `COMPLETED`: 服务结束 (托管师确认结束，系统生成打卡日记，主人填写星级评价)
6. `CANCELLED`: 已取消 (匹配前主人主动取消，或超时未匹配)

## 3. 数据库集合设计 (Database Schema)

*请 AI 严格按照以下集合 (Collections) 结构编写云函数和 TS 类型定义。注意规避支付相关字段。*

* **`users` 集合** (用户基础与联系信息)
* `_id`, `_openid` (核心静默鉴权标识)
* `role` (Enum: 'OWNER', 'SITTER')
* `nickName`, `avatarUrl` (用户手动填写或使用微信头像昵称填写能力)
* `contact_wechat` (String: 手动填写的微信号，仅在 MATCHED 状态后对交易对象展示)
* `location` (GeoPoint: 经纬度，用于 LBS 计算)
* `sitter_profile` (Object: 经验介绍、历史评分、接单量，仅 SITTER 有效)


* **`pets` 集合** (宠物档案)
* `_id`, `owner_id` (关联 users._id)
* `name`, `type` (猫/狗/其他), `weight`, `age`, `special_needs`


* **`orders` 集合** (需求与撮合单)
* `_id`, `order_no`
* `owner_id`, `selected_sitter_id` (初始为空，匹配成功后写入)
* `pet_ids` (Array: 关联的宠物 ID 列表)
* `service_time` (Date: 期望上门时间)
* `budget` (String: 预期预算，例如 "50元/次"，纯文本展示)
* `location_info` (Object: 门牌号地址，仅 MATCHED 后对接单人展示)
* `status` (Number/Enum: 参考状态机)


* **`applications` 集合** (接单申请表 - 新增)
* `_id`, `order_id`, `sitter_id`
* `apply_message` (String: 托管师的打招呼留言)
* `create_time`


* **`service_records` 集合** (履约打卡记录)
* `_id`, `order_id`, `sitter_id`
* `record_type` (Enum: 'PHOTO', 'VIDEO', 'TEXT')
* `media_urls` (Array: 云存储文件路径)
* `timestamp`, `description`



## 4. 核心功能模块划分 (Feature Modules)

### 模块 A: 弱授权鉴权 (Auth)

* **A1. 静默建档**: `wx.login` 获取 code，云函数静默换取 openid 并注册用户文档。
* **A2. 资料完善**: 提供表单让用户手动输入昵称、上传头像、填写微信号作为隐私联系方式。

### 模块 B: 信息撮合 (Matchmaking)

* **B1. 需求大厅**: 托管师基于 LBS 距离查看附近的 `PENDING` 需求，点击“申请接单”写入 `applications` 集合。
* **B2. 双向确认**: 主人查看申请列表，查阅托管师资料。点击“确认Ta”后，将订单流转为 `MATCHED`。
* **B3. 破冰展示**: 订单进入 `MATCHED` 后，前端界面向双方展示对方预留的 `contact_wechat`，提示双方加微信沟通线下定金。

### 模块 C: 履约打卡工具 (Check-in Tool)

* **C1. 现场打卡**: 订单状态流转为 `IN_PROGRESS`，托管师调用相机拍照/录像，上传至微信云存储，写入 `service_records`。
* **C2. 实时日记**: 主人端实时拉取该订单的 `service_records` 列表，以时间轴形式渲染“留守日记”。
* **C3. 信用沉淀**: 服务流转至 `COMPLETED`，主人提交星级评价，触发云函数更新对应托管师的 `sitter_profile.score`。

## 5. AI 开发分步执行计划 (Execution Plan)

*(对 AI 的提示：请严格按照以下阶段逐步沟通与输出代码。)*

* **Phase 1**: 项目初始化，搭建 Uni-app (Vue3) 基础结构，完成基于 OpenID 的静默登录逻辑。
* **Phase 2**: 云数据库集合初始化，编写完善个人资料（尤其是手动填写微信号）的前后端逻辑。
* **Phase 3**: 开发宠物档案 CRUD 和 LBS 需求大厅展示。
* **Phase 4**: 编写撮合引擎：申请接单 -> 主人确认 -> 状态变更与联系方式解锁。
* **Phase 5**: 开发服务打卡模块：图片/视频上传至云存储，打卡时间轴渲染与最终评价机制。

---

## 6. 后端接口清单（Front/Back 分离）

### 6.1 统一约定
- Base URL: `/api/v1`
- 认证：`Authorization: Bearer <token>`（token 由静默登录签发）
- 统一响应：`{ code: 0, message: "ok", data: ... }`

### 6.2 Auth / 用户
| 方法 | 路径 | 说明 | 关键请求字段 | 关键返回字段 |
|---|---|---|---|---|
| POST | `/auth/silent-login` | `wx.login` code 换 openid 并静默建档 | `code` | `token`, `user` |
| GET | `/me` | 获取当前用户资料 | - | `UserProfile` |
| PATCH | `/me/profile` | 更新昵称头像 | `nickName`, `avatarUrl` | `UserProfile` |
| PATCH | `/me/contact` | 更新联系方式 | `contactWechat`, `contactPhone` | `UserProfile` |
| PATCH | `/me/location` | 更新用户地址与坐标 | `latitude`, `longitude`, `address` | `UserProfile` |
| POST | `/me/role/switch` | 切换身份（主人/托管师） | - | `UserProfile` |

### 6.3 宠物档案（仅 OWNER）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/pets` | 获取我的宠物列表 |
| GET | `/pets/:petId` | 获取宠物详情 |
| POST | `/pets` | 新建宠物 |
| PUT | `/pets/:petId` | 编辑宠物 |
| DELETE | `/pets/:petId` | 删除宠物 |

### 6.4 首页与订单
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/home/owner/requirements` | 主人首页：我发布需求 + 申请者摘要 + 距离 |
| GET | `/home/sitter/requirements` | 托管师首页：附近需求 + 距离 + 地图点位 |
| POST | `/orders` | 主人发布需求（含 `serviceLocation`） |
| POST | `/orders/:orderId/apply` | 托管师申请接单 |
| GET | `/orders/owner` | 主人订单列表 |
| GET | `/orders/sitter/board` | 托管师订单看板（已承接/已申请） |
| GET | `/orders/:orderId` | 订单详情 |
| POST | `/orders/:orderId/confirm` | 主人确认托管师 |
| PATCH | `/orders/:orderId/status` | 更新订单状态 |
| GET | `/applications/me` | 我的申请列表（托管师） |

### 6.5 聊天与履约
| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/conversations/open` | 订单维度发起/复用会话 |
| GET | `/conversations` | 会话列表 |
| GET | `/conversations/:conversationId` | 会话详情 |
| POST | `/conversations/:conversationId/messages` | 发送消息 |
| GET | `/orders/:orderId/records` | 履约打卡列表 |
| POST | `/orders/:orderId/records` | 新增打卡（图/文/视频） |

## 7. 数据库字段与约束（Collections + Constraints）

> 建议使用 Mongo/CloudBase 集合；若使用 MySQL，可等价映射为表结构。

### 7.1 `users`
- 字段
  - `_id` (string, PK)
  - `_openid` (string, unique, not null)
  - `role` (enum: `OWNER`/`SITTER`, not null, default `OWNER`)
  - `nickName` (string, not null)
  - `avatarUrl` (string)
  - `contactWechat` (string, nullable)
  - `contactPhone` (string, nullable)
  - `location` (object)
    - `latitude` (number, not null)
    - `longitude` (number, not null)
    - `address` (string, not null)
  - `sitterProfile` (object)
    - `score` (number, default 5)
    - `orderCount` (int, default 0)
  - `createdAt`, `updatedAt` (datetime)
- 约束
  - unique index: `_openid`
  - index: `role`, `location`（地理索引）

### 7.2 `pets`
- 字段
  - `_id` (string, PK)
  - `ownerId` (string, ref `users._id`, not null)
  - `name` (string, not null)
  - `type` (enum: `CAT`/`DOG`/`OTHER`, not null)
  - `avatarUrl` (string, not null)
  - `photoUrls` (array<string>, min 1)
  - `weight` (string)
  - `age` (string)
  - `specialNeeds` (string)
  - `createdAt`, `updatedAt`
- 约束
  - index: `ownerId`
  - 业务约束：仅 `OWNER` 可增删改查自己的宠物

### 7.3 `orders`
- 字段
  - `_id` (string, PK)
  - `orderNo` (string, unique, not null)
  - `ownerId` (string, ref `users._id`, not null)
  - `selectedSitterId` (string, ref `users._id`, nullable)
  - `petIds` (array<string>, ref `pets._id`, min 1)
  - `serviceTime` (string/datetime range, not null)
  - `budget` (string, not null)
  - `serviceLocation` (object)
    - `latitude` (number, not null)
    - `longitude` (number, not null)
    - `address` (string, not null)
  - `locationInfo` (string, 冗余地址文案)
  - `status` (enum: `PENDING`/`APPLYING`/`MATCHED`/`IN_PROGRESS`/`COMPLETED`/`CANCELLED`)
  - `createdAt`, `updatedAt`
- 约束
  - unique index: `orderNo`
  - index: `ownerId + status`, `selectedSitterId + status`, `serviceLocation`（地理索引）
  - 状态流转约束：
    - `PENDING -> APPLYING/MATCHED/CANCELLED`
    - `APPLYING -> MATCHED/CANCELLED`
    - `MATCHED -> IN_PROGRESS/CANCELLED`
    - `IN_PROGRESS -> COMPLETED`
    - `COMPLETED/CANCELLED` 不可逆

### 7.4 `applications`
- 字段
  - `_id` (string, PK)
  - `orderId` (string, ref `orders._id`, not null)
  - `sitterId` (string, ref `users._id`, not null)
  - `applyMessage` (string, not null)
  - `createTime` (datetime, not null)
- 约束
  - unique composite index: `(orderId, sitterId)`（同一托管师不可重复申请同一单）
  - index: `sitterId + createTime`, `orderId + createTime`
  - 业务约束：仅 `PENDING/APPLYING` 可申请，且 `sitterId != ownerId`

### 7.5 `conversations`
- 字段
  - `_id` (string, PK)
  - `orderId` (string, ref `orders._id`, not null)
  - `participantIds` (array<string>, length = 2, not null)
  - `createTime`, `updatedAt`
- 约束
  - unique key（逻辑）：`orderId + sorted(participantIds)`
  - 业务约束：
    - 匹配前：仅 `owner` 与“已申请该单”的 `sitter` 可聊
    - 匹配后：仅 `owner` 与“已确认托管师”可聊

### 7.6 `messages`
- 字段
  - `_id` (string, PK)
  - `conversationId` (string, ref `conversations._id`, not null)
  - `senderId` (string, ref `users._id`, not null)
  - `content` (string, not null)
  - `sendTime` (datetime, not null)
- 约束
  - index: `conversationId + sendTime`
  - 业务约束：`senderId` 必须属于该会话 `participantIds`

### 7.7 `service_records`
- 字段
  - `_id` (string, PK)
  - `orderId` (string, ref `orders._id`, not null)
  - `sitterId` (string, ref `users._id`, not null)
  - `recordType` (enum: `PHOTO`/`VIDEO`/`TEXT`, not null)
  - `mediaUrls` (array<string>)
  - `description` (string)
  - `timestamp` (datetime, not null)
- 约束
  - index: `orderId + timestamp`
  - 业务约束：仅订单已匹配且对应托管师可写入打卡记录

### 7.8 隐私与可见性约束
- `contactWechat/contactPhone` 仅在订单 `MATCHED` 及之后，且当前用户为该订单 owner/sitter 时返回。
- 公开列表（首页、需求大厅）仅返回必要信息，不返回完整手机号和微信号。
- 地图坐标默认最小化暴露：需求大厅可做脱敏（例如四舍五入到小区级）。
