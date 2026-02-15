"use client";

import { useRef, useEffect, useCallback } from "react";
import type { QualityLevel } from "@shared/lib/bandwidth-estimator";

interface VoiceVisualizerProps {
  amplitude: number;
  quality: QualityLevel;
  gathering?: boolean;
  size?: number;
  className?: string;
}

interface Particle {
  theta: number;
  phi: number;
  baseR: number;
  speed: number;
  phase: number;
}

const QUALITY_CONFIG = {
  hd:      { particles: 200, targetFps: 60, glowBlur: 40, rotSpeed: 0.2 },
  normal:  { particles: 120, targetFps: 30, glowBlur: 20, rotSpeed: 0.15 },
  economy: { particles: 60,  targetFps: 20, glowBlur: 10, rotSpeed: 0.1 },
} as const;

const LAVENDER = { r: 155, g: 139, b: 180 };
const MINT = { r: 91, g: 168, b: 143 };

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(a: typeof LAVENDER, b: typeof LAVENDER, t: number) {
  return {
    r: Math.round(lerp(a.r, b.r, t)),
    g: Math.round(lerp(a.g, b.g, t)),
    b: Math.round(lerp(a.b, b.b, t)),
  };
}

function createParticles(count: number): Particle[] {
  const particles: Particle[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const theta = goldenAngle * i;
    const phi = Math.acos(1 - 2 * (i + 0.5) / count);
    particles.push({
      theta,
      phi,
      baseR: 0.38 + Math.random() * 0.04,
      speed: 0.5 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return particles;
}

export function VoiceVisualizer({ amplitude, quality, gathering, size = 200, className }: VoiceVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rotationRef = useRef(0);
  const rafRef = useRef(0);
  const lastFrameRef = useRef(0);
  const qualityRef = useRef(quality);
  const ampRef = useRef(amplitude);
  const gatheringRef = useRef(gathering ?? false);

  qualityRef.current = quality;
  ampRef.current = amplitude;
  gatheringRef.current = gathering ?? false;

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const now = performance.now();
    const cfg = QUALITY_CONFIG[qualityRef.current];
    const minFrameTime = 1000 / cfg.targetFps;

    if (now - lastFrameRef.current < minFrameTime) {
      rafRef.current = requestAnimationFrame(render);
      return;
    }
    const dt = Math.min((now - lastFrameRef.current) / 1000, 0.05);
    lastFrameRef.current = now;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.38;
    const isGathering = gatheringRef.current;
    const amp = isGathering ? 0.15 + 0.1 * Math.sin(now * 0.002) : ampRef.current;

    const glowR = radius * (1 + amp * 0.3);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    const glowColor = lerpColor(LAVENDER, MINT, amp);
    glow.addColorStop(0, `rgba(${glowColor.r},${glowColor.g},${glowColor.b},${0.08 + amp * 0.12})`);
    glow.addColorStop(0.5, `rgba(${glowColor.r},${glowColor.g},${glowColor.b},${0.03 + amp * 0.05})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    rotationRef.current += (isGathering ? cfg.rotSpeed * 3 : cfg.rotSpeed) * dt;
    const rot = rotationRef.current;
    const cosRot = Math.cos(rot);
    const sinRot = Math.sin(rot);

    const particles = particlesRef.current;
    if (particles.length !== cfg.particles) {
      particlesRef.current = createParticles(cfg.particles);
    }

    const projected: { x: number; y: number; z: number; size: number; alpha: number; color: typeof LAVENDER }[] = [];

    for (const p of particlesRef.current) {
      const pulseR = p.baseR + amp * 0.12 * Math.sin(now * 0.003 * p.speed + p.phase);
      const r = radius * pulseR / 0.4;

      const sinPhi = Math.sin(p.phi);
      const cosPhi = Math.cos(p.phi);
      const sinTheta = Math.sin(p.theta);
      const cosTheta = Math.cos(p.theta);

      let x = r * sinPhi * cosTheta;
      let z = r * sinPhi * sinTheta;
      const y = r * cosPhi;

      const rx = x * cosRot - z * sinRot;
      const rz = x * sinRot + z * cosRot;
      x = rx;
      z = rz;

      const perspective = 600;
      const scale = perspective / (perspective + z);
      const sx = cx + x * scale;
      const sy = cy + y * scale;

      const depth = (z + radius) / (radius * 2);
      const alpha = 0.2 + depth * 0.8;
      const dotSize = (1.5 + depth * 2.5) * (1 + amp * 0.5);
      const color = lerpColor(LAVENDER, MINT, depth * 0.5 + amp * 0.5);

      projected.push({ x: sx, y: sy, z, size: dotSize, alpha, color });
    }

    projected.sort((a, b) => a.z - b.z);

    for (const pt of projected) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${pt.color.r},${pt.color.g},${pt.color.b},${pt.alpha})`;
      ctx.fill();
    }

    if (isGathering) {
      const arcAngle = (now * 0.003) % (Math.PI * 2);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.95, arcAngle, arcAngle + Math.PI * 0.6);
      ctx.strokeStyle = `rgba(${MINT.r},${MINT.g},${MINT.b},0.3)`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    rafRef.current = requestAnimationFrame(render);
  }, []);

  useEffect(() => {
    const cfg = QUALITY_CONFIG[quality];
    particlesRef.current = createParticles(cfg.particles);
    lastFrameRef.current = performance.now();
    rafRef.current = requestAnimationFrame(render);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [render, quality]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size }}
    />
  );
}
