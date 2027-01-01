import { useEffect, useMemo } from "react";
import * as THREE from "three";

function makeCanvasTexture(
  width: number,
  height: number,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function createTileFloorTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, 8, 8, (ctx) => {
    const rand = seededRandom(11);
    // Warm-cream glossy porcelain tiles (2x2 grid per repeat)
    const shades = ["#f2ede3", "#ede7dc", "#f0ebe1", "#eae3d7"];
    const half = 256;
    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        ctx.fillStyle = shades[(gx * 2 + gy) % shades.length] ?? "#f0ebe1";
        ctx.fillRect(gx * half, gy * half, half, half);
        // Subtle porcelain clouding/vein
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          let x = gx * half + rand() * half;
          let y = gy * half + rand() * half;
          ctx.moveTo(x, y);
          for (let s = 0; s < 5; s++) {
            x += (rand() - 0.35) * 68;
            y += (rand() - 0.35) * 68;
            ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(182, 170, 152, ${0.06 + rand() * 0.08})`;
          ctx.lineWidth = 1.5 + rand() * 3;
          ctx.stroke();
        }
      }
    }
    // Crisp thin grout lines
    ctx.strokeStyle = "rgba(138, 130, 118, 0.38)";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 509, 509);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  });
}

function createTileRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Low roughness (~0.17) on tile faces for realistic LED strip sheen
    ctx.fillStyle = "#2b2b2b";
    ctx.fillRect(0, 0, 512, 512);
    // Slight micro-variation inside tiles
    const rand = seededRandom(19);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = `rgba(60, 60, 60, ${0.08 + rand() * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(
        rand() * 512,
        rand() * 512,
        24 + rand() * 64,
        16 + rand() * 48,
        rand() * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    // Higher roughness (~0.72) along grout lines
    ctx.strokeStyle = "#b8b8b8";
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, 508, 508);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function createBrickTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, 3, 1.5, (ctx) => {
    const rand = seededRandom(27);
    ctx.fillStyle = "#e6dccb";
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const cols = 4;
    const rowH = 512 / rows;
    const colW = 512 / cols;
    const gap = 8;
    const shades = ["#b97c5e", "#c38767", "#ad7053", "#cc9272", "#b37658"];
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : colW / 2;
      for (let c = -1; c <= cols; c++) {
        const shade = shades[Math.floor(rand() * shades.length)] ?? "#b97c5e";
        ctx.fillStyle = shade;
        ctx.fillRect(c * colW + offset + gap / 2, r * rowH + gap / 2, colW - gap, rowH - gap);
        ctx.fillStyle = `rgba(255, 244, 226, ${0.04 + rand() * 0.08})`;
        ctx.fillRect(
          c * colW + offset + gap / 2,
          r * rowH + gap / 2,
          colW - gap,
          (rowH - gap) * 0.25,
        );
      }
    }
  });
}

function createWoodTexture(base: string, grain: string, seed: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, 1, 1, (ctx) => {
    const rand = seededRandom(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 65; i++) {
      const y = (i / 65) * 512 + (rand() - 0.5) * 6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.015 + i * 0.4) * (2 + rand() * 3));
      }
      ctx.strokeStyle = grain;
      ctx.globalAlpha = 0.08 + rand() * 0.14;
      ctx.lineWidth = 1 + rand() * 2.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

function createBookCoverTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 384, 1, 1, (ctx) => {
    ctx.fillStyle = "#1f4a3a";
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = "#e9c98a";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 220, 348);
    ctx.strokeStyle = "rgba(233, 201, 138, 0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 196, 324);
    ctx.fillStyle = "#e9c98a";
    ctx.beginPath();
    ctx.arc(128, 140, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1f4a3a";
    ctx.beginPath();
    ctx.arc(128, 140, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbf5e8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 32px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText("Aidex", 128, 232);
    ctx.fillStyle = "#e9c98a";
    ctx.font = '500 18px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText("Nashriyot", 128, 268);
  });
}

function createPaintingTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 360, 1, 1, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 360);
    grad.addColorStop(0, "#f5ead6");
    grad.addColorStop(1, "#e2cfb0");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 360);
    // Warm sun & hills inspired wall art
    ctx.fillStyle = "#d97a4a";
    ctx.beginPath();
    ctx.arc(330, 118, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4d775d";
    ctx.beginPath();
    ctx.moveTo(0, 250);
    ctx.quadraticCurveTo(140, 170, 290, 235);
    ctx.quadraticCurveTo(410, 285, 512, 210);
    ctx.lineTo(512, 360);
    ctx.lineTo(0, 360);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1f4a3a";
    ctx.beginPath();
    ctx.moveTo(0, 295);
    ctx.quadraticCurveTo(180, 225, 340, 290);
    ctx.quadraticCurveTo(440, 325, 512, 265);
    ctx.lineTo(512, 360);
    ctx.lineTo(0, 360);
    ctx.closePath();
    ctx.fill();
    // Decorative arches / foreground motif
    ctx.fillStyle = "#c9a56a";
    ctx.fillRect(36, 36, 440, 4);
    ctx.fillRect(36, 320, 440, 4);
  });
}

/** Do‘kon sirtlari uchun mahalliy protsedurali teksturalar (tashqi CDN talab qilmaydi). */
export function useStoreTextures() {
  const textures = useMemo(
    () => ({
      floor: createTileFloorTexture(),
      floorRoughness: createTileRoughnessTexture(),
      brick: createBrickTexture(),
      wood: createWoodTexture("#cfa779", "#8c6137", 41),
      darkWood: createWoodTexture("#6e4a2f", "#3d2515", 83),
      cover: createBookCoverTexture(),
      painting: createPaintingTexture(),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((texture) => texture.dispose());
    };
  }, [textures]);

  return textures;
}

export type StoreTextures = ReturnType<typeof useStoreTextures>;
