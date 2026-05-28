import App from "./App";
import { createSSRApp } from "vue";
import { applyRolePageBackground } from "./utils/role-theme";

export function createApp() {
  const app = createSSRApp(App);
  applyRolePageBackground();
  return {
    app
  };
}
