// Shrink an uploaded picture and turn it into text the content pack can hold
// (PLAN item 183). Small pictures keep the pack small enough for browser storage.

/** Longest side, in pixels, for each picture field. */
export const IMAGE_MAX_SIDE: Record<string, number> = { avatar: 128, image: 128, portrait: 128, world: 2048 };

export async function imageFileToDataUrl(file: File, maxSide: number, type: 'image/png' | 'image/jpeg'): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Không đọc được ảnh này.'));
      element.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không vẽ được ảnh.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(type, 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
