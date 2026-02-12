/**
 * =============================================================================
 * AR — PATHFINDING OVERLAY RENDERER
 * =============================================================================
 *
 * Renders directional arrows and navigation indicators on a canvas overlay
 * positioned on top of the camera feed. Works in two modes:
 *
 * 1. Camera mode: Semi-transparent arrows drawn on canvas over video
 * 2. Compass mode: Full-screen direction indicator (no camera)
 *
 * The renderer draws:
 * - A large directional arrow pointing toward the destination
 * - Distance text
 * - Current instruction text
 * - Step progress indicator
 * - Battery/time remaining indicator
 *
 * Design: Mimics Google Maps Live View — large, clear, readable while walking.
 * =============================================================================
 */

import type { DirectionOverlay, PathArrow } from "./types";

// =============================================================================
// COLORS & STYLE
// =============================================================================

const COLORS = {
  arrowFill: "rgba(72, 139, 118, 0.85)",     // Sage green (MuseStream brand)
  arrowStroke: "rgba(255, 255, 255, 0.9)",
  arrowGlow: "rgba(72, 139, 118, 0.3)",
  textPrimary: "rgba(255, 255, 255, 1.0)",
  textSecondary: "rgba(255, 255, 255, 0.7)",
  textShadow: "rgba(0, 0, 0, 0.6)",
  progressBg: "rgba(255, 255, 255, 0.2)",
  progressFill: "rgba(72, 139, 118, 0.8)",
  timerWarning: "rgba(220, 38, 38, 0.8)",     // Red for low time
  backgroundOverlay: "rgba(0, 0, 0, 0.15)",
};

// =============================================================================
// OVERLAY RENDERER
// =============================================================================

export class OverlayRenderer {
  private _canvas: HTMLCanvasElement;
  private _ctx: CanvasRenderingContext2D;
  private _dpr: number;
  private _animFrameId: number | null = null;
  private _direction: DirectionOverlay | null = null;
  private _remainingMs = 120_000;
  private _maxBurstMs = 120_000;

  constructor(canvas: HTMLCanvasElement) {
    this._canvas = canvas;
    this._ctx = canvas.getContext("2d")!;
    this._dpr = window.devicePixelRatio || 1;
    this._resizeCanvas();

    // Handle resize
    if (typeof window !== "undefined") {
      window.addEventListener("resize", () => this._resizeCanvas());
    }
  }

  /** Update the direction data and trigger a repaint */
  updateDirection(direction: DirectionOverlay): void {
    this._direction = direction;
  }

  /** Update the remaining burst time */
  updateTimer(remainingMs: number, maxBurstMs: number): void {
    this._remainingMs = remainingMs;
    this._maxBurstMs = maxBurstMs;
  }

  /** Start the rendering loop */
  startRendering(): void {
    if (this._animFrameId !== null) return;
    const loop = () => {
      this._render();
      this._animFrameId = requestAnimationFrame(loop);
    };
    this._animFrameId = requestAnimationFrame(loop);
  }

  /** Stop the rendering loop */
  stopRendering(): void {
    if (this._animFrameId !== null) {
      cancelAnimationFrame(this._animFrameId);
      this._animFrameId = null;
    }
    this._clearCanvas();
  }

  /** Clean up */
  destroy(): void {
    this.stopRendering();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // RENDERING
  // ═══════════════════════════════════════════════════════════════════════

  private _render(): void {
    const ctx = this._ctx;
    const w = this._canvas.width;
    const h = this._canvas.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    if (!this._direction) return;

    // Light background overlay for readability
    ctx.fillStyle = COLORS.backgroundOverlay;
    ctx.fillRect(0, 0, w, h);

    // Draw components
    this._drawDirectionArrow(ctx, w, h, this._direction.bearing);
    this._drawDistanceText(ctx, w, h, this._direction.distanceMeters);
    this._drawInstructionText(ctx, w, h, this._direction.directionText);
    this._drawStepProgress(ctx, w, h, this._direction.currentStep, this._direction.totalSteps);
    this._drawBurstTimer(ctx, w, h);
  }

  // ── Direction Arrow ────────────────────────────────────────────────

  private _drawDirectionArrow(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    bearing: number,
  ): void {
    const cx = w / 2;
    const cy = h * 0.45; // Slightly above center
    const size = Math.min(w, h) * 0.18; // Responsive arrow size

    // Convert bearing to radians (0 = up, clockwise)
    const rad = ((bearing - 90) * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);

    // Glow effect
    ctx.shadowColor = COLORS.arrowGlow;
    ctx.shadowBlur = size * 0.4;

    // Arrow body
    ctx.beginPath();
    ctx.moveTo(0, -size);           // Tip
    ctx.lineTo(size * 0.5, size * 0.3);   // Bottom right
    ctx.lineTo(size * 0.15, size * 0.1);  // Inner right
    ctx.lineTo(size * 0.15, size);         // Tail right
    ctx.lineTo(-size * 0.15, size);        // Tail left
    ctx.lineTo(-size * 0.15, size * 0.1); // Inner left
    ctx.lineTo(-size * 0.5, size * 0.3);  // Bottom left
    ctx.closePath();

    ctx.fillStyle = COLORS.arrowFill;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = COLORS.arrowStroke;
    ctx.lineWidth = 2 * this._dpr;
    ctx.stroke();

    ctx.restore();
  }

  // ── Distance Text ─────────────────────────────────────────────────

  private _drawDistanceText(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    meters: number,
  ): void {
    const text = meters < 1
      ? "You're here!"
      : meters < 100
        ? `${Math.round(meters)}m away`
        : `${(meters / 1000).toFixed(1)}km away`;

    ctx.save();
    ctx.font = `bold ${Math.round(20 * this._dpr)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.shadowColor = COLORS.textShadow;
    ctx.shadowBlur = 4;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.fillText(text, w / 2, h * 0.65);
    ctx.restore();
  }

  // ── Instruction Text ──────────────────────────────────────────────

  private _drawInstructionText(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    instruction: string,
  ): void {
    // Truncate long instructions
    const maxChars = 40;
    const text = instruction.length > maxChars
      ? instruction.slice(0, maxChars - 1) + "..."
      : instruction;

    ctx.save();
    ctx.font = `${Math.round(16 * this._dpr)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.shadowColor = COLORS.textShadow;
    ctx.shadowBlur = 3;
    ctx.fillStyle = COLORS.textSecondary;
    ctx.fillText(text, w / 2, h * 0.72);
    ctx.restore();
  }

  // ── Step Progress ─────────────────────────────────────────────────

  private _drawStepProgress(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    current: number,
    total: number,
  ): void {
    if (total <= 1) return;

    const barWidth = w * 0.6;
    const barHeight = 4 * this._dpr;
    const x = (w - barWidth) / 2;
    const y = h * 0.78;

    // Background
    ctx.fillStyle = COLORS.progressBg;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barHeight, barHeight / 2);
    ctx.fill();

    // Progress
    const progress = Math.min(current / total, 1);
    ctx.fillStyle = COLORS.progressFill;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth * progress, barHeight, barHeight / 2);
    ctx.fill();

    // Step label
    ctx.save();
    ctx.font = `${Math.round(11 * this._dpr)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.textSecondary;
    ctx.fillText(`Step ${current} of ${total}`, w / 2, y + barHeight + 16 * this._dpr);
    ctx.restore();
  }

  // ── Burst Timer ───────────────────────────────────────────────────

  private _drawBurstTimer(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ): void {
    const seconds = Math.ceil(this._remainingMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    const text = `${minutes}:${secs.toString().padStart(2, "0")}`;

    const isLow = this._remainingMs < 30_000; // Last 30 seconds

    ctx.save();
    ctx.font = `bold ${Math.round(13 * this._dpr)}px system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.shadowColor = COLORS.textShadow;
    ctx.shadowBlur = 2;
    ctx.fillStyle = isLow ? COLORS.timerWarning : COLORS.textSecondary;
    ctx.fillText(text, w - 16 * this._dpr, 28 * this._dpr);
    ctx.restore();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════

  private _resizeCanvas(): void {
    const rect = this._canvas.getBoundingClientRect();
    this._canvas.width = rect.width * this._dpr;
    this._canvas.height = rect.height * this._dpr;
  }

  private _clearCanvas(): void {
    this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
  }
}
