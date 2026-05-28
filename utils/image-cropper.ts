const buildCropEventToken = () => `image_crop_${Date.now()}_${Math.floor(Math.random() * 100000)}`;

export const openManualImageCropper = (src: string, size = 512) =>
  new Promise<string>((resolve, reject) => {
    const cleanSrc = String(src || "").trim();
    if (!cleanSrc) {
      reject(new Error("empty image source"));
      return;
    }

    const token = buildCropEventToken();
    const eventName = token;
    const onDone = (payload: any) => {
      uni.$off(eventName, onDone as any);
      const path = String(payload?.path || "").trim();
      if (!path) {
        reject(new Error("crop cancelled"));
        return;
      }
      resolve(path);
    };

    uni.$on(eventName, onDone as any);
    uni.navigateTo({
      url: `/pages/common/image-cropper?src=${encodeURIComponent(cleanSrc)}&size=${encodeURIComponent(
        String(size || 512)
      )}&token=${encodeURIComponent(token)}`,
      fail: (error) => {
        uni.$off(eventName, onDone as any);
        reject(error as any);
      }
    });
  });

