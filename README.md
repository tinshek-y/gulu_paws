# Yuki Paws

Yuki Paws is a uni-app / Vue 3 WeChat Mini Program for neighborhood pet care matching.

It supports owner demand publishing, sitter applications, order status tracking, in-app chat, pet profiles, service check-ins with media, community posts, and basic admin management.

## Tech Stack

- Frontend: uni-app, Vue 3, TypeScript-style modules
- Backend: WeChat CloudBase cloud function, cloud database, cloud storage
- Target platform: WeChat Mini Program

## Main Directories

- `pages/`: Mini Program pages
- `services/`: API client and mock/real API implementations
- `utils/`: Shared frontend helpers
- `types/`: Shared TypeScript data models
- `cloudfunctions/pawsApiEvent/`: CloudBase API cloud function
- `docs/`: Product and data documentation

## Configuration

Sensitive runtime values are intentionally not committed.

Before running or deploying, replace the public placeholders or configure your own private values:

- `manifest.json`: WeChat Mini Program appid
- `project.config.json`: WeChat Mini Program appid
- `App.vue`: WeChat CloudBase environment id
- `services/paws-api/real.ts`: deployed API base URL
- Cloud function environment variables:
  - `AUTH_TOKEN_SECRET`
  - `ADMIN_DEFAULT_PASSWORD`
  - `WECHAT_APP_ID`
  - `WECHAT_APP_SECRET`

Do not commit real secrets, private app ids, cloud endpoints, or local private config files.

## Run

Open the project root directly in HBuilderX or WeChat Developer Tools. The repository root is the project root; there is no extra outer folder required.

For backend deployment, deploy `cloudfunctions/pawsApiEvent` to your own WeChat CloudBase environment and set the environment variables above.

