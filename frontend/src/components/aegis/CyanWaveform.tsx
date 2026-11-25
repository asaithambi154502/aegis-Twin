/**
 * AEGIS Reference-Matched Cyan Waveform Component
 * Renders high-fidelity physiological waveforms (ECG / Arterial Pulse / Plethysmograph)
 * with a continuous live sweeping scanner line and technical grid lines.
 */

import React, { useEffect, useRef } from "react";

type WaveformType = "ecg" | "pleth" | "resp";

export function CyanWaveform({
  type = "ecg",
  rate = 72,
  amplitude = 1.0,
  label = "ECG LEAD II",
  value = "72",
  unit = "bpm",
  sourceLabel = "Live Telemetry",
  color = "#00f0ff",
}: {
  type?: WaveformType;
  rate?: number;
  amplitude?: number;
  label?: string;
  value?: string | number;
  unit?: string;
  sourceLabel?: string;
  color?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let sweepX = 0;
    const width = canvas.width;
    const height = canvas.height;
    const midY = height / 2;

    // Buffer of points
    const points: number[] = new Array(width).fill(midY);
    let sampleCounter = 0;

    const render = () => {
      // Advance sample
      const hz = rate / 60;
      const speed = 2.2;
      sweepX = (sweepX + speed) % width;

      // Generate next waveform value based on type
      let yVal = midY;
      const cyclePos = (sampleCounter * 0.05 * hz) % 1;

      if (type === "ecg") {
        // P-Q-R-S-T synthetic physiological morphology
        if (cyclePos > 0.12 && cyclePos < 0.2) {
          // P wave
          yVal = midY - Math.sin((cyclePos - 0.12) / 0.08 * Math.PI) * 7 * amplitude;
        } else if (cyclePos >= 0.22 && cyclePos < 0.25) {
          // Q dip
          yVal = midY + 5 * amplitude;
        } else if (cyclePos >= 0.25 && cyclePos < 0.31) {
          // R spike
          yVal = midY - 32 * amplitude;
        } else if (cyclePos >= 0.31 && cyclePos < 0.35) {
          // S dip
          yVal = midY + 12 * amplitude;
        } else if (cyclePos >= 0.45 && cyclePos < 0.62) {
          // T wave
          yVal = midY - Math.sin((cyclePos - 0.45) / 0.17 * Math.PI) * 11 * amplitude;
        }
      } else if (type === "pleth") {
        // Arterial / SpO2 dicrotic notch pulse wave
        if (cyclePos < 0.35) {
          // Systolic upstroke
          yVal = midY - Math.sin((cyclePos / 0.35) * (Math.PI / 2)) * 24 * amplitude;
        } else if (cyclePos >= 0.35 && cyclePos < 0.48) {
          // Dicrotic notch
          yVal = midY - 14 * amplitude + Math.sin((cyclePos - 0.35) / 0.13 * Math.PI) * 5 * amplitude;
        } else {
          // Diastolic runoff
          yVal = midY - Math.cos(((cyclePos - 0.48) / 0.52) * (Math.PI / 2)) * 14 * amplitude;
        }
      } else {
        // Respiratory smooth sinusoid
        yVal = midY - Math.sin(cyclePos * Math.PI * 2) * 18 * amplitude;
      }

      // Add mild noise
      yVal += (Math.random() - 0.5) * 1.5;

      const currentIdx = Math.floor(sweepX);
      for (let s = 0; s < Math.ceil(speed); s++) {
        const idx = (currentIdx + s) % width;
        points[idx] = yVal;
      }
      sampleCounter++;

      // Draw background and fine grid
      ctx.fillStyle = "#030814";
      ctx.fillRect(0, 0, width, height);

      // Fine grid lines
      ctx.strokeStyle = "rgba(0, 180, 216, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 15) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Draw waveform path
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;

      let started = false;
      const blankZone = 18; // erase bar ahead of sweep
      for (let x = 0; x < width; x++) {
        // Don't draw in blanking gap right ahead of sweepX
        const distAhead = (x - sweepX + width) % width;
        if (distAhead < blankZone) {
          started = false;
          continue;
        }

        if (!started) {
          ctx.moveTo(x, points[x]);
          started = true;
        } else {
          ctx.lineTo(x, points[x]);
        }
      }
      ctx.stroke();

      // Draw vertical scanner line with bright cursor
      ctx.shadowBlur = 10;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sweepX, 0);
      ctx.lineTo(sweepX, height);
      ctx.stroke();

      // Scan tip glow point
      ctx.fillStyle = "#00f0ff";
      ctx.beginPath();
      ctx.arc(sweepX, points[Math.floor(sweepX)] || midY, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0; // reset
      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [type, rate, amplitude, color]);

  return (
    <div className="relative overflow-hidden rounded border border-cyan-950/70 bg-slate-950/90 p-2 shadow-inner">
      <div className="mb-1 flex items-center justify-between text-[9px] uppercase tracking-wider">
        <span className="font-bold text-cyan-400">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-[8px] text-slate-500 font-mono">[{sourceLabel}]</span>
          <span className="font-mono text-[11px] font-black text-cyan-300">
            {value} <span className="text-[8px] text-slate-400">{unit}</span>
          </span>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={280}
        height={64}
        className="h-16 w-full rounded"
      />
    </div>
  );
}

