/**
 * =============================================================================
 * AUDIO CDN — Cloudflare R2 / AWS S3 + CloudFront for TTS audio delivery
 * =============================================================================
 *
 * Offloads cached TTS audio to object storage with CDN edge delivery:
 *   - Reduces Redis memory usage (audio blobs → URLs)
 *   - Sub-50ms latency via edge caching (100+ global PoPs)
 *   - Zero egress cost with Cloudflare R2 (vs $0.09/GB with S3)
 *   - Automatic content-type headers for seamless <audio> playback
 *
 * Storage hierarchy:
 *   1. Redis: metadata + small audio (< 512KB base64)
 *   2. CDN: large audio files (> 512KB) stored as binary objects
 *   3. CloudFront/R2: edge-cached for repeat access
 *
 * Key format: tts/{language}/{voiceId}/{hash}.{format}
 *
 * Environment variables:
 *   CDN_PROVIDER            — "r2" | "s3" (default: "r2")
 *   CDN_BUCKET_NAME         — Bucket name
 *   CDN_PUBLIC_URL          — Public CDN base URL (e.g., https://audio.musestream.app)
 *   CDN_ACCESS_KEY_ID       — R2/S3 access key
 *   CDN_SECRET_ACCESS_KEY   — R2/S3 secret key
 *   CDN_REGION              — AWS region (S3 only, default: "us-east-1")
 *   CDN_ENDPOINT            — Custom endpoint (R2: https://{account}.r2.cloudflarestorage.com)
 */

import { createHash } from "crypto";

// =============================================================================
// TYPES
// =============================================================================

export interface CDNUploadResult {
  /** Public CDN URL for the audio file */
  url: string;
  /** Object key in the bucket */
  objectKey: string;
  /** File size in bytes */
  sizeBytes: number;
  /** Whether this was a new upload or already existed */
  alreadyExisted: boolean;
}

export interface CDNConfig {
  provider: "r2" | "s3";
  bucketName: string;
  publicUrl: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  endpoint?: string;
}

export interface CDNStats {
  totalObjects: number;
  totalSizeBytes: number;
  totalSizeMB: number;
  byLanguage: Record<string, { count: number; sizeBytes: number }>;
  estimatedMonthlyCostUSD: number;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

function getCDNConfig(): CDNConfig | null {
  const bucketName = process.env.CDN_BUCKET_NAME;
  const publicUrl = process.env.CDN_PUBLIC_URL;
  const accessKeyId = process.env.CDN_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CDN_SECRET_ACCESS_KEY;

  if (!bucketName || !publicUrl || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    provider: (process.env.CDN_PROVIDER as "r2" | "s3") || "r2",
    bucketName,
    publicUrl: publicUrl.replace(/\/$/, ""), // Remove trailing slash
    accessKeyId,
    secretAccessKey,
    region: process.env.CDN_REGION || "us-east-1",
    endpoint: process.env.CDN_ENDPOINT,
  };
}

/** MIME types by audio format */
const CONTENT_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/opus",
};

// =============================================================================
// S3-COMPATIBLE CLIENT (works with both R2 and S3)
// =============================================================================

type S3Like = {
  send(command: unknown): Promise<unknown>;
};

let s3Client: S3Like | null = null;
let s3Module: {
  S3Client: new (config: Record<string, unknown>) => S3Like;
  PutObjectCommand: new (input: Record<string, unknown>) => unknown;
  HeadObjectCommand: new (input: Record<string, unknown>) => unknown;
  DeleteObjectCommand: new (input: Record<string, unknown>) => unknown;
  ListObjectsV2Command: new (input: Record<string, unknown>) => unknown;
} | null = null;
let s3Initialized = false;

async function getS3Client(): Promise<{ client: S3Like; module: NonNullable<typeof s3Module> } | null> {
  if (s3Initialized) {
    return s3Client && s3Module ? { client: s3Client, module: s3Module } : null;
  }
  s3Initialized = true;

  const config = getCDNConfig();
  if (!config) {
    console.log("[Audio CDN] No CDN configuration — audio CDN disabled");
    return null;
  }

  try {
    const mod = await import("@aws-sdk/client-s3");
    s3Module = {
      S3Client: mod.S3Client,
      PutObjectCommand: mod.PutObjectCommand,
      HeadObjectCommand: mod.HeadObjectCommand,
      DeleteObjectCommand: mod.DeleteObjectCommand,
      ListObjectsV2Command: mod.ListObjectsV2Command,
    };

    const clientConfig: Record<string, unknown> = {
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    };

    // R2 requires a custom endpoint
    if (config.endpoint) {
      clientConfig.endpoint = config.endpoint;
      clientConfig.forcePathStyle = true;
    }

    s3Client = new s3Module.S3Client(clientConfig);
    console.log(`[Audio CDN] Connected to ${config.provider.toUpperCase()} bucket: ${config.bucketName}`);
    return { client: s3Client, module: s3Module };
  } catch (error) {
    console.warn(
      "[Audio CDN] S3 client initialization failed:",
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

// =============================================================================
// OBJECT KEY GENERATION
// =============================================================================

/**
 * Generate a deterministic object key for audio storage.
 *
 * Format: tts/{language}/{voiceId}/{hash}.{format}
 *
 * This structure enables:
 * - Easy per-language cleanup
 * - Voice-specific cache invalidation
 * - CloudFront cache headers by path prefix
 */
export function generateObjectKey(
  textHash: string,
  language: string,
  voiceId: string,
  format: string
): string {
  // Sanitize voiceId (remove special chars)
  const safeVoiceId = voiceId.replace(/[^a-zA-Z0-9_-]/g, "_").substring(0, 32);
  return `tts/${language}/${safeVoiceId}/${textHash}.${format}`;
}

/**
 * Generate text hash for object key.
 */
export function hashTextForCDN(text: string): string {
  return createHash("sha256").update(text).digest("hex").substring(0, 32);
}

// =============================================================================
// AUDIO CDN CLASS
// =============================================================================

class AudioCDN {
  /**
   * Check if CDN is configured and available.
   */
  isAvailable(): boolean {
    return getCDNConfig() !== null;
  }

  /**
   * Upload audio to CDN. Returns the public URL.
   *
   * Skips upload if the object already exists (idempotent).
   */
  async upload(
    audioBuffer: Buffer,
    options: {
      textHash: string;
      language: string;
      voiceId: string;
      format: "mp3" | "wav" | "ogg" | "opus";
      durationSec: number;
    }
  ): Promise<CDNUploadResult | null> {
    const s3 = await getS3Client();
    if (!s3) return null;

    const config = getCDNConfig()!;
    const objectKey = generateObjectKey(
      options.textHash,
      options.language,
      options.voiceId,
      options.format
    );
    const publicUrl = `${config.publicUrl}/${objectKey}`;

    // Check if already exists (skip re-upload)
    try {
      await s3.client.send(
        new s3.module.HeadObjectCommand({
          Bucket: config.bucketName,
          Key: objectKey,
        })
      );
      console.log(`[Audio CDN] Already exists: ${objectKey}`);
      return {
        url: publicUrl,
        objectKey,
        sizeBytes: audioBuffer.length,
        alreadyExisted: true,
      };
    } catch {
      // Object doesn't exist — proceed with upload
    }

    // Upload with proper content type and cache headers
    try {
      await s3.client.send(
        new s3.module.PutObjectCommand({
          Bucket: config.bucketName,
          Key: objectKey,
          Body: audioBuffer,
          ContentType: CONTENT_TYPES[options.format] || "audio/mpeg",
          CacheControl: "public, max-age=2592000, immutable", // 30 days, immutable
          Metadata: {
            language: options.language,
            voiceId: options.voiceId,
            durationSec: String(options.durationSec),
            format: options.format,
            uploadedAt: new Date().toISOString(),
          },
        })
      );

      console.log(
        `[Audio CDN] Uploaded: ${objectKey} (${(audioBuffer.length / 1024).toFixed(1)}KB)`
      );

      return {
        url: publicUrl,
        objectKey,
        sizeBytes: audioBuffer.length,
        alreadyExisted: false,
      };
    } catch (error) {
      console.error(
        "[Audio CDN] Upload failed:",
        error instanceof Error ? error.message : error
      );
      return null;
    }
  }

  /**
   * Delete audio from CDN.
   */
  async delete(objectKey: string): Promise<boolean> {
    const s3 = await getS3Client();
    if (!s3) return false;

    const config = getCDNConfig()!;

    try {
      await s3.client.send(
        new s3.module.DeleteObjectCommand({
          Bucket: config.bucketName,
          Key: objectKey,
        })
      );
      return true;
    } catch (error) {
      console.error(
        "[Audio CDN] Delete failed:",
        error instanceof Error ? error.message : error
      );
      return false;
    }
  }

  /**
   * Get the public URL for an audio file.
   */
  getPublicUrl(objectKey: string): string | null {
    const config = getCDNConfig();
    if (!config) return null;
    return `${config.publicUrl}/${objectKey}`;
  }

  /**
   * Get CDN usage statistics.
   */
  async getStats(): Promise<CDNStats> {
    const stats: CDNStats = {
      totalObjects: 0,
      totalSizeBytes: 0,
      totalSizeMB: 0,
      byLanguage: {},
      estimatedMonthlyCostUSD: 0,
    };

    const s3 = await getS3Client();
    if (!s3) return stats;

    const config = getCDNConfig()!;

    try {
      let continuationToken: string | undefined;
      do {
        const params: Record<string, unknown> = {
          Bucket: config.bucketName,
          Prefix: "tts/",
          MaxKeys: 1000,
        };
        if (continuationToken) {
          params.ContinuationToken = continuationToken;
        }

        const response = (await s3.client.send(
          new s3.module.ListObjectsV2Command(params)
        )) as {
          Contents?: Array<{ Key?: string; Size?: number }>;
          IsTruncated?: boolean;
          NextContinuationToken?: string;
        };

        if (response.Contents) {
          for (const obj of response.Contents) {
            stats.totalObjects++;
            stats.totalSizeBytes += obj.Size || 0;

            // Extract language from key: tts/{language}/...
            const parts = (obj.Key || "").split("/");
            if (parts.length >= 2) {
              const lang = parts[1];
              if (!stats.byLanguage[lang]) {
                stats.byLanguage[lang] = { count: 0, sizeBytes: 0 };
              }
              stats.byLanguage[lang].count++;
              stats.byLanguage[lang].sizeBytes += obj.Size || 0;
            }
          }
        }

        continuationToken = response.IsTruncated
          ? response.NextContinuationToken
          : undefined;
      } while (continuationToken);

      stats.totalSizeMB = Math.round(stats.totalSizeBytes / (1024 * 1024));

      // Estimate cost: R2 = $0.015/GB/month storage, S3 = $0.023/GB/month
      const gbStored = stats.totalSizeBytes / (1024 * 1024 * 1024);
      const costPerGB = config.provider === "r2" ? 0.015 : 0.023;
      stats.estimatedMonthlyCostUSD = Math.round(gbStored * costPerGB * 100) / 100;
    } catch (error) {
      console.warn(
        "[Audio CDN] Stats error:",
        error instanceof Error ? error.message : error
      );
    }

    return stats;
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const audioCDN = new AudioCDN();
export default audioCDN;
