"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface AmbientBrassCanvasProps {
  progressRef: React.MutableRefObject<number>;
  className?: string;
}

function createGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(244, 241, 234, 1)");
    gradient.addColorStop(0.28, "rgba(201, 164, 108, 0.72)");
    gradient.addColorStop(1, "rgba(201, 164, 108, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function AmbientBrassCanvas({
  progressRef,
  className,
}: AmbientBrassCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReducedMotion) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 720;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    camera.position.z = 11;

    const particleCount = 135;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const baseY = new Float32Array(particleCount);
    const phases = new Float32Array(particleCount);

    const brassColor = new THREE.Color("#c9a46c");
    const ivoryColor = new THREE.Color("#f4f1ea");
    const tempColor = new THREE.Color();

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const seed = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const norm = seed < 0 ? seed + 1 : seed;

      positions[i3] = (norm - 0.5) * 32;
      const y = (((Math.sin(i * 78.233) * 43758.5453) % 1) + 1) % 1;
      baseY[i] = (y - 0.5) * 14;
      positions[i3 + 1] = baseY[i];
      const z = (((Math.sin(i * 39.425) * 43758.5453) % 1) + 1) % 1;
      positions[i3 + 2] = (z - 0.5) * 12;
      phases[i] = i * 0.41;

      const mix = i % 3 === 0 ? 0.65 : 0.15;
      tempColor.copy(brassColor).lerp(ivoryColor, mix);
      colors[i3] = tempColor.r;
      colors[i3 + 1] = tempColor.g;
      colors[i3 + 2] = tempColor.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const glowTexture = createGlowTexture();
    const material = new THREE.PointsMaterial({
      size: 0.24,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    let rafId = 0;
    let isVisible = true;
    const startMs = performance.now();

    const renderFrame = () => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      const elapsed = (performance.now() - startMs) / 1000;
      const progress = progressRef.current;

      const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        posAttr.setY(i, baseY[i] + Math.sin(elapsed * 0.45 + phases[i]) * 0.28);
      }
      posAttr.needsUpdate = true;

      // Плавная 3D-реакция на прогресс ScrollTrigger горизонтальной ленты
      points.position.x = (0.5 - progress) * 7.5;
      points.rotation.y = (progress - 0.5) * 0.48 + elapsed * 0.015;
      points.rotation.x = Math.sin(elapsed * 0.14) * 0.05;

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (rafId === 0 && isVisible) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) {
          startLoop();
        } else if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    const resizeObserver = new ResizeObserver(() => {
      const nextWidth = container.clientWidth || 1200;
      const nextHeight = container.clientHeight || 720;
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(nextWidth, nextHeight, false);
    });
    resizeObserver.observe(container);

    startLoop();

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      geometry.dispose();
      material.dispose();
      glowTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [progressRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={className}
    />
  );
}
