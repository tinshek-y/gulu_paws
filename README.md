# Yuki Paws

Yuki Paws 是一个基于 uni-app / Vue 3 的微信小程序项目，用于邻里宠物上门喂养撮合。

项目支持主人发布喂养需求、托管师申请接单、订单状态流转、站内聊天、宠物档案管理、服务图文/视频打卡、社区发帖，以及基础后台管理。

## 技术栈

- 前端：uni-app、Vue 3、TypeScript 风格模块
- 后端：微信云开发 CloudBase 云函数、云数据库、云存储
- 目标平台：微信小程序

## 主要目录

- `pages/`：小程序页面
- `services/`：接口客户端，以及 mock/real 两套接口实现
- `utils/`：前端公共工具
- `types/`：共享数据类型
- `cloudfunctions/pawsApiEvent/`：CloudBase API 云函数
- `docs/`：产品和数据说明文档

## 配置说明

敏感运行配置不会提交到仓库。

运行或部署前，请替换公开占位符，或在自己的环境中配置私有值：

- `manifest.json`：微信小程序 appid
- `project.config.json`：微信小程序 appid
- `App.vue`：微信 CloudBase 环境 ID
- `services/paws-api/real.ts`：已部署的 API 基础地址
- 云函数环境变量：
  - `AUTH_TOKEN_SECRET`
  - `ADMIN_DEFAULT_PASSWORD`
  - `WECHAT_APP_ID`
  - `WECHAT_APP_SECRET`

请不要提交真实密钥、私有 appid、云服务地址或本地私有配置文件。

## 运行方式

直接用 HBuilderX 或微信开发者工具打开项目根目录即可。仓库根目录就是项目根目录，不需要再套一层外部文件夹。

后端部署时，将 `cloudfunctions/pawsApiEvent` 部署到你自己的微信 CloudBase 环境，并配置上面列出的环境变量。

