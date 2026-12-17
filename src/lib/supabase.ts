import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { compressImageToWebP } from "./imageCompress";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(supabaseUrl!, supabaseAnonKey!);
  }
  return client;
}

export interface UploadedImageResult {
  url: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

/**
 * Compresses the photo to high-quality 1200px WebP (~150KB) in the browser,
 * then uploads to Supabase Storage (`verifications` bucket) with 1-year immutable
 * cache headers, or falls back to a local Data URL in demo mode.
 */
export async function uploadVerificationImage(
  file: File,
  userId: string
): Promise<UploadedImageResult> {
  const compressed = await compressImageToWebP(file, {
    maxDimension: 1200,
    quality: 0.82,
  });

  const supabase = getSupabaseClient();
  if (supabase) {
    const ext = compressed.mimeType === "image/webp" ? "webp" : "jpg";
    const filePath = `${userId}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from("verifications")
      .upload(filePath, compressed.file, {
        cacheControl: "31536000", // 1 year immutable cache to minimize repeat egress
        contentType: compressed.mimeType,
        upsert: false,
      });

    if (!error) {
      const { data } = supabase.storage
        .from("verifications")
        .getPublicUrl(filePath);
      if (data?.publicUrl) {
        return {
          url: data.publicUrl,
          originalBytes: compressed.originalBytes,
          compressedBytes: compressed.compressedBytes,
          width: compressed.width,
          height: compressed.height,
        };
      }
    }
  }

  return {
    url: compressed.dataUrl,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
    width: compressed.width,
    height: compressed.height,
  };
}
