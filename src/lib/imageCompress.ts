/**
 * Compresses an uploaded image File in the browser using an HTML5 <canvas>
 * to maxWidth 900px, maxHeight 1400px, and JPEG quality 0.7 (~80-150KB)
 * with an adaptive size-guard ensuring output stays well below Firestore's 1MB limit.
 */
export async function compressScreenshotToDataUrl(
  file: File,
  maxWidth = 900,
  quality = 0.7
): Promise<string> {
  const maxHeight = 1400;
  const maxDataUrlChars = 650_000;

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
        while (dataUrl.length > maxDataUrlChars && currentQuality > 0.35) {
          currentQuality = Math.max(0.35, Number((currentQuality - 0.15).toFixed(2)));
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        }

        URL.revokeObjectURL(objectUrl);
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
