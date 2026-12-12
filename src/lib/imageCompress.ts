const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB raw input ceiling
const MAX_COMPRESSED_DATA_URL_CHARS = 295_000; // Strict < 300KB ceiling for Firestore

/**
 * Validates MIME type (JPEG/PNG/WebP) and raw file size, then compresses an uploaded
 * screenshot in the browser using an HTML5 <canvas> to under 300KB for Firestore storage.
 */
export async function compressScreenshotToDataUrl(
  file: File,
  maxWidth = 900,
  quality = 0.7
): Promise<string> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('INVALID_MIME_TYPE');
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('RAW_FILE_TOO_LARGE');
  }

  const maxHeight = 1400;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;

        if (targetWidth > maxWidth) {
          const ratio = maxWidth / targetWidth;
          targetWidth = maxWidth;
          targetHeight = Math.round(targetHeight * ratio);
        }

        if (targetHeight > maxHeight) {
          const ratio = maxHeight / targetHeight;
          targetHeight = maxHeight;
          targetWidth = Math.round(targetWidth * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, targetWidth);
        canvas.height = Math.max(1, targetHeight);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('CANVAS_UNAVAILABLE'));
          return;
        }

        // Fill white background before drawing in case of transparent PNG screenshots
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let currentQuality = quality;
        let dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        while (
          dataUrl.length > MAX_COMPRESSED_DATA_URL_CHARS &&
          currentQuality > 0.35
        ) {
          currentQuality = Math.max(0.35, Number((currentQuality - 0.1).toFixed(2)));
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        }

        // Final dimension downscale pass if still over 300KB
        if (dataUrl.length > MAX_COMPRESSED_DATA_URL_CHARS) {
          const shrinkCanvas = document.createElement('canvas');
          shrinkCanvas.width = Math.max(1, Math.round(canvas.width * 0.7));
          shrinkCanvas.height = Math.max(1, Math.round(canvas.height * 0.7));
          const sCtx = shrinkCanvas.getContext('2d');
          if (sCtx) {
            sCtx.fillStyle = '#FFFFFF';
            sCtx.fillRect(0, 0, shrinkCanvas.width, shrinkCanvas.height);
            sCtx.drawImage(canvas, 0, 0, shrinkCanvas.width, shrinkCanvas.height);
            dataUrl = shrinkCanvas.toDataURL('image/jpeg', 0.45);
          }
        }

        URL.revokeObjectURL(objectUrl);

        if (dataUrl.length > MAX_COMPRESSED_DATA_URL_CHARS) {
          reject(new Error('IMAGE_TOO_LARGE'));
          return;
        }

        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('IMAGE_LOAD_FAILED'));
    };

    img.src = objectUrl;
  });
}
