/**
 * =============================================================================
 * CLIENT-SIDE AUDIO COMPRESSION
 * =============================================================================
 *
 * Compresses TTS audio from 320kbps MP3 to 64kbps Opus using the
 * Web Audio API + MediaRecorder (Opus codec). Speech content survives
 * this compression with minimal perceptible quality loss because:
 *
 *   - Speech is narrow-band (300Hz–3400Hz fundamental)
 *   - Opus is designed specifically for speech at low bitrates
 *   - Museum listening is casual (no audiophile standards)
 *
 * Typical savings: 5× reduction (1MB/min → 200KB/min)
 *
 * Fallback: If Opus isn't supported, we store the original MP3.
 * The download manager accounts for both paths in size estimates.
 */

// =============================================================================
// COMPRESSION RESULT
// =============================================================================

export interface CompressionResult {
  /** Compressed audio data */
  data: ArrayBuffer;
  /** MIME type of the output */
  mimeType: string;
  /** Bitrate of output (kbps) */
  bitrate: number;
  /** Duration in seconds */
  durationSeconds: number;
  /** Original size in bytes */
  originalSize: number;
  /** Compressed size in bytes */
  compressedSize: number;
  /** Compression ratio (e.g. 5.0 = 5× smaller) */
  ratio: number;
  /** Whether Opus was used */
  usedOpus: boolean;
}

// =============================================================================
// CAPABILITY CHECK
// =============================================================================

let _opusSupported: boolean | null = null;

/**
 * Check if the browser supports Opus encoding via MediaRecorder.
 */
export function isOpusSupported(): boolean {
  if (_opusSupported !== null) return _opusSupported;

  if (typeof MediaRecorder === "undefined") {
    _opusSupported = false;
    return false;
  }

  _opusSupported =
    MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ||
    MediaRecorder.isTypeSupported("audio/ogg;codecs=opus");

  return _opusSupported;
}

/**
 * Get the best supported Opus container format.
 */
function getOpusMimeType(): string {
  if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
    return "audio/webm;codecs=opus";
  }
  if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
    return "audio/ogg;codecs=opus";
  }
  return "audio/webm"; // Fallback
}

// =============================================================================
// COMPRESSION PIPELINE
// =============================================================================

/**
 * Compress an audio ArrayBuffer from high bitrate to 64kbps Opus.
 *
 * Pipeline:
 *   1. Decode source audio (MP3/WAV) via AudioContext
 *   2. Create an offline AudioContext with the decoded buffer
 *   3. Route through MediaStreamDestination
 *   4. Record with MediaRecorder at 64kbps Opus
 *   5. Return compressed ArrayBuffer
 *
 * @param sourceData - Original audio as ArrayBuffer
 * @param targetBitrate - Target bitrate in bps (default: 64000)
 */
export async function compressAudio(
  sourceData: ArrayBuffer,
  targetBitrate: number = 64000
): Promise<CompressionResult> {
  const originalSize = sourceData.byteLength;

  // If Opus not supported, return original
  if (!isOpusSupported()) {
    return {
      data: sourceData,
      mimeType: "audio/mpeg",
      bitrate: 320,
      durationSeconds: 0,
      originalSize,
      compressedSize: originalSize,
      ratio: 1,
      usedOpus: false,
    };
  }

  // Step 1: Decode the source audio
  const audioCtx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await audioCtx.decodeAudioData(sourceData.slice(0));
  } catch {
    // Can't decode — return original
    audioCtx.close();
    return {
      data: sourceData,
      mimeType: "audio/mpeg",
      bitrate: 320,
      durationSeconds: 0,
      originalSize,
      compressedSize: originalSize,
      ratio: 1,
      usedOpus: false,
    };
  }

  const durationSeconds = decoded.duration;

  // Step 2: Create a media stream from the decoded audio
  const source = audioCtx.createBufferSource();
  source.buffer = decoded;

  const dest = audioCtx.createMediaStreamDestination();
  source.connect(dest);

  // Step 3: Record with MediaRecorder at target bitrate
  const mimeType = getOpusMimeType();
  const recorder = new MediaRecorder(dest.stream, {
    mimeType,
    audioBitsPerSecond: targetBitrate,
  });

  const chunks: Blob[] = [];

  const recordingComplete = new Promise<ArrayBuffer>((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunks, { type: mimeType });
        const buffer = await blob.arrayBuffer();
        resolve(buffer);
      } catch (err) {
        reject(err);
      }
    };

    recorder.onerror = (e) => reject(e);
  });

  // Start recording and play the audio
  recorder.start();
  source.start(0);

  // Stop recording when audio finishes
  source.onended = () => {
    // Small delay to ensure all data is captured
    setTimeout(() => {
      if (recorder.state === "recording") {
        recorder.stop();
      }
    }, 100);
  };

  // Safety timeout (duration + 2s buffer)
  const timeoutMs = (durationSeconds + 2) * 1000;
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Compression timeout")), timeoutMs)
  );

  let compressedData: ArrayBuffer;
  try {
    compressedData = await Promise.race([recordingComplete, timeout]);
  } catch {
    // Timeout or error — return original
    audioCtx.close();
    return {
      data: sourceData,
      mimeType: "audio/mpeg",
      bitrate: 320,
      durationSeconds,
      originalSize,
      compressedSize: originalSize,
      ratio: 1,
      usedOpus: false,
    };
  }

  audioCtx.close();

  const compressedSize = compressedData.byteLength;
  const ratio = originalSize / Math.max(compressedSize, 1);

  return {
    data: compressedData,
    mimeType,
    bitrate: targetBitrate / 1000,
    durationSeconds,
    originalSize,
    compressedSize,
    ratio,
    usedOpus: true,
  };
}
