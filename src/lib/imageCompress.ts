export interface CompressedImageResult {
  file: File;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  mimeType: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("이미지를 불러올 수 없습니다."));
    };
    img.src = objectUrl;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("이미지 변환에 실패했습니다."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Resizes an image so its longest side is at most `maxDimension` (default 1200px,
 * sharper than Instagram's 1080px) and encodes it as WebP (quality 0.82) with
 * automatic JPEG fallback for older browsers.
 */
export async function compressImageToWebP(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<CompressedImageResult> {
  const maxDimension = options?.maxDimension ?? 1200;
  const quality = options?.quality ?? 0.82;

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  let targetWidth = srcWidth;
  let targetHeight = srcHeight;

  if (Math.max(srcWidth, srcHeight) > maxDimension) {
    if (srcWidth >= srcHeight) {
      targetWidth = maxDimension;
      targetHeight = Math.round((srcHeight * maxDimension) / srcWidth);
    } else {
      targetHeight = maxDimension;
      targetWidth = Math.round((srcWidth * maxDimension) / srcHeight);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, targetWidth);
  canvas.height = Math.max(1, targetHeight);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("브라우저 캔버스를 초기화할 수 없습니다.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const encode = (mime: string) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, quality)
    );

  let blob = await encode("image/webp");
  let mimeType = "image/webp";

  if (!blob || blob.type !== "image/webp") {
    blob = await encode("image/jpeg");
    mimeType = "image/jpeg";
  }

  if (!blob) {
    throw new Error("이미지 압축에 실패했습니다.");
  }

  const ext = mimeType === "image/webp" ? "webp" : "jpg";
  const baseName = file.name.replace(/\.[^.]+$/, "") || "verification";
  const compressedFile = new File([blob], `${baseName}.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  const dataUrl = await blobToDataUrl(blob);

  return {
    file: compressedFile,
    dataUrl,
    originalBytes: file.size,
    compressedBytes: blob.size,
    width: canvas.width,
    height: canvas.height,
    mimeType,
  };
}
