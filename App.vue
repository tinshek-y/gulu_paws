<script>
export default {
  onLaunch() {
    console.log("App Launch");
    // #ifdef MP-WEIXIN
    try {
      if (typeof wx !== "undefined" && wx.cloud) {
        wx.cloud.init({
          env: "YOUR_WECHAT_CLOUD_ENV_ID",
          traceUser: true
        });
      } else {
        console.warn("wx.cloud unavailable in current runtime");
      }
    } catch (e) {
      console.warn("wx.cloud.init failed", e);
    }
    // #endif
  },
  onShow() {
    console.log("App Show");
  },
  onHide() {
    console.log("App Hide");
  }
};
</script>

<style>
/* 每个页面公共 css */
page {
  background: transparent;
}
</style>
