import * as THREE from "three";

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';

export function signTexture(title: string, subtitle: string, background: string) {
  return canvasTexture(1024, 256, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = "#e9c98a";
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 992, 224);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fbf5e8";
    ctx.font = `700 104px ${DISPLAY}`;
    ctx.fillText(title, 512, subtitle ? 108 : 132, 940);
    if (subtitle) {
      ctx.fillStyle = "#e9c98a";
      ctx.font = `500 42px ${DISPLAY}`;
      ctx.fillText(subtitle, 512, 195, 940);
    }
  });
}

/** Qadoqlangan mahsulot yorlig‘i: qutining har tomoniga tushadi. */
export function labelTexture(title: string, note: string, base: string, ink: string) {
  return canvasTexture(256, 320, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.roundRect(22, 78, 212, 170, 90);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.font = `700 52px ${DISPLAY}`;
    ctx.fillText(title, 128, 148, 190);
    ctx.font = `500 26px ${DISPLAY}`;
    ctx.fillText(note, 128, 200, 180);
    ctx.fillStyle = "#e9c98a";
    ctx.fillRect(0, 280, 256, 14);
  });
}

/** Yangi mahsulot yorlig‘i: yuklangan rasm bo‘lsa old qismga chiroyli joylashtiradi. */
export function customProductTexture(product: {
  name: string;
  unit: string;
  color: string;
  imageUrl: string | null;
}): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const paintBase = (img?: HTMLImageElement) => {
    if (!ctx) return;
    ctx.fillStyle = product.color;
    ctx.fillRect(0, 0, 256, 320);

    // Inner cream card
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.roundRect(16, 18, 224, 260, 24);
    ctx.fill();

    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(24, 26, 208, 178, 18);
      ctx.clip();
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxW = 208;
      const boxH = 178;
      const boxAspect = boxW / boxH;
      let dw = boxW;
      let dh = boxH;
      let dx = 24;
      let dy = 26;
      if (aspect > boxAspect) {
        dw = boxH * aspect;
        dx = 24 - (dw - boxW) / 2;
      } else {
        dh = boxW / aspect;
        dy = 26 - (dh - boxH) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = product.color;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.roundRect(24, 26, 208, 178, 18);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = product.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 68px ${DISPLAY}`;
      ctx.fillText(product.name.slice(0, 2).toUpperCase(), 128, 118);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#1f2e27";
    ctx.font = `700 32px ${DISPLAY}`;
    ctx.fillText(product.name, 128, 226, 198);
    ctx.fillStyle = "#5c6a63";
    ctx.font = `500 20px ${DISPLAY}`;
    ctx.fillText(product.unit, 128, 258, 190);

    ctx.fillStyle = "#e9c98a";
    ctx.fillRect(0, 290, 256, 14);
    texture.needsUpdate = true;
  };

  paintBase();

  if (product.imageUrl) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => paintBase(img);
    img.onerror = () => {
      // Keep clean painted fallback when an external URL blocks CORS or fails to load.
    };
    img.src = product.imageUrl;
  }

  return texture;
}

export function customCutoutHeight(shape: "box" | "bottle" | "jar"): number {
  if (shape === "bottle") return 0.44;
  if (shape === "jar") return 0.32;
  return 0.38;
}

/**
 * Removes ONLY an outer near-white background connected to the image edges
 * (never touches white labels/logos inside the product). Skips images that
 * already contain transparency.
 */
function stripOuterWhiteBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    return;
  }
  const data = imageData.data;
  const idxOf = (x: number, y: number) => (y * w + x) * 4;
  const isNearWhite = (i: number) =>
    (data[i] ?? 0) >= 232 &&
    (data[i + 1] ?? 0) >= 232 &&
    (data[i + 2] ?? 0) >= 232 &&
    (data[i + 3] ?? 0) >= 235;
  const isEdgeWhite = (i: number) =>
    (data[i] ?? 0) >= 215 &&
    (data[i + 1] ?? 0) >= 215 &&
    (data[i + 2] ?? 0) >= 215 &&
    (data[i + 3] ?? 0) >= 200;

  // Skip if image already has transparent corners/edges.
  const corners = [idxOf(0, 0), idxOf(w - 1, 0), idxOf(0, h - 1), idxOf(w - 1, h - 1)];
  const hasTransparency = corners.some((i) => (data[i + 3] ?? 255) < 220);
  if (hasTransparency) return;
  if (!corners.every(isNearWhite)) return;

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const push = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < w; x++) {
    if (isNearWhite(idxOf(x, 0))) push(x, 0);
    if (isNearWhite(idxOf(x, h - 1))) push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    if (isNearWhite(idxOf(0, y))) push(0, y);
    if (isNearWhite(idxOf(w - 1, y))) push(w - 1, y);
  }

  let cleared = 0;
  while (head < tail) {
    const p = queue[head++] ?? 0;
    const x = p % w;
    const y = (p - x) / w;
    data[p * 4 + 3] = 0;
    cleared++;

    const neighbors: [number, number][] = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const np = ny * w + nx;
      if (visited[np]) continue;
      const ni = np * 4;
      if (isNearWhite(ni)) {
        visited[np] = 1;
        queue[tail++] = np;
      } else if (isEdgeWhite(ni)) {
        // Softly feather anti-aliased fringe next to outer white background.
        visited[np] = 1;
        data[ni + 3] = Math.min(data[ni + 3] ?? 255, 60);
      }
    }
  }

  // Guard: never erase almost the entire image if it's a blank white photo.
  if (cleared < total * 0.96) {
    ctx.putImageData(imageData, 0, 0);
  }
}

function findOpaqueBounds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): { x: number; y: number; cw: number; ch: number } {
  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    return { x: 0, y: 0, cw: w, ch: h };
  }
  const data = imageData.data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { x: 0, y: 0, cw: w, ch: h };
  return { x: minX, y: minY, cw: maxX - minX + 1, ch: maxY - minY + 1 };
}

/**
 * Loads a product photo as a crisp transparent cutout texture (no card, no white box).
 * Creates the THREE.CanvasTexture only once final cropped dimensions are known so WebGL
 * never gets stuck with a resized 4x4 placeholder texture.
 */
export function loadProductCutoutTexture(
  imageUrl: string,
  onLoad: (texture: THREE.CanvasTexture, aspect: number) => void,
  onError?: () => void,
): () => void {
  let cancelled = false;
  const img = new Image();
  if (!imageUrl.startsWith("data:")) {
    img.crossOrigin = "anonymous";
  }
  img.onload = () => {
    if (cancelled) return;
    const max = 512;
    const scale = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const sw = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const sh = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const work = document.createElement("canvas");
    work.width = sw;
    work.height = sh;
    const wctx = work.getContext("2d");
    if (!wctx) {
      onError?.();
      return;
    }
    wctx.clearRect(0, 0, sw, sh);
    wctx.drawImage(img, 0, 0, sw, sh);

    stripOuterWhiteBackground(wctx, sw, sh);
    const bounds = findOpaqueBounds(wctx, sw, sh);

    const out = document.createElement("canvas");
    out.width = bounds.cw;
    out.height = bounds.ch;
    const ctx = out.getContext("2d");
    if (!ctx) {
      onError?.();
      return;
    }
    ctx.clearRect(0, 0, bounds.cw, bounds.ch);
    ctx.drawImage(work, bounds.x, bounds.y, bounds.cw, bounds.ch, 0, 0, bounds.cw, bounds.ch);

    const texture = new THREE.CanvasTexture(out);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    onLoad(texture, bounds.cw / Math.max(1, bounds.ch));
  };
  img.onerror = () => {
    if (!cancelled) onError?.();
  };
  img.src = imageUrl;

  return () => {
    cancelled = true;
    img.onload = null;
    img.onerror = null;
  };
}

export type BannerDrawInput = {
  kind: "wall" | "hanging" | "floor_stand" | "arch" | "garland";
  title: string;
  subtitle: string;
  badge: string;
  color: string;
  imageUrl: string | null;
};

function bannerCanvasDims(kind: BannerDrawInput["kind"]): [number, number] {
  if (kind === "floor_stand") return [512, 1024];
  if (kind === "arch") return [1024, 240];
  if (kind === "hanging") return [1024, 364];
  return [1024, 452];
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const aspect = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
  const boxAspect = w / h;
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (aspect > boxAspect) {
    dw = h * aspect;
    dx = -(dw - w) / 2;
  } else {
    dh = w / aspect;
    dy = -(dh - h) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function renderBannerCanvas(banner: BannerDrawInput, img?: HTMLImageElement): THREE.CanvasTexture {
  const [w, h] = bannerCanvasDims(banner.kind);
  const vertical = banner.kind === "floor_stand";
  return canvasTexture(w, h, (ctx) => {
    // Rich diagonal retail gradient base
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, banner.color);
    grad.addColorStop(1, "#182420");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (img) {
      drawCoverImage(ctx, img, w, h);
      const hasText = Boolean(banner.title.trim() || banner.subtitle.trim());
      if (hasText) {
        const scrim = ctx.createLinearGradient(0, 0, 0, h);
        scrim.addColorStop(0, "rgba(18, 26, 23, 0.35)");
        scrim.addColorStop(0.5, "rgba(18, 26, 23, 0.58)");
        scrim.addColorStop(1, "rgba(18, 26, 23, 0.72)");
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      // Subtle geometric diagonal accent bands
      ctx.save();
      ctx.fillStyle = "rgba(233, 201, 138, 0.09)";
      ctx.beginPath();
      ctx.moveTo(w * 0.62, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(w * 0.42, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
      ctx.beginPath();
      ctx.moveTo(w * 0.78, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Crisp brass double frame
    const pad = vertical ? 22 : 18;
    ctx.strokeStyle = "#e9c98a";
    ctx.lineWidth = vertical ? 7 : 6;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.strokeStyle = "rgba(251, 245, 232, 0.38)";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 12, pad + 12, w - (pad + 12) * 2, h - (pad + 12) * 2);

    const badgeText = banner.badge.trim().slice(0, 10);
    const title = banner.title.trim();
    const subtitle = banner.subtitle.trim();

    if (vertical) {
      if (badgeText) {
        ctx.save();
        ctx.translate(w / 2, 235);
        ctx.fillStyle = "#e9c98a";
        ctx.beginPath();
        ctx.arc(0, 0, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fbf5e8";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = "#1b2622";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `700 72px ${DISPLAY}`;
        ctx.fillText(badgeText, 0, 4, 200);
        ctx.restore();
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (title) {
        ctx.fillStyle = "#fbf5e8";
        ctx.font = `700 68px ${DISPLAY}`;
        const words = title.split(/\s+/);
        if (words.length >= 2 && title.length > 9) {
          const mid = Math.ceil(words.length / 2);
          ctx.fillText(words.slice(0, mid).join(" "), w / 2, badgeText ? 480 : 390, w - 84);
          ctx.fillText(words.slice(mid).join(" "), w / 2, badgeText ? 560 : 470, w - 84);
        } else {
          ctx.fillText(title, w / 2, badgeText ? 520 : 440, w - 84);
        }
      }
      if (subtitle) {
        ctx.fillStyle = "#e9c98a";
        ctx.font = `600 36px ${DISPLAY}`;
        ctx.fillText(subtitle, w / 2, 690, w - 96);
      }
      // Subtle brand line at bottom
      ctx.fillStyle = "rgba(251, 245, 232, 0.85)";
      ctx.font = `700 30px ${DISPLAY}`;
      ctx.fillText("AIDEX", w / 2, h - 90);
    } else {
      const compact = banner.kind === "arch";
      const hasBadge = Boolean(badgeText);
      const textCenterX = hasBadge ? w * 0.4 : w * 0.5;
      const maxTextW = hasBadge ? w * 0.64 : w * 0.86;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (title) {
        ctx.fillStyle = "#fbf5e8";
        const titleSize = compact ? 84 : banner.kind === "hanging" ? 96 : 112;
        ctx.font = `700 ${titleSize}px ${DISPLAY}`;
        ctx.fillText(title, textCenterX, subtitle ? h * 0.41 : h * 0.52, maxTextW);
      }
      if (subtitle) {
        ctx.fillStyle = "#e9c98a";
        const subSize = compact ? 38 : banner.kind === "hanging" ? 42 : 48;
        ctx.font = `600 ${subSize}px ${DISPLAY}`;
        ctx.fillText(subtitle, textCenterX, h * 0.72, maxTextW);
      }
      if (hasBadge) {
        const bx = w - (compact ? 150 : 185);
        const by = h / 2;
        const r = compact ? 82 : 118;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-0.08);
        ctx.fillStyle = "#e9c98a";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fbf5e8";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.fillStyle = "#1b2622";
        ctx.font = `700 ${compact ? 48 : 66}px ${DISPLAY}`;
        ctx.fillText(badgeText, 0, 4, r * 1.65);
        ctx.restore();
      }
    }
  });
}

export function bannerTexture(banner: BannerDrawInput): THREE.CanvasTexture {
  return renderBannerCanvas(banner);
}

export function loadBannerTexture(
  banner: BannerDrawInput,
  onLoad: (tex: THREE.CanvasTexture) => void,
  onError?: () => void,
): () => void {
  if (!banner.imageUrl) return () => {};
  let cancelled = false;
  const img = new Image();
  if (!banner.imageUrl.startsWith("data:")) {
    img.crossOrigin = "anonymous";
  }
  img.onload = () => {
    if (cancelled) return;
    onLoad(renderBannerCanvas(banner, img));
  };
  img.onerror = () => {
    if (!cancelled) onError?.();
  };
  img.src = banner.imageUrl;
  return () => {
    cancelled = true;
    img.onload = null;
    img.onerror = null;
  };
}

export function chalkboardTexture(accent: string): THREE.CanvasTexture {
  return canvasTexture(512, 640, (ctx) => {
    ctx.fillStyle = "#222926";
    ctx.fillRect(0, 0, 512, 640);
    // Subtle chalk smudge
    ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
    ctx.fillRect(28, 28, 456, 584);
    ctx.strokeStyle = "#e9c98a";
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, 464, 592);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent === "#e8d9be" ? "#e9c98a" : "#e9c98a";
    ctx.font = `700 44px ${DISPLAY}`;
    ctx.fillText("BUGUNGI AKSIYA", 256, 118, 420);

    ctx.strokeStyle = "rgba(251, 245, 232, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(90, 168);
    ctx.lineTo(422, 168);
    ctx.stroke();

    ctx.fillStyle = "#fbf5e8";
    ctx.font = `600 42px ${DISPLAY}`;
    ctx.fillText("Yangi mevalar", 256, 255, 420);
    ctx.fillText("Issiq non", 256, 335, 420);
    ctx.fillText("Sovuq ichimlik", 256, 415, 420);

    ctx.fillStyle = "#e9c98a";
    ctx.font = `700 54px ${DISPLAY}`;
    ctx.fillText("-20% gacha", 256, 520, 420);
  });
}

/** Supermarket javon chetidagi narx yorliq lentalari (10 ta polkaning oldi uchun). */
export function priceRailTexture(priceLabel?: string | null): THREE.CanvasTexture {
  const trimmed = priceLabel?.trim();
  const tex = canvasTexture(1024, 128, (ctx) => {
    // Brushed aluminum/silver rail base
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "#eef1f5");
    grad.addColorStop(0.5, "#d8dde4");
    grad.addColorStop(1, "#b4bcc6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 128);

    // Subtle dark top/bottom clip lips
    ctx.fillStyle = "#232830";
    ctx.fillRect(0, 0, 1024, 7);
    ctx.fillRect(0, 121, 1024, 7);

    if (!trimmed) return;

    // One large, crisp, undistorted white price card per repeat slot (4 cards per 3.1m shelf)
    const cardW = 540;
    const cardH = 110;
    const x = (1024 - cardW) / 2;
    const y = 9;

    // Card drop edge
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(x + 4, y + 4, cardW, cardH);

    // Bright white card background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, cardW, cardH);

    // Bold supermarket red top header bar
    ctx.fillStyle = "#e54126";
    ctx.fillRect(x, y, cardW, 18);

    // Crisp dark border around card
    ctx.strokeStyle = "#1c222a";
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, cardW - 4, cardH - 4);

    // Huge bold price number + currency tag
    ctx.fillStyle = "#11161d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 72px ${DISPLAY}`;
    const numText = trimmed;
    const numWidth = Math.min(395, ctx.measureText(numText).width);
    const totalW = numWidth + 88;
    const startX = x + (cardW - totalW) / 2;
    ctx.fillText(numText, startX + numWidth / 2, y + 66, 395);

    ctx.fillStyle = "#e54126";
    ctx.textAlign = "left";
    ctx.font = `700 32px ${DISPLAY}`;
    ctx.fillText("so‘m", startX + numWidth + 10, y + 73, 84);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(trimmed ? 4 : 1, 1);
  return tex;
}

/** Meva oroli va kitob stendi oldidagi katta aniq narx taxtachasi. */
export function pricePlacardTexture(title: string, priceLabel: string): THREE.CanvasTexture {
  return canvasTexture(512, 256, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = "#e54126";
    ctx.fillRect(0, 0, 512, 68);

    ctx.strokeStyle = "#1c222a";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 246);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 40px ${DISPLAY}`;
    ctx.fillText(title.toUpperCase(), 256, 35, 460);

    ctx.fillStyle = "#11161d";
    ctx.font = `800 92px ${DISPLAY}`;
    ctx.fillText(priceLabel, 256, 146, 460);

    ctx.fillStyle = "#e54126";
    ctx.font = `700 36px ${DISPLAY}`;
    ctx.fillText("so‘m", 256, 212, 300);
  });
}

/** Shiftdan osiladigan qizil-to‘q sariq «SUPER NARX / Hafta taklifi» banneri. */
export function superNarxBannerTexture(
  headline: string,
  ovalTop = "SUPER",
  ovalBottom = "NARX",
  bgColor = "#ef4326",
): THREE.CanvasTexture {
  return canvasTexture(512, 680, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 680);
    grad.addColorStop(0, bgColor);
    grad.addColorStop(1, "#d92f1e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 680);

    // Subtle top/bottom highlight edge
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(0, 668, 512, 12);

    // Hanging eyelet rings
    for (const ex of [64, 448]) {
      ctx.fillStyle = "#f2f2f2";
      ctx.beginPath();
      ctx.arc(ex, 30, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(ex, 30, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tilted bright yellow oval badge
    ctx.save();
    ctx.translate(256, 225);
    ctx.rotate(-0.14);
    ctx.fillStyle = "#f7df2e";
    ctx.beginPath();
    ctx.ellipse(0, 0, 152, 108, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff8b8";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = "#df351c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 54px ${DISPLAY}`;
    ctx.fillText(ovalTop, 0, -24, 250);
    ctx.font = `800 62px ${DISPLAY}`;
    ctx.fillText(ovalBottom, 0, 32, 250);
    ctx.restore();

    // Bold white headline split cleanly across 2 lines
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const words = headline.split(/\s+/);
    ctx.font = `700 italic 76px ${DISPLAY}`;
    if (words.length >= 2) {
      const mid = Math.ceil(words.length / 2);
      ctx.fillText(words.slice(0, mid).join(" "), 256, 468, 456);
      ctx.fillText(words.slice(mid).join(" "), 256, 558, 456);
    } else {
      ctx.fillText(headline, 256, 512, 456);
    }

    // Subtle footer rule
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fillRect(156, 622, 200, 6);
  });
}

/** Javon chetiga ilinadigan sariq oval «Super Narx» vobleri. */
export function superNarxWobblerTexture(label = "Super Narx"): THREE.CanvasTexture {
  return canvasTexture(256, 160, (ctx) => {
    ctx.clearRect(0, 0, 256, 160);
    ctx.save();
    ctx.translate(128, 80);
    ctx.rotate(-0.12);
    ctx.fillStyle = "#f5dc2c";
    ctx.beginPath();
    ctx.ellipse(0, 0, 114, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d92f1e";
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = "#1d2228";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 40px ${DISPLAY}`;
    ctx.fillText(label, 0, 2, 185);
    ctx.restore();
  });
}

/** Javon yonidan chiqib turadigan vertikal «stopper» belgisi. */
export function aisleStopperTexture(
  title = "SUPER NARX",
  subtitle = "Har kuni yangi",
): THREE.CanvasTexture {
  return canvasTexture(256, 512, (ctx) => {
    // Upper warm orange promo half
    ctx.fillStyle = "#ea8635";
    ctx.fillRect(0, 0, 256, 252);
    // Lower clean cream notepad half
    ctx.fillStyle = "#f7f0e6";
    ctx.fillRect(0, 252, 256, 260);
    ctx.strokeStyle = "#d8c7b0";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 504);

    // Subtle red heart/check mark badge
    ctx.fillStyle = "#e03a26";
    ctx.beginPath();
    ctx.arc(128, 126, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8df3c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 32px ${DISPLAY}`;
    ctx.fillText("AIDEX", 128, 128, 108);

    // Vertical notepad divider lines
    ctx.strokeStyle = "rgba(35, 38, 44, 0.16)";
    ctx.lineWidth = 3;
    for (let y = 370; y < 480; y += 34) {
      ctx.beginPath();
      ctx.moveTo(34, y);
      ctx.lineTo(222, y);
      ctx.stroke();
    }

    ctx.fillStyle = "#1f242a";
    ctx.font = `700 28px ${DISPLAY}`;
    ctx.fillText(title, 128, 304, 210);
    ctx.fillStyle = "#5c646d";
    ctx.font = `600 22px ${DISPLAY}`;
    ctx.fillText(subtitle, 128, 342, 210);
  });
}

/** Markaziy promo orol tagidagi karton qutilar tekstura bezagi. */
export function promoBoxTexture(title = "YANGI HOSIL", code = "004"): THREE.CanvasTexture {
  const tex = canvasTexture(512, 256, (ctx) => {
    ctx.fillStyle = "#c9a87c";
    ctx.fillRect(0, 0, 512, 256);
    // Two stacked box rows
    ctx.strokeStyle = "#8a6840";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 122);
    ctx.strokeRect(259, 3, 250, 122);
    ctx.strokeRect(3, 131, 164, 122);
    ctx.strokeRect(173, 131, 166, 122);
    ctx.strokeRect(345, 131, 164, 122);

    // Red supermarket mark + label
    ctx.fillStyle = "#d93b26";
    ctx.font = `800 30px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 128, 66, 210);
    ctx.fillText("SUPER NARX", 384, 66, 210);

    // Pallet stencil codes
    ctx.fillStyle = "#b53624";
    ctx.font = `800 54px ${DISPLAY}`;
    ctx.fillText(code, 85, 194);
    ctx.fillText("005", 256, 194);
    ctx.fillText(code, 427, 194);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

/** Draw the signature yellow tilted price-tag with red lightning bolt from reference photo #2. */
function drawLightningTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  angle = -0.22,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Tag body
  ctx.fillStyle = "#e3d64a";
  ctx.beginPath();
  ctx.moveTo(-48, -72);
  ctx.lineTo(48, -72);
  ctx.lineTo(62, -40);
  ctx.lineTo(62, 68);
  ctx.quadraticCurveTo(62, 82, 48, 82);
  ctx.lineTo(-48, 82);
  ctx.quadraticCurveTo(-62, 82, -62, 68);
  ctx.lineTo(-62, -40);
  ctx.closePath();
  ctx.fill();

  // Subtle shadow edge
  ctx.strokeStyle = "#9c911f";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Hang loop ring
  ctx.strokeStyle = "#c83226";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -56, 12, 0, Math.PI * 2);
  ctx.stroke();

  // Bold red lightning bolt inside tag
  ctx.fillStyle = "#cc2229";
  ctx.beginPath();
  ctx.moveTo(8, -28);
  ctx.lineTo(-22, 18);
  ctx.lineTo(2, 18);
  ctx.lineTo(-8, 62);
  ctx.lineTo(26, 8);
  ctx.lineTo(2, 8);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/** Hero red header board: «Yanada arzon narx!» (photo #2). */
export function promoHeaderBoardTexture(): THREE.CanvasTexture {
  return canvasTexture(768, 384, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 768, 384);
    grad.addColorStop(0, "#b91e27");
    grad.addColorStop(1, "#d92b32");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 384);

    // Subtle sheen border
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 748, 364);

    ctx.fillStyle = "#f9d6c4";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `800 84px ${DISPLAY}`;
    ctx.fillText("Yanada", 56, 118, 430);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("arzon", 56, 206, 430);
    ctx.fillText("narx!", 56, 294, 430);

    drawLightningTag(ctx, 588, 198, 1.55, -0.18);
  });
}

/** Red curved endcap side panel with lightning tag & vertical message (photo #2). */
export function promoSidePanelTexture(): THREE.CanvasTexture {
  return canvasTexture(384, 768, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, "#d42b33");
    grad.addColorStop(1, "#b11b23");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 384, 768);

    drawLightningTag(ctx, 192, 260, 1.68, -0.15);

    ctx.fillStyle = "#fff5eb";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 54px ${DISPLAY}`;
    ctx.fillText("Narxlar", 192, 495, 320);
    ctx.fillText("yanada", 192, 558, 320);
    ctx.fillStyle = "#f7df6d";
    ctx.fillText("past!", 192, 626, 320);
  });
}

/** Rounded red pill sub-sign flanking the hero header (photo #2). */
export function promoPillTexture(top: string, bottom: string): THREE.CanvasTexture {
  return canvasTexture(512, 160, (ctx) => {
    ctx.fillStyle = "#e03b43";
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 148);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 48px ${DISPLAY}`;
    ctx.fillText(top, 256, 60, 440);
    ctx.fillStyle = "#ffe6d6";
    ctx.font = `600 34px ${DISPLAY}`;
    ctx.fillText(bottom, 256, 114, 440);
  });
}

/** Dark teal-green vertical side strip on right gondola endcap (photo #2). */
export function tealSideStripTexture(): THREE.CanvasTexture {
  return canvasTexture(160, 768, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, "#1f5a55");
    grad.addColorStop(1, "#143c39");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 160, 768);
    ctx.strokeStyle = "#8dc5b8";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 140, 748);

    ctx.save();
    ctx.translate(80, 384);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = "#f2fbf8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 42px ${DISPLAY}`;
    ctx.fillText("AKSIYADA ISHTIROK ETING!", 0, 0, 680);
    ctx.restore();
  });
}

/** Green-and-white upright laundry/detergent powder pouch (photo #2 top two shelves). */
export function detergentBagTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 320, (ctx) => {
    ctx.fillStyle = "#f5f7f6";
    ctx.fillRect(0, 0, 256, 320);

    // Top white gusset with red logo dot
    ctx.fillStyle = "#d92f2b";
    ctx.beginPath();
    ctx.arc(62, 54, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#222";
    ctx.fillRect(100, 42, 118, 18);

    // Vivid emerald green lower pouch panel
    const grad = ctx.createLinearGradient(0, 110, 0, 320);
    grad.addColorStop(0, "#24b54a");
    grad.addColorStop(1, "#127d32");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 130);
    ctx.quadraticCurveTo(128, 92, 256, 130);
    ctx.lineTo(256, 320);
    ctx.lineTo(0, 320);
    ctx.closePath();
    ctx.fill();

    // Sparkling white foam swirl
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.beginPath();
    ctx.arc(128, 224, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#188f39";
    ctx.font = `800 28px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TOZA", 128, 224);
  });
}

/** Blue-and-white wrapped paper towel roll pack (photo #2 middle shelves). */
export function paperTowelPackTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#eef4fa";
    ctx.fillRect(0, 0, 256, 256);

    // Deep blue wrap band
    const grad = ctx.createLinearGradient(0, 76, 0, 230);
    grad.addColorStop(0, "#1c4da1");
    grad.addColorStop(1, "#11326d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 92, 256, 136);

    // Two roll seams
    ctx.strokeStyle = "rgba(180,200,225,0.7)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();

    // Red crest badge
    ctx.fillStyle = "#d92d2c";
    ctx.beginPath();
    ctx.arc(128, 52, 24, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white label stripe
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(28, 128, 200, 44);
    ctx.fillStyle = "#1c4da1";
    ctx.font = `800 24px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SOCHIQ 4x", 128, 150);
  });
}

/** White & red toilet paper roll multi-pack showing spiral cores (photo #2 bottom shelf). */
export function toiletPaperPackTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 192, (ctx) => {
    ctx.fillStyle = "#f4f2ee";
    ctx.fillRect(0, 0, 256, 192);

    // Red/pink plastic outer band
    ctx.fillStyle = "#d93b42";
    ctx.fillRect(0, 68, 256, 48);

    // 4x2 circular roll faces
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = 32 + col * 64;
        const cy = 48 + row * 96;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy, 27, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#cbc6be";
        ctx.lineWidth = 3;
        ctx.stroke();
        // Cardboard inner core
        ctx.fillStyle = "#b89f82";
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

/** Instant noodle pouch / cup ramen lid & side graphic (photo #3). */
export function ramenPackageTexture(
  bg: string,
  accent: string,
  stripe: string,
  label: string,
): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // Bold diagonal band
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 72);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 72, 256, 18);

    // Stylized appetizing ramen bowl circle
    ctx.fillStyle = "#fff8ee";
    ctx.beginPath();
    ctx.arc(128, 174, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d68a27";
    ctx.beginPath();
    ctx.arc(128, 174, 46, 0, Math.PI * 2);
    ctx.fill();
    // Noodle squiggles
    ctx.strokeStyle = "#fce082";
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(92, 174 + i * 11);
      ctx.bezierCurveTo(114, 162 + i * 11, 142, 186 + i * 11, 164, 174 + i * 11);
      ctx.stroke();
    }

    // Label banner
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 42px ${DISPLAY}`;
    ctx.fillText(label, 128, 38, 224);
  });
}

/** Colorful supermarket snack / biscuit / cereal box graphic (photo #1). */
export function snackBoxTexture(bg: string, band: string, label: string): THREE.CanvasTexture {
  return canvasTexture(256, 320, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);

    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 256, 108);

    // Warm cookie/snack graphic emblem
    ctx.fillStyle = "#fff7eb";
    ctx.beginPath();
    ctx.arc(128, 212, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b87433";
    ctx.beginPath();
    ctx.arc(128, 212, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5c3317";
    for (const [dx, dy] of [
      [-18, -12],
      [16, -18],
      [-8, 18],
      [20, 12],
      [0, -4],
    ]) {
      ctx.beginPath();
      ctx.arc(128 + dx!, 212 + dy!, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 38px ${DISPLAY}`;
    ctx.fillText(label, 128, 56, 220);
  });
}

/** Orange & cream rounded aisle stopper flag from reference photo #3. */
export function ramenStopperTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 512, (ctx) => {
    ctx.fillStyle = "#f2ebe1";
    ctx.fillRect(0, 0, 256, 512);
    const topGrad = ctx.createLinearGradient(0, 0, 0, 230);
    topGrad.addColorStop(0, "#f29b4b");
    topGrad.addColorStop(1, "#e27d32");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 256, 220);

    // Red heart-check badge
    ctx.fillStyle = "#d92f2b";
    ctx.beginPath();
    ctx.arc(128, 152, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 30px ${DISPLAY}`;
    ctx.fillText("AIDEX", 128, 152, 76);

    // Notebook spiral dots
    ctx.fillStyle = "#3a404a";
    for (let x = 22; x < 244; x += 26) {
      ctx.beginPath();
      ctx.arc(x, 232, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#2b3038";
    ctx.font = `800 32px ${DISPLAY}`;
    ctx.fillText("Hammasi", 128, 326, 210);
    ctx.fillText("bir joyda", 128, 370, 210);
    ctx.fillStyle = "#d95b26";
    ctx.font = `700 26px ${DISPLAY}`;
    ctx.fillText("Har kuni yangi", 128, 434, 210);
  });
}
