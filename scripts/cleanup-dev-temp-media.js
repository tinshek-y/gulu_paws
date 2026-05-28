const { pawsApi } = require("../services/paws-api");

(async () => {
  try {
    const result = await pawsApi.cleanupDevTempMedia();
    console.log("cleanup-dev-temp-media result:", JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("cleanup-dev-temp-media failed:", error?.message || error);
    process.exitCode = 1;
  }
})();
