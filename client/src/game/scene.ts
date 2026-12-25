// G-Dragon FURNITURE — 3D scene rebuilt from the user's reference boards:
// blue big-box exterior with yellow signage, glass storefront, parking lot,
// high truss ceiling with hanging wayfinding, showroom vignettes per zone,
// and furniture modelled after the reference product shapes.
// Signage reads "G-Dragon FURNITURE" (never IKEA).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Crowd, type CrowdLook } from "./crowd";
import { makeStaffHat } from "./staffHats";
import { DESK_SHARE, HELP_SHARE } from "./gameplay";
import { planRest, planWork, type Guest, type WorkStep } from "./staffWork";
import { LUX, luxSpec, type MatSpec } from "./luxPalette";
import { lazyCanvasTexture } from "./lazyTexture";
import { applyLook, batchStatic, staticSolidMaterial } from "./staticBatch";
import { buildTaipeiInterior, paintDaisy, paintDaisyCloth, paintLuxBox, paintMarble, type LuxPlaces } from "./taipeiInterior";
import { loadStaffModels, restoreStaffTextures, makeUniformPerson, pumpStaffModels, STAFF_HAIR_FEMALE, STAFF_HAIR_MALE, type StaffLook, type UniformPerson } from "./uniform";
import { staffAppearance, type StaffAppearance } from "./gameplay";
import { INTERACTABLES, MAP_SCALE, ZONES, zoneAt, type WeatherKind, type ZoneId } from "./data";

export interface SaleResult { converted: boolean; amount: number; productName: string }
export interface SceneCallbacks {
  onNear: (id: string | null) => void;
  onZone: (zoneId: ZoneId) => void;
  /** 回傳進店時的售價定位，結帳時照這個價格算 */
  onCustomerEnter: () => number;
  // 逛完後決定要不要買；要買的人才去排隊，輪到時才結帳
  /** helped：銷售員介紹過的客人比較會買 */
  wantsToBuy: (helped: boolean) => "buy" | "no" | "soldout";
  requestSale: (priceTier: number) => SaleResult;
  /** 客人等不到誰而離開 */
  onCustomerGaveUp: (reason: "sales" | "checkout" | "service") => void;
  onTrashCleaned?: () => void;
  onCustomerNear?: (near: boolean) => void;
  onThiefCaught?: () => void;
  onThiefEscaped?: () => void;
  // 說話泡泡出現時通知（泡泡文字一律中文；App 以當地語言發音朗讀）
  onSpeechBubble?: (kind: "customer" | "staff", line: string) => void;
  // 玩家走動腳步（outdoor=停車場柏油、cart=推著購物車）
  onFootstep?: (outdoor: boolean, cart: boolean) => void;
  /** 換店載入圖片時傳城市名，載完傳空字串 */
  onBranchLoading?: (city: string) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onSceneError?: (message: string) => void;
}
export type StaffMode = "work" | "rest" | "off";
export type IncidentKind =
  | "conflict" | "couple" | "kid" | "thief"
  | "earthquake" | "typhoon" | "power" | "water";
export interface UtilityState { powerOut: boolean; waterOut: boolean; typhoon: boolean }
export interface BranchTheme {
  branchId: string; city: string; style: string; accent: string;
  secondary: string; wall: string; landmark: string; decor: string;
  // 說話泡泡文字一律中文（客人狀態台詞＋員工職位台詞），不隨分店
  // 語言改變；發音由 App 依當地城市國家語言朗讀。
}
export interface PerfStats {
  fps: number;
  frameMs: number;
  people: number;
  movingPeople: number;
  stuckRecoveries: number;
  quality: "high" | "balanced" | "smooth";
}
export interface CelebrityAd { name: string; product: string; slogan: string; color: string; city: string }
export interface SceneApi {
  setMove: (x: number, y: number) => void;
  // First-person view: rotateCamera turns the head (positive = look left),
  // pitchCamera tilts it (positive = look up).
  rotateCamera: (dYaw: number) => void;
  /** 按住跑步：走得快一點，只影響玩家自己 */
  setRun: (on: boolean) => void;
  pitchCamera: (dPitch: number) => void;
  // simulate：畫面被工作站蓋住但仍在營業，客人照常走動、排隊、結帳
  setPaused: (b: boolean, simulate?: boolean) => void;
  /** cashierLanes：前幾條線要有收銀員站定才會結帳，其餘是自助結帳機；0 條線＝沒人能結帳 */
  setCheckout: (openLanes: number, secondsPerCustomer: number, cashierLanes: number) => void;
  clearCustomers: () => void;
  /** 打烊前停止進客，讓店裡的人把東西買完 */
  setDoorsOpen: (open: boolean) => void;
  /** 打烊：已在排隊的人結完帳，其餘離開；回傳還在逛的人數 */
  closeStore: () => number;
  getCrowd: () => { inStore: number; queueing: number; openLanes: number; waitingSales: number; waitingDesk: number };
  setFootfall: (perMinute: number) => void;
  setStaff: (list: { id: number; zone: ZoneId; mode: StaffMode; role?: string; key?: string; name?: string; pace?: number }[]) => void;
  setPlayerMode: (mode: "manager" | "customer") => void;
  setPlayerRole: (role: string | null) => void;
  addTrash: () => void;
  requestPersuasion: () => void;
  spawnIncident: (type: IncidentKind) => { x: number; z: number };
  clearIncident: () => void;
  setUtilityState: (state: UtilityState) => void;
  boostGuard: () => void;
  setTaskTarget: (pos: { x: number; z: number } | null) => void;
  playPose: (pose: "sit" | "lie" | "stand" | "work", spot?: { x: number; z: number; y: number; face: number }) => void;
  cancelPose: () => void;
  teleport: (x: number, z: number) => void;
  setCart: (active: boolean, itemCount: number) => void;
  setPromo: (promo: { tv: boolean; internet: boolean; billboard: boolean }) => void;
  // Local celebrity endorsement (typographic poster, no likeness): shown on
  // the entrance standee, promo wall and roadside billboard; null hides it.
  setCelebrityAd: (ad: CelebrityAd | null) => void;
  setBranchTheme: (theme: BranchTheme) => void;
  // Time-of-day + city weather: drives sun position/colour, sky, fog,
  // rain/snow particles, clouds, stars and night store lighting.
  setEnvironment: (env: { hour: number; weather: WeatherKind }) => void;
  spawnMysteryCustomer: () => void;
  // First-person workstation view (reference photos): both hands are visible
  // at the counter, holding the role's real tool.
  setWorkstationHands: (role: string | null) => void;
  pulseHands: () => void;
  teleportFacing: (x: number, z: number, yaw: number, pitch?: number) => void;
  getPerfStats: () => PerfStats;
  dispose: () => void;
}

interface Collider {
  x1: number; x2: number; z1: number; z2: number;
  off?: boolean; lux?: boolean; annex?: boolean; corridor?: boolean; closure?: boolean; campus?: boolean;
}
interface Person {
  group: THREE.Group;
  body: THREE.Group;
  legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh;
  walkPhase: number;
  accessories?: Record<string, THREE.Group>;
  accessoryBuilders?: Record<string, () => THREE.Group>;
  // 店員的寫實模型才有：換職位帽與識別證、關節彎曲、遠近細緻度
  uniform?: Pick<UniformPerson, "setUniformRole" | "act" | "gait" | "setDetail" | "setLook">;
  mats?: { shirt: THREE.MeshStandardMaterial; pants: THREE.MeshStandardMaterial;
    skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial };
}

// ---------- Procedural textures (wood grain / fabric / stone / plank floor …) ----------
export type TexKind =
  | "wood" | "fabric" | "marble" | "tile" | "rug" | "floral" | "stripe"
  | "cardboard" | "speckle" | "leather" | "grass" | "screen" | "weave"
  | "plank" | "concrete" | "asphalt" | "panel"
  | "daisy" | "luxmarble" | "luxscreen" | "luxcard"; // 台北黑金內裝

// GD 雛菊商標：白/粉花瓣＋黑花心（不使用任何真人肖像）
function drawDaisy(ctx: CanvasRenderingContext2D, x: number, y: number, r: number,
  petal = "#ffffff", centre = "#17171c") {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = petal;
  ctx.strokeStyle = "rgba(23,23,28,0.55)"; ctx.lineWidth = Math.max(1.5, r * 0.045);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.52, r * 0.3, a, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = centre;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f5c542";
  ctx.beginPath(); ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function seededRand(seedText: string) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h ^= h >>> 13;
    return ((h >>> 0) % 10000) / 10000;
  };
}
function brighten(hex: string, f: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  if (Number.isNaN(n)) return hex;
  const mix = (v: number) => Math.round(v + (255 - v) * f);
  return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}
function shade(hex: string, f: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}
// Resources in the global caches are shared by many meshes (and may outlive
// one scene instance), so dynamic-object cleanup must never dispose them.
// Everything not marked here is owned by the object being removed.
const sharedResources = new WeakSet<object>();
function markShared<T extends object>(resource: T): T {
  sharedResources.add(resource);
  return resource;
}
function solidTexture(color: string): THREE.Texture {
  let r = 255, g = 255, b = 255, a = 255;
  if (color === "transparent") {
    a = 0;
  } else {
    const hex = color.trim().match(/^#([0-9a-f]{6})$/i);
    const rgb = color.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i);
    if (hex) {
      const n = parseInt(hex[1]!, 16);
      r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
    } else if (rgb) {
      r = Math.min(255, Number(rgb[1]));
      g = Math.min(255, Number(rgb[2]));
      b = Math.min(255, Number(rgb[3]));
      if (rgb[4] !== undefined) a = Math.round(Math.max(0, Math.min(1, Number(rgb[4]))) * 255);
    }
  }
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function canvasContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext("2d");
  } catch {
    return null;
  }
}
function disposeObject3D(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const renderable = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    // Sprite geometry is shared internally by Three.js; only its material
    // and texture belong to this sprite.
    if (!(obj instanceof THREE.Sprite) && renderable.geometry && !sharedResources.has(renderable.geometry)) {
      geometries.add(renderable.geometry);
    }
    const mats = Array.isArray(renderable.material)
      ? renderable.material
      : renderable.material ? [renderable.material] : [];
    for (const material of mats) {
      if (sharedResources.has(material)) continue;
      materials.add(material);
      for (const value of Object.values(material as unknown as Record<string, unknown>)) {
        if (value instanceof THREE.Texture && !sharedResources.has(value)) textures.add(value);
      }
    }
  });
  for (const tex of textures) tex.dispose();
  for (const material of materials) material.dispose();
  for (const geo of geometries) geo.dispose();
}
function removeAndDispose(obj: THREE.Object3D) {
  obj.removeFromParent();
  disposeObject3D(obj);
}
const texCache = new Map<string, THREE.CanvasTexture>();
function makeTexture(kind: TexKind, base: string, accent = "#ffffff"): THREE.CanvasTexture {
  const key = `${kind}|${base}|${accent}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const paint = () => {
  const S = 256;
  const c = document.createElement("canvas"); c.width = S; c.height = S;
  const ctx = canvasContext(c);
  if (!ctx) return c;
  const rnd = seededRand(key);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  const speckles = (count: number, alpha: number, maxR = 2.2) => {
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = alpha * (0.4 + rnd() * 0.6);
      ctx.fillStyle = rnd() > 0.5 ? shade(base, 0.72) : shade(base, 1.22);
      ctx.beginPath();
      ctx.arc(rnd() * S, rnd() * S, 0.5 + rnd() * maxR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  const woodGrain = (lines: number, alpha: number) => {
    for (let i = 0; i < lines; i++) {
      const y = (i / lines) * S + rnd() * 5;
      ctx.strokeStyle = shade(base, 0.68 + rnd() * 0.5);
      ctx.globalAlpha = alpha * (0.5 + rnd() * 0.7);
      ctx.lineWidth = 0.8 + rnd() * 2.2;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 16) {
        const yy = y + Math.sin(x * 0.045 + i * 1.7) * 3 + Math.sin(x * 0.012 + i) * 2;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  if (kind === "daisy") paintDaisyCloth(ctx, S, base);
  else if (kind === "luxmarble") paintMarble(ctx, S, base, accent);
  else if (kind === "luxcard") paintLuxBox(ctx, S, base);
  else if (kind === "luxscreen") paintDaisy(ctx, S / 2, S / 2, S * 0.42, "#e9e2d4", "#1a1712");
  else if (kind === "wood") {
    woodGrain(42, 0.55);
    for (let i = 0; i < 4; i++) {
      const x = rnd() * S, y = rnd() * S;
      for (let r = 9; r > 1; r -= 2) {
        ctx.strokeStyle = shade(base, 0.6); ctx.globalAlpha = 0.45; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r, 0.3, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1; speckles(260, 0.16, 1.4);
  } else if (kind === "plank") {
    // light oak plank floor like the reference showrooms
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const y0 = (r * S) / rows;
      ctx.fillStyle = shade(base, 0.94 + rnd() * 0.13);
      ctx.fillRect(0, y0, S, S / rows);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y0, S, S / rows); ctx.clip();
      ctx.translate(0, y0 - (r * S) / rows);
      woodGrain(16, 0.32);
      ctx.restore();
      ctx.fillStyle = shade(base, 0.62); ctx.globalAlpha = 0.85;
      ctx.fillRect(0, y0, S, 2.4);
      ctx.fillRect(((r * 97) % 200) + 20, y0, 2.4, S / rows);
      ctx.globalAlpha = 1;
    }
    speckles(300, 0.1, 1.3);
  } else if (kind === "fabric" || kind === "weave") {
    const step = kind === "weave" ? 7 : 4;
    for (let y = 0; y < S; y += step) {
      ctx.globalAlpha = 0.16; ctx.fillStyle = shade(base, 0.7); ctx.fillRect(0, y, S, 1.4);
      ctx.globalAlpha = 0.13; ctx.fillStyle = shade(base, 1.28); ctx.fillRect(0, y + step / 2, S, 1.2);
    }
    for (let x = 0; x < S; x += step) {
      ctx.globalAlpha = 0.1; ctx.fillStyle = shade(base, 0.78); ctx.fillRect(x, 0, 1.2, S);
    }
    ctx.globalAlpha = 1; speckles(700, 0.2, 1.3);
  } else if (kind === "marble" || kind === "speckle" || kind === "concrete") {
    speckles(kind === "speckle" ? 750 : 520, 0.24, kind === "speckle" ? 3.4 : 2);
    const chips = ["#b8a88f", "#8a97a5", "#c9b8a3", "#7d8b99", "#d8cbb6"];
    for (let i = 0; i < (kind === "concrete" ? 60 : 220); i++) {
      ctx.globalAlpha = 0.3 + rnd() * 0.4;
      ctx.fillStyle = chips[Math.floor(rnd() * chips.length)]!;
      const x = rnd() * S, y = rnd() * S, r = 1 + rnd() * 4;
      ctx.beginPath();
      ctx.moveTo(x - r, y); ctx.lineTo(x, y - r * 0.7); ctx.lineTo(x + r, y + r * 0.4); ctx.lineTo(x - r * 0.3, y + r);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (kind === "marble") {
      for (let i = 0; i < 11; i++) {
        ctx.strokeStyle = i % 3 ? "#9aa7b4" : "#c2a878";
        ctx.globalAlpha = 0.28 + rnd() * 0.34; ctx.lineWidth = 0.7 + rnd() * 1.8;
        let x = rnd() * S, y = 0;
        ctx.beginPath(); ctx.moveTo(x, y);
        while (y < S) { y += 18 + rnd() * 26; x += (rnd() - 0.5) * 52; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (kind === "concrete") {
      ctx.strokeStyle = shade(base, 0.78); ctx.lineWidth = 3; ctx.globalAlpha = 0.7;
      ctx.strokeRect(1, 1, S - 2, S - 2);
      ctx.globalAlpha = 1;
    }
  } else if (kind === "asphalt") {
    speckles(2600, 0.4, 1.8);
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.12; ctx.fillStyle = shade(base, 0.7);
      ctx.beginPath(); ctx.ellipse(rnd() * S, rnd() * S, 14 + rnd() * 30, 8 + rnd() * 18, rnd() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "panel") {
    // blue metal cladding panels of the big-box facade
    const grad = ctx.createLinearGradient(0, 0, S, 0);
    grad.addColorStop(0, shade(base, 0.92)); grad.addColorStop(0.5, shade(base, 1.08)); grad.addColorStop(1, shade(base, 0.9));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = shade(base, 0.6);
    for (let x = 0; x <= S; x += 64) ctx.fillRect(x - 1.5, 0, 3, S);
    ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffffff";
    for (let x = 32; x < S; x += 64) ctx.fillRect(x, 0, 2, S);
    ctx.globalAlpha = 1; speckles(180, 0.1, 1.4);
  } else if (kind === "tile") {
    speckles(240, 0.12, 1.4);
    ctx.strokeStyle = shade(base, 0.74); ctx.lineWidth = 4; ctx.globalAlpha = 0.85;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo((i * S) / 4, 0); ctx.lineTo((i * S) / 4, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i * S) / 4); ctx.lineTo(S, (i * S) / 4); ctx.stroke();
    }
    ctx.globalAlpha = 0.16; ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, S / 4, S / 4); ctx.fillRect(S / 2, S / 2, S / 4, S / 4);
    ctx.globalAlpha = 1;
  } else if (kind === "rug") {
    speckles(480, 0.16, 1.4);
    drawDaisy(ctx, 64, 64, 34, "#ffffff", "#17171c");
    drawDaisy(ctx, 192, 192, 34, "#f7a8c4", "#17171c");
    drawDaisy(ctx, 192, 64, 24, "#17171c", "#f5c542");
    drawDaisy(ctx, 64, 192, 24, "#f7a8c4", "#17171c");
    ctx.strokeStyle = accent; ctx.globalAlpha = 0.45; ctx.lineWidth = 2.4;
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
      const cx = gx * 64 + 32, cy = gy * 64 + 32;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 21); ctx.lineTo(cx + 21, cy); ctx.lineTo(cx, cy + 21); ctx.lineTo(cx - 21, cy);
      ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.45;
    }
    ctx.globalAlpha = 1;
  } else if (kind === "floral") {
    speckles(420, 0.14, 1.3);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 7;
      ctx.globalAlpha = 0.55; ctx.fillStyle = "#5d9c66";
      ctx.beginPath(); ctx.ellipse(x + r, y + r * 0.7, r * 0.75, r * 0.32, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.fillStyle = accent;
      for (let pt = 0; pt < 5; pt++) {
        const a = (pt / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, r * 0.36, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#f7c948";
      ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "stripe") {
    for (let x = 0; x < S; x += 42) {
      ctx.fillStyle = accent; ctx.globalAlpha = 0.88; ctx.fillRect(x, 0, 17, S);
      ctx.globalAlpha = 0.5; ctx.fillRect(x + 24, 0, 4, S);
    }
    ctx.globalAlpha = 1; speckles(500, 0.16, 1.3);
  } else if (kind === "cardboard") {
    // AB 版 CIS 包裝：奶油白盒身＋粉紅封條＋黑雛菊商標（平板包裝/包裹統一）
    ctx.globalAlpha = 0.88; ctx.fillStyle = "#fff8ee"; ctx.fillRect(0, 0, S, S);
    ctx.globalAlpha = 1;
    for (let x = 0; x < S; x += 9) {
      ctx.globalAlpha = 0.1; ctx.fillStyle = shade(base, 0.74); ctx.fillRect(x, 0, 2, S);
    }
    ctx.globalAlpha = 0.95; ctx.fillStyle = "#f7a8c4"; ctx.fillRect(S * 0.44, 0, S * 0.12, S);
    ctx.fillStyle = "#17171c"; ctx.fillRect(0, S * 0.86, S, S * 0.14);
    ctx.fillStyle = "#f5c542"; ctx.font = `900 ${S * 0.075}px "Noto Sans TC", sans-serif`;
    ctx.textAlign = "center"; ctx.fillText("G-Dragon FURNITURE", S / 2, S * 0.955);
    drawDaisy(ctx, S * 0.24, S * 0.34, S * 0.17, "#ffffff", "#17171c");
    drawDaisy(ctx, S * 0.78, S * 0.6, S * 0.12, "#f7a8c4", "#17171c");
    ctx.globalAlpha = 1; speckles(220, 0.12, 1.4);
  } else if (kind === "leather") {
    speckles(2400, 0.3, 1.5);
    for (let i = 0; i < 46; i++) {
      ctx.strokeStyle = shade(base, 0.66); ctx.globalAlpha = 0.28; ctx.lineWidth = 1;
      const x = rnd() * S, y = rnd() * S;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 34); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "grass") {
    speckles(1600, 0.35, 2);
    for (let i = 0; i < 900; i++) {
      ctx.strokeStyle = rnd() > 0.5 ? shade(base, 0.68) : shade(base, 1.3);
      ctx.globalAlpha = 0.5; ctx.lineWidth = 1.3;
      const x = rnd() * S, y = rnd() * S;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 5, y - 4 - rnd() * 6); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "screen") {
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0, "#7dd3fc"); grad.addColorStop(0.62, "#bae6fd"); grad.addColorStop(1, "#86c98a");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(204, 52, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    for (const [x, y, r] of [[58, 58, 24], [88, 50, 19], [150, 84, 17]] as const) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#4d7c5f";
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(78, 128); ctx.lineTo(150, 210); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#639a72";
    ctx.beginPath(); ctx.moveTo(96, 216); ctx.lineTo(186, 138); ctx.lineTo(256, 216); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8a5a3b"; ctx.fillRect(112, 188, 42, 34);
    ctx.fillStyle = "#b91c1c";
    ctx.beginPath(); ctx.moveTo(104, 190); ctx.lineTo(133, 164); ctx.lineTo(162, 190); ctx.closePath(); ctx.fill();
  }
  return c;
  };
  const tex = lazyCanvasTexture(paint);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (texCache.size < 500) texCache.set(key, markShared(tex));
  return tex;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.85, kind?: TexKind, accent?: string, repeat = 1, metal = 0.02): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${kind ?? ""}|${accent ?? ""}|${repeat}|${metal}`;
  let m = matCache.get(key);
  if (!m) {
    if (kind) {
      const tex = makeTexture(kind, color, accent).clone();
      if (matCache.size < 1200) markShared(tex); // 沒進快取的跟著客人一起釋放，不會越積越多
      tex.needsUpdate = true;
      tex.repeat.set(repeat, repeat);
      m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: metal });
    } else {
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: metal });
    }
    m.userData.spec = { color, rough, kind, accent, repeat, metal } satisfies MatSpec;
    if (matCache.size < 1200) matCache.set(key, markShared(m));
  }
  return m;
}
const glassMat = markShared(new THREE.MeshPhysicalMaterial({
  color: "#cfe9f7", transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0,
  side: THREE.DoubleSide, depthWrite: false,
}));
const cheekMat = markShared(new THREE.MeshStandardMaterial({
  color: "#f49ac1", roughness: 0.9, transparent: true, opacity: 0.45,
}));
const boxGeoCache = new Map<string, THREE.BoxGeometry>();
function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${w},${h},${d}`;
  let g = boxGeoCache.get(key);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); if (boxGeoCache.size < 2000) boxGeoCache.set(key, markShared(g)); }
  return g;
}
const sphGeoCache = new Map<string, THREE.SphereGeometry>();
function sphGeo(r: number, w = 18, h = 14): THREE.SphereGeometry {
  const key = `${r},${w},${h}`;
  let g = sphGeoCache.get(key);
  if (!g) { g = new THREE.SphereGeometry(r, w, h); if (sphGeoCache.size < 1000) sphGeoCache.set(key, markShared(g)); }
  return g;
}
const cylGeoCache = new Map<string, THREE.CylinderGeometry>();
function cylGeo(rt: number, rb: number, h: number, seg = 16): THREE.CylinderGeometry {
  const key = `${rt},${rb},${h},${seg}`;
  let g = cylGeoCache.get(key);
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); if (cylGeoCache.size < 1000) cylGeoCache.set(key, markShared(g)); }
  return g;
}
const capsuleGeoCache = new Map<string, THREE.CapsuleGeometry>();
function capsuleGeo(radius: number, length: number, capSegments = 6, radialSegments = 14): THREE.CapsuleGeometry {
  const key = `${radius},${length},${capSegments},${radialSegments}`;
  let g = capsuleGeoCache.get(key);
  if (!g) {
    g = new THREE.CapsuleGeometry(radius, length, capSegments, radialSegments);
    if (capsuleGeoCache.size < 500) capsuleGeoCache.set(key, markShared(g));
  }
  return g;
}
const torusGeoCache = new Map<string, THREE.TorusGeometry>();
function torusGeo(radius: number, tube: number, radialSegments = 10, tubularSegments = 24, arc = Math.PI * 2): THREE.TorusGeometry {
  const key = `${radius},${tube},${radialSegments},${tubularSegments},${arc}`;
  let g = torusGeoCache.get(key);
  if (!g) {
    g = new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments, arc);
    if (torusGeoCache.size < 500) torusGeoCache.set(key, markShared(g));
  }
  return g;
}
const coneGeoCache = new Map<string, THREE.ConeGeometry>();
function coneGeo(radius: number, height: number, radialSegments = 12): THREE.ConeGeometry {
  const key = `${radius},${height},${radialSegments}`;
  let g = coneGeoCache.get(key);
  if (!g) {
    g = new THREE.ConeGeometry(radius, height, radialSegments);
    if (coneGeoCache.size < 500) coneGeoCache.set(key, markShared(g));
  }
  return g;
}
function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material,
  x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  // Root-level props sit inside the MAP_SCALE-expanded world group: counter-
  // scale x/z so a plush dragon or meatball keeps its real size while its
  // position spreads out with the bigger map.
  const counter = parent.name === "scaled-root" ? 1 / MAP_SCALE : 1;
  mesh.scale.set(sx * counter, sy, sz * counter);
  parent.add(mesh);
  return mesh;
}
// soft rounded cushion: scaled sphere reads as upholstery, not a slab
function cushion(parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material,
  x: number, y: number, z: number): THREE.Mesh {
  const m = part(parent, sphGeo(0.5, 20, 14), material, x, y, z, w, h, d);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function tube(parent: THREE.Object3D, pts: [number, number, number][], r: number, material: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r, 10), material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// ---------- People: realistic proportions, 3D faces, staff uniform ----------
// Staff wear the reference-store look: yellow polo, blue apron panel, name
// badge and cap. The player-manager wears a navy blazer with a tie.
export interface PersonOpts {
  shirt: string;
  pants: string;
  skin?: string;
  hair?: string;
  hairStyle?: number; // 0 short 1 bun 2 long 3 curly
  uniform?: boolean;
  manager?: boolean;
  pattern?: TexKind;
  accent?: string;
  seed?: number;
  skirt?: boolean;
  female?: boolean;     // 制服/客人男女款式差異
  uniqueMats?: boolean; // own materials so a branch change can recolour them
}
function makePerson(opts: PersonOpts): Person {
  const skin = opts.skin ?? "#f2c49b";
  const hairColor = opts.hair ?? "#3b2a20";
  const seed = opts.seed ?? 0;
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const uniq = (m: THREE.MeshStandardMaterial) => (opts.uniqueMats ? m.clone() : m);
  const skinMat = uniq(mat(skin, 0.55));
  const shirtMat = uniq(mat(opts.shirt, 0.8, opts.pattern ?? "fabric", opts.accent ?? "#ffffff"));
  const pantsMat = uniq(mat(opts.pants, 0.88, "fabric"));

  const mkLeg = (x: number) => {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.92, 0); body.add(pivot);
    const leg = part(pivot, cylGeo(0.088, 0.066, 0.84, 14), pantsMat, 0, -0.42, 0);
    leg.castShadow = true;
    part(pivot, cylGeo(0.072, 0.078, 0.08, 14), mat(shade(opts.pants, 0.78), 0.88, "fabric"), 0, -0.79, 0);
    const shoeColor = opts.uniform ? "#1f2937" : ["#f8fafc", "#334155", "#b45309", "#be123c"][seed % 4]!;
    part(pivot, boxGeo(0.135, 0.075, 0.3), mat(shoeColor, 0.5, "leather"), 0, -0.885, 0.045);
    part(pivot, sphGeo(0.068), mat(shoeColor, 0.5, "leather"), 0, -0.89, 0.185, 1, 0.62, 1);
    part(pivot, boxGeo(0.145, 0.03, 0.33), mat("#ffffff", 0.7), 0, -0.925, 0.05);
    return leg;
  };
  const legL = mkLeg(-0.125);
  const legR = mkLeg(0.125);
  if (opts.skirt) {
    part(body, cylGeo(0.24, 0.4, 0.44, 20), mat(opts.pants, 0.88, "floral", "#ffffff"), 0, 0.84, 0, 1, 1, 0.78);
  }

  // torso: tapered capsule, shoulders
  const torso = part(body, capsuleGeo(0.27, 0.4, 6, 18), shirtMat, 0, 1.26, 0, 1.12, 1, 0.68);
  torso.castShadow = true;
  for (const sx of [-1, 1]) part(body, sphGeo(0.105), shirtMat, sx * 0.3, 1.47, 0, 1, 0.9, 0.9);
  if (opts.uniform && !opts.manager) {
    // GD 制服 B 版：白上衣＋黑圍裙＋粉紅滾邊＋雛菊胸章；女款粉領巾、男款黑領結
    part(body, boxGeo(0.42, 0.62, 0.035), mat(opts.female ? "#f7a8c4" : "#17171c", 0.82, "fabric"), 0, 1.16, 0.175);
    part(body, boxGeo(0.42, 0.05, 0.04), mat("#f7a8c4", 0.8, "fabric"), 0, 1.45, 0.178);
    part(body, boxGeo(0.3, 0.16, 0.045), mat("#2a2a30", 0.82, "fabric"), 0, 0.98, 0.185); // apron pocket
    for (const sx of [-1, 1]) {
      const strap = part(body, boxGeo(0.07, 0.34, 0.025), mat("#17171c", 0.82, "fabric"), sx * 0.13, 1.52, 0.145);
      strap.rotation.x = 0.35;
    }
    for (const sx of [-1, 1]) {
      const collar = part(body, boxGeo(0.15, 0.04, 0.14),
        mat(opts.female ? "#f7a8c4" : "#17171c", 0.8, "fabric"), sx * 0.085, 1.565, 0.11);
      collar.rotation.set(0.5, sx * 0.55, sx * 0.25);
    }
    if (opts.female) { // 粉紅領巾
      const scarf = part(body, torusGeo(0.11, 0.032, 10, 22), mat("#ec6fa5", 0.85, "fabric"), 0, 1.55, 0.05);
      scarf.rotation.x = 1.2;
    } else { // 黑領結＋金鍊
      for (const sx of [-1, 1]) {
        const bow = part(body, boxGeo(0.085, 0.05, 0.03), mat("#17171c", 0.7), sx * 0.05, 1.565, 0.19);
        bow.rotation.z = sx * 0.4;
      }
      const chain = part(body, torusGeo(0.115, 0.011, 8, 24),
        mat("#d4a017", 0.3, undefined, undefined, 1, 0.85), 0, 1.5, 0.09);
      chain.rotation.x = 1.15;
    }
    // name badge + daisy badge
    part(body, boxGeo(0.15, 0.085, 0.02), mat("#ffffff", 0.45), 0.17, 1.42, 0.175);
    part(body, boxGeo(0.105, 0.02, 0.012), mat("#17171c", 0.5), 0.17, 1.435, 0.188);
    const daisyBadge = part(body, cylGeo(0.052, 0.052, 0.025, 18), mat("#ffffff", 0.5), -0.17, 1.42, 0.175);
    daisyBadge.rotation.x = Math.PI / 2 - 0.15;
    const daisyCore = part(body, cylGeo(0.024, 0.024, 0.03, 14), mat("#17171c", 0.5), -0.17, 1.42, 0.182);
    daisyCore.rotation.x = Math.PI / 2 - 0.15;
  }
  if (opts.manager) {
    // white shirt V + tie under the blazer, lapels, pocket square
    part(body, boxGeo(0.2, 0.52, 0.03), mat("#f8fafc", 0.8, "fabric"), 0, 1.32, 0.175);
    part(body, boxGeo(0.075, 0.44, 0.028), mat("#17171c", 0.6, "stripe", "#f5c542"), 0, 1.3, 0.195);
    part(body, boxGeo(0.095, 0.08, 0.035), mat("#991b1b", 0.6), 0, 1.53, 0.19);
    for (const sx of [-1, 1]) {
      const lapel = part(body, boxGeo(0.13, 0.42, 0.03), mat(shade(opts.shirt, 0.8), 0.8, "fabric"), sx * 0.16, 1.38, 0.17);
      lapel.rotation.z = sx * 0.22;
    }
    part(body, boxGeo(0.09, 0.05, 0.02), mat("#f5c542", 0.7), -0.2, 1.44, 0.175);
    part(body, boxGeo(0.15, 0.085, 0.02), mat("#ffffff", 0.45), 0.19, 1.42, 0.175);
    part(body, boxGeo(0.105, 0.02, 0.012), mat("#17171c", 0.5), 0.19, 1.435, 0.188);
  }
  if (!opts.uniform && seed % 3 === 0) {
    const necklace = part(body, torusGeo(0.115, 0.012, 8, 24), mat("#d4a017", 0.3, undefined, undefined, 1, 0.8), 0, 1.5, 0.085);
    necklace.rotation.x = 1.15;
    part(body, sphGeo(0.028, 10, 8), mat("#38bdf8", 0.25), 0, 1.4, 0.185);
  }
  part(body, cylGeo(0.28, 0.29, 0.075, 22), mat("#292524", 0.6, "leather"), 0, 0.955, 0, 1.08, 1, 0.68);
  part(body, boxGeo(0.11, 0.06, 0.028), mat("#cbd5e1", 0.3, undefined, undefined, 1, 0.85), 0, 0.955, 0.19);

  const mkArm = (x: number, side: number) => {
    const pivot = new THREE.Group(); pivot.position.set(x, 1.46, 0);
    pivot.rotation.z = side * 0.11;
    body.add(pivot);
    const sleeve = part(pivot, cylGeo(0.095, 0.08, 0.32, 14), shirtMat, 0, -0.15, 0);
    sleeve.castShadow = true;
    if (opts.uniform && !opts.manager) part(pivot, cylGeo(0.085, 0.085, 0.06, 14), mat(opts.female ? "#f7a8c4" : "#17171c", 0.8, "fabric"), 0, -0.3, 0);
    part(pivot, cylGeo(0.066, 0.056, 0.34, 14), skinMat, 0, -0.47, 0);
    part(pivot, sphGeo(0.068), skinMat, 0, -0.68, 0.01, 0.85, 1.18, 0.95);
    part(pivot, sphGeo(0.028, 10, 8), skinMat, -side * 0.056, -0.64, 0.042);
    return sleeve;
  };
  const armL = mkArm(-0.335, -1);
  const armR = mkArm(0.335, 1);
  if (!opts.uniform && seed % 4 === 1) {
    const bagPivot = armR.parent as THREE.Group;
    part(bagPivot, boxGeo(0.27, 0.33, 0.12), mat(seed % 2 ? "#17171c" : "#f7a8c4", 0.62, "floral", "#ffffff"), 0.04, -0.9, 0.02);
    const handle = part(bagPivot, torusGeo(0.1, 0.016, 8, 20), mat("#78350f", 0.6), 0.04, -0.7, 0.02);
    handle.rotation.y = Math.PI / 2;
  }

  // neck + head with 3D facial features
  part(body, cylGeo(0.07, 0.085, 0.16, 14), skinMat, 0, 1.6, 0);
  const head = part(body, sphGeo(0.215, 26, 20), skinMat, 0, 1.82, 0, 0.92, 1.1, 0.96);
  head.castShadow = true;
  part(body, sphGeo(0.13), skinMat, 0, 1.665, 0.075, 0.88, 0.72, 0.85); // jaw
  for (const sx of [-1, 1]) {
    part(body, sphGeo(0.052), skinMat, sx * 0.198, 1.82, 0, 0.45, 1, 0.75);
    part(body, sphGeo(0.028, 10, 8), mat(shade(skin, 0.82), 0.6), sx * 0.214, 1.82, 0.008, 0.35, 1, 0.7);
  }
  const irisColor = ["#3b2416", "#5b3a1e", "#1f2937", "#4a2f1d"][seed % 4]!;
  for (const sx of [-1, 1]) {
    part(body, sphGeo(0.041, 16, 12), mat("#ffffff", 0.22), sx * 0.077, 1.855, 0.182, 1, 1.18, 0.55);
    part(body, sphGeo(0.024, 14, 10), mat(irisColor, 0.18), sx * 0.077, 1.86, 0.202, 1, 1.15, 0.5);
    part(body, sphGeo(0.013, 10, 8), mat("#111111", 0.15), sx * 0.077, 1.86, 0.214, 1, 1.2, 0.5);
    part(body, sphGeo(0.0075, 8, 6), mat("#ffffff", 0.1), sx * 0.069, 1.877, 0.222);
    const lid = part(body, torusGeo(0.041, 0.009, 8, 20, Math.PI), mat("#2b211b", 0.7), sx * 0.077, 1.868, 0.198);
    lid.rotation.z = 0.12 * sx;
    const brow = part(body, boxGeo(0.092, 0.021, 0.024), mat(hairColor, 0.85), sx * 0.08, 1.94, 0.184);
    brow.rotation.z = -sx * 0.14;
    brow.rotation.y = sx * 0.18;
    const cheek = part(body, sphGeo(0.044, 14, 10),
      cheekMat,
      sx * 0.122, 1.765, 0.156, 1, 0.62, 0.4);
    cheek.castShadow = false;
  }
  part(body, sphGeo(0.037, 14, 10), mat(shade(skin, 0.94), 0.55), 0, 1.8, 0.21, 0.82, 1.3, 0.95);
  part(body, sphGeo(0.026, 12, 8), mat(shade(skin, 0.9), 0.55), 0, 1.772, 0.204, 1.3, 0.6, 0.8);
  const mouth = part(body, torusGeo(0.05, 0.013, 10, 24, Math.PI), mat("#c2556b", 0.5), 0, 1.722, 0.186);
  mouth.rotation.z = Math.PI;
  mouth.rotation.x = -0.12;
  part(body, sphGeo(0.032, 12, 8), mat("#d97b8c", 0.55), 0, 1.698, 0.182, 1.35, 0.5, 0.6);
  if (!opts.uniform && seed % 4 === 3) {
    for (const sx of [-1, 1]) {
      part(body, torusGeo(0.06, 0.009, 8, 26), mat("#1f2937", 0.35), sx * 0.08, 1.86, 0.206);
      const temple = part(body, boxGeo(0.016, 0.015, 0.19), mat("#1f2937", 0.35), sx * 0.16, 1.885, 0.11);
      temple.rotation.y = sx * 0.35;
    }
    part(body, boxGeo(0.056, 0.013, 0.016), mat("#1f2937", 0.35), 0, 1.872, 0.212);
  }
  if (!opts.uniform && seed % 6 === 4) {
    part(body, sphGeo(0.135), mat(hairColor, 0.95, "fabric"), 0, 1.665, 0.1, 0.95, 0.78, 0.8);
    part(body, boxGeo(0.105, 0.028, 0.032), mat(hairColor, 0.95), 0, 1.742, 0.196);
  }

  const hairMat = uniq(mat(hairColor, 0.92, "fabric"));
  const style = opts.hairStyle ?? (seed % 4);
  if (opts.uniform && !opts.manager) {
    for (const sx of [-1, 1]) part(body, sphGeo(0.105), hairMat, sx * 0.165, 1.9, -0.04, 0.55, 1.15, 1);
    if (style === 2) part(body, boxGeo(0.27, 0.52, 0.11), hairMat, 0, 1.66, -0.19);
    if (style === 1) part(body, sphGeo(0.105), hairMat, 0, 2.04, -0.16);
    // 黑貝雷帽（GD 風）：女款粉邊、男款金邊
    const beret = part(body, sphGeo(0.235, 24, 14), mat("#17171c", 0.8, "fabric"),
      opts.female ? 0.035 : -0.02, 1.985, -0.01, 1.02, 0.52, 1.02);
    beret.castShadow = true;
    beret.rotation.z = opts.female ? -0.14 : 0.08;
    part(body, cylGeo(0.215, 0.225, 0.05, 24),
      mat(opts.female ? "#f7a8c4" : "#f5c542", 0.7, "fabric"), 0, 1.915, -0.008);
    part(body, sphGeo(0.032, 12, 8), mat(opts.female ? "#ec6fa5" : "#f5c542", 0.5), 0.02, 2.09, -0.01);
  } else if (style === 0) {
    part(body, sphGeo(0.228, 24, 16), hairMat, 0, 1.9, -0.028, 0.97, 0.92, 1);
    part(body, boxGeo(0.34, 0.08, 0.08), hairMat, 0, 1.985, 0.15);
  } else if (style === 1) {
    part(body, sphGeo(0.228, 24, 16), hairMat, 0, 1.91, -0.032, 0.97, 0.9, 1);
    part(body, sphGeo(0.112), hairMat, 0, 2.12, -0.11);
    part(body, cylGeo(0.056, 0.056, 0.04, 14), mat("#ec4899", 0.7), 0, 2.07, -0.095);
  } else if (style === 2) {
    part(body, sphGeo(0.232, 24, 16), hairMat, 0, 1.91, -0.036, 0.98, 0.94, 1);
    part(body, boxGeo(0.35, 0.66, 0.13), hairMat, 0, 1.62, -0.185);
    for (const sx of [-1, 1]) part(body, boxGeo(0.09, 0.48, 0.1), hairMat, sx * 0.2, 1.68, 0.015);
  } else {
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2;
      const rr = i % 3 === 0 ? 0.08 : 0.168;
      part(body, sphGeo(0.085, 12, 10), hairMat, Math.cos(a) * rr, 2.02 + (i % 3) * 0.038, Math.sin(a) * rr - 0.024);
    }
    part(body, sphGeo(0.192, 20, 14), hairMat, 0, 1.97, -0.04, 1, 0.82, 1);
  }
  const scale = 0.97 + (seed % 5) * 0.02;
  group.scale.setScalar(scale);
  return { group, body, legL, legR, armL, armR, walkPhase: Math.random() * 6,
    mats: { shirt: shirtMat, pants: pantsMat, skin: skinMat, hair: hairMat } };
}
function animatePerson(p: Person, dt: number, moving: boolean) {
  if (p.uniform) return; // 店員的姿勢由 staffMotion 每格統一計算
  if (moving) p.walkPhase += dt * 9.5;
  const s = moving ? Math.sin(p.walkPhase) * 0.52 : 0;
  const lerp = (mesh: THREE.Mesh, target: number) => {
    const pivot = mesh.parent as THREE.Group;
    pivot.rotation.x += (target - pivot.rotation.x) * Math.min(1, dt * 14);
  };
  lerp(p.legL, s); lerp(p.legR, -s); lerp(p.armL, -s * 0.75); lerp(p.armR, s * 0.75);
  p.body.position.y = moving ? Math.abs(Math.sin(p.walkPhase)) * 0.05 : 0;
  p.body.rotation.z = moving ? Math.sin(p.walkPhase) * 0.03 : 0;
}

// Role outfits worn over the base uniform: security vest + radio, chef hat +
// white apron, restaurant server burgundy apron + tray. Toggled by role so
// staff (and the player trying a role) read instantly.
function addRoleAccessories(p: Person) {
  const mk = () => { const g = new THREE.Group(); g.visible = false; p.body.add(g); return g; };
  const builders: Record<string, () => THREE.Group> = {};
  const define = (name: string, build: (g: THREE.Group) => void) => {
    builders[name] = () => { const g = mk(); build(g); return g; };
  };
  // apron/vest panels front + back in the role colour, so every job reads
  // instantly from any angle
  const vest = (g: THREE.Group, color: string, stripe?: string) => {
    part(g, boxGeo(0.46, 0.68, 0.04), mat(color, 0.82, "fabric"), 0, 1.17, 0.185);
    part(g, boxGeo(0.46, 0.68, 0.04), mat(color, 0.82, "fabric"), 0, 1.17, -0.185);
    part(g, boxGeo(0.3, 0.16, 0.045), mat(shade(color, 0.78), 0.82, "fabric"), 0, 0.96, 0.195);
    if (stripe) for (const sz of [1, -1]) {
      part(g, boxGeo(0.46, 0.07, 0.045), mat(stripe, 0.4), 0, 1.06, sz * 0.19);
      part(g, boxGeo(0.46, 0.07, 0.045), mat(stripe, 0.4), 0, 1.34, sz * 0.19);
    }
    part(g, boxGeo(0.15, 0.085, 0.02), mat("#ffffff", 0.45), 0.15, 1.44, 0.21); // name badge
    const vb = part(g, cylGeo(0.045, 0.045, 0.02, 16), mat("#ffffff", 0.5), -0.15, 1.44, 0.21);
    vb.rotation.x = Math.PI / 2;
    const vc = part(g, cylGeo(0.02, 0.02, 0.026, 12), mat("#17171c", 0.5), -0.15, 1.44, 0.215);
    vc.rotation.x = Math.PI / 2; // 雛菊胸章
  };
  const headset = (g: THREE.Group) => {
    const band = part(g, torusGeo(0.21, 0.018, 8, 24, Math.PI), mat("#1f2937", 0.5), 0, 1.9, 0);
    band.rotation.z = 0;
    part(g, cylGeo(0.055, 0.055, 0.04, 14), mat("#1f2937", 0.5), 0.21, 1.86, 0).rotation.z = Math.PI / 2;
    tube(g, [[0.21, 1.84, 0.02], [0.2, 1.72, 0.12], [0.1, 1.7, 0.19]], 0.012, mat("#1f2937", 0.5));
    part(g, sphGeo(0.025, 10, 8), mat("#1f2937", 0.5), 0.09, 1.7, 0.2);
  };

  define("boss", (boss) => {
  vest(boss, "#17171c", "#f5c542");
  for (const sx of [-1, 1]) part(boss, boxGeo(0.22, 0.05, 0.17),
    mat("#d4a017", 0.3, undefined, undefined, 1, 0.85), sx * 0.3, 1.55, 0); // 金肩章
  part(boss, boxGeo(0.2, 0.52, 0.03), mat("#f8fafc", 0.8, "fabric"), 0, 1.32, 0.21);
  part(boss, boxGeo(0.075, 0.44, 0.028), mat("#17171c", 0.6, "stripe", "#f5c542"), 0, 1.3, 0.23);
  const bossPin = part(boss, cylGeo(0.055, 0.055, 0.025, 16), mat("#ffffff", 0.5), -0.17, 1.46, 0.22);
  bossPin.rotation.x = Math.PI / 2; // 雛菊胸針
  const bossPinC = part(boss, cylGeo(0.024, 0.024, 0.03, 12), mat("#17171c", 0.5), -0.17, 1.46, 0.225);
  bossPinC.rotation.x = Math.PI / 2;
  part(boss, cylGeo(0.24, 0.26, 0.09, 22), mat("#17171c", 0.85, "fabric"), 0.03, 2.06, -0.02).rotation.z = 0.14; // 貝雷帽
  part(boss, boxGeo(0.34, 0.07, 0.04), mat("#111827", 0.25, undefined, undefined, 1, 0.6), 0, 1.9, 0.2); // 墨鏡
  part(boss, boxGeo(0.3, 0.42, 0.04), mat("#17171c", 0.5), -0.42, 1.02, 0.2); // 老闆平板

  });
  define("manager", (manager) => {
  vest(manager, "#17171c", "#f5c542");
  for (const sx of [-1, 1]) part(manager, boxGeo(0.2, 0.045, 0.16),
    mat("#d4a017", 0.35, undefined, undefined, 1, 0.8), sx * 0.3, 1.54, 0); // 金肩章（階級）
  part(manager, boxGeo(0.2, 0.52, 0.03), mat("#f8fafc", 0.8, "fabric"), 0, 1.32, 0.21);
  part(manager, boxGeo(0.075, 0.44, 0.028), mat("#b91c1c", 0.6, "stripe", "#fca5a5"), 0, 1.3, 0.23);
  part(manager, boxGeo(0.09, 0.05, 0.02), mat("#f5c542", 0.7), -0.17, 1.44, 0.21);

  });
  define("sales", (sales) => {
  vest(sales, "#f7a8c4", "#ffffff");
  part(sales, boxGeo(0.26, 0.34, 0.04), mat("#ffffff", 0.6), 0.42, 0.92, 0.14).rotation.z = -0.15; // catalog
  part(sales, boxGeo(0.2, 0.08, 0.045), mat("#f5c542", 0.6), 0.42, 1.02, 0.14).rotation.z = -0.15;

  });
  define("warehouse", (warehouse) => {
  vest(warehouse, "#57534e", "#f5c542");
  part(warehouse, boxGeo(0.44, 0.34, 0.34), mat("#d6b48c", 0.95, "cardboard"), 0, 0.98, 0.42); // carried flat-pack box
  part(warehouse, boxGeo(0.3, 0.05, 0.36), mat("#b45309", 0.8), 0, 1.16, 0.42);

  });
  define("cashier", (cashier) => {
  vest(cashier, "#d14d8b", "#ffffff");
  headset(cashier);
  part(cashier, boxGeo(0.24, 0.18, 0.09), mat("#4c1d95", 0.7, "fabric"), 0, 0.92, 0.22); // money pouch
  const coin = part(cashier, cylGeo(0.045, 0.045, 0.02, 14), mat("#f7c948", 0.3, undefined, undefined, 1, 0.8), 0.17, 1.3, 0.21);
  coin.rotation.x = Math.PI / 2;

  });
  define("assembly", (assembly) => {
  vest(assembly, "#17171c", "#ec6fa5");
  part(assembly, boxGeo(0.5, 0.14, 0.3), mat("#78350f", 0.7, "leather"), 0, 0.9, 0.05); // tool belt
  part(assembly, cylGeo(0.025, 0.025, 0.3, 10), mat("#c2410c", 0.5), 0.28, 0.82, 0.16).rotation.z = 0.3; // screwdriver
  part(assembly, boxGeo(0.07, 0.26, 0.05), mat("#8b98a5", 0.35, undefined, undefined, 1, 0.8), -0.28, 0.8, 0.16); // wrench
  part(assembly, boxGeo(0.2, 0.07, 0.24), mat("#f7c948", 0.6), 0, 2.02, 0.02); // safety helmet brim
  part(assembly, sphGeo(0.21, 18, 12), mat("#f7c948", 0.55), 0, 2.04, -0.01, 1, 0.72, 1);

  });
  define("service", (service) => {
  vest(service, "#2a9d8f", "#ffffff");
  headset(service);
  part(service, boxGeo(0.24, 0.32, 0.035), mat("#e0f2fe", 0.6), -0.42, 0.94, 0.13).rotation.z = 0.12; // service folder

  });
  define("cleaning", (cleaning) => {
  vest(cleaning, "#7fc8a9", "#ffffff");
  part(cleaning, cylGeo(0.055, 0.065, 0.24, 12), mat("#38bdf8", 0.45), 0.4, 0.86, 0.16); // spray bottle
  part(cleaning, boxGeo(0.1, 0.07, 0.06), mat("#0369a1", 0.5), 0.4, 1.01, 0.16);
  part(cleaning, boxGeo(0.24, 0.05, 0.2), mat("#fde68a", 0.95, "fabric"), -0.4, 0.84, 0.15).rotation.z = 0.2; // cloth
  for (const sx of [-1, 1]) part(cleaning, sphGeo(0.075, 12, 10), mat("#facc15", 0.8, "fabric"), sx * 0.37, 0.78, 0.03); // gloves

  });
  define("security", (security) => {
  vest(security, "#17171c", "#f5c542");
  for (const sx of [-1, 1]) part(security, boxGeo(0.18, 0.04, 0.15),
    mat("#d4a017", 0.35, undefined, undefined, 1, 0.8), sx * 0.3, 1.54, 0); // 金肩章
  const badge = part(security, cylGeo(0.05, 0.05, 0.025, 16), mat("#f7c948", 0.3, undefined, undefined, 1, 0.8), -0.15, 1.44, 0.22);
  badge.rotation.x = Math.PI / 2;
  part(security, boxGeo(0.09, 0.16, 0.06), mat("#111827", 0.5), 0.3, 1.52, 0.1); // radio
  part(security, cylGeo(0.008, 0.008, 0.22, 6), mat("#111827", 0.5), 0.33, 1.68, 0.1);
  part(security, cylGeo(0.035, 0.045, 0.16, 12), mat("#1f2937", 0.45), -0.3, 0.86, 0.18).rotation.z = 0.4; // flashlight

  });
  define("chef", (chef) => {
  vest(chef, "#ffffff");
  const scarf = part(chef, torusGeo(0.13, 0.035, 10, 22), mat("#b91c1c", 0.8, "fabric"), 0, 1.56, 0.03);
  scarf.rotation.x = 1.25;
  part(chef, cylGeo(0.235, 0.245, 0.2, 22), mat("#ffffff", 0.9, "fabric"), 0, 2.04, -0.01);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    part(chef, sphGeo(0.13, 14, 10), mat("#ffffff", 0.95, "fabric"), Math.cos(a) * 0.12, 2.18, Math.sin(a) * 0.12 - 0.01);
  }
  part(chef, sphGeo(0.16, 16, 12), mat("#ffffff", 0.95, "fabric"), 0, 2.24, -0.01);
  part(chef, cylGeo(0.16, 0.13, 0.05, 18), mat("#c7ccd4", 0.3, undefined, undefined, 1, 0.85), 0.42, 0.92, 0.18); // pan
  part(chef, boxGeo(0.2, 0.03, 0.045), mat("#1f2937", 0.5), 0.58, 0.92, 0.18);

  });
  define("server", (server) => {
  vest(server, "#17171c", "#f7a8c4");
  for (const sx of [-1, 1]) {
    const bow = part(server, boxGeo(0.09, 0.055, 0.03), mat("#111827", 0.7), sx * 0.055, 1.57, 0.2);
    bow.rotation.z = sx * 0.4;
  }
  part(server, cylGeo(0.21, 0.17, 0.03, 20), mat("#c7ccd4", 0.3, undefined, undefined, 1, 0.8), -0.4, 0.86, 0.1);
  part(server, cylGeo(0.05, 0.04, 0.11, 12), mat("#ffffff", 0.35), -0.4, 0.93, 0.1);
  part(server, sphGeo(0.055, 10, 8), mat("#8a5a3b", 0.7), -0.32, 0.91, 0.16);

  });
  // factory departments: colour vest + hard hat per department
  const factoryRole = (g: THREE.Group, color: string) => {
    vest(g, color, "#f7c948");
    part(g, sphGeo(0.245, 22, 14), mat(color, 0.5), 0, 1.99, -0.01, 1, 0.72, 1); // hard hat dome
    part(g, cylGeo(0.29, 0.3, 0.045, 22), mat(color, 0.5), 0, 1.93, -0.01);      // brim
    part(g, boxGeo(0.3, 0.42, 0.04), mat("#b45309", 0.8, "wood"), -0.42, 1.02, 0.2); // clipboard
    return g;
  };
  define("driver", (driver) => {
  vest(driver, "#17171c", "#ec6fa5"); // navy delivery vest, reflective stripe
  part(driver, cylGeo(0.24, 0.25, 0.13, 20), mat("#17171c", 0.7, "fabric"), 0, 2.0, -0.01); // cap
  part(driver, boxGeo(0.34, 0.045, 0.24), mat("#17171c", 0.7, "fabric"), 0, 1.95, 0.24); // cap brim
  part(driver, boxGeo(0.4, 0.3, 0.3), mat("#d6b48c", 0.95, "cardboard"), 0, 1.0, 0.42); // parcel in arms
  part(driver, boxGeo(0.26, 0.04, 0.32), mat("#b45309", 0.8), 0, 1.16, 0.42);
  part(driver, boxGeo(0.2, 0.14, 0.02), mat("#ffffff", 0.5), 0.05, 1.02, 0.58); // shipping label

  });
  define("designer", (g) => { factoryRole(g, "#ec6fa5"); });
  define("developer", (g) => { factoryRole(g, "#2a9d8f"); });
  define("production", (g) => { factoryRole(g, "#d97706"); });
  define("manufacturing", (g) => { factoryRole(g, "#17171c"); });
  define("tester", (g) => { factoryRole(g, "#d14d8b"); });

  p.accessories = {};
  p.accessoryBuilders = builders;
}
const staffLook = (a: Pick<StaffAppearance, "female" | "face" | "style" | "hair" | "skin">): StaffLook => ({
  female: a.female, face: a.face, style: a.style, hair: (a.female ? STAFF_HAIR_FEMALE : STAFF_HAIR_MALE)[a.hair]!, skin: ["#f2c49b", "#e8b088", "#c98a5e", "#f7d2ae"][a.skin]!,
});
function setPersonRole(p: Person, role: string | null) {
  p.uniform?.setUniformRole(role);
  if (!p.accessories) return;
  const key = role && role.startsWith("hq") ? "manager" : role;
  if (key && !p.accessories[key] && p.accessoryBuilders?.[key]) {
    p.accessories[key] = p.accessoryBuilders[key]!();
  }
  for (const [k, group] of Object.entries(p.accessories)) group.visible = k === key;
}

// ---------- Signage textures ----------
function textTexture(lines: string[], bg: string, fg: string, w = 1024, h = 256, weight = 900): THREE.CanvasTexture {
  const paint = () => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = canvasContext(c);
  if (!ctx) return c;
  if (bg !== "transparent") { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const main = lines[0] ?? "";
  let size = lines.length > 1 ? h * 0.34 : h * 0.52;
  ctx.font = `${weight} ${size}px "Noto Sans TC", "Arial Black", sans-serif`;
  const tw = ctx.measureText(main).width;
  if (tw > w * 0.94) {
    size = size * ((w * 0.94) / tw);
    ctx.font = `${weight} ${size}px "Noto Sans TC", "Arial Black", sans-serif`;
  }
  ctx.fillText(main, w / 2, lines.length > 1 ? h * 0.34 : h / 2);
  if (lines[1]) {
    let size2 = h * 0.19;
    ctx.font = `700 ${size2}px "Noto Sans TC", sans-serif`;
    const tw2 = ctx.measureText(lines[1]).width;
    if (tw2 > w * 0.94) {
      size2 = size2 * ((w * 0.94) / tw2);
      ctx.font = `700 ${size2}px "Noto Sans TC", sans-serif`;
    }
    ctx.globalAlpha = 0.92;
    ctx.fillText(lines[1], w / 2, h * 0.74);
  }
  return c;
  };
  const tex = lazyCanvasTexture(paint);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { lines, bg, w, h, weight };
  return tex;
}
// Static signage is shared: the same department sign was previously drawn
// and uploaded as a fresh 1024px texture for every copy (the HQ floor alone
// has ~30 signs, uploaded the first time the player walks in — a GPU/memory
// spike that could kill the phone webview). Cache by content and render at
// 512px, which is still crisp at the game's 1x pixel ratio.
const signTexCache = new Map<string, THREE.CanvasTexture>();
function signTexture(lines: string[], bg: string, fg: string, hRatio: number): THREE.CanvasTexture {
  const key = `${lines.join("\n")}|${bg}|${fg}|${hRatio}`;
  const hit = signTexCache.get(key);
  if (hit) return hit;
  const tex = textTexture(lines, bg, fg, 512, Math.max(64, Math.round(512 * hRatio)));
  if (signTexCache.size < 400) signTexCache.set(key, markShared(tex));
  return tex;
}

export function createScene(canvas: HTMLCanvasElement, cb: SceneCallbacks): SceneApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); // fixed 1x keeps the huge store fluid on phones
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#a8d4f2");
  scene.fog = new THREE.Fog("#cfe6f7", 340, 980);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let environmentTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environmentTexture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(94, 1, 0.08, 1600); // wide-angle first-person FOV (both manager & customer), long view distance
  const hemi = new THREE.HemisphereLight("#ffffff", "#cbb894", 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff2dc", 2.0);
  sun.position.set(70, 95, 60);
  sun.castShadow = true;
  // Perf + quality: a tight shadow frustum that follows the player. The old
  // 370m-wide map re-rendered almost the whole mall and still looked blurry;
  // a 96m window keeps nearby shadows crisp and lets frustum culling skip
  // most casters in the shadow pass.
  sun.shadow.mapSize.set(768, 768);
  sun.shadow.camera.left = -48; sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48; sun.shadow.camera.bottom = -48;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  renderer.shadowMap.autoUpdate = false;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(sun.target);
  const sunDir = new THREE.Vector3(70, 95, 60);
  const fill = new THREE.DirectionalLight("#dbeafe", 0.4);
  fill.position.set(-26, 34, -22);
  scene.add(fill);

  // ---- Sky & weather dressing: sun disc, moon, stars, drifting clouds,
  // night store lights and lamp glows. applyEnvironment() (below, next to
  // the rain particles) drives all of these from hour + city weather. ----
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(13, 20, 14),
    new THREE.MeshBasicMaterial({ color: "#fff3b0", fog: false }));
  scene.add(sunDisc);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    color: "#ffd97a", transparent: true, opacity: 0.55, fog: false, depthWrite: false,
  }));
  sunHalo.scale.set(90, 90, 1);
  scene.add(sunHalo);
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14),
    new THREE.MeshBasicMaterial({ color: "#e8eefc", fog: false }));
  moonDisc.visible = false;
  scene.add(moonDisc);
  const STAR_COUNT = 700;
  const starPos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = 0.12 + Math.random() * 1.25;
    const r = 520;
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    starPos[i * 3 + 1] = Math.sin(e) * r;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: "#ffffff", size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false,
  }));
  scene.add(stars);
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: "#ffffff", roughness: 1, transparent: true, opacity: 0.88, flatShading: true,
  });
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < puffs; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 7, 10, 8), cloudMat);
      puff.position.set(j * 8 - puffs * 4 + Math.random() * 3, Math.random() * 2.4, Math.random() * 5);
      puff.scale.y = 0.42;
      cloud.add(puff);
    }
    cloud.position.set(-260 + Math.random() * 520, 62 + Math.random() * 30, -190 + Math.random() * 380);
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);
  // Warm interior lights that take over after sunset so the store glows
  // at night instead of going black (no roof = sky is the ceiling).
  const nightLights: THREE.PointLight[] = [];
  for (const [lx, lz] of [[-52, 32], [0, 32], [52, 32], [-52, -34], [0, -34], [52, -34], [0, -88]] as const) {
    const pl = new THREE.PointLight("#ffd9a0", 0, 115, 1.35);
    pl.position.set(lx, 8.5, lz);
    scene.add(pl);
    nightLights.push(pl);
  }
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 0 });
  const lampGlows = new THREE.Group();
  for (const lx of [-32, -8, 8, 32]) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), lampGlowMat);
    glow.position.set(lx * MAP_SCALE, 5.6, 40 * MAP_SCALE);
    lampGlows.add(glow);
  }
  for (const lx of [-40, -20, 0, 20, 40]) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), lampGlowMat);
    glow.position.set(lx * MAP_SCALE, 6.2, 56.8 * MAP_SCALE);
    lampGlows.add(glow);
  }
  scene.add(lampGlows);
  // Snow blanket over plaza + parking, fades in while it snows
  const snowGroundMat = new THREE.MeshStandardMaterial({
    color: "#f4f8ff", roughness: 0.95, transparent: true, opacity: 0,
  });
  const snowGround = new THREE.Mesh(new THREE.PlaneGeometry(330, 150), snowGroundMat);
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.set(0, 0.045, 128);
  snowGround.receiveShadow = true;
  scene.add(snowGround);

  const colliders: Collider[] = [];
  // Taipei-only annex （展示館＋工廠獨立棟） state + light animations
  let annexGroup: THREE.Group | null = null;
  let corridorGroup: THREE.Group | null = null;
  let closureGroup: THREE.Group | null = null;
  let hqGroup: THREE.Group | null = null;
  let hqInteriorGroup: THREE.Group | null = null;
  // While the player is inside the HQ office floor, every other world
  // group (mall, annex, factory, yard...) is hidden and restored on exit.
  // WebGL has no occlusion culling: without this the whole mall behind
  // the HQ walls was drawn every frame inside the boss office, which on
  // phones froze / killed the webview （卡住／閃退）.
  let hqCullRestore: Map<THREE.Object3D, boolean> | null = null;
  let logisticsGroup: THREE.Group | null = null;
  let factoryCampusGroup: THREE.Group | null = null;
  const factoryCampusBoxes: THREE.Mesh[] = [];
  // East (factory) corridor is permanently sealed: the factory is now an
  // independent building reached by selecting it like a branch.
  const sealedColliders = new Set<Collider>();
  let eastCorridorGroup: THREE.Group | null = null;
  let eastClosureGroup: THREE.Group | null = null;
  let westClosureGroup: THREE.Group | null = null;
  let westClosureSign: THREE.Object3D | null = null;
  let isTaipeiBranch = true;
  let routeSign: THREE.Mesh | null = null, welcomeSign: THREE.Mesh | null = null;
  const swingPivots: THREE.Group[] = [];
  const seesawPivots: THREE.Group[] = [];
  const driveCars: THREE.Group[] = [];
  let demoTurntable: THREE.Group | null = null;
  // Expanded map: the whole authored world (60x44 store + parking) is spread
  // by MAP_SCALE in x/z so aisles and displays have breathing room, while
  // furniture groups counter-scale (groupAt) and keep their real size.
  // There is NO roof: trusses, ducts, track lights and pendants were removed
  // so nothing overhead blocks the first-person view.
  const world = new THREE.Group();
  world.name = "scaled-root";
  world.scale.set(MAP_SCALE, 1, MAP_SCALE);
  scene.add(world);
  const overheadGroup = new THREE.Group(); // columns + hanging wayfinding only
  overheadGroup.name = "scaled-root";
  const wallGroup = new THREE.Group();
  wallGroup.name = "scaled-root";
  world.add(overheadGroup);
  world.add(wallGroup);
  const isRoot = (parent: THREE.Object3D) => parent.name === "scaled-root";

  function addBox(parent: THREE.Object3D, w: number, h: number, d: number, color: string,
    x: number, y: number, z: number,
    opts: { ry?: number; collide?: boolean; rough?: number; shadow?: boolean; tex?: TexKind; accent?: string; repeat?: number; metal?: number } = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(boxGeo(w, h, d), mat(color, opts.rough ?? 0.85, opts.tex, opts.accent, opts.repeat, opts.metal));
    mesh.position.set(x, y, z);
    if (opts.ry) mesh.rotation.y = opts.ry;
    // Root-level boxes: structural spans (>= 9m: walls, facade, plaza) grow
    // with the expanded map; smaller props keep their real size.
    const root = isRoot(parent);
    const growW = root && w >= 9, growD = root && d >= 9;
    if (root) mesh.scale.set(growW ? 1 : 1 / MAP_SCALE, 1, growD ? 1 : 1 / MAP_SCALE);
    mesh.castShadow = opts.shadow !== false && w * h * d > 0.4; // small props skip the shadow pass
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (opts.collide) {
      const effW = growW ? w * MAP_SCALE : w, effD = growD ? d * MAP_SCALE : d;
      // Colliders live in player (rendered) coordinates. Use the mesh's
      // real world position so nested groups (HQ department benches inside
      // the HQ group, trucks inside the logistics yard, rotated counters)
      // collide where they are actually drawn — the old parent-only math
      // dropped HQ/yard colliders inside the store as invisible blockers.
      mesh.updateWorldMatrix(true, false);
      const wp = new THREE.Vector3();
      mesh.getWorldPosition(wp);
      let totalRy = opts.ry ?? 0;
      for (let anc: THREE.Object3D | null = parent; anc; anc = anc.parent) totalRy += anc.rotation.y;
      const swap = Math.abs(Math.sin(totalRy)) > 0.5;
      const hw = (swap ? effD : effW) / 2, hd = (swap ? effW : effD) / 2;
      colliders.push({ x1: wp.x - hw, x2: wp.x + hw, z1: wp.z - hd, z2: wp.z + hd });
    }
    return mesh;
  }
  function addCyl(parent: THREE.Object3D, rTop: number, rBot: number, h: number, color: string,
    x: number, y: number, z: number,
    opts: { collide?: boolean; seg?: number; tex?: TexKind; accent?: string; rough?: number; metal?: number; shadow?: boolean } = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(cylGeo(rTop, rBot, h, opts.seg ?? 18), mat(color, opts.rough ?? 0.8, opts.tex, opts.accent, 1, opts.metal));
    mesh.position.set(x, y, z);
    const root = isRoot(parent);
    if (root) mesh.scale.set(1 / MAP_SCALE, 1, 1 / MAP_SCALE); // real radius, spread position
    mesh.castShadow = opts.shadow !== false && rBot * h > 0.3;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (opts.collide) {
      mesh.updateWorldMatrix(true, false);
      const wp = new THREE.Vector3();
      mesh.getWorldPosition(wp);
      colliders.push({ x1: wp.x - rBot, x2: wp.x + rBot, z1: wp.z - rBot, z2: wp.z + rBot });
    }
    return mesh;
  }
  function groupAt(x: number, z: number, ry = 0): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry;
    // Counter-scale inside the expanded world: the group's origin spreads by
    // MAP_SCALE but the furniture/car/tree inside keeps its real size.
    g.scale.set(1 / MAP_SCALE, 1, 1 / MAP_SCALE);
    world.add(g);
    return g;
  }
  function sign(lines: string[], bg: string, fg: string, x: number, y: number, z: number, w: number, ry = 0, hRatio = 0.25, parent: THREE.Object3D = world) {
    const h = w * hRatio;
    const tex = signTexture(lines, bg, fg, hRatio);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: bg === "transparent" }));
    m.position.set(x, y, z); m.rotation.y = ry;
    if (isRoot(parent)) m.scale.x = 1 / MAP_SCALE; // sign keeps real width, position spreads
    m.userData.sign = { lines, bg, fg, hRatio };
    parent.add(m);
    return m;
  }

  // ================= Exterior: parking, facade, pylon sign =================
  // AB 版 CIS：B 雛菊花園主色（奶油白＋粉紅＋雛菊）＋ A 黑金王者點綴（黑＋金）。
  // BLUE/YELLOW keep their old names (used everywhere) but now carry the AB
  // palette: BLUE = boutique black, YELLOW = gold.
  const BLUE = "#17171c", BLUE_D = "#000000", YELLOW = "#f5c542";
  const CREAM = "#fff7f0", PINK = "#f7a8c4", PINK_D = "#d14d8b";
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), mat("#7fb069", 1, "grass", "#ffffff", 44));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.06; grass.receiveShadow = true;
  world.add(grass);
  // parking lot in front of the store (south)
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(156, 46), mat("#4b5563", 0.96, "asphalt", "#ffffff", 24));
  lot.rotation.x = -Math.PI / 2; lot.position.set(0, -0.02, 43); lot.receiveShadow = true;
  world.add(lot);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(64, 3.4), mat("#d6d3cd", 0.9, "concrete", "#ffffff", 16));
  apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.0, 24); apron.receiveShadow = true;
  world.add(apron);
  // parking bay lines + driving arrows
  for (let i = 0; i <= 16; i++) {
    addBox(world, 0.14, 0.02, 6.4, "#f8fafc", -40 + i * 5, 0.005, 46.5, { shadow: false, rough: 0.9 });
    addBox(world, 0.14, 0.02, 6.4, "#f8fafc", -40 + i * 5, 0.005, 33.5, { shadow: false, rough: 0.9 });
  }
  addBox(world, 82, 0.02, 0.16, "#f8fafc", 0, 0.005, 43.3, { shadow: false });
  addBox(world, 82, 0.02, 0.16, "#f8fafc", 0, 0.005, 36.7, { shadow: false });
  for (const ax of [-22.5, 0, 22.5]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.1); shape.lineTo(0.75, 0.1); shape.lineTo(0.28, 0.1);
    shape.lineTo(0.28, -1.0); shape.lineTo(-0.28, -1.0); shape.lineTo(-0.28, 0.1); shape.lineTo(-0.75, 0.1);
    shape.closePath();
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat("#f7c948", 0.9));
    arrow.rotation.x = -Math.PI / 2; arrow.rotation.z = Math.PI;
    arrow.position.set(ax, 0.02, 40);
    world.add(arrow);
  }
  function car(x: number, z: number, ry: number, color: string) {
    const g = groupAt(x, z, ry);
    const bodyM = addBox(g, 1.85, 0.52, 4.4, color, 0, 0.55, 0, { collide: true, rough: 0.32, metal: 0.55 });
    bodyM.castShadow = true;
    cushion(g, 1.8, 0.5, 4.3, mat(color, 0.32, undefined, undefined, 1, 0.55), 0, 0.62, 0);
    addBox(g, 1.62, 0.55, 2.2, "#22364a", 0, 1.08, -0.15, { rough: 0.12, metal: 0.5 });
    addBox(g, 1.7, 0.09, 2.3, color, 0, 1.4, -0.15, { rough: 0.32, metal: 0.55 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wheel = addCyl(g, 0.34, 0.34, 0.22, "#111827", sx * 0.82, 0.34, sz * 1.45, { rough: 0.9 });
      wheel.rotation.z = Math.PI / 2;
      const hub = addCyl(g, 0.16, 0.16, 0.24, "#cbd5e1", sx * 0.82, 0.34, sz * 1.45, { rough: 0.3, metal: 0.8 });
      hub.rotation.z = Math.PI / 2;
    }
    for (const sx of [-1, 1]) {
      addBox(g, 0.42, 0.14, 0.06, "#fef9c3", sx * 0.58, 0.66, 2.21, { shadow: false, rough: 0.2 });
      addBox(g, 0.42, 0.12, 0.06, "#dc2626", sx * 0.58, 0.68, -2.21, { shadow: false, rough: 0.2 });
    }
    return g;
  }
  car(-35, 46.5, 0, "#334155"); car(-25, 46.5, 0, "#b91c1c"); car(-10, 46.5, 0, "#e2e8f0");
  car(5, 46.5, 0, "#1d4ed8"); car(20, 46.5, 0, "#0f766e"); car(32.5, 46.5, 0, "#f59e0b");
  car(-30, 33.5, Math.PI, "#64748b"); car(12.5, 33.5, Math.PI, "#7c3aed"); car(27.5, 33.5, Math.PI, "#f8fafc");
  function tree(x: number, z: number, s = 1) {
    const g = groupAt(x, z);
    addCyl(g, 0.14 * s, 0.2 * s, 1.9 * s, "#6b4423", 0, 0.95 * s, 0, { collide: true, tex: "wood" });
    const greens = ["#2f7d3b", "#3d9a4c", "#57b368"];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const blob = part(g, sphGeo(0.95 * s, 16, 12), mat(greens[i % 3]!, 0.95, "speckle"),
        Math.cos(a) * 0.62 * s, (2.6 + (i % 2) * 0.55) * s, Math.sin(a) * 0.62 * s, 1, 0.92, 1);
      blob.castShadow = true;
    }
    const top = part(g, sphGeo(1.05 * s, 16, 12), mat("#3d9a4c", 0.95, "speckle"), 0, 3.5 * s, 0);
    top.castShadow = true;
    addCyl(g, 0.85 * s, 0.95 * s, 0.28 * s, "#d6d3cd", 0, 0.14 * s, 0, { tex: "concrete" });
    return g;
  }
  tree(-38, 27, 1.15); tree(-14, 26.4, 0.95); tree(14, 26.4, 0.95); tree(38, 27, 1.15);
  tree(-44, 40, 1.3); tree(44, 40, 1.3); tree(-36, -28, 1.2); tree(36, -28, 1.2);
  for (const lx of [-32, -8, 8, 32]) {
    addCyl(world, 0.09, 0.11, 5.6, "#475569", lx, 2.8, 40, { collide: true, rough: 0.4, metal: 0.7 });
    addBox(world, 1.7, 0.12, 0.3, "#475569", lx, 5.65, 40, { rough: 0.4, metal: 0.7 });
    for (const sx of [-1, 1]) addBox(world, 0.55, 0.09, 0.24, "#fef9c3", lx + sx * 0.6, 5.56, 40, { shadow: false });
  }
  // pylon sign like the reference (blue box, yellow letters)
  {
    const g = groupAt(-35, 35);
    addCyl(g, 0.26, 0.34, 11.5, "#e2e8f0", 0, 5.75, 0, { collide: true, rough: 0.35, metal: 0.6 });
    addBox(g, 9.4, 3.1, 0.8, BLUE, 0, 12.6, 0, { tex: "panel", repeat: 3, rough: 0.5 });
    addBox(g, 9.6, 0.26, 0.95, YELLOW, 0, 10.95, 0, { shadow: false });
    const t1 = textTexture(["G-Dragon", "FURNITURE"], "transparent", YELLOW, 1024, 340);
    for (const sz of [1, -1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8.9, 2.95),
        new THREE.MeshBasicMaterial({ map: t1, transparent: true }));
      m.position.set(0, 12.6, sz * 0.42);
      if (sz < 0) m.rotation.y = Math.PI;
      g.add(m);
    }
  }

  // ---- Expanded mall grounds: big parking field, plaza, loading dock ----
  {
    // extra parking rows (south field + east/west wings)
    for (const rowZ of [53.5, 60]) {
      for (let i = 0; i <= 20; i++)
        addBox(world, 0.14, 0.02, 6.4, "#f8fafc", -50 + i * 5, 0.005, rowZ, { shadow: false, rough: 0.9 });
      addBox(world, 102, 0.02, 0.16, "#f8fafc", 0, 0.005, rowZ - 3.2, { shadow: false });
      addBox(world, 102, 0.02, 0.16, "#f8fafc", 0, 0.005, rowZ + 3.2, { shadow: false });
    }
    const carCols = ["#334155", "#b91c1c", "#e2e8f0", "#1d4ed8", "#0f766e", "#f59e0b", "#64748b", "#7c3aed", "#f8fafc", "#0e7490"];
    const extraCars: [number, number, number][] = [
      [-45, 53.5, 0], [-32.5, 53.5, 0], [-17.5, 53.5, 0], [-2.5, 53.5, 0], [12.5, 53.5, 0], [27.5, 53.5, 0], [42.5, 53.5, 0],
      [-40, 60, Math.PI], [-25, 60, Math.PI], [-10, 60, Math.PI], [5, 60, Math.PI], [20, 60, Math.PI], [35, 60, Math.PI], [47.5, 60, Math.PI],
      [-47.5, 33.5, Math.PI], [45, 33.5, Math.PI], [-47.5, 46.5, 0], [47.5, 46.5, 0],
    ];
    extraCars.forEach(([cx, cz, ry], i) => car(cx, cz, ry, carCols[i % carCols.length]!));
    // parking zone signs A / B / C
    for (const [px, label] of [[-37.5, "P 停車區 A"], [0, "P 停車區 B"], [37.5, "P 停車區 C"]] as const) {
      addCyl(world, 0.07, 0.09, 3.4, "#475569", px, 1.7, 49.8, { collide: true, rough: 0.4, metal: 0.7 });
      sign([label, "PARKING"], BLUE, "#ffffff", px, 3.6, 49.8, 4.6, 0, 0.3);
    }
    // accessible bays (blue) + EV charging bays (green) near the entrance
    for (let i = 0; i < 3; i++) {
      const bx = -16 + i * 3.4;
      addBox(world, 3.1, 0.025, 6.2, "#2563eb", bx, 0.012, 29.5, { shadow: false, rough: 0.9 });
      sign(["無障礙"], "#ffffff", "#2563eb", bx, 0.9, 26.9, 1.9, 0, 0.34);
      addCyl(world, 0.04, 0.04, 0.9, "#475569", bx, 0.45, 26.9, { rough: 0.4, metal: 0.7 });
    }
    for (let i = 0; i < 3; i++) {
      const bx = 12 + i * 3.4;
      addBox(world, 3.1, 0.025, 6.2, "#15803d", bx, 0.012, 29.5, { shadow: false, rough: 0.9 });
      addBox(world, 0.55, 1.25, 0.4, "#f8fafc", bx, 0.62, 26.7, { collide: true, rough: 0.4 });
      addBox(world, 0.4, 0.45, 0.05, "#22c55e", bx, 0.95, 26.48, { shadow: false, tex: "screen" });
      sign(["EV 充電"], "#14532d", "#ffffff", bx, 1.75, 26.7, 1.7, 0, 0.36);
    }
    car(12, 29.5, Math.PI, "#0e7490"); car(18.8, 29.5, Math.PI, "#e2e8f0");
    // zebra crossings from parking rows to both doors
    for (const zx of [-22.5, 22.5]) {
      for (let i = 0; i < 7; i++)
        addBox(world, 2.6, 0.02, 0.55, "#f8fafc", zx, 0.008, 27.5 + i * 1.35, { shadow: false, rough: 0.9 });
    }
    // entrance plaza: planters, benches, umbrella tables, flag banners
    addBox(world, 72, 0.04, 4.6, "#d6d3cd", 0, 0.02, 25.2, { shadow: false, tex: "concrete", repeat: 18 });
    for (const px of [-28, -14, 0, 14, 28]) {
      addBox(world, 2.6, 0.55, 0.9, "#b4653a", px, 0.28, 25.6, { collide: true, tex: "speckle", rough: 0.9 });
      for (let i = 0; i < 3; i++)
        part(world, sphGeo(0.34, 14, 10), mat("#3d9a4c", 0.95, "speckle"), px - 0.8 + i * 0.8, 0.82, 25.6);
      for (let i = 0; i < 5; i++)
        part(world, sphGeo(0.09, 10, 8), mat(["#f2b8c6", "#f7c948", "#ffffff"][i % 3]!, 0.8), px - 1 + i * 0.5, 1.02, 25.45);
    }
    for (const bx of [-20, -6, 6, 20]) {
      addBox(world, 2.2, 0.12, 0.6, "#cfa878", bx, 0.48, 24.2, { collide: true, tex: "wood" });
      addBox(world, 2.2, 0.5, 0.1, "#cfa878", bx, 0.85, 23.95, { tex: "wood" });
      for (const sx of [-1, 1]) addBox(world, 0.12, 0.48, 0.55, "#475569", bx + sx * 0.95, 0.24, 24.2, { rough: 0.4, metal: 0.7 });
    }
    for (const ux of [-33, 33]) {
      addCyl(world, 0.05, 0.05, 2.6, "#475569", ux, 1.3, 25.4, { collide: true, rough: 0.4, metal: 0.7 });
      addCyl(world, 0.15, 1.9, 0.55, YELLOW, ux, 2.75, 25.4, { seg: 10, rough: 0.85, tex: "fabric" });
      addCyl(world, 0.75, 0.75, 0.07, "#f8fafc", ux, 0.78, 25.4, { rough: 0.4 });
      addCyl(world, 0.06, 0.06, 0.78, "#475569", ux, 0.39, 25.4, { rough: 0.4, metal: 0.7 });
    }
    for (const fx of [-38, -30, 30, 38]) {
      addCyl(world, 0.05, 0.07, 7.5, "#c7ccd4", fx, 3.75, 26.5, { collide: true, rough: 0.3, metal: 0.85 });
      const banner = sign(["G-Dragon", "FURNITURE"], BLUE, YELLOW, fx + 0.75, 6.2, 26.5, 1.5, 0, 1.15);
      banner.rotation.y = 0.25;
    }
    // bike parking + bus stop on the west side
    for (let i = 0; i < 5; i++) {
      const bx = -42 + i * 1.1;
      const hoop = part(world, torusGeo(0.42, 0.035, 8, 20, Math.PI), mat("#8b98a5", 0.35, undefined, undefined, 1, 0.8), bx, 0.05, 27.5);
      hoop.rotation.y = Math.PI / 2;
      if (i % 2 === 0) {
        for (const wx of [-0.42, 0.42]) {
          const wheel = part(world, torusGeo(0.32, 0.03, 8, 22), mat("#1f2937", 0.7), bx, 0.34, 27.5 + wx);
          wheel.rotation.y = Math.PI / 2;
        }
        tube(world, [[bx, 0.34, 27.08], [bx, 0.78, 27.42], [bx, 0.34, 27.92]], 0.028, mat(["#b91c1c", "#1d4ed8", "#0f766e"][i % 3]!, 0.45, undefined, undefined, 1, 0.6));
      }
    }
    sign(["自行車停車區"], "#0f766e", "#ffffff", -40, 1.9, 27.5, 3.2, 0, 0.3);
    {
      const g = groupAt(42, 27.5);
      addBox(g, 5.2, 0.16, 1.9, BLUE, 0, 2.65, 0, { rough: 0.5 });
      for (const sx of [-2.4, 2.4]) addCyl(g, 0.06, 0.06, 2.6, "#475569", sx, 1.3, -0.75, { collide: true, rough: 0.4, metal: 0.7 });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.9), glassMat);
      glass.position.set(0, 1.35, -0.8); glass.renderOrder = 4;
      g.add(glass);
      addBox(g, 4.4, 0.1, 0.5, "#cfa878", 0, 0.55, -0.45, { tex: "wood" });
      sign(["公車站 BUS STOP"], BLUE, "#ffffff", 42, 3.15, 27.5, 4.4, 0, 0.26);
    }
    // loading dock + delivery truck on the east side, staff parking west
    {
      addBox(world, 10, 1.1, 5, "#9aa5b1", 49, 0.55, 8, { collide: true, tex: "concrete", repeat: 3, rough: 0.7 });
      sign(["卸貨區 LOADING"], "#334155", "#ffffff", 49, 3.4, 10.6, 6.5, 0, 0.26);
      for (let i = 0; i < 4; i++)
        addBox(world, 1.3, 1.1, 1.1, i % 2 ? "#d6b48c" : "#c8a06e", 46.2 + i * 1.7, 1.66, 8.6, { tex: "cardboard" });
      const truck = groupAt(49, 17.5, Math.PI);
      addBox(truck, 2.5, 2.6, 6.4, "#f8fafc", 0, 1.95, -0.6, { collide: true, rough: 0.45, tex: "panel", repeat: 3 });
      addBox(truck, 2.3, 1.7, 1.9, BLUE, 0, 1.25, 3.55, { collide: true, rough: 0.4, metal: 0.3 });
      addBox(truck, 2.05, 0.85, 0.08, "#22364a", 0, 1.65, 4.52, { rough: 0.15, metal: 0.5 });
      const tt = textTexture(["G-Dragon FURNITURE"], "transparent", BLUE, 1024, 180);
      for (const sx of [1, -1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.0),
          new THREE.MeshBasicMaterial({ map: tt, transparent: true }));
        m.position.set(sx * 1.27, 2.2, -0.6);
        m.rotation.y = sx * Math.PI / 2;
        truck.add(m);
      }
      for (const sx of [-1, 1]) for (const sz of [-2.6, 3.4]) {
        const wheel = addCyl(truck, 0.48, 0.48, 0.3, "#111827", sx * 1.15, 0.48, sz, { rough: 0.9 });
        wheel.rotation.z = Math.PI / 2;
      }
    }
    sign(["員工停車 STAFF"], "#334155", "#ffffff", -49, 2.6, 14, 4.6, Math.PI / 2, 0.28);
    addCyl(world, 0.06, 0.08, 2.6, "#475569", -49, 1.3, 14, { collide: true, rough: 0.4, metal: 0.7 });
    tree(-52, 24, 1.2); tree(52, 24, 1.2); tree(-52, 44, 1.15); tree(52, 44, 1.15);
    tree(-26, 56.8, 1.0); tree(26, 56.8, 1.0); tree(0, 56.8, 1.05);
    for (const lx of [-40, -20, 0, 20, 40]) {
      addCyl(world, 0.09, 0.11, 6.2, "#475569", lx, 3.1, 56.8, { collide: true, rough: 0.4, metal: 0.7 });
      addBox(world, 1.9, 0.12, 0.32, "#475569", lx, 6.25, 56.8, { rough: 0.4, metal: 0.7 });
      for (const sx of [-1, 1]) addBox(world, 0.6, 0.09, 0.26, "#fef9c3", lx + sx * 0.65, 6.16, 56.8, { shadow: false });
    }
  }

  // ================= Building shell =================
  // Interior floor: light oak planks; zone rugs sit on top as showroom carpets.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(61.5, 45.5), mat("#f7f1e6", 0.3, "marble", "#ffffff", 10)); // 奶油大理石＋金紋
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; floor.receiveShadow = true;
  // 台北店：黑色大理石，一片紋路約 9 公尺
  let luxFloorTexture: THREE.Texture | null = null;
  const luxFloor = (w: number, d: number) => {
    if (!luxFloorTexture) {
      luxFloorTexture = lazyCanvasTexture(() => {
        const c = document.createElement("canvas"); c.width = c.height = 1024;
        const ctx = canvasContext(c); if (ctx) paintMarble(ctx, 1024, "#121114", "#d8c39a");
        return c;
      }); luxFloorTexture.colorSpace = THREE.SRGBColorSpace;
    }
    const map = luxFloorTexture.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.repeat.set(w / 9, d / 9);
    return new THREE.MeshLambertMaterial({ map, color: new THREE.Color(2.7, 2.6, 2.7) }); // 光澤由倒影負責，不另外算反光
  };
  const luxCarpet = new THREE.MeshLambertMaterial({ color: "#1a181b" });
  floor.userData.lux = luxFloor(184.5, 136.5);
  world.add(floor);
  const zoneRugColors: Record<string, string> = {
    living: "#ffe4ef", bedroom: "#fff1f5", kitchen: "#fff7f0", kids: "#ffe4ef",
    office: "#eef6f2", bathroom: "#e6f4f1", lighting: "#fdf3d8", market: "#fff7f0",
    warehouse: "#f1ece4", checkout: "#ffe4ef", entrance: "#fff1f5", staff: "#eef6f2",
    origin: "#fdf3d8", factory: "#eef6f2",
  };
  for (const zn of ZONES) {
    if (zn.id === "warehouse" || zn.id === "checkout" || zn.id === "entrance") continue;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry((zn.x2 - zn.x1 - 2.6) / MAP_SCALE, (zn.z2 - zn.z1 - 2.6) / MAP_SCALE),
      mat(zoneRugColors[zn.id] ?? "#ffe4ef", 0.98, "rug", "#ec6fa5", 4));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set((zn.x1 + zn.x2) / 2 / MAP_SCALE, 0.025, (zn.z1 + zn.z2) / 2 / MAP_SCALE);
    rug.receiveShadow = true;
    rug.userData.lux = luxFloor(zn.x2 - zn.x1 - 2.6, zn.z2 - zn.z1 - 2.6);
    world.add(rug);
  }
  // polished concrete in warehouse / checkout / entrance
  for (const id of ["warehouse", "checkout", "entrance"] as ZoneId[]) {
    const zn = ZONES.find((z) => z.id === id)!;
    const slab = new THREE.Mesh(new THREE.PlaneGeometry((zn.x2 - zn.x1 - 0.2) / MAP_SCALE, (zn.z2 - zn.z1 - 0.2) / MAP_SCALE),
      mat("#f3e9dc", 0.35, "marble", "#ffffff", 5));
    slab.rotation.x = -Math.PI / 2;
    slab.position.set((zn.x1 + zn.x2) / 2 / MAP_SCALE, 0.022, (zn.z1 + zn.z2) / 2 / MAP_SCALE);
    slab.receiveShadow = true;
    slab.userData.lux = luxFloor(zn.x2 - zn.x1 - 0.2, zn.z2 - zn.z1 - 0.2);
    world.add(slab);
  }
  // blue route path with yellow arrows (one-way showroom route)
  // Guided one-way route runs only down the wide aisles between zones —
  // no furniture, counters, racks or columns sit on it (blockers were moved
  // off the line), so following the blue strip never runs into an obstacle.
  const routePts: [number, number][] = [
    [-22.5, 21.5], [-16.2, 21.5], [-16.2, -8.2], [16.2, -8.2], [16.2, 8.2],
    [-0.9, 8.2], [-0.9, 14.5], [22.5, 14.5], [22.5, 21.5],
  ];
  for (let i = 0; i < routePts.length - 1; i++) {
    const [x1, z1] = routePts[i]!; const [x2, z2] = routePts[i + 1]!;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.35, len),
      new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.85, transparent: true, opacity: 0.75 }));
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = Math.atan2(x2 - x1, z2 - z1) + Math.PI;
    strip.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
    strip.receiveShadow = true;
    strip.userData.lux = luxCarpet;
    world.add(strip);
    const arrows = Math.max(1, Math.floor(len / 4.5));
    for (let a = 0; a < arrows; a++) {
      const t = (a + 0.5) / arrows;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.68); shape.lineTo(0.52, -0.34); shape.lineTo(0.18, -0.34);
      shape.lineTo(0.18, -0.68); shape.lineTo(-0.18, -0.68); shape.lineTo(-0.18, -0.34); shape.lineTo(-0.52, -0.34);
      shape.closePath();
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(YELLOW, 0.9));
      arrow.rotation.x = -Math.PI / 2;
      arrow.rotation.z = Math.atan2(x2 - x1, z2 - z1) + Math.PI;
      arrow.position.set(x1 + (x2 - x1) * t, 0.055, z1 + (z2 - z1) * t);
      world.add(arrow);
    }
  }

  // numbered route stops so the one-way guidance route reads clearly
  routePts.forEach(([rx, rz], i) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28),
      new THREE.MeshBasicMaterial({ map: textTexture([`${i + 1}`], YELLOW, BLUE_D, 256, 256, 900), transparent: true }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(rx + 1.15, 0.06, rz);
    world.add(disc);
    const ringDisc = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 28), mat(BLUE, 0.85));
    ringDisc.rotation.x = -Math.PI / 2;
    ringDisc.position.set(rx + 1.15, 0.055, rz);
    world.add(ringDisc);
  });
  const WALL_H = 8.8;
  // perimeter: cream interior wall + blue cladding outside + parapet
  function perimeterWall(len: number, x: number, z: number, ry: number, outX: number, outZ: number) {
    addBox(wallGroup, len, WALL_H, 0.3, "#f4f1ea", x, WALL_H / 2, z, { ry, collide: true, rough: 0.94, tex: "speckle", repeat: 4, shadow: false });
    addBox(wallGroup, len, WALL_H + 0.5, 0.34, BLUE, x + outX, (WALL_H + 0.5) / 2, z + outZ, { ry, rough: 0.52, tex: "panel", repeat: Math.round(len / 3) });
    addBox(wallGroup, len, 0.34, 0.7, BLUE_D, x + outX * 0.6, WALL_H + 0.62, z + outZ * 0.6, { ry, rough: 0.5 });
    addBox(wallGroup, len, 0.5, 0.36, YELLOW, x + outX, 0.55, z + outZ, { ry, shadow: false, rough: 0.6 });
  }
  // North wall with two wide openings into the annex wing:
  // west gap -> 創業起源展示館, east gap -> 工廠 FACTORY.
  perimeterWall(12.6, -24.45, -22.35, 0, 0, -0.36);
  perimeterWall(24, 0, -22.35, 0, 0, -0.36);
  perimeterWall(12.6, 24.45, -22.35, 0, 0, -0.36);
  for (const gx of [-15, 15]) {
    addBox(wallGroup, 6.4, 0.5, 0.7, YELLOW, gx, 5.1, -22.35, { shadow: false, rough: 0.55 });
    addBox(wallGroup, 6.4, 3.6, 0.34, BLUE, gx, 7.0, -22.35, { rough: 0.52, tex: "panel", repeat: 3 });
  }
  sign(["創業起源展示館", "OUR STORY・參觀入口"], "#b45309", "#ffffff", -15, 4.15, -22.1, 6.2, 0, 0.3, wallGroup);
  sign(["製造展示工坊", "定期製造展示・真工廠在全新廠區地圖"], "#17171c", "#f5c542", 15, 4.15, -22.1, 6.2, 0, 0.3, wallGroup);
  perimeterWall(45.5, -30.35, 0, Math.PI / 2, -0.36, 0);
  perimeterWall(45.5, 30.35, 0, Math.PI / 2, 0.36, 0);
  // ---- Annex wing shell (origin hall west / factory east) ----
  {
    const annexFloor = new THREE.Mesh(new THREE.PlaneGeometry(61.5, 16.6), mat("#d9c9a8", 0.6, "plank", "#ffffff", 12));
    annexFloor.rotation.x = -Math.PI / 2; annexFloor.position.set(0, 0.015, -30.2);
    annexFloor.receiveShadow = true;
    world.add(annexFloor);
    const factoryFloor = new THREE.Mesh(new THREE.PlaneGeometry(30.4, 16.2), mat("#b9c2cc", 0.5, "concrete", "#ffffff", 8));
    factoryFloor.rotation.x = -Math.PI / 2; factoryFloor.position.set(15.2, 0.03, -30.2);
    factoryFloor.receiveShadow = true;
    world.add(factoryFloor);
    perimeterWall(61.5, 0, -38.35, 0, 0, -0.36);
    perimeterWall(16.4, -30.35, -30.2, Math.PI / 2, -0.36, 0);
    perimeterWall(16.4, 30.35, -30.2, Math.PI / 2, 0.36, 0);
    // divider between origin hall and factory, with a connecting doorway
    const divider = groupAt(0, -30.2);
    addBox(divider, 0.3, WALL_H, 21, "#e8e4da", 0, WALL_H / 2, -12.75, { collide: true, tex: "speckle", repeat: 3, shadow: false });
    addBox(divider, 0.3, WALL_H, 21, "#e8e4da", 0, WALL_H / 2, 12.75, { collide: true, tex: "speckle", repeat: 3, shadow: false });
    addBox(divider, 0.36, 0.5, 4.6, YELLOW, 0, 5.1, 0, { shadow: false });
    sign(["起源館 ⇄ 展示工坊"], "#334155", "#ffffff", 0, 4.15, -30.2, 3.4, Math.PI / 2, 0.3, wallGroup);
  }
  // south facade: blue upper band with giant yellow letters, glass storefront below,
  // entrance gap (west) and exit gap (east)
  addBox(wallGroup, 61.5, 5.1, 0.4, CREAM, 0, 6.35, 22.55, { rough: 0.52, tex: "panel", repeat: 20 });
  addBox(wallGroup, 61.5, 0.4, 0.8, BLUE_D, 0, 9.05, 22.55, { rough: 0.5 });
  // side wings make the big-box massing larger (warehouse east / restaurant west)
  for (const sx of [-1, 1]) {
    addBox(wallGroup, 13, 7.6, 30, CREAM, sx * 37.2, 3.8, 4, { collide: true, rough: 0.52, tex: "panel", repeat: 8 });
    addBox(wallGroup, 13, 0.5, 30, YELLOW, sx * 37.2, 0.55, 4, { shadow: false, rough: 0.6 });
    sign([sx < 0 ? "餐廳 RESTAURANT" : "倉庫 WAREHOUSE"], "transparent", BLUE, sx * 37.2, 5.6, 19.15, 11, 0, 0.2, wallGroup);
    for (let wi = 0; wi < 5; wi++)
      addBox(wallGroup, 1.9, 2.6, 0.12, "#bfe0f2", sx * 37.2 - 4.8 + wi * 2.4, 2.1, 19.08, { rough: 0.15, metal: 0.4 });
  }
  addBox(wallGroup, 61.5, 0.42, 0.5, PINK, 0, 3.72, 22.55, { shadow: false, rough: 0.55 });
  addBox(wallGroup, 34, 3.1, 0.46, BLUE, 0, 6.45, 22.58, { rough: 0.4, tex: "marble", repeat: 6 }); // A 黑金招牌帶
  addBox(wallGroup, 34.2, 0.14, 0.5, "#c9a227", 0, 8.06, 22.58, { shadow: false, rough: 0.3, metal: 0.75 });
  addBox(wallGroup, 34.2, 0.14, 0.5, "#c9a227", 0, 4.84, 22.58, { shadow: false, rough: 0.3, metal: 0.75 });
  {
    const t = textTexture(["✿ G-Dragon FURNITURE ✿"], "transparent", YELLOW, 2048, 300);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(21, 3.2),
      new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    m.position.set(0, 6.45, 22.78);
    m.scale.y = 1.5;
    wallGroup.add(m);
    const tIn = textTexture(["G-Dragon FURNITURE"], BLUE, YELLOW, 2048, 300);
    const mIn = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.3), new THREE.MeshBasicMaterial({ map: tIn }));
    mIn.position.set(0, 6.45, 22.32); mIn.rotation.y = Math.PI; mIn.scale.y = 1.5;
    world.add(mIn);
  }
  // 雛菊商標裝飾：外觀黑雛菊＋入口雛菊地毯＋粉紅雛菊海報（B 版主視覺）
  {
    const daisyTex = (petal: string, centre: string, bg: string) => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 256;
      const ctx = canvasContext(c);
      if (!ctx) return solidTexture(bg);
      if (bg !== "transparent") { ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256); }
      drawDaisy(ctx, 128, 128, 104, petal, centre);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const facadeDaisy = new THREE.MeshBasicMaterial({ map: daisyTex("#ffffff", "#17171c", "transparent"), transparent: true });
    for (const dx of [-27, -18, 18, 27]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), facadeDaisy);
      m.position.set(dx, 6.45, 22.8); m.scale.x = 1 / MAP_SCALE;
      wallGroup.add(m);
    }
    const rugMat = new THREE.MeshStandardMaterial({ map: daisyTex("#ffffff", "#17171c", "#f7a8c4"), roughness: 0.95 });
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 36), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-22.5, 0.07, 19.6); rug.scale.x = 1 / MAP_SCALE;
    rug.userData.lux = new THREE.MeshStandardMaterial({ map: daisyTex("#38332d", "#c99a3f", "#17161a"), roughness: 0.95 });
    rug.receiveShadow = true;
    wallGroup.add(rug);
    const posterMats = [
      new THREE.MeshBasicMaterial({ map: daisyTex("#ffffff", "#17171c", "#ec6fa5") }),
      new THREE.MeshBasicMaterial({ map: daisyTex("#17171c", "#f5c542", "#fff7f0") }),
      new THREE.MeshBasicMaterial({ map: daisyTex("#f7a8c4", "#17171c", "#17171c") }),
    ];
    posterMats.forEach((m, i) => {
      const frame = new THREE.Mesh(boxGeo(1.7, 2.3, 0.08), mat("#c9a227", 0.35, undefined, undefined, 1, 0.7));
      frame.position.set(-27.5 + i * 2.1, 2.6, 22.1); frame.scale.x = 1 / MAP_SCALE;
      wallGroup.add(frame);
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.15), m);
      poster.position.set(-27.5 + i * 2.1, 2.6, 22.04); poster.rotation.y = Math.PI;
      poster.scale.x = 1 / MAP_SCALE;
      poster.userData.lux = new THREE.MeshBasicMaterial({ map: daisyTex(i === 1 ? "#c99a3f" : "#f6efe0", i === 1 ? "#17161a" : "#c99a3f", "#17161a") });
      wallGroup.add(poster);
    });
  }
  // 雛菊花藝＋黑金精品角＋金拱門鏡（接近參考圖的細節密度，低面數共用材質）
  {
    const daisyVase = (x: number, y: number, z: number, sc = 1) => {
      const g = groupAt(x, z);
      addCyl(g, 0.09 * sc, 0.12 * sc, 0.3 * sc, "#17171c", 0, y + 0.15 * sc, 0, { rough: 0.35 });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const hx = Math.cos(a) * 0.16 * sc, hz = Math.sin(a) * 0.16 * sc;
        const stem = addCyl(g, 0.012, 0.012, 0.42 * sc, "#2f7d3b", hx * 0.5, y + 0.48 * sc, hz * 0.5, { rough: 0.9 });
        stem.rotation.set(hz * 1.6, 0, -hx * 1.6);
        const head = part(g, sphGeo(0.075 * sc, 12, 10),
          mat(i % 3 === 0 ? "#f7a8c4" : "#ffffff", 0.85, "floral", "#17171c"), hx, y + 0.72 * sc, hz, 1, 0.55, 1);
        head.castShadow = false;
        part(g, sphGeo(0.032 * sc, 10, 8), mat("#f5c542", 0.7), hx, y + 0.76 * sc, hz, 1, 0.6, 1);
      }
      return g;
    };
    daisyVase(-24.6, 1.1, 14.2, 1.1);   // 迎賓台
    daisyVase(24.2, 1.1, 20.4, 1);      // 送貨服務櫃台
    daisyVase(-20.4, 0, 17.8, 1.5);     // 入口花藝
    daisyVase(-25.8, 0, 17.8, 1.3);
    daisyVase(2.6, 0, -14.2, 1.2);      // 臥室區
    daisyVase(-23, 0.45, 2.6, 1);       // 粉紅沙發茶几旁
    // A 黑金精品角：黑大理石牆＋巨型白雛菊＋金邊（設計師區旁）
    const boutique = groupAt(-2.2, -1.6, 0);
    addBox(boutique, 6.4, 4.4, 0.22, "#17171c", 0, 2.2, 0, { collide: true, tex: "marble", repeat: 2, rough: 0.3 });
    addBox(boutique, 6.55, 0.12, 0.26, "#c9a227", 0, 4.46, 0, { shadow: false, rough: 0.3, metal: 0.75 });
    addBox(boutique, 6.55, 0.12, 0.26, "#c9a227", 0, 0.1, 0, { shadow: false, rough: 0.3, metal: 0.75 });
    const bigDaisy = new THREE.Mesh(new THREE.CircleGeometry(1.35, 36),
      new THREE.MeshBasicMaterial({ map: (() => {
        const c = document.createElement("canvas"); c.width = 256; c.height = 256;
        const ctx = canvasContext(c);
        if (!ctx) return solidTexture("transparent");
        drawDaisy(ctx, 128, 128, 118, "#ffffff", "#d4a017");
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
      })(), transparent: true }));
    bigDaisy.position.set(0, 2.7, 0.14);
    boutique.add(bigDaisy);
    sign(["黑金精品 BLACK GOLD"], "transparent", "#f5c542", -2.2, 0.85, -1.42, 3.6, 0, 0.26);
    // 金拱門鏡框（入口兩側）
    for (const ax of [-26.8, -18.2]) {
      const arch = groupAt(ax, 21.9);
      const frame = part(arch, torusGeo(1.05, 0.07, 10, 32, Math.PI),
        mat("#c9a227", 0.3, undefined, undefined, 1, 0.8), 0, 2.1, 0);
      frame.castShadow = false;
      for (const sx of [-1, 1]) addCyl(arch, 0.06, 0.06, 2.1, "#c9a227", sx * 1.05, 1.05, 0, { rough: 0.3, metal: 0.8 });
      const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.0), glassMat);
      mirror.position.set(0, 1.55, -0.04); mirror.renderOrder = 4;
      arch.add(mirror);
    }
  }
  {
    // 粉紅條紋遮陽棚（店面櫥窗上方）
    for (const [ax, aw] of [[-27.7, 5], [0, 39.6], [27.7, 5]] as const) {
      const awning = addBox(wallGroup, aw, 0.14, 1.7, PINK, ax, 3.78, 23.35,
        { tex: "stripe", accent: "#ffffff", repeat: 8, rough: 0.85 });
      awning.rotation.x = 0.42;
      addBox(wallGroup, aw, 0.3, 0.08, PINK_D, ax, 3.42, 24.12, { shadow: false, rough: 0.85 });
    }
    // 雛菊花壇沿外牆＋金色雛菊燈柱
    for (let i = 0; i < 9; i++) {
      const fx = -28 + i * 7;
      if (Math.abs(fx + 22.5) < 4 || Math.abs(fx - 22.5) < 4) continue;
      const bed = groupAt(fx, 24.6);
      addBox(bed, 3.4, 0.5, 1.0, "#17171c", 0, 0.25, 0, { collide: true, rough: 0.6 });
      addBox(bed, 3.5, 0.09, 1.1, "#c9a227", 0, 0.53, 0, { shadow: false, rough: 0.3, metal: 0.7 });
      for (let f = 0; f < 9; f++) {
        const hx = -1.45 + (f % 5) * 0.72, hz = (Math.floor(f / 5) - 0.5) * 0.5;
        part(bed, sphGeo(0.17, 12, 10), mat("#2f7d3b", 0.95, "speckle"), hx, 0.68, hz, 1, 0.7, 1);
        part(bed, sphGeo(0.11, 12, 10),
          mat(f % 3 === 0 ? "#f7a8c4" : "#ffffff", 0.85, "floral", "#17171c"), hx, 0.88, hz, 1, 0.55, 1);
        part(bed, sphGeo(0.045, 10, 8), mat("#f5c542", 0.7), hx, 0.94, hz, 1, 0.6, 1);
      }
    }
    for (const lx of [-30, -15, 0, 15, 30]) {
      const lamp = groupAt(lx, 26.2);
      addCyl(lamp, 0.06, 0.09, 3.6, "#17171c", 0, 1.8, 0, { collide: true, rough: 0.4, metal: 0.6 });
      part(lamp, sphGeo(0.34, 18, 14),
        new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#f5c542", emissiveIntensity: 0.55, roughness: 0.5 }),
        0, 3.85, 0);
      const disc = part(lamp, cylGeo(0.2, 0.2, 0.05, 20), mat("#ffffff", 0.5, "floral", "#17171c"), 0, 3.85, 0.3);
      disc.rotation.x = Math.PI / 2;
    }
    // 櫥窗陳列：粉紅沙發＋雛菊抱枕剪影（玻璃後）
    for (const wx of [-12, 0, 12]) {
      const win = groupAt(wx, 21.7);
      addBox(win, 3.2, 0.5, 1.1, "#f7a8c4", 0, 0.45, 0, { tex: "fabric" });
      addBox(win, 3.2, 0.85, 0.28, "#f7a8c4", 0, 0.95, -0.42, { tex: "fabric" });
      for (const px of [-0.9, 0, 0.9])
        cushion(win, 0.52, 0.52, 0.16, mat(px === 0 ? "#17171c" : "#ffffff", 1, "floral", "#ec6fa5"), px, 0.92, -0.18);
      addBox(win, 3.6, 0.1, 1.5, "#c9a227", 0, 0.08, 0, { shadow: false, rough: 0.3, metal: 0.7 });
    }
    // 室內吊燈：金球＋雛菊燈罩（入口/客廳/餐廳上方，不擋視線高度）
    for (const [hx, hz] of [[-22.5, 16], [-15, 8], [-23, 0], [-7.5, 16], [7.5, 8], [22.5, 16]] as const) {
      const g = groupAt(hx, hz);
      addCyl(g, 0.02, 0.02, 2.2, "#17171c", 0, 7.6, 0, { rough: 0.5 });
      part(g, sphGeo(0.42, 20, 16),
        new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#f5c542", emissiveIntensity: 0.5, roughness: 0.45 }),
        0, 6.35, 0);
      const shadeDisc = part(g, cylGeo(0.55, 0.7, 0.22, 24), mat("#f7a8c4", 0.8, "floral", "#17171c"), 0, 6.72, 0);
      shadeDisc.castShadow = false;
    }
  }
  // glass storefront between the doors + side segments
  function storefront(x1: number, x2: number) {
    const w = x2 - x1, cx = (x1 + x2) / 2;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.5), glassMat);
    glass.position.set(cx, 1.85, 22.45); glass.renderOrder = 4;
    wallGroup.add(glass);
    addBox(wallGroup, w, 0.28, 0.34, "#334155", cx, 0.14, 22.45, { collide: true, rough: 0.4, metal: 0.6 });
    addBox(wallGroup, w, 0.18, 0.3, "#334155", cx, 3.62, 22.45, { rough: 0.4, metal: 0.6 });
    const mullions = Math.max(2, Math.round(w / 2.4));
    for (let i = 0; i <= mullions; i++) {
      addBox(wallGroup, 0.12, 3.5, 0.16, "#334155", x1 + (i * w) / mullions, 1.85, 22.45, { rough: 0.4, metal: 0.6 });
    }
    // warm interior glow strip behind glass
    addBox(wallGroup, w, 0.1, 0.1, "#fff2c4", cx, 3.35, 22.2, { shadow: false });
  }
  storefront(-30.2, -25.2);
  storefront(-19.8, 19.8);
  storefront(25.2, 30.2);
  // entrance / exit canopies + sliding door frames
  for (const [dx, label, col] of [[-22.5, "入口 ENTRANCE", BLUE], [22.5, "出口 EXIT", PINK_D]] as const) {
    addBox(wallGroup, 8.6, 0.22, 2.6, col, dx, 3.85, 23.6, { rough: 0.5 });
    addBox(wallGroup, 8.6, 0.16, 0.24, YELLOW, dx, 3.72, 24.85, { shadow: false });
    for (const sx of [-1, 1]) addCyl(wallGroup, 0.09, 0.09, 3.8, "#475569", dx + sx * 3.9 / MAP_SCALE, 1.9, 24.7, { collide: true, rough: 0.4, metal: 0.7 });
    sign([label], col, "#ffffff", dx, 3.3, 22.62, 5.6, 0, 0.2, wallGroup);
    // open sliding glass doors pushed to the sides
    for (const sx of [-1, 1]) {
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.3), glassMat);
      door.position.set(dx + sx * 3.1 / MAP_SCALE, 1.68, 22.45); door.renderOrder = 4;
      door.scale.x = 1 / MAP_SCALE;
      wallGroup.add(door);
      addBox(wallGroup, 1.78, 0.14, 0.14, "#334155", dx + sx * 3.1 / MAP_SCALE, 3.36, 22.45, { rough: 0.4, metal: 0.6 });
    }
  }

  // ---- Interior architecture: columns + hanging wayfinding signs ----
  // No roof / ceiling structure: the store is open to the sky so the
  // first-person view is never blocked by trusses, ducts or track lights.
  for (const cx of [-15, 0, 15]) for (const cz of [-14.5, 0, 14.5]) {
    addBox(overheadGroup, 0.55, WALL_H, 0.55, "#e8e4da", cx, WALL_H / 2, cz, { collide: true, rough: 0.8, tex: "speckle" });
    addBox(overheadGroup, 0.62, 1.1, 0.62, BLUE, cx, 0.55, cz, { rough: 0.6 });
    addBox(overheadGroup, 0.62, 0.22, 0.62, YELLOW, cx, 1.22, cz, { shadow: false });
  }
  // yellow slogan pillar near entrance (reference interior)
  addBox(overheadGroup, 1.15, WALL_H, 1.15, PINK, -15, WALL_H / 2, 14.5, { collide: true, rough: 0.6, tex: "fabric" });
  {
    const t = textTexture(["✿ Daisy Homes", "Brighter Lives ✿"], "transparent", BLUE_D, 512, 640, 800);
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.6),
        new THREE.MeshBasicMaterial({ map: t, transparent: true }));
      m.position.set(-15 + Math.sin(ry) * 0.59 / MAP_SCALE, 3.6, 14.5 + Math.cos(ry) * 0.59 / MAP_SCALE);
      m.rotation.y = ry;
      m.scale.x = 1 / MAP_SCALE;
      overheadGroup.add(m);
    }
  }
  function wayfinding(x: number, z: number, ry: number, lines: string[]) {
    const g = groupAt(x, z, ry);
    overheadGroup.add(g);
    addBox(g, 3.6, 1.7, 0.14, BLUE, 0, 4.7, 0, { rough: 0.5 });
    const tex = textTexture(lines, BLUE, "#ffffff", 640, 320, 700);
    for (const sz of [1, -1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 1.58), new THREE.MeshBasicMaterial({ map: tex }));
      m.position.set(0, 4.7, sz * 0.085);
      if (sz < 0) m.rotation.y = Math.PI;
      g.add(m);
    }
  }
  wayfinding(-22.5, 7, 0, ["客廳・臥室 →", "餐廚・兒童房 →"]);
  wayfinding(7.5, 7, 0, ["倉庫提貨 →", "收銀・客服 →"]);
  wayfinding(-7.5, -7, 0, ["← 辦公收納", "浴室・燈具 →"]);
  // zone hanging signs
  for (const zn of ZONES) {
    const cx = (zn.x1 + zn.x2) / 2 / MAP_SCALE, cz = (zn.z1 + zn.z2) / 2 / MAP_SCALE;
    const isStaff = zn.id === "staff";
    sign([zn.name, zn.en], isStaff ? "#b91c1c" : BLUE, isStaff ? "#ffffff" : YELLOW, cx, 4.55, cz, 4.6, 0, 0.24, overheadGroup);
  }
  // low showroom partition walls with painted colours (vignette backdrops)
  const luxPlaces: LuxPlaces = { walls: [], counters: [] };
  function vignetteWall(x: number, z: number, len: number, ry: number, color: string) {
    luxPlaces.walls.push({ x: x * MAP_SCALE, z: z * MAP_SCALE, w: len, ry });
    const g = groupAt(x, z, ry);
    addBox(g, len, 2.9, 0.18, color, 0, 1.45, 0, { collide: true, rough: 0.94, tex: "speckle", repeat: 3 });
    addBox(g, len, 0.12, 0.26, "#ffffff", 0, 2.94, 0, { shadow: false });
    addBox(g, len, 0.16, 0.24, "#ffffff", 0, 0.08, 0, { shadow: false });
    return g;
  }
  function pictureFrame(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, art: string) {
    addBox(parent, w + 0.08, h + 0.08, 0.05, "#3f3a33", x, y, z, { shadow: false, rough: 0.5 });
    const tex = makeTexture("floral", "#f7f3ea", art);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    m.position.set(x, y, z + 0.035);
    parent.add(m);
  }
  function curtainPanel(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, color: string) {
    const folds = Math.max(4, Math.round(w / 0.16));
    for (let i = 0; i < folds; i++) {
      const fx = x - w / 2 + ((i + 0.5) * w) / folds;
      const fold = addCyl(parent, 0.075, 0.085, h, color, fx, y, z + (i % 2 ? 0.045 : -0.045),
        { seg: 10, tex: "fabric", shadow: false });
      fold.scale.z = 0.55;
    }
    const rod = addCyl(parent, 0.028, 0.028, w + 0.4, "#8a6d3b", x, y + h / 2 + 0.06, z, { rough: 0.3, metal: 0.8, shadow: false });
    rod.rotation.z = Math.PI / 2;
  }

  // ================= Furniture builders (reference product shapes) =================
  const OAK = "#cfa878", OAK_D = "#a97c50", PINE = "#e3c493", WHITE = "#f7f5f0", GREY = "#94a3b8";
  const fabricMat = (color: string, accent = "#ffffff") => mat(color, 0.98, "fabric", accent, 2);
  function priceTag(x: number, z: number, text: string, ry = 0) {
    const g = groupAt(x, z, ry);
    addBox(g, 0.05, 0.8, 0.05, GREY, 0, 0.4, 0, { rough: 0.4, metal: 0.6 });
    const tex = textTexture([text], YELLOW, "#111827", 512, 160, 800);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.33),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    m.position.y = 0.98; g.add(m);
  }
  // KIVIK / SÖDERHAMN-style sofa: low wide arms, plump seat + back cushions, short legs
  function sofa(x: number, z: number, ry: number, color: string, w = 3.4, pillows = true) {
    const g = groupAt(x, z, ry);
    const fm = fabricMat(color);
    addBox(g, w, 0.42, 1.18, color, 0, 0.36, 0, { collide: true, rough: 0.98, tex: "fabric", repeat: 2.2 });
    for (const sx of [-1, 1]) {
      cushion(g, 0.42, 0.78, 1.24, fm, sx * (w / 2 - 0.21), 0.62, 0);
      for (const sz of [-1, 1]) addCyl(g, 0.035, 0.045, 0.16, OAK_D, sx * (w / 2 - 0.24), 0.08, sz * 0.46, { tex: "wood" });
    }
    const seats = Math.max(2, Math.round(w / 1.15));
    for (let i = 0; i < seats; i++) {
      const cx = -w / 2 + 0.42 + ((i + 0.5) * (w - 0.84)) / seats;
      const sw = (w - 0.84) / seats;
      cushion(g, sw - 0.05, 0.34, 0.92, fm, cx, 0.6, 0.1);
      const back = cushion(g, sw - 0.05, 0.72, 0.34, fm, cx, 0.92, -0.42);
      back.rotation.x = -0.14;
      if (pillows) {
        const cols = ["#17171c", "#ffffff", "#f7a8c4", "#f5c542"];
        const p = cushion(g, 0.46, 0.46, 0.17,
          mat(cols[i % 4]!, 1, i % 2 ? "floral" : "stripe", i % 2 ? "#17171c" : "#ec6fa5"),
          cx + (i % 2 ? 0.14 : -0.14), 0.88, -0.16);
        p.rotation.set(-0.2, (i % 2 ? 1 : -1) * 0.18, (i % 2 ? 1 : -1) * 0.1);
      }
    }
    const throwM = addBox(g, 0.8, 0.07, 1.25, "#efe7da", -w / 2 + 0.62, 0.82, 0.06,
      { rough: 1, tex: "stripe", accent: "#17171c" });
    throwM.rotation.z = 0.04;
    return g;
  }
  // POÄNG-style bentwood armchair: curved birch frame + canvas cushion
  function poang(x: number, z: number, ry: number, cushionColor = "#5b6672") {
    const g = groupAt(x, z, ry);
    const frame = mat(PINE, 0.55, "wood");
    for (const sx of [-1, 1]) {
      tube(g, [
        [sx * 0.34, 0.06, 0.52], [sx * 0.34, 0.1, 0.1], [sx * 0.34, 0.34, -0.34],
        [sx * 0.34, 0.78, -0.5], [sx * 0.34, 1.12, -0.44],
      ], 0.035, frame);
      tube(g, [
        [sx * 0.34, 0.06, 0.52], [sx * 0.34, 0.42, 0.5], [sx * 0.34, 0.62, 0.18], [sx * 0.34, 0.66, -0.3],
      ], 0.032, frame);
    }
    addBox(g, 0.72, 0.05, 0.06, PINE, 0, 0.08, 0.5, { tex: "wood" });
    const seat = cushion(g, 0.66, 0.2, 0.78, fabricMat(cushionColor), 0, 0.44, 0.05);
    seat.rotation.x = 0.1;
    const back = cushion(g, 0.66, 0.95, 0.2, fabricMat(cushionColor), 0, 0.88, -0.4);
    back.rotation.x = -0.28;
    cushion(g, 0.5, 0.3, 0.14, fabricMat(shade(cushionColor, 1.25)), 0, 1.18, -0.5).rotation.x = -0.28;
    colliders.push({ x1: x * MAP_SCALE - 0.45, x2: x * MAP_SCALE + 0.45, z1: z * MAP_SCALE - 0.5, z2: z * MAP_SCALE + 0.55 });
    return g;
  }
  // MALM-style bed: low oak frame, tall headboard, layered bedding + pillows
  function bed(x: number, z: number, ry: number, duvet: string, w = 2.6, upholstered = false) {
    const g = groupAt(x, z, ry);
    const frameColor = upholstered ? "#f7a8c4" : OAK;
    addBox(g, w, 0.34, 3.5, frameColor, 0, 0.3, 0, { collide: true, tex: upholstered ? "fabric" : "wood", repeat: 2 });
    if (upholstered) {
      cushion(g, w, 1.25, 0.24, fabricMat("#f7a8c4"), 0, 0.95, -1.72);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++)
        part(g, sphGeo(0.028, 8, 6), mat("#6b7280", 0.8), -w / 2 + 0.35 + i * ((w - 0.7) / 5), 0.72 + j * 0.45, -1.58);
    } else {
      addBox(g, w, 1.05, 0.14, OAK, 0, 0.85, -1.74, { tex: "wood", repeat: 2 });
      addBox(g, w, 0.12, 0.2, OAK_D, 0, 1.42, -1.74, { tex: "wood" });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addBox(g, 0.09, 0.16, 0.09, OAK_D, sx * (w / 2 - 0.14), 0.08, sz * 1.62, { tex: "wood" });
    cushion(g, w - 0.14, 0.36, 3.32, mat("#f8f6f1", 1, "stripe", "#d8d2c4", 2), 0, 0.62, 0); // mattress
    cushion(g, w - 0.04, 0.26, 2.3, mat(duvet, 1, "floral", "#ffffff", 1.6), 0, 0.8, 0.52); // duvet
    addBox(g, w - 0.04, 0.09, 0.6, "#ffffff", 0, 0.88, -0.5, { rough: 1, tex: "fabric" }); // folded sheet
    const pl = cushion(g, w / 2 - 0.3, 0.24, 0.68, mat("#ffffff", 1, "floral", "#17171c"), -w / 4, 0.9, -1.24);
    const pr = cushion(g, w / 2 - 0.3, 0.24, 0.68, mat("#ffffff", 1, "stripe", "#d9a7b8"), w / 4, 0.9, -1.24);
    pl.rotation.x = -0.3; pr.rotation.x = -0.3;
    cushion(g, 0.55, 0.4, 0.16, mat("#17171c", 1, "floral", "#ffffff"), 0, 0.92, -0.82).rotation.x = -0.35;
    addBox(g, w - 0.16, 0.1, 0.66, "#e7dcc8", 0, 0.9, 1.42, { rough: 1, tex: "weave", accent: "#a97c50" }); // throw
    return g;
  }
  function table(x: number, z: number, ry: number, w: number, d: number, color = OAK, h = 0.76, topTex: TexKind = "wood") {
    const g = groupAt(x, z, ry);
    addBox(g, w, 0.07, d, color, 0, h, 0, { collide: true, tex: topTex, repeat: 1.8, rough: topTex === "marble" ? 0.3 : 0.6 });
    addBox(g, w - 0.24, 0.09, d - 0.24, shade(color, 0.88), 0, h - 0.09, 0, { tex: "wood" });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = addBox(g, 0.075, h, 0.075, color === WHITE ? "#d8d2c4" : OAK_D, sx * (w / 2 - 0.13), h / 2, sz * (d / 2 - 0.13), { tex: "wood" });
      leg.rotation.z = sx * 0.03; leg.rotation.x = -sz * 0.03;
    }
    return g;
  }
  // STEFAN / INGOLF-style wooden dining chair with slatted back
  function woodChair(x: number, z: number, ry: number, color = OAK, seatColor?: string) {
    const g = groupAt(x, z, ry);
    addBox(g, 0.5, 0.055, 0.48, seatColor ?? color, 0, 0.47, 0, { collide: true, tex: seatColor ? "fabric" : "wood", rough: 0.7 });
    for (const sx of [-1, 1]) {
      addBox(g, 0.055, 0.47, 0.055, color, sx * 0.21, 0.235, 0.2, { tex: "wood" });
      const backPost = addBox(g, 0.055, 1.0, 0.055, color, sx * 0.21, 0.5, -0.21, { tex: "wood" });
      backPost.rotation.x = 0.07;
      addBox(g, 0.04, 0.04, 0.4, color, sx * 0.21, 0.17, 0, { tex: "wood" });
    }
    for (let i = 0; i < 3; i++) {
      const slat = addBox(g, 0.46, 0.1, 0.04, color, 0, 0.68 + i * 0.17, -0.235 - i * 0.012, { tex: "wood" });
      slat.rotation.x = 0.07;
    }
    return g;
  }
  function stool(x: number, z: number, color = PINE, h = 0.62) {
    const g = groupAt(x, z);
    addCyl(g, 0.21, 0.21, 0.05, color, 0, h, 0, { collide: true, tex: "wood" });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const leg = addCyl(g, 0.028, 0.034, h, OAK_D, Math.cos(a) * 0.15, h / 2, Math.sin(a) * 0.15, { tex: "wood" });
      leg.rotation.z = Math.cos(a) * 0.16; leg.rotation.x = -Math.sin(a) * 0.16;
    }
    return g;
  }
  // BILLY bookcase with real books / boxes / vases
  function bookcase(x: number, z: number, ry: number, w: number, h: number, frame = WHITE, seedOff = 0) {
    const g = groupAt(x, z, ry);
    addBox(g, 0.07, h, 0.34, frame, -w / 2, h / 2, 0, { collide: true, tex: "wood" });
    addBox(g, 0.07, h, 0.34, frame, w / 2, h / 2, 0, { tex: "wood" });
    addBox(g, w, 0.07, 0.34, frame, 0, h - 0.035, 0, { tex: "wood" });
    addBox(g, w, h, 0.04, shade(frame, 0.94), 0, h / 2, -0.16, { tex: "wood" });
    const bookCols = ["#b91c1c", "#1d4ed8", "#047857", "#b45309", "#7c3aed", "#0f766e", "#be185d", "#334155", "#e7dcc8"];
    const rows = Math.max(2, Math.round(h / 0.52));
    for (let r = 0; r < rows; r++) {
      const y = 0.1 + (r * (h - 0.2)) / rows;
      addBox(g, w - 0.06, 0.05, 0.32, frame, 0, y, 0, { tex: "wood" });
      let bx = -w / 2 + 0.14;
      let n = 0;
      while (bx < w / 2 - 0.2 && n < 22) {
        const kind = (n * 7 + r * 13 + seedOff) % 9;
        if (kind === 8) { bx += 0.3; n++; continue; } // breathing gap
        if (kind === 7) { // storage box
          addBox(g, 0.34, 0.3, 0.26, ["#d8cfc0", "#a8b8a5", "#c9d4e0"][(r + n) % 3]!, bx + 0.17, y + 0.18, 0,
            { tex: "weave", accent: "#ffffff" });
          bx += 0.4; n++; continue;
        }
        const bw = 0.045 + ((n * 31 + r * 7) % 4) * 0.016;
        const bh = 0.3 + ((n * 17 + r * 11) % 5) * 0.028;
        const book = addBox(g, bw, bh, 0.23, bookCols[(n + r * 3 + seedOff) % bookCols.length]!, bx + bw / 2, y + 0.025 + bh / 2, 0.01,
          { rough: 0.85, shadow: false });
        if ((n + r) % 11 === 5) book.rotation.z = 0.16;
        bx += bw + 0.012; n++;
      }
    }
    return g;
  }
  // KALLAX cube shelf with DRÖNA boxes
  function kallax(x: number, z: number, ry: number, cols: number, rows: number, frame = "#efe9dc") {
    const cell = 0.72, w = cols * cell, h = rows * cell;
    const g = groupAt(x, z, ry);
    addBox(g, w + 0.1, 0.07, 0.42, frame, 0, h + 0.035, 0, { collide: true, tex: "wood" });
    addBox(g, w + 0.1, 0.07, 0.42, frame, 0, 0.035, 0, { tex: "wood" });
    for (let i = 0; i <= cols; i++) addBox(g, 0.06, h, 0.42, frame, -w / 2 + i * cell, h / 2, 0, { tex: "wood" });
    for (let j = 1; j < rows; j++) addBox(g, w, 0.06, 0.42, frame, 0, j * cell, 0, { tex: "wood" });
    const boxCols = ["#d8cfc0", "#5b6672", "#a8b8a5", "#c9d4e0", "#e3d5c3"];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if ((i * 3 + j * 5) % 4 === 3) continue;
      addBox(g, 0.6, 0.58, 0.36, boxCols[(i + j * 2) % boxCols.length]!,
        -w / 2 + (i + 0.5) * cell, (j + 0.5) * cell, 0.01, { tex: "weave", accent: "#ffffff" });
      addBox(g, 0.22, 0.05, 0.03, "#3f3a33", -w / 2 + (i + 0.5) * cell, (j + 0.5) * cell + 0.14, 0.2, { shadow: false });
    }
    return g;
  }
  // PAX wardrobe with panelled doors + long handles
  function wardrobe(x: number, z: number, ry: number, w = 3.0, color = "#f1ece1") {
    const g = groupAt(x, z, ry);
    addBox(g, w, 3.0, 0.72, color, 0, 1.5, 0, { collide: true, tex: "wood", repeat: 2 });
    addBox(g, w + 0.12, 0.1, 0.8, OAK_D, 0, 3.05, 0, { tex: "wood" });
    const doors = Math.max(2, Math.round(w / 0.95));
    for (let i = 0; i < doors; i++) {
      const dx = -w / 2 + ((i + 0.5) * w) / doors;
      const dw = w / doors - 0.07;
      addBox(g, dw, 2.86, 0.05, i === 1 ? "#d7e5ec" : shade(color, 1.03), dx, 1.48, 0.385,
        { tex: i === 1 ? "marble" : "wood", rough: i === 1 ? 0.18 : 0.65 });
      if (i !== 1) {
        addBox(g, dw - 0.24, 1.15, 0.03, shade(color, 0.95), dx, 2.2, 0.41, { tex: "wood" });
        addBox(g, dw - 0.24, 1.3, 0.03, shade(color, 0.95), dx, 0.82, 0.41, { tex: "wood" });
      }
      addCyl(g, 0.022, 0.022, 0.85, "#8b98a5", dx + dw / 2 - 0.09, 1.45, 0.46, { rough: 0.25, metal: 0.85 });
    }
    return g;
  }
  // MALM / KOPPANG chest of drawers
  function dresser(x: number, z: number, ry: number, w: number, drawers: number, color = WHITE) {
    const g = groupAt(x, z, ry);
    const h = drawers * 0.42 + 0.14;
    addBox(g, w, h, 0.62, color, 0, h / 2 + 0.06, 0, { collide: true, tex: "wood", repeat: 1.6 });
    addBox(g, w + 0.06, 0.06, 0.68, shade(color, 0.92), 0, h + 0.09, 0, { tex: "wood" });
    for (let i = 0; i < drawers; i++) {
      const y = 0.32 + i * 0.42;
      addBox(g, w - 0.14, 0.36, 0.04, shade(color, 1.02), 0, y, 0.325, { tex: "wood" });
      addBox(g, 0.34, 0.035, 0.04, "#8b98a5", 0, y + 0.1, 0.36, { rough: 0.3, metal: 0.8, shadow: false });
    }
    for (const sx of [-1, 1]) addBox(g, 0.07, 0.12, 0.07, OAK_D, sx * (w / 2 - 0.12), 0.06, 0.22, { tex: "wood" });
    return g;
  }
  // FEJKA-style potted plant: terracotta / white pot, layered leaves
  function plant(x: number, z: number, s = 1, pot = "#b4653a") {
    const g = groupAt(x, z);
    addCyl(g, 0.26 * s, 0.33 * s, 0.5 * s, pot, 0, 0.25 * s, 0, { collide: true, tex: "speckle", rough: 0.9 });
    addCyl(g, 0.3 * s, 0.3 * s, 0.09 * s, shade(pot, 0.85), 0, 0.52 * s, 0, { tex: "speckle" });
    addCyl(g, 0.24 * s, 0.24 * s, 0.05 * s, "#4a3220", 0, 0.56 * s, 0, { tex: "speckle" });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      tube(g, [
        [0, 0.55 * s, 0],
        [Math.cos(a) * 0.16 * s, 0.95 * s, Math.sin(a) * 0.16 * s],
        [Math.cos(a) * 0.34 * s, (1.25 + (i % 3) * 0.16) * s, Math.sin(a) * 0.34 * s],
      ], 0.022 * s, mat("#2f7d3b", 0.9));
      const leaf = part(g, sphGeo(0.24 * s, 14, 10),
        mat(["#2f9e44", "#37b24d", "#2b8a3e", "#40c057"][i % 4]!, 0.92, "speckle"),
        Math.cos(a) * 0.4 * s, (1.38 + (i % 3) * 0.18) * s, Math.sin(a) * 0.4 * s, 1.3, 0.42, 0.85);
      leaf.rotation.set(Math.sin(a) * 0.55, -a, Math.cos(a) * 0.55);
      leaf.castShadow = true;
    }
    const crown = part(g, sphGeo(0.3 * s, 16, 12), mat("#37b24d", 0.92, "speckle"), 0, 1.72 * s, 0, 1, 1.12, 1);
    crown.castShadow = true;
    return g;
  }
  function smallPlant(parent: THREE.Object3D, x: number, y: number, z: number, s = 0.5) {
    addCyl(parent, 0.16 * s, 0.2 * s, 0.3 * s, "#f1ece1", x, y + 0.15 * s, z, { tex: "speckle" });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = part(parent, sphGeo(0.17 * s, 12, 9), mat("#37b24d", 0.92, "speckle"),
        x + Math.cos(a) * 0.14 * s, y + (0.52 + (i % 2) * 0.14) * s, z + Math.sin(a) * 0.14 * s, 1.25, 0.5, 0.8);
      leaf.rotation.y = -a;
    }
  }
  // ARÖD floor lamp + table lamp + paper globe pendant
  function floorLamp(x: number, z: number, shadeColor = "#f5eedd") {
    const g = groupAt(x, z);
    addCyl(g, 0.24, 0.27, 0.05, "#3f3a33", 0, 0.025, 0, { collide: true, rough: 0.4, metal: 0.6 });
    addCyl(g, 0.024, 0.024, 1.55, "#3f3a33", 0, 0.82, 0, { rough: 0.4, metal: 0.6 });
    const shadeMesh = addCyl(g, 0.21, 0.3, 0.42, shadeColor, 0, 1.78, 0, { tex: "fabric", accent: "#e7dcc8" });
    shadeMesh.material = (shadeMesh.material as THREE.MeshStandardMaterial).clone();
    (shadeMesh.material as THREE.MeshStandardMaterial).emissive = new THREE.Color("#ffedb0");
    (shadeMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5;
    const bulb = part(g, sphGeo(0.07, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#fff7d6", emissive: "#ffe9a3", emissiveIntensity: 1.7 }), 0, 1.66, 0);
    bulb.castShadow = false;
    return g;
  }
  function tableLamp(parent: THREE.Object3D, x: number, y: number, z: number, shadeColor = "#f5eedd") {
    addCyl(parent, 0.11, 0.13, 0.04, "#8a6d3b", x, y + 0.02, z, { rough: 0.3, metal: 0.8 });
    addCyl(parent, 0.02, 0.02, 0.34, "#8a6d3b", x, y + 0.2, z, { rough: 0.3, metal: 0.8 });
    const sh = addCyl(parent, 0.15, 0.21, 0.28, shadeColor, x, y + 0.5, z, { tex: "fabric", accent: "#e7dcc8" });
    sh.material = (sh.material as THREE.MeshStandardMaterial).clone();
    (sh.material as THREE.MeshStandardMaterial).emissive = new THREE.Color("#ffedb0");
    (sh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
  }
  // Pendant lamps hung from the old ceiling; with the roof removed they are
  // gone too (calls kept as no-ops so layouts stay readable).
  function pendant(_x: number, _z: number, _kind: "dome" | "globe" | "rattan", _drop = 2.1) {
    return groupAt(_x, _z);
  }
  function counter(x: number, z: number, ry: number, w: number, color = BLUE, label?: string) {
    const g = groupAt(x, z, ry);
    if (Math.abs(x) < 30 && z < 22) luxPlaces.counters.push({ x: x * MAP_SCALE, z: z * MAP_SCALE, w, ry });
    addBox(g, w, 1.02, 0.9, color, 0, 0.51, 0, { collide: true, tex: "speckle", repeat: 1.6, rough: 0.6 });
    addBox(g, w + 0.14, 0.08, 1.04, "#f8f6f1", 0, 1.06, 0, { tex: "marble", rough: 0.28, repeat: 1.6 });
    addBox(g, w, 0.13, 0.93, YELLOW, 0, 0.93, 0, { shadow: false });
    addBox(g, w, 0.05, 0.94, "#c9a227", 0, 0.14, 0, { shadow: false, rough: 0.3, metal: 0.7 });
    const medallion = part(g, cylGeo(0.17, 0.17, 0.03, 24), mat("#ffffff", 0.45), -w / 2 + 0.42, 0.55, 0.47);
    medallion.rotation.x = Math.PI / 2;
    const medCore = part(g, cylGeo(0.075, 0.075, 0.04, 18), mat("#17171c", 0.45), -w / 2 + 0.42, 0.55, 0.475);
    medCore.rotation.x = Math.PI / 2;
    if (label) {
      const tex = textTexture([label], "#ffffff", BLUE, 768, 160, 800);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 0.4, 3.4), 0.58),
        new THREE.MeshBasicMaterial({ map: tex }));
      m.position.set(0, 0.52, 0.465); g.add(m);
    }
    return g;
  }
  function tvBench(x: number, z: number, ry: number) {
    const g = groupAt(x, z, ry);
    addBox(g, 3.4, 0.52, 0.5, OAK, 0, 0.36, 0, { collide: true, tex: "wood", repeat: 2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addBox(g, 0.06, 0.14, 0.06, OAK_D, sx * 1.58, 0.07, sz * 0.18, { tex: "wood" });
    for (let i = 0; i < 3; i++) {
      addBox(g, 1.02, 0.4, 0.04, shade(OAK, 1.05), -1.1 + i * 1.1, 0.36, 0.26, { tex: "wood" });
      addBox(g, 0.3, 0.03, 0.03, "#5b4a38", -1.1 + i * 1.1, 0.5, 0.29, { shadow: false });
    }
    addBox(g, 2.5, 1.42, 0.07, "#111827", 0, 1.42, -0.05, { rough: 0.25 });
    addBox(g, 2.34, 1.28, 0.03, "#7dd3fc", 0, 1.42, -0.005, { shadow: false, rough: 0.15, tex: "screen" });
    addBox(g, 0.7, 0.05, 0.3, "#1f2937", 0, 0.66, -0.02, {});
    smallPlant(g, -1.45, 0.62, 0, 0.55);
    addBox(g, 0.5, 0.07, 0.34, "#b91c1c", 1.35, 0.66, 0, { shadow: false });
    addBox(g, 0.44, 0.06, 0.3, "#1d4ed8", 1.35, 0.72, 0, { shadow: false });
    return g;
  }

  // ================= Zone layouts (showroom vignettes) =================
  // --- Entrance ---
  counter(-22.5, 14.2, 0, 4.4, BLUE, "迎賓台 INFO");
  smallPlant(world, -24.2, 1.1, 14.2, 0.5);
  // security patrol station with CCTV monitors (警衛巡邏站)
  {
    counter(-18.6, 16.1, 0, 2.6, "#16283f", "警衛 SECURITY");
    sign(["警衛巡邏站", "SECURITY・監控中"], "#16283f", "#f7c948", -18.6, 2.75, 16.1, 3.0, 0, 0.28);
    for (let i = 0; i < 3; i++) {
      const mx = -19.45 + i * 0.85;
      addBox(world, 0.78, 0.55, 0.06, "#111827", mx, 1.62, 16.0, { rough: 0.25 });
      addBox(world, 0.68, 0.45, 0.03, ["#7dd3fc", "#a7f3d0", "#fde68a"][i]!, mx, 1.62, 16.05, { shadow: false, tex: "screen" });
      addBox(world, 0.08, 0.32, 0.08, "#1f2937", mx, 1.22, 16.0, {});
    }
    addBox(world, 0.5, 0.08, 0.3, "#1f2937", -18.6, 1.14, 16.45, { rough: 0.4 });
    const beaconLight = part(world, sphGeo(0.09, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#fca5a5", emissive: "#dc2626", emissiveIntensity: 1.3 }), -17.45, 1.35, 16.1);
    beaconLight.castShadow = false;
    addCyl(world, 0.03, 0.03, 0.5, "#475569", -17.45, 1.05, 16.1, { rough: 0.4, metal: 0.7 });
  }
  for (let i = 0; i < 4; i++) {
    const g = groupAt(-28.4, 17.4 + i * 1.02);
    // shopping cart: wire basket, handle, wheels
    addBox(g, 0.92, 0.06, 1.2, "#9fb2c1", 0, 0.42, 0, { collide: i === 0, rough: 0.35, metal: 0.7 });
    for (const sx of [-1, 1]) {
      addBox(g, 0.04, 0.5, 1.2, "#9fb2c1", sx * 0.45, 0.7, 0, { rough: 0.35, metal: 0.7, shadow: false });
      for (let b = 0; b < 5; b++)
        addBox(g, 0.025, 0.5, 0.025, "#c7d3de", sx * 0.45, 0.7, -0.5 + b * 0.25, { shadow: false, rough: 0.35, metal: 0.7 });
    }
    addBox(g, 0.92, 0.5, 0.04, "#9fb2c1", 0, 0.7, 0.6, { rough: 0.35, metal: 0.7, shadow: false });
    addBox(g, 0.85, 0.09, 0.1, BLUE, 0, 1.0, -0.66, { rough: 0.5 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addCyl(g, 0.1, 0.1, 0.07, "#334155", sx * 0.36, 0.1, sz * 0.46, {}).rotation.z = Math.PI / 2;
  }
  plant(-18.4, 19.8, 1.2); plant(-27.9, 9.6, 1.05, "#f1ece1");
  bookcase(-18.6, 10.2, 0, 3.2, 1.8, WHITE, 3); // catalogues
  welcomeSign = sign(["歡迎光臨！", "沿地上箭頭逛賣場"], YELLOW, BLUE, -29.95, 3.4, 14.5, 5.4, Math.PI / 2, 0.26);
  pendant(-22.5, 17.5, "globe", 1.7);

  // --- Living room vignette (sage wall, grey sofa, TV bench, POÄNG) ---
  {
    const wallG = vignetteWall(-23, -3.4, 11, 0, "#aebfa8");
    pictureFrame(wallG, -3.4, 2.0, 0.12, 0.9, 1.15, "#7d9b76");
    pictureFrame(wallG, -2.2, 2.05, 0.12, 0.7, 0.9, "#c96f4a");
    curtainPanel(wallG, 3.9, 1.55, 0.22, 2.4, 2.7, "#e9e2d2");
    addBox(wallG, 2.2, 1.9, 0.05, "#d7e5ec", 3.9, 1.75, 0.1, { rough: 0.15, shadow: false });
  }
  sofa(-23, 0.2, 0, "#f7a8c4", 4.3);
  table(-23, 2.7, 0, 1.9, 0.95, OAK, 0.46);
  addBox(world, 0.55, 0.06, 0.4, "#7d9b76", -23.5, 0.53, 2.7, { shadow: false });
  addCyl(world, 0.09, 0.07, 0.12, "#ffffff", -22.5, 0.56, 2.55, { rough: 0.3 });
  tvBench(-23, 5.4, Math.PI);
  poang(-18.5, -4.6, 0.45, "#4b5563");
  poang(-27.6, -4.6, -0.45, "#8a8f98");
  sofa(-27.9, 2.2, Math.PI / 2, "#e3d9c8", 2.7);
  floorLamp(-19.6, -1.6);
  plant(-17.6, 4.9, 1.15); plant(-28.6, 6.2, 0.9, "#f1ece1");
  bookcase(-29.3, -1.5, Math.PI / 2, 3.4, 2.3, OAK, 5);
  pendant(-23, 1.2, "rattan", 2.3);
  priceTag(-20.4, 1.9, "三人沙發 A$12,900");
  priceTag(-18.2, -3.2, "扶手椅 A$4,990", 0.4);

  // --- Bedroom vignette (sage-grey wall, MALM bed, PAX wardrobe, bedding wall) ---
  {
    const wallG = vignetteWall(-23, -18.6, 12, 0, "#b6beb2");
    pictureFrame(wallG, -1.6, 2.15, 0.12, 0.85, 1.05, "#7d9b76");
    pictureFrame(wallG, -0.4, 2.15, 0.12, 0.85, 1.05, "#a8b8a5");
    curtainPanel(wallG, -4.6, 1.55, 0.22, 2.2, 2.7, "#e9e2d2");
  }
  bed(-23, -14.6, 0, "#7d9bb3", 3.0);
  bed(-27.7, -10.4, Math.PI / 2, "#c9a3b8", 2.0, true);
  wardrobe(-18.2, -20.9, 0, 3.1);
  dresser(-18.4, -16.9, -Math.PI / 2, 1.7, 4, WHITE);
  table(-20.4, -16.6, 0, 0.85, 0.6, OAK, 0.56);
  tableLamp(world, -20.4, 0.6, -16.6);
  table(-25.6, -16.6, 0, 0.85, 0.6, OAK, 0.56);
  tableLamp(world, -25.6, 0.6, -16.6);
  // bedding wall: folded duvets & pillows on open shelves
  {
    const g = groupAt(-27.6, -20.9);
    addBox(g, 4.4, 2.6, 0.5, WHITE, 0, 1.3, -0.1, { collide: true, tex: "wood" });
    const cols = ["#ffffff", "#dbe7f2", "#f3dfe6", "#e6efdf", "#f7ecd2"];
    for (let r = 0; r < 4; r++) {
      addBox(g, 4.3, 0.06, 0.55, WHITE, 0, 0.28 + r * 0.62, 0.05, { tex: "wood" });
      for (let i = 0; i < 5; i++) {
        cushion(g, 0.72, 0.34, 0.44, mat(cols[(i + r) % 5]!, 1, (i + r) % 2 ? "floral" : "stripe", "#a8c3a0"),
          -1.72 + i * 0.86, 0.5 + r * 0.62, 0.08);
      }
    }
  }
  plant(-17.4, -11.2, 1.0);
  pendant(-23, -14.4, "globe", 2.4);
  priceTag(-20.6, -11.8, "雙人床組 A$20,880");
  priceTag(-19.6, -19.3, "三門衣櫃 A$10,900");

  // --- Kitchen & dining (METOD white kitchen, island, oak dining set) ---
  {
    const kg = groupAt(-10.6, -21.1);
    addBox(kg, 8.6, 0.92, 0.95, "#f4f1ea", 0, 0.46, 0, { collide: true, tex: "wood", repeat: 3 });
    addBox(kg, 8.8, 0.07, 1.05, "#e8e2d4", 0, 0.96, 0, { tex: "marble", rough: 0.3, repeat: 2.4 });
    addBox(kg, 8.6, 0.72, 0.06, "#cfe0d8", 0, 1.36, -0.46, { tex: "tile", repeat: 4, rough: 0.35 });
    addBox(kg, 8.6, 1.05, 0.5, "#f4f1ea", 0, 2.32, -0.2, { tex: "wood", repeat: 3 });
    for (let i = 0; i < 7; i++) {
      addBox(kg, 1.08, 0.8, 0.04, "#faf8f3", -3.66 + i * 1.22, 0.46, 0.49, { tex: "wood" });
      addBox(kg, 0.4, 0.035, 0.04, "#8b98a5", -3.66 + i * 1.22, 0.78, 0.53, { rough: 0.3, metal: 0.8, shadow: false });
      addBox(kg, 1.08, 0.95, 0.04, "#faf8f3", -3.66 + i * 1.22, 2.32, 0.07, { tex: "wood" });
    }
    // hob + oven + pot
    addBox(kg, 1.15, 0.05, 0.85, "#1f2937", -2.45, 1.02, 0, { rough: 0.25 });
    for (const bx of [-2.75, -2.15]) for (const bz of [-0.2, 0.2])
      addCyl(kg, 0.15, 0.15, 0.03, "#111827", bx, 1.06, bz, { rough: 0.4 });
    addCyl(kg, 0.19, 0.21, 0.2, "#c7ccd4", -2.45, 1.16, -0.18, { rough: 0.25, metal: 0.85 });
    addCyl(kg, 0.2, 0.2, 0.04, "#9aa5b1", -2.45, 1.28, -0.18, { rough: 0.25, metal: 0.85 });
    addBox(kg, 1.05, 0.62, 0.04, "#1f2937", -2.45, 0.42, 0.5, { rough: 0.2 });
    addBox(kg, 0.9, 0.05, 0.05, "#c7ccd4", -2.45, 0.78, 0.53, { rough: 0.25, metal: 0.85 });
    // sink + gooseneck faucet
    addBox(kg, 1.15, 0.16, 0.8, "#b9c4cf", 1.55, 0.98, 0, { rough: 0.3, metal: 0.8 });
    addBox(kg, 0.98, 0.1, 0.64, "#8b98a5", 1.55, 1.0, 0, { rough: 0.35, metal: 0.8 });
    tube(kg, [[1.55, 1.0, -0.36], [1.55, 1.48, -0.38], [1.55, 1.58, -0.14], [1.55, 1.42, -0.02]],
      0.032, mat("#c7ccd4", 0.22, undefined, undefined, 1, 0.9));
    // fridge
    addBox(kg, 1.15, 2.35, 0.92, "#c7ccd4", 5.05, 1.18, 0, { collide: true, rough: 0.3, metal: 0.7, tex: "speckle" });
    addBox(kg, 0.04, 1.5, 0.05, "#8b98a5", 4.62, 1.35, 0.48, { rough: 0.3, metal: 0.8 });
    addBox(kg, 1.15, 0.04, 0.94, "#9aa5b1", 5.05, 1.72, 0, { shadow: false });
    // open shelf with jars + hanging utensils
    addBox(kg, 2.2, 0.06, 0.34, OAK, 3.1, 1.78, -0.28, { tex: "wood" });
    for (let i = 0; i < 5; i++) {
      addCyl(kg, 0.09, 0.09, 0.26, ["#e7dcc8", "#c96f4a", "#7d9b76", "#e9e2d2", "#b45309"][i]!, 2.3 + i * 0.4, 1.94, -0.28, { rough: 0.4 });
      addCyl(kg, 0.095, 0.095, 0.04, OAK_D, 2.3 + i * 0.4, 2.09, -0.28, { tex: "wood" });
    }
    smallPlant(kg, -4.0, 1.0, -0.2, 0.55);
  }
  // kitchen island with stools
  {
    const g = groupAt(-10.6, -18.2);
    addBox(g, 3.6, 0.92, 1.15, "#f4f1ea", 0, 0.46, 0, { collide: true, tex: "wood", repeat: 2 });
    addBox(g, 3.85, 0.07, 1.4, "#e8e2d4", 0, 0.96, 0, { tex: "marble", rough: 0.3, repeat: 2 });
    for (let i = 0; i < 3; i++) addBox(g, 1.02, 0.78, 0.04, "#faf8f3", -1.18 + i * 1.18, 0.46, 0.59, { tex: "wood" });
    addCyl(g, 0.3, 0.2, 0.16, "#c96f4a", -1.1, 1.08, 0, { rough: 0.5 });
    for (let i = 0; i < 5; i++)
      part(g, sphGeo(0.085, 12, 10), mat(["#f59e0b", "#dc2626", "#f7c948"][i % 3]!, 0.55),
        -1.1 + Math.cos(i * 1.7) * 0.15, 1.2, Math.sin(i * 1.7) * 0.13);
    addBox(g, 0.7, 0.05, 0.45, OAK, 0.9, 1.02, 0.1, { tex: "wood" });
  }
  stool(-12.2, -16.9); stool(-10.6, -16.9); stool(-9.0, -16.9);
  pendant(-11.8, -18.2, "dome", 2.2); pendant(-9.4, -18.2, "dome", 2.2);
  // dining set
  table(-6.2, -13.4, 0, 2.9, 1.5, OAK, 0.76);
  woodChair(-7.3, -12.15, Math.PI); woodChair(-5.1, -12.15, Math.PI);
  woodChair(-7.3, -14.65, 0); woodChair(-5.1, -14.65, 0);
  woodChair(-8.15, -13.4, Math.PI / 2); woodChair(-4.25, -13.4, -Math.PI / 2);
  {
    const g = groupAt(-6.2, -13.4);
    addCyl(g, 0.13, 0.17, 0.34, "#a8b8a5", 0, 0.97, 0, { rough: 0.4 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(g, sphGeo(0.09, 12, 10), mat("#f7c948", 0.7), Math.cos(a) * 0.16, 1.28, Math.sin(a) * 0.16);
      tube(g, [[0, 1.05, 0], [Math.cos(a) * 0.12, 1.2, Math.sin(a) * 0.12]], 0.014, mat("#2f7d3b", 0.9));
    }
    for (const px of [-0.85, 0.85]) for (const pz of [-0.42, 0.42]) {
      addCyl(g, 0.17, 0.13, 0.035, "#ffffff", px, 0.81, pz, { rough: 0.3 });
      addCyl(g, 0.055, 0.045, 0.13, "#d7e5ec", px + 0.26, 0.86, pz, { rough: 0.15 });
    }
  }
  pendant(-6.2, -13.4, "rattan", 2.15);
  bookcase(-14.2, -11.8, Math.PI / 2, 3.6, 2.2, OAK, 8);
  plant(-2.6, -20.4, 0.95);
  priceTag(-4.4, -11.6, "餐桌椅組 A$7,990");
  priceTag(-12.9, -16.2, "系統廚櫃 A$18,900");

  // --- Kids room (bunk bed, tent, plush dragons, small desk) ---
  {
    const wallG = vignetteWall(7.5, -20.9, 13, 0, "#bcd3e8");
    pictureFrame(wallG, -4.6, 2.1, 0.12, 0.8, 1.0, "#f59e0b");
    pictureFrame(wallG, -3.5, 2.15, 0.12, 0.65, 0.8, "#ec4899");
    curtainPanel(wallG, 4.8, 1.55, 0.22, 2.2, 2.7, "#f3dfe6");
  }
  // bunk bed
  {
    const g = groupAt(11.6, -17.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addBox(g, 0.11, 2.15, 0.11, PINE, sx * 0.85, 1.08, sz * 1.65, { collide: sx < 0 && sz < 0, tex: "wood" });
    for (const lvl of [0.42, 1.62]) {
      addBox(g, 1.85, 0.12, 3.45, PINE, 0, lvl, 0, { tex: "wood" });
      cushion(g, 1.68, 0.26, 3.25, mat("#f8f6f1", 1, "stripe", "#d8d2c4"), 0, lvl + 0.18, 0);
      cushion(g, 1.72, 0.2, 2.1, mat(lvl < 1 ? "#f2b8c6" : "#a8c8e8", 1, "floral", "#ffffff"), 0, lvl + 0.3, 0.5);
      cushion(g, 0.95, 0.2, 0.55, mat("#ffffff", 1, "floral", "#f59e0b"), 0, lvl + 0.36, -1.25).rotation.x = -0.3;
      addBox(g, 0.07, 0.34, 3.45, PINE, -0.9, lvl + 0.32, 0, { tex: "wood" });
      addBox(g, 1.85, 0.5, 0.07, PINE, 0, lvl + 0.3, -1.7, { tex: "wood" });
      addBox(g, 1.85, 0.5, 0.07, PINE, 0, lvl + 0.3, 1.7, { tex: "wood" });
    }
    for (let i = 0; i < 4; i++) addBox(g, 0.62, 0.06, 0.09, PINE, 0.55, 0.45 + i * 0.42, 1.82, { tex: "wood" });
    for (const sx of [-1, 1]) addBox(g, 0.07, 1.9, 0.07, PINE, 0.55 + sx * 0.32, 0.95, 1.82, { tex: "wood" });
  }
  bed(3.6, -14.9, 0, "#f2c14e", 1.9);
  // play tent
  {
    const g = groupAt(7.6, -17.8, 0.5);
    const tentMat = mat("#f3e9d7", 0.95, "stripe", "#c96f4a", 1.4);
    for (const sx of [-1, 1]) {
      const panelM = part(g, boxGeo(0.05, 1.85, 1.7), tentMat, sx * 0.52, 0.88, 0);
      panelM.rotation.z = sx * 0.62;
      panelM.castShadow = true;
    }
    addBox(g, 1.5, 0.06, 1.75, "#e9dcc3", 0, 0.03, 0, { collide: true, tex: "rug", accent: "#c96f4a" });
    cushion(g, 0.6, 0.3, 0.6, mat("#f2b8c6", 1, "floral", "#ffffff"), 0, 0.22, 0.25);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      part(g, sphGeo(0.055, 10, 8), mat(["#ef4444", "#f59e0b", "#22c55e", "#3b82f6"][i % 4]!, 0.6),
        -0.72 + t * 1.44, 1.78 - Math.sin(t * Math.PI) * 0.16, 0.88);
    }
  }
  table(10.4, -11.2, 0, 1.9, 0.95, "#7fb3d9", 0.72);
  woodChair(10.4, -10.0, Math.PI, PINE, "#f2b8c6");
  tableLamp(world, 9.8, 0.76, -11.4, "#f3dfe6");
  kallax(13.9, -12.6, -Math.PI / 2, 3, 2);
  // plush dragon pile
  for (let i = 0; i < 9; i++) {
    const px = 3.4 + (i % 3) * 1.0, pz = -20.3 + Math.floor(i / 3) * 0.92;
    const py = 0.4 + (i === 4 ? 0.52 : 0);
    const bodyM = part(world, sphGeo(0.4, 16, 12), mat(i % 2 ? "#37b24d" : "#2b8a3e", 1, "fabric"), px, py, pz);
    bodyM.castShadow = true;
    part(world, sphGeo(0.24, 12, 10), mat("#fef9c3", 1, "fabric"), px, py - 0.02, pz + 0.25);
    for (const sx of [-1, 1]) {
      part(world, sphGeo(0.05, 10, 8), mat("#111827", 0.3), px + sx * 0.15, py + 0.17, pz + 0.34);
      const horn = part(world, coneGeo(0.085, 0.24, 10), mat("#f7c948", 0.6), px + sx * 0.2, py + 0.42, pz - 0.04);
      horn.rotation.z = -sx * 0.35;
      const wing = part(world, sphGeo(0.2, 12, 9), mat("#a8c8e8", 1, "fabric"), px + sx * 0.38, py + 0.14, pz - 0.18, 1.1, 0.35, 0.7);
      wing.rotation.z = sx * 0.5;
    }
    part(world, sphGeo(0.15, 12, 10), mat("#bbf7d0", 1, "fabric"), px, py - 0.03, pz + 0.34, 1.15, 0.7, 0.8);
  }
  addBox(world, 3.3, 0.48, 1.05, "#f3dfe6", 4.4, 0.24, -19.5, { collide: true, tex: "fabric" });
  plant(1.8, -11.4, 0.85, "#f1ece1");
  pendant(7.5, -15.5, "globe", 2.5);
  priceTag(6.2, -12.4, "兒童床 A$5,990");
  priceTag(9.9, -15.9, "上下舖 A$12,900", 0.4);

  // --- Office & storage (desk, ergonomic chair, BILLY + KALLAX wall) ---
  {
    const wallG = vignetteWall(-7.5, -6.4, 12, 0, "#d8dcd2");
    pictureFrame(wallG, 3.6, 2.1, 0.12, 0.85, 1.05, "#7d9b76");
    curtainPanel(wallG, -4.8, 1.55, 0.22, 2.2, 2.7, "#e9e2d2");
  }
  table(-8, -2.7, 0, 2.8, 1.15, WHITE, 0.76);
  {
    // ergonomic office chair: mesh back, armrests, 5-star base
    const g = groupAt(-8, -1.05, Math.PI);
    cushion(g, 0.58, 0.16, 0.56, fabricMat("#2b3440"), 0, 0.5, 0);
    const back = cushion(g, 0.56, 0.78, 0.14, mat("#3a4554", 0.95, "weave", "#5b6672"), 0, 1.02, -0.3);
    back.rotation.x = 0.12;
    cushion(g, 0.34, 0.16, 0.1, fabricMat("#2b3440"), 0, 1.5, -0.36).rotation.x = 0.12;
    for (const sx of [-1, 1]) {
      addBox(g, 0.06, 0.3, 0.06, "#1f2937", sx * 0.33, 0.66, -0.05, {});
      addBox(g, 0.09, 0.05, 0.42, "#2b3440", sx * 0.33, 0.83, 0.02, { tex: "fabric" });
    }
    addCyl(g, 0.035, 0.035, 0.42, "#8b98a5", 0, 0.26, 0, { rough: 0.3, metal: 0.8 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = addBox(g, 0.36, 0.045, 0.07, "#1f2937", Math.cos(a) * 0.18, 0.07, Math.sin(a) * 0.18, {});
      spoke.rotation.y = -a;
      part(g, sphGeo(0.045, 10, 8), mat("#111827", 0.6), Math.cos(a) * 0.36, 0.045, Math.sin(a) * 0.36);
    }
    colliders.push({ x1: -8 * MAP_SCALE - 0.45, x2: -8 * MAP_SCALE + 0.45, z1: -1.05 * MAP_SCALE - 0.45, z2: -1.05 * MAP_SCALE + 0.45 });
  }
  addBox(world, 1.15, 0.68, 0.06, "#111827", -8.6, 1.32, -3.05, { rough: 0.25 });
  addBox(world, 1.0, 0.55, 0.03, "#a5d8f5", -8.6, 1.32, -3.01, { shadow: false, rough: 0.15, tex: "screen" });
  addBox(world, 0.09, 0.42, 0.09, "#1f2937", -8.6, 0.98, -3.05, {});
  addBox(world, 0.85, 0.04, 0.32, "#e8e4da", -8.4, 0.8, -2.5, { shadow: false });
  tableLamp(world, -6.9, 0.79, -3.0);
  smallPlant(world, -9.2, 0.79, -2.45, 0.45);
  bookcase(-13.9, -4.4, Math.PI / 2, 4.4, 2.6, WHITE, 1);
  kallax(-3.4, -5.7, 0, 4, 3);
  dresser(-11.8, 4.9, 0, 1.9, 3, OAK);
  table(-5.2, 3.4, 0, 2.2, 1.05, OAK, 0.76);
  woodChair(-5.2, 4.7, Math.PI, OAK, "#7d9b76");
  addBox(world, 0.95, 0.6, 0.05, "#111827", -5.6, 1.25, 3.15, { rough: 0.25 });
  addBox(world, 0.82, 0.48, 0.03, "#fde68a", -5.6, 1.25, 3.19, { shadow: false, tex: "screen" });
  plant(-13.6, 5.6, 1.1);
  pendant(-8, -2.4, "dome", 2.3);
  priceTag(-6.4, -0.7, "辦公椅 A$3,990");
  priceTag(-3.4, -4.2, "方格櫃 A$2,290");

  // --- Bathroom (vanity, mirror cabinet, glass shower, tub, toilet) ---
  {
    const wallG = vignetteWall(11, -6.7, 9, 0, "#cfdcd8");
    for (let i = 0; i < 4; i++) addBox(wallG, 0.5, 1.1, 0.06, ["#ffffff", "#f3dfe6", "#d7e5ec", "#e6efdf"][i]!,
      -3.6 + i * 0.62, 1.5, 0.14, { tex: "stripe", accent: ["#0ea5e9", "#ec4899", "#f59e0b", "#22c55e"][i]! });
  }
  {
    const g = groupAt(11, -6.05);
    addBox(g, 3.5, 0.78, 0.8, "#e9e2d2", 0, 0.48, 0, { collide: true, tex: "wood", repeat: 2 });
    addBox(g, 3.6, 0.07, 0.9, "#f8f6f1", 0, 0.91, 0, { tex: "marble", rough: 0.28, repeat: 1.8 });
    for (let i = 0; i < 3; i++) {
      addBox(g, 1.02, 0.62, 0.04, "#f4efe4", -1.16 + i * 1.16, 0.48, 0.42, { tex: "wood" });
      addBox(g, 0.36, 0.035, 0.04, "#8b98a5", -1.16 + i * 1.16, 0.72, 0.46, { rough: 0.3, metal: 0.8, shadow: false });
    }
    for (const sx of [-0.85, 0.85]) {
      addCyl(g, 0.34, 0.26, 0.2, "#ffffff", sx, 1.04, 0.02, { rough: 0.22 });
      tube(g, [[sx, 0.95, -0.32], [sx, 1.42, -0.34], [sx, 1.5, -0.12], [sx, 1.36, -0.02]],
        0.028, mat("#c7ccd4", 0.22, undefined, undefined, 1, 0.9));
    }
    // mirror cabinet with light bar
    addBox(g, 3.0, 1.35, 0.16, "#f4f1ea", 0, 2.05, -0.42, { tex: "wood" });
    for (let i = 0; i < 3; i++)
      addBox(g, 0.9, 1.2, 0.04, "#cfe4ef", -0.98 + i * 0.98, 2.05, -0.32, { rough: 0.08, metal: 0.55 });
    addBox(g, 2.6, 0.09, 0.12, "#fff2c4", 0, 2.85, -0.3, { shadow: false });
    smallPlant(g, 1.55, 0.95, -0.15, 0.45);
  }
  {
    // freestanding tub
    const g = groupAt(4.5, -4.4, 0.25);
    const tubBody = cushion(g, 2.9, 1.05, 1.5, mat("#f8f6f1", 0.22, "marble", "#ffffff", 1.4), 0, 0.5, 0);
    tubBody.castShadow = true;
    cushion(g, 2.55, 0.5, 1.18, mat("#a8d8ea", 0.12), 0, 0.82, 0);
    addCyl(g, 0.035, 0.035, 0.95, "#c7ccd4", -1.55, 0.48, 0, { rough: 0.25, metal: 0.85 });
    tube(g, [[-1.55, 0.95, 0], [-1.55, 1.25, 0], [-1.3, 1.32, 0], [-1.18, 1.18, 0]],
      0.028, mat("#c7ccd4", 0.22, undefined, undefined, 1, 0.9));
    colliders.push({ x1: 4.5 * MAP_SCALE - 1.5, x2: 4.5 * MAP_SCALE + 1.5, z1: -4.4 * MAP_SCALE - 0.85, z2: -4.4 * MAP_SCALE + 0.85 });
  }
  {
    // glass shower enclosure
    const g = groupAt(13.4, -2.2);
    addBox(g, 2.0, 0.12, 2.0, "#e8e4da", 0, 0.06, 0, { collide: true, tex: "tile", repeat: 2 });
    for (const [px, pz, w, ry] of [[-1.0, 0, 2.0, Math.PI / 2], [0, 1.0, 2.0, 0]] as const) {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.5), glassMat);
      glass.position.set(px, 1.37, pz); glass.rotation.y = ry; glass.renderOrder = 4;
      g.add(glass);
      addBox(g, ry ? 0.07 : w, 0.09, ry ? w : 0.07, "#8b98a5", px, 2.66, pz, { rough: 0.3, metal: 0.8 });
    }
    addCyl(g, 0.03, 0.03, 2.1, "#c7ccd4", 0.75, 1.15, -0.8, { rough: 0.25, metal: 0.85 });
    addCyl(g, 0.19, 0.19, 0.045, "#c7ccd4", 0.55, 2.24, -0.8, { rough: 0.25, metal: 0.85 });
    addBox(g, 0.7, 0.06, 0.3, OAK, -0.5, 0.55, -0.75, { tex: "wood" });
  }
  {
    // toilet
    const g = groupAt(8.6, -5.9);
    addBox(g, 0.72, 0.85, 0.3, "#ffffff", 0, 0.72, -0.32, { collide: true, rough: 0.25 });
    cushion(g, 0.68, 0.62, 0.95, mat("#ffffff", 0.25), 0, 0.36, 0.08);
    addCyl(g, 0.3, 0.3, 0.07, "#f4f1ea", 0, 0.62, 0.12, { rough: 0.3 }).scale.z = 1.3;
  }
  bookcase(2.4, 4.6, 0, 3.8, 2.0, WHITE, 6);
  plant(13.6, 5.2, 0.95);
  floorLamp(1.9, -5.9, "#d7e5ec");
  priceTag(7.6, -2.6, "鏡櫃 A$3,490");

  // --- Lighting / textiles / plants ---
  floorLamp(19, -4.6); floorLamp(22.5, -4.6, "#f3dfe6"); floorLamp(26, -4.6, "#d7e5ec");
  pendant(19.5, -1.5, "globe", 2.0); pendant(22.5, -1.5, "rattan", 2.2); pendant(25.5, -1.5, "dome", 2.0);
  bookcase(29.2, 1.8, -Math.PI / 2, 5.4, 2.4, OAK, 2);
  // curtain display rail
  {
    const g = groupAt(22.5, 5.9);
    addBox(g, 7.6, 0.09, 0.09, "#3f3a33", 0, 2.75, 0, { rough: 0.4, metal: 0.6 });
    for (const sx of [-1, 1]) addBox(g, 0.09, 2.75, 0.09, "#3f3a33", sx * 3.75, 1.38, 0, { collide: sx < 0, rough: 0.4, metal: 0.6 });
    curtainPanel(g, -2.5, 1.42, 0, 2.2, 2.6, "#e9e2d2");
    curtainPanel(g, 0, 1.42, 0, 2.2, 2.6, "#b9c8b4");
    curtainPanel(g, 2.5, 1.42, 0, 2.2, 2.6, "#d9c3a5");
  }
  // rug rolls in a stand
  {
    const g = groupAt(18.6, 2.6); // rug rolls clear of the east aisle route
    addBox(g, 2.6, 0.5, 0.8, "#5b6672", 0, 0.25, 0, { collide: true, rough: 0.5, metal: 0.5 });
    const cols = ["#a8b8a5", "#c96f4a", "#7d9bb3", "#e3d5c3", "#8a8f98", "#b98a6a"];
    for (let i = 0; i < 6; i++) {
      const roll = addCyl(g, 0.19, 0.19, 2.5, cols[i]!, -1.05 + i * 0.42, 1.45, (i % 2 ? 0.14 : -0.14),
        { tex: i % 2 ? "floral" : "rug", accent: "#f7ecd2" });
      roll.rotation.z = (i - 2.5) * 0.045;
      addCyl(g, 0.1, 0.1, 0.04, "#e9e2d2", -1.05 + i * 0.42 + (i - 2.5) * -0.11, 2.71, (i % 2 ? 0.14 : -0.14), { shadow: false });
    }
  }
  plant(24.5, 2.9, 1.2); plant(26.9, 2.9, 1.0, "#f1ece1"); plant(22.3, 2.9, 0.85); plant(19.2, 0.6, 1.0);
  table(22.5, 0.4, 0, 2.6, 1.1, WHITE, 0.72);
  tableLamp(world, 21.7, 0.76, 0.4); tableLamp(world, 22.5, 0.76, 0.4, "#f3dfe6"); tableLamp(world, 23.3, 0.76, 0.4, "#d7e5ec");
  priceTag(20.7, -3.0, "立燈 A$2,790");
  priceTag(22.5, 4.2, "窗簾 A$999");

  // --- Marketplace: small-item gondolas with tableware / candles / vases ---
  function gondola(x: number, z: number, ry: number, seedOff: number) {
    const g = groupAt(x, z, ry);
    addBox(g, 3.4, 0.14, 1.0, WHITE, 0, 0.07, 0, { collide: true, tex: "wood" });
    addBox(g, 3.4, 1.75, 0.1, "#e9e2d2", 0, 0.95, 0, { tex: "wood" });
    const cols = ["#c96f4a", "#7d9b76", "#7d9bb3", "#e3d5c3", "#f2b8c6", "#f7c948", "#ffffff"];
    for (const sz of [-1, 1]) for (let r = 0; r < 3; r++) {
      const y = 0.42 + r * 0.52;
      addBox(g, 3.3, 0.05, 0.42, WHITE, 0, y, sz * 0.28, { tex: "wood" });
      for (let i = 0; i < 7; i++) {
        const ix = -1.45 + i * 0.48;
        const kind = (i + r * 3 + seedOff) % 4;
        const c = cols[(i + r + seedOff) % cols.length]!;
        if (kind === 0) addCyl(g, 0.11, 0.085, 0.3, c, ix, y + 0.18, sz * 0.28, { rough: 0.35 }); // vase
        else if (kind === 1) { // stacked bowls
          addCyl(g, 0.15, 0.09, 0.09, c, ix, y + 0.07, sz * 0.28, { rough: 0.3 });
          addCyl(g, 0.15, 0.09, 0.09, shade(c, 1.15), ix, y + 0.15, sz * 0.28, { rough: 0.3 });
        } else if (kind === 2) addBox(g, 0.3, 0.34, 0.28, c, ix, y + 0.2, sz * 0.28, { tex: "weave", accent: "#ffffff" });
        else { // candle jar
          addCyl(g, 0.09, 0.09, 0.2, c, ix, y + 0.13, sz * 0.28, { rough: 0.25 });
          part(g, sphGeo(0.032, 8, 6),
            new THREE.MeshStandardMaterial({ color: "#fff2c4", emissive: "#ffb84d", emissiveIntensity: 1.2 }),
            ix, y + 0.26, sz * 0.28);
        }
      }
    }
    sign(["生活小物"], BLUE, YELLOW, x, 2.25, z, 2.2, ry, 0.24);
    return g;
  }
  gondola(-11.5, 10.8, 0, 1); gondola(-7.5, 10.8, 0, 4); gondola(-3.5, 10.8, 0, 7);
  table(-7.5, 14.5, 0, 3.6, 1.4, OAK, 0.8);
  for (let i = 0; i < 6; i++) {
    addCyl(world, 0.16, 0.2, 0.42, ["#f7c948", "#f2b8c6", "#a8c8e8"][i % 3]!, -9.0 + i * 0.6, 1.05, 14.5, { rough: 0.3 });
    smallPlant(world, -9.0 + i * 0.6, 1.2, 14.5, 0.4);
  }
  plant(-14.2, 14.5, 1.05); plant(-0.2, 12.4, 1.05, "#f1ece1"); // kept off the guided route
  // --- Restaurant: queue counter in front, kitchen behind the pass ---
  // Layout: seating z~16.2, queue lane x=-6.5 (z 17.2..19.3), serving
  // counter z=20.0, kitchen strip z 20.6..21.9 along the south wall.
  {
    // seating tables
    for (const tx of [-11.2, -7.8, -4.4]) {
      table(tx, 16.2, 0, 1.7, 1.05, WHITE, 0.74, "marble");
      woodChair(tx - 0.45, 17.35, Math.PI, PINE, "#c96f4a");
      woodChair(tx + 0.45, 17.35, Math.PI, PINE, "#7d9b76");
      woodChair(tx, 15.05, 0, PINE, "#7d9bb3");
      addCyl(world, 0.24, 0.19, 0.05, "#ffffff", tx - 0.3, 0.8, 16.2, { rough: 0.3 });
      for (let b = 0; b < 5; b++)
        part(world, sphGeo(0.07, 10, 8), mat("#8a5a3b", 0.7), tx - 0.3 + Math.cos(b * 1.5) * 0.11, 0.87, 16.2 + Math.sin(b * 1.5) * 0.09);
      addCyl(world, 0.07, 0.055, 0.16, "#c2410c", tx + 0.35, 0.86, 16.05, { rough: 0.4 });
      pendant(tx, 16.2, "dome", 2.6);
    }
    // queue lane: floor markers + red rope stanchions guiding to the counter
    sign(["排隊點餐 QUEUE", "請依序排隊・櫃檯付款取餐"], "#b45309", "#ffffff", -6.5, 3.05, 18.35, 5.2, Math.PI, 0.26);
    for (let i = 0; i < 4; i++) {
      const qz = 19.25 - i * 0.95;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24),
        new THREE.MeshBasicMaterial({ map: textTexture([`${i + 1}`], "#b45309", "#ffffff", 256, 256, 900), transparent: true }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(-6.5, 0.065, qz);
      world.add(disc);
    }
    for (const sx of [-7.55, -5.45]) {
      for (let i = 0; i < 3; i++) {
        const pz = 19.55 - i * 1.45;
        addCyl(world, 0.16, 0.2, 0.06, "#8b98a5", sx, 0.03, pz, { rough: 0.35, metal: 0.8 });
        addCyl(world, 0.03, 0.03, 0.92, "#c7ccd4", sx, 0.49, pz, { rough: 0.3, metal: 0.85 });
        part(world, sphGeo(0.055, 12, 10), mat("#f7c948", 0.3, undefined, undefined, 1, 0.8), sx, 0.98, pz);
        if (i < 2) {
          const rope = tube(world, [[sx, 0.92, pz], [sx, 0.76, pz - 0.72], [sx, 0.92, pz - 1.45]], 0.035,
            mat("#b91c1c", 0.85, "fabric"));
          rope.castShadow = true;
        }
      }
    }
    // serving counter with tray slide rail, register and food display
    counter(-6.0, 20.0, Math.PI, 7.4, "#b45309", "餐廳櫃檯 RESTAURANT");
    for (let i = 0; i < 3; i++) {
      const rail = addCyl(world, 0.025, 0.025, 7.0, "#c7ccd4", -6.0, 1.02, 19.32 + i * 0.14, { rough: 0.3, metal: 0.85 });
      rail.rotation.z = Math.PI / 2; rail.scale.y = 1 / MAP_SCALE;
    }
    // cash register + menu board above the counter
    addBox(world, 0.62, 0.42, 0.5, "#374151", -3.6, 1.32, 20.05, { rough: 0.4 });
    addBox(world, 0.55, 0.42, 0.05, "#111827", -3.6, 1.78, 19.92, { rough: 0.25 });
    addBox(world, 0.45, 0.32, 0.03, "#fde68a", -3.6, 1.78, 19.88, { shadow: false, tex: "screen" });
    sign(["今日餐點 MENU", "瑞典肉丸 A$149・鮭魚餐 A$199・兒童餐 A$99・濃湯 A$59"], "#fff8e6", "#7c4a03", -6.0, 3.35, 20.75, 7.6, Math.PI, 0.24);
    sign(["取餐口 PICK-UP"], "#0a7a5c", "#ffffff", -8.3, 2.45, 20.35, 2.6, Math.PI, 0.3);
    sign(["點餐付款 ORDER & PAY"], "#b45309", "#ffffff", -4.4, 2.45, 20.35, 3.2, Math.PI, 0.3);
    // food display under glass on the counter
    addBox(world, 3.2, 0.42, 0.72, "#e8e4da", -6.9, 1.32, 20.05, { tex: "marble", rough: 0.3 });
    const foodGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.55), glassMat);
    foodGlass.position.set(-6.9, 1.56, 19.66); foodGlass.rotation.y = Math.PI; foodGlass.renderOrder = 4;
    foodGlass.scale.x = 1 / MAP_SCALE;
    world.add(foodGlass);
    for (let i = 0; i < 4; i++) {
      const fx = -8.15 + i * 0.82;
      addCyl(world, 0.28, 0.22, 0.06, "#ffffff", fx, 1.56, 20.05, { rough: 0.3 });
      const foodCols = ["#8a5a3b", "#f2a65a", "#f7c948", "#c96f4a"][i]!;
      for (let b = 0; b < 4; b++)
        part(world, sphGeo(0.08, 10, 8), mat(foodCols, 0.7), fx + Math.cos(b * 1.8) * 0.12, 1.65, 20.05 + Math.sin(b * 1.8) * 0.1);
    }
    // pass shelf with heat lamps between counter and kitchen
    addBox(world, 4.6, 0.07, 0.55, "#c7ccd4", -7.2, 1.62, 20.62, { rough: 0.3, metal: 0.8 });
    for (const px of [-9.3, -5.1]) addBox(world, 0.07, 1.62, 0.07, "#8b98a5", px, 0.81, 20.62, { rough: 0.35, metal: 0.8 });
    for (let i = 0; i < 3; i++) {
      const hx = -8.6 + i * 1.4;
      addCyl(world, 0.05, 0.17, 0.18, "#b91c1c", hx, 1.98, 20.62, { rough: 0.4, metal: 0.4 });
      const bulb = part(world, sphGeo(0.06, 10, 8),
        new THREE.MeshStandardMaterial({ color: "#ffe1b3", emissive: "#ff9a3c", emissiveIntensity: 1.8 }), hx, 1.88, 20.62);
      bulb.castShadow = false;
      addCyl(world, 0.24, 0.19, 0.05, "#ffffff", hx, 1.69, 20.62, { rough: 0.3 });
      for (let b = 0; b < 4; b++)
        part(world, sphGeo(0.065, 10, 8), mat("#8a5a3b", 0.7), hx + Math.cos(b * 1.6) * 0.1, 1.76, 20.62 + Math.sin(b * 1.6) * 0.08);
    }
    // --- Kitchen behind the counter (廚房 KITCHEN) ---
    sign(["廚房 KITCHEN", "廚師現做・非工作人員勿入"], "#7c2d12", "#ffffff", -11.6, 2.9, 20.4, 3.6, Math.PI, 0.28);
    // low partition wall with serving hatch on the west end of the kitchen
    addBox(world, 0.16, 2.5, 2.3, "#e8e4da", -10.05, 1.25, 20.75, { collide: true, tex: "tile", repeat: 2, rough: 0.45 });
    // stove range with pots + extractor hood along the south wall
    addBox(world, 2.6, 0.92, 0.85, "#5b6672", -8.3, 0.46, 21.45, { collide: true, rough: 0.4, metal: 0.6 });
    for (let i = 0; i < 4; i++) {
      const bx = -9.25 + i * 0.63;
      addCyl(world, 0.21, 0.21, 0.04, "#1f2937", bx, 0.95, 21.45, { rough: 0.4 });
      if (i % 2 === 0) {
        addCyl(world, 0.2, 0.17, 0.26, "#c7ccd4", bx, 1.1, 21.45, { rough: 0.25, metal: 0.85 });
        addCyl(world, 0.21, 0.21, 0.04, "#8b98a5", bx, 1.25, 21.45, { rough: 0.3, metal: 0.85 });
        part(world, sphGeo(0.045, 10, 8), mat("#1f2937", 0.5), bx, 1.31, 21.45);
      } else {
        addCyl(world, 0.22, 0.19, 0.07, "#2b3440", bx, 1.0, 21.45, { rough: 0.45 });
        for (let b = 0; b < 5; b++)
          part(world, sphGeo(0.055, 10, 8), mat("#8a5a3b", 0.7), bx + Math.cos(b * 1.4) * 0.11, 1.07, 21.45 + Math.sin(b * 1.4) * 0.1);
      }
    }
    addBox(world, 2.7, 0.5, 0.95, "#8b98a5", -8.3, 2.25, 21.45, { rough: 0.35, metal: 0.75 });
    addBox(world, 0.7, 0.9, 0.6, "#8b98a5", -8.3, 2.9, 21.5, { rough: 0.35, metal: 0.75 });
    // oven, fridge, sink + prep counter, ingredient shelves
    addBox(world, 1.1, 1.5, 0.85, "#374151", -5.9, 0.75, 21.45, { collide: true, rough: 0.4, metal: 0.5 });
    addBox(world, 0.85, 0.7, 0.05, "#111827", -5.9, 0.95, 21.0, { rough: 0.2 });
    addBox(world, 0.85, 0.55, 0.03, "#f59e0b", -5.9, 0.95, 20.97, { shadow: false, tex: "screen" });
    addBox(world, 1.05, 2.1, 0.85, "#c7ccd4", -4.35, 1.05, 21.45, { collide: true, rough: 0.3, metal: 0.7, tex: "speckle" });
    addBox(world, 0.05, 0.7, 0.06, "#5b6672", -3.95, 1.25, 21.0, { rough: 0.35, metal: 0.8 });
    addBox(world, 2.2, 0.9, 0.8, "#e8e4da", -12.3, 0.45, 21.45, { collide: true, tex: "tile", repeat: 2, rough: 0.45 });
    addBox(world, 0.9, 0.1, 0.55, "#8b98a5", -12.7, 0.92, 21.45, { rough: 0.3, metal: 0.8 });
    tube(world, [[-12.7, 0.95, 21.75], [-12.7, 1.3, 21.75], [-12.7, 1.36, 21.5]], 0.028,
      mat("#c7ccd4", 0.22, undefined, undefined, 1, 0.9));
    for (let r = 0; r < 2; r++) {
      addBox(world, 2.4, 0.06, 0.42, OAK, -12.3, 1.65 + r * 0.55, 21.62, { tex: "wood" });
      for (let i = 0; i < 6; i++) {
        const ix = -13.3 + i * 0.4;
        addCyl(world, 0.09, 0.09, 0.26, ["#c96f4a", "#7d9b76", "#f7c948", "#e3d5c3"][i % 4]!, ix, 1.82 + r * 0.55, 21.62, { rough: 0.4 });
      }
    }
    // tray return + drink machine beside the seating area
    addBox(world, 1.1, 1.15, 0.7, "#5b6672", -1.9, 0.58, 20.3, { collide: true, rough: 0.45, metal: 0.5 });
    sign(["餐盤回收"], "#ffffff", "#334155", -1.9, 1.45, 19.92, 1.5, Math.PI, 0.3);
    addBox(world, 0.95, 1.9, 0.8, "#b91c1c", -13.6, 0.95, 19.6, { collide: true, rough: 0.4, metal: 0.3 });
    addBox(world, 0.7, 0.8, 0.05, "#1f2937", -13.6, 1.35, 19.18, { rough: 0.2 });
    priceTag(-4.4, 14.9, "肉丸套餐 A$149");
  }
  priceTag(-7.5, 12.6, "香氛蠟燭 A$249");

  // --- Restrooms (廁所 WC) inside the mall, beside the restaurant ---
  {
    const g = groupAt(2.9, 20.9);
    // tiled walls, open entrance corridor on the north side
    addBox(g, 4.6, 3.1, 0.18, "#d7e5ec", 0, 1.55, 1.25, { collide: true, tex: "tile", repeat: 3, rough: 0.4 });
    addBox(g, 0.18, 3.1, 2.6, "#d7e5ec", -2.3, 1.55, 0, { collide: true, tex: "tile", repeat: 2, rough: 0.4 });
    addBox(g, 0.18, 3.1, 2.6, "#d7e5ec", 2.3, 1.55, 0, { collide: true, tex: "tile", repeat: 2, rough: 0.4 });
    addBox(g, 1.5, 3.1, 0.18, "#d7e5ec", -1.55, 1.55, -1.25, { collide: true, tex: "tile", repeat: 1.4, rough: 0.4 });
    addBox(g, 1.5, 3.1, 0.18, "#d7e5ec", 1.55, 1.55, -1.25, { collide: true, tex: "tile", repeat: 1.4, rough: 0.4 });
    sign(["廁所 WC", "男・女・無障礙"], BLUE, "#ffffff", 2.9, 2.72, 19.52, 3.4, Math.PI, 0.3);
    sign(["男 MEN"], "#2563eb", "#ffffff", 1.35, 2.05, 19.52, 1.35, Math.PI, 0.42);
    sign(["女 WOMEN"], "#db2777", "#ffffff", 4.45, 2.05, 19.52, 1.5, Math.PI, 0.42);
    // cubicles with toilets + sinks + mirrors + hand dryer
    for (let i = 0; i < 3; i++) {
      const cx = -1.5 + i * 1.5;
      addBox(g, 0.08, 2.2, 1.35, "#e9e2d2", cx - 0.72, 1.1, 0.55, { tex: "wood" });
      addBox(g, 1.32, 2.05, 0.07, i === 1 ? "#a8c8e8" : "#f4efe4", cx, 1.05, -0.12, { tex: "wood" });
      addCyl(g, 0.035, 0.035, 0.3, "#8b98a5", cx + 0.5, 1.05, -0.2, { rough: 0.3, metal: 0.8 }).rotation.x = Math.PI / 2;
      addBox(g, 0.62, 0.8, 0.26, "#ffffff", cx, 0.68, 1.02, { rough: 0.25 });
      cushion(g, 0.58, 0.55, 0.82, mat("#ffffff", 0.25), cx, 0.33, 0.62);
      addCyl(g, 0.26, 0.26, 0.06, "#f4f1ea", cx, 0.57, 0.66, { rough: 0.3 }).scale.z = 1.3;
      addCyl(g, 0.11, 0.11, 0.3, "#ffffff", cx + 0.52, 0.95, 1.05, { rough: 0.6 });
    }
    for (const sx of [-1.55, 1.55]) {
      addCyl(g, 0.3, 0.24, 0.18, "#ffffff", sx, 0.88, -1.0, { rough: 0.22 });
      addBox(g, 0.72, 0.95, 0.06, "#cfe4ef", sx, 1.85, -1.13, { rough: 0.1, metal: 0.5 });
      tube(g, [[sx, 0.92, -1.18], [sx, 1.28, -1.2], [sx, 1.34, -1.02]], 0.024,
        mat("#c7ccd4", 0.22, undefined, undefined, 1, 0.9));
    }
    addBox(g, 0.42, 0.62, 0.24, "#e8e4da", 0, 1.5, -1.1, { rough: 0.4, metal: 0.4 });
    sign(["洗手台"], "#ffffff", BLUE_D, 2.9, 2.5, 19.72, 1.3, Math.PI, 0.34);
    plant(0.2, 18.9, 0.8, "#f1ece1");
  }

  // --- Warehouse: high racks, flat-pack boxes, forklift ---
  function rack(x: number, z: number, ry: number) {
    const g = groupAt(x, z, ry);
    for (const sx of [-2.7, 2.7]) for (const sz of [-0.6, 0.6])
      addBox(g, 0.17, 4.6, 0.17, "#3d5a80", sx, 2.3, sz, { collide: sx < 0 && sz < 0, rough: 0.45, metal: 0.6 });
    for (const y of [0.45, 1.85, 3.25]) {
      addBox(g, 5.7, 0.15, 1.4, "#e07b39", 0, y, 0, { rough: 0.5, metal: 0.4 });
      for (let i = 0; i < 5; i++) {
        if ((i + Math.round(y * 2)) % 4 === 3) continue;
        addBox(g, 0.95, 0.88, 1.05, i % 2 ? "#d6b48c" : "#c8a06e", -2.2 + i * 1.1, y + 0.52, 0, { rough: 0.95, tex: "cardboard" });
        addBox(g, 0.68, 0.3, 0.04, "#ffffff", -2.2 + i * 1.1, y + 0.56, 0.54, { shadow: false });
        addBox(g, 0.5, 0.07, 0.045, BLUE, -2.2 + i * 1.1, y + 0.62, 0.545, { shadow: false });
      }
    }
    addBox(g, 5.7, 0.15, 1.4, "#e07b39", 0, 4.55, 0, { rough: 0.5, metal: 0.4 });
    return g;
  }
  rack(7.5, 10.0, 0); rack(7.5, 19.0, Math.PI);
  // side rack moved south of the guided route (was blocking the aisle)
  rack(13.8, 18.4, -Math.PI / 2);
  sign(["A-12 提貨區", "平板包裝 PICK-UP"], "#e07b39", "#ffffff", 7.5, 3.6, 12.4, 5.6, 0, 0.24);
  {
    // forklift
    const g = groupAt(11.8, 16.8, -0.7);
    addBox(g, 1.05, 0.75, 2.1, "#f2b705", 0, 0.62, -0.2, { collide: true, rough: 0.45, metal: 0.3 });
    addBox(g, 0.95, 0.5, 0.9, "#3f3a33", 0, 0.85, -0.75, { rough: 0.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addBox(g, 0.08, 1.5, 0.08, "#3f3a33", sx * 0.46, 1.55, -0.75 + sz * 0.42, { rough: 0.45, metal: 0.5 });
    addBox(g, 1.0, 0.08, 0.95, "#3f3a33", 0, 2.32, -0.75, { rough: 0.45, metal: 0.5 });
    for (const sx of [-1, 1]) {
      addBox(g, 0.1, 2.5, 0.12, "#5b6672", sx * 0.42, 1.25, 0.95, { rough: 0.4, metal: 0.7 });
      addBox(g, 0.16, 0.05, 1.25, "#8b98a5", sx * 0.3, 0.32, 1.65, { rough: 0.35, metal: 0.8 });
    }
    addBox(g, 0.95, 0.7, 0.08, "#5b6672", 0, 0.7, 0.95, { rough: 0.4, metal: 0.7 });
    addBox(g, 1.15, 0.12, 1.1, OAK, 0, 0.42, 1.7, { tex: "wood" });
    addBox(g, 1.0, 0.75, 0.95, "#d6b48c", 0, 0.86, 1.7, { tex: "cardboard" });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wheel = addCyl(g, sz > 0 ? 0.34 : 0.27, sz > 0 ? 0.34 : 0.27, 0.2, "#1f2937", sx * 0.52, sz > 0 ? 0.34 : 0.27, sz > 0 ? 0.55 : -0.95, { rough: 0.9 });
      wheel.rotation.z = Math.PI / 2;
    }
    const beaconLight = part(g, sphGeo(0.09, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#ffb84d", emissive: "#ff9500", emissiveIntensity: 1.4 }), 0, 2.46, -0.75);
    beaconLight.castShadow = false;
  }
  // pallet stacks of flat packs
  for (const [px, pz] of [[3.6, 18.6], [11.4, 11.8]] as const) {
    addBox(world, 1.7, 0.14, 1.3, OAK, px, 0.07, pz, { collide: true, tex: "wood" });
    for (let i = 0; i < 4; i++)
      addBox(world, 1.6, 0.22, 1.2, i % 2 ? "#d6b48c" : "#c8a06e", px, 0.26 + i * 0.24, pz, { tex: "cardboard" });
  }

  // --- Checkout lanes + service + assembly ---
  for (let i = 0; i < 3; i++) {
    const cx = 18.6 + i * 3.6;
    counter(cx, 11.6, 0, 2.9, "#0a7a5c", i === 1 ? "收銀 CHECKOUT" : undefined);
    addBox(world, 0.66, 0.52, 0.07, "#111827", cx - 0.72, 1.52, 11.45, { rough: 0.25 });
    addBox(world, 0.54, 0.4, 0.03, "#bbf7d0", cx - 0.72, 1.52, 11.5, { shadow: false, tex: "screen" });
    addBox(world, 0.09, 0.4, 0.09, "#1f2937", cx - 0.72, 1.18, 11.45, {});
    addBox(world, 1.55, 0.1, 0.85, "#2b3440", cx + 0.5, 1.16, 11.6, { rough: 0.4 });
    addBox(world, 0.5, 0.34, 0.4, "#374151", cx + 1.05, 1.32, 11.35, {});
    sign([`${i + 1}`], YELLOW, BLUE_D, cx, 3.1, 11.6, 0.95, 0, 0.85);
    addCyl(world, 0.02, 0.02, 1.6, "#475569", cx, 4.3, 11.6, { shadow: false });
  }
  counter(26.5, 17.6, Math.PI, 4.4, "#d14d8b", "客服 SERVICE");
  smallPlant(world, 24.9, 1.1, 17.6, 0.5);
  table(18.4, 18.6, 0, 2.7, 1.25, OAK, 0.84);
  addBox(world, 1.8, 0.13, 0.95, "#d6b48c", 18.4, 0.94, 18.6, { tex: "cardboard" });
  addBox(world, 0.9, 0.09, 0.6, PINE, 17.9, 1.05, 18.6, { tex: "wood" });
  addCyl(world, 0.05, 0.05, 0.3, "#c2410c", 19.3, 1.0, 18.35, {}).rotation.z = Math.PI / 2;
  sign(["組裝服務區", "ASSEMBLY"], "#be123c", "#ffffff", 18.4, 3.0, 20.6, 4.8, 0, 0.24);
  plant(28.7, 9.4, 1.0);
  // yellow shopping bags stack near checkout
  for (let i = 0; i < 4; i++)
    addBox(world, 0.55, 0.7, 0.36, YELLOW, 16.9, 0.35 + i * 0.1, 12.6, { tex: "stripe", accent: BLUE });

  // --- Staff break room (every branch mall has one, not only Taipei) ---
  sofa(20, -11.4, 0, "#f7a8c4", 3.2, false);
  table(20, -9.1, 0, 1.9, 0.95, WHITE, 0.72, "marble");
  woodChair(18.9, -7.9, Math.PI, PINE, "#f2b8c6"); woodChair(21.1, -7.9, Math.PI, PINE, "#a8c8e8");
  for (let i = 0; i < 6; i++) {
    addBox(world, 0.85, 2.2, 0.55, i % 2 ? BLUE : "#0369a1", 24.4 + i * 0.95, 1.1, -21.45,
      { collide: i === 0, tex: "speckle", rough: 0.45, metal: 0.35 });
    for (let v = 0; v < 3; v++)
      addBox(world, 0.5, 0.05, 0.04, "#0c2d4d", 24.4 + i * 0.95, 1.92 - v * 0.13, -21.15, { shadow: false });
    addBox(world, 0.07, 0.42, 0.06, YELLOW, 24.68 + i * 0.95, 1.2, -21.15, { shadow: false });
    sign([`${i + 1}`], "#ffffff", BLUE_D, 24.4 + i * 0.95, 2.02, -21.14, 0.34, 0, 0.8);
  }
  counter(17.6, -20.7, 0, 3.7, "#e8e4da", "茶水間");
  addBox(world, 0.92, 1.95, 0.85, "#c7ccd4", 20.7, 0.98, -20.8, { collide: true, rough: 0.32, metal: 0.65, tex: "speckle" });
  addBox(world, 0.88, 0.55, 0.62, "#2b3440", 16.8, 1.42, -20.7, { rough: 0.35 });
  addBox(world, 0.7, 0.4, 0.04, "#7dd3fc", 16.8, 1.42, -20.37, { shadow: false, rough: 0.15 });
  addCyl(world, 0.14, 0.17, 0.3, "#c2410c", 18.5, 1.26, -20.7, { rough: 0.4 });
  table(26.6, -13.6, 0, 2.3, 1.15, OAK, 0.76);
  woodChair(25.7, -12.35, Math.PI, PINE, "#a8b8a5"); woodChair(27.5, -12.35, Math.PI, PINE, "#a8b8a5");
  woodChair(25.7, -14.85, 0, PINE, "#e3d5c3"); woodChair(27.5, -14.85, 0, PINE, "#e3d5c3");
  plant(16.4, -12.8, 0.9, "#f1ece1");
  sign(["員工休息室", "STAFF LOUNGE・客人止步"], "#b91c1c", "#ffffff", 22.5, 3.3, -8.1, 6.6, 0, 0.24);
  pendant(20, -11.5, "globe", 2.6);


  // ================= Expanded displays (2x floor, more products) =================
  // Extra vignettes fill the doubled floor so every zone has more product
  // displays and 陳列, kept off the guided route lines.
  sofa(-19.5, 3.8, 0, "#17171c", 3.6);                 // L 型轉角沙發展示
  table(-19.5, 6.1, 0, 1.7, 0.9, WHITE, 0.44, "marble");
  poang(-26.2, -1.6, 0.3, "#7d9b76");                  // 北歐搖椅
  tvBench(-26.8, 6.6, Math.PI);
  bookcase(-17.9, 1.8, -Math.PI / 2, 3.4, 2.3, WHITE, 7);
  plant(-21.5, -2.2, 1.1); floorLamp(-17.8, 5.2, "#e9e2d2");
  priceTag(-17.6, 4.6, "轉角沙發 A$18,900");
  bed(-20.2, -12.6, 0, "#e9dcc3", 1.9);                // 單人床＋梳妝台
  dresser(-20.2, -16.2, 0, 1.9, 3, WHITE);
  tableLamp(world, -20.9, 1.42, -16.2, "#f3dfe6");
  wardrobe(-26.4, -16.8, Math.PI / 2, 2.6, "#e8e2d4");
  kallax(-22.6, -20.7, 0, 3, 2);
  plant(-16.9, -18.5, 0.95, "#f1ece1");
  priceTag(-18.4, -11.2, "梳妝台 A$6,990");
  table(-12.6, -12.6, 0, 2.4, 1.3, WHITE, 0.76, "marble"); // 第二組餐桌
  woodChair(-13.4, -11.4, Math.PI, PINE, "#7d9bb3"); woodChair(-11.8, -11.4, Math.PI, PINE, "#c96f4a");
  woodChair(-13.4, -13.8, 0, PINE, "#7d9b76"); woodChair(-11.8, -13.8, 0, PINE, "#f2c14e");
  bookcase(-3.2, -16.5, Math.PI / 2, 3.6, 2.2, WHITE, 9);
  stool(-4.2, -19.2); stool(-2.8, -19.2);
  gondola(-13.8, -15.8, Math.PI / 2, 3);
  kallax(6.2, -10.9, 0, 4, 2);                         // 兒童玩具收納
  sofa(2.6, -17.6, Math.PI / 2, "#f2b8c6", 2.3);
  table(12.6, -14.2, 0, 1.8, 0.95, "#f2c14e", 0.72);
  woodChair(12.6, -13.1, Math.PI, PINE, "#7fb3d9");
  plant(14.6, -19.6, 0.9);
  priceTag(6.2, -9.6, "玩具收納櫃 A$2,790");
  table(-11, 0.6, 0, 2.6, 1.1, OAK, 0.76);             // 電競桌椅組
  {
    const g = groupAt(-11, 1.85, Math.PI);
    cushion(g, 0.62, 0.18, 0.6, fabricMat("#1f2937"), 0, 0.52, 0);
    const back = cushion(g, 0.6, 0.95, 0.16, mat("#b91c1c", 0.9, "fabric", "#1f2937"), 0, 1.1, -0.32);
    back.rotation.x = 0.1;
    cushion(g, 0.36, 0.18, 0.12, fabricMat("#f7c948"), 0, 1.62, -0.38).rotation.x = 0.1;
    for (const sx of [-1, 1]) {
      addBox(g, 0.07, 0.32, 0.07, "#111827", sx * 0.36, 0.7, -0.02, {});
      addBox(g, 0.1, 0.05, 0.44, "#1f2937", sx * 0.36, 0.88, 0.04, { tex: "fabric" });
    }
    addCyl(g, 0.04, 0.04, 0.44, "#8b98a5", 0, 0.27, 0, { rough: 0.3, metal: 0.8 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = addBox(g, 0.38, 0.045, 0.07, "#111827", Math.cos(a) * 0.19, 0.07, Math.sin(a) * 0.19, {});
      spoke.rotation.y = -a;
    }
    colliders.push({ x1: -11 * MAP_SCALE - 0.45, x2: -11 * MAP_SCALE + 0.45, z1: 1.85 * MAP_SCALE - 0.45, z2: 1.85 * MAP_SCALE + 0.45 });
  }
  addBox(world, 1.3, 0.75, 0.06, "#111827", -11.4, 1.35, 0.25, { rough: 0.25 });
  addBox(world, 1.15, 0.6, 0.03, "#c4b5fd", -11.4, 1.35, 0.29, { shadow: false, tex: "screen" });
  bookcase(-4.2, 5.6, 0, 3.8, 2.4, OAK, 4);
  kallax(-12.8, -1.2, Math.PI / 2, 3, 3);
  priceTag(-9.6, 2.6, "電競椅 A$5,490");
  dresser(6.2, 1.8, 0, 2.2, 3, "#e9e2d2");             // 浴室擴充陳列
  bookcase(12.4, 2.6, -Math.PI / 2, 3.6, 2.1, WHITE, 6);
  floorLamp(8.2, -1.2, "#d7e5ec"); plant(3.4, 5.4, 1.0, "#f1ece1");
  gondola(7.8, 5.2, 0, 5);
  sofa(20.2, -1.8, 0, "#7d9bb3", 3.0);                 // 燈具區沙發陳列
  table(25.8, 3.6, 0, 2.2, 1.05, OAK, 0.72);
  tableLamp(world, 25.2, 0.76, 3.6); tableLamp(world, 26.4, 0.76, 3.6, "#f3dfe6");
  bookcase(17.6, -3.4, Math.PI / 2, 3.4, 2.3, WHITE, 8);
  gondola(-12.6, 12.9, Math.PI / 2, 6);                // 市集擴充貨架
  gondola(-1.6, 11.2, 0, 8);
  rack(5.2, 16.6, Math.PI / 2);                        // 倉庫擴充貨架
  rack(12.2, 12.4, 0);
  for (const [px, pz] of [[3.4, 12.6], [13.6, 20.2]] as const) {
    addBox(world, 1.7, 0.14, 1.3, OAK, px, 0.07, pz, { collide: true, tex: "wood" });
    for (let i = 0; i < 4; i++)
      addBox(world, 1.6, 0.22, 1.2, i % 2 ? "#d6b48c" : "#c8a06e", px, 0.26 + i * 0.24, pz, { tex: "cardboard" });
  }
  bookcase(-26.2, 11.2, 0, 3.6, 2.0, OAK, 11);         // 入口目錄牆擴充
  plant(-20.6, 11.4, 1.05); sofa(-24.5, 8.6, 0, "#e3d9c8", 2.6);

  // --- Expanded restaurant seating (more tables) ---
  for (const tx of [-13.1, -9.5, -6.1, -2.7]) {
    table(tx, 16.2, 0, 1.7, 1.05, WHITE, 0.74, "marble");
    woodChair(tx - 0.45, 17.35, Math.PI, PINE, "#f2c14e");
    woodChair(tx + 0.45, 17.35, Math.PI, PINE, "#7d9bb3");
    woodChair(tx, 15.05, 0, PINE, "#c96f4a");
    addCyl(world, 0.24, 0.19, 0.05, "#ffffff", tx + 0.25, 0.8, 16.2, { rough: 0.3 });
    addCyl(world, 0.07, 0.055, 0.16, "#0f766e", tx - 0.35, 0.86, 16.05, { rough: 0.4 });
  }
  sign(["擴大餐廳座位區", "RESTAURANT SEATING"], "#b45309", "#ffffff", -7.8, 3.4, 14.2, 6.4, Math.PI, 0.26);

  // --- Second restroom block (廁所擴大) ---
  {
    const g = groupAt(6.5, 20.9);
    addBox(g, 4.6, 3.1, 0.18, "#d7e5ec", 0, 1.55, 1.25, { collide: true, tex: "tile", repeat: 3, rough: 0.4 });
    addBox(g, 0.18, 3.1, 2.6, "#d7e5ec", -2.3, 1.55, 0, { collide: true, tex: "tile", repeat: 2, rough: 0.4 });
    addBox(g, 0.18, 3.1, 2.6, "#d7e5ec", 2.3, 1.55, 0, { collide: true, tex: "tile", repeat: 2, rough: 0.4 });
    addBox(g, 1.5, 3.1, 0.18, "#d7e5ec", -1.55, 1.55, -1.25, { collide: true, tex: "tile", repeat: 1.4, rough: 0.4 });
    addBox(g, 1.5, 3.1, 0.18, "#d7e5ec", 1.55, 1.55, -1.25, { collide: true, tex: "tile", repeat: 1.4, rough: 0.4 });
    sign(["廁所 WC 2", "親子・無障礙・更多隔間"], BLUE, "#ffffff", 6.5, 2.72, 19.52, 3.8, Math.PI, 0.3);
    for (let i = 0; i < 3; i++) {
      const cx = -1.5 + i * 1.5;
      addBox(g, 0.08, 2.2, 1.35, "#e9e2d2", cx - 0.72, 1.1, 0.55, { tex: "wood" });
      addBox(g, 1.32, 2.05, 0.07, i === 2 ? "#f2b8c6" : "#f4efe4", cx, 1.05, -0.12, { tex: "wood" });
      addBox(g, 0.62, 0.8, 0.26, "#ffffff", cx, 0.68, 1.02, { rough: 0.25 });
      cushion(g, 0.58, 0.55, 0.82, mat("#ffffff", 0.25), cx, 0.33, 0.62);
      addCyl(g, 0.26, 0.26, 0.06, "#f4f1ea", cx, 0.57, 0.66, { rough: 0.3 }).scale.z = 1.3;
    }
    for (const sx of [-1.55, 0, 1.55]) {
      addCyl(g, 0.3, 0.24, 0.18, "#ffffff", sx, 0.88, -1.0, { rough: 0.22 });
      addBox(g, 0.72, 0.95, 0.06, "#cfe4ef", sx, 1.85, -1.13, { rough: 0.1, metal: 0.5 });
    }
    addBox(g, 1.15, 0.85, 0.6, "#f2b8c6", 1.85, 0.75, -0.85, { tex: "fabric" }); // 尿布台
    sign(["親子廁所"], "#db2777", "#ffffff", 8.35, 1.9, 19.52, 1.6, Math.PI, 0.4);
  }

  // --- Expanded checkout: 3 more lanes + self-checkout kiosks ---
  for (let i = 0; i < 3; i++) {
    const cx = 20.4 + i * 3.6;
    counter(cx, 11.6, 0, 2.9, "#0a7a5c", i === 1 ? "收銀 CHECKOUT" : undefined);
    addBox(world, 0.66, 0.52, 0.07, "#111827", cx - 0.72, 1.52, 11.45, { rough: 0.25 });
    addBox(world, 0.54, 0.4, 0.03, "#bbf7d0", cx - 0.72, 1.52, 11.5, { shadow: false, tex: "screen" });
    addBox(world, 1.55, 0.1, 0.85, "#2b3440", cx + 0.5, 1.16, 11.6, { rough: 0.4 });
    sign([`${i + 4}`], YELLOW, BLUE_D, cx, 3.1, 11.6, 0.95, 0, 0.85);
    addCyl(world, 0.02, 0.02, 1.6, "#475569", cx, 4.3, 11.6, { shadow: false });
  }
  for (const kz of [16.8, 19.4]) {
    const g = groupAt(17.4, kz, Math.PI / 2);
    addBox(g, 0.85, 1.5, 0.6, "#f8f6f1", 0, 0.75, 0, { collide: true, tex: "speckle", rough: 0.45 });
    addBox(g, 0.72, 0.85, 0.06, "#111827", 0, 1.55, 0.28, { rough: 0.25 });
    addBox(g, 0.6, 0.7, 0.03, "#a7f3d0", 0, 1.55, 0.32, { shadow: false, tex: "screen" });
    addBox(g, 0.5, 0.08, 0.4, "#2b3440", 0, 1.02, 0.42, { rough: 0.4 });
  }
  sign(["自助結帳 SELF CHECKOUT"], "#0a7a5c", "#ffffff", 17.4, 2.9, 18.1, 4.6, Math.PI / 2, 0.28);
  sign(["擴大收銀區・六條結帳線", "CHECKOUT"], "#0a7a5c", "#ffffff", 22.5, 4.3, 9.8, 7.2, 0, 0.26);

  // --- Expanded staff break room ---
  sofa(24.2, -16.2, Math.PI / 2, "#64748b", 3.4, false);
  poang(21.2, -17.6, -0.4, "#475569");                 // 按摩休息椅
  table(18.2, -14.6, 0, 2.3, 1.15, WHITE, 0.74, "marble");
  woodChair(17.3, -13.4, Math.PI, PINE, "#a8c8e8"); woodChair(19.1, -13.4, Math.PI, PINE, "#f2b8c6");
  for (let i = 0; i < 6; i++) {
    addBox(world, 0.85, 2.2, 0.55, i % 2 ? "#0369a1" : BLUE, 16.6 + i * 0.95, 1.1, -21.45,
      { collide: i === 0, tex: "speckle", rough: 0.45, metal: 0.35 });
    addBox(world, 0.07, 0.42, 0.06, YELLOW, 16.88 + i * 0.95, 1.2, -21.15, { shadow: false });
    sign([`${i + 7}`], "#ffffff", BLUE_D, 16.6 + i * 0.95, 2.02, -21.14, 0.34, 0, 0.8);
  }
  kallax(28.6, -17.8, -Math.PI / 2, 3, 2);
  dresser(17.2, -18.6, 0, 1.9, 3, OAK);
  plant(28.4, -12.6, 1.0, "#f1ece1");
  sign(["員工休息室", "STAFF LOUNGE・按摩椅・茶水間・置物櫃"], "#334155", "#ffffff", 22.5, 4.2, -19.5, 7.4, 0, 0.26);


  // ================= Origin exhibition hall （創業起源展示館） =================
  {
    sign(["創業起源展示館", "OUR STORY SINCE 1998"], "#b45309", "#ffffff", -15, 4.6, -27.5, 9.5, 0, 0.3);
    // timeline wall along the north wall
    const years: [string, string][] = [
      ["1998", "小木工坊創立\n第一張椅子誕生"],
      ["2004", "第一間賣場開幕\n平板包裝概念推出"],
      ["2012", "餐廳與兒童房登場\n全家一起逛賣場"],
      ["2019", "工廠五部門成立\n設計到測試一條龍"],
      ["2026", "分店拓展全世界\nBetter Homes"],
    ];
    years.forEach(([yr, text], i) => {
      const x = -26.5 + i * 5.6;
      const g = groupAt(x, -37.2);
      addBox(g, 4.4, 3.4, 0.22, i % 2 ? "#fff8e6" : "#fdeeda", 0, 1.9, 0, { collide: true, tex: "speckle", repeat: 2 });
      addBox(g, 4.4, 0.5, 0.26, "#b45309", 0, 3.85, 0, { shadow: false });
      sign([yr], "transparent", "#b45309", x, 3.85, -36.95, 2.2, 0, 0.42);
      sign(text.split("\n"), "transparent", "#5b3a1e", x, 2.45, -36.95, 3.9, 0, 0.5);
      // framed "photo" art
      addBox(g, 2.6, 1.5, 0.08, "#3f3a33", 0, 1.05, 0.14, { shadow: false });
      addBox(g, 2.4, 1.32, 0.05, ["#a8c8e8", "#f2c14e", "#a8b8a5", "#f2b8c6", "#7d9bb3"][i]!, 0, 1.05, 0.18, { shadow: false, tex: "floral", accent: "#ffffff" });
    });
    // old workshop replica: workbench, tools, first chair, vintage sign
    {
      const g = groupAt(-8.5, -33.5, -0.25);
      addBox(g, 4.6, 0.18, 1.7, "#8a6d3b", 0, 0.95, 0, { collide: true, tex: "wood", repeat: 2 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        addBox(g, 0.14, 0.9, 0.14, "#6b4423", sx * 2.1, 0.45, sz * 0.7, { tex: "wood" });
      addBox(g, 1.6, 0.1, 0.5, PINE, -1.2, 1.1, 0.1, { tex: "wood" });
      addBox(g, 0.7, 0.08, 0.28, "#c7ccd4", 0.6, 1.09, -0.3, { rough: 0.35, metal: 0.8 }); // saw
      addCyl(g, 0.05, 0.05, 0.55, "#b45309", 1.5, 1.12, 0.35, {}).rotation.z = Math.PI / 2; // hammer handle
      addBox(g, 0.22, 0.14, 0.14, "#5b6672", 1.82, 1.12, 0.35, { rough: 0.4, metal: 0.7 });
      for (let i = 0; i < 4; i++) addCyl(g, 0.09, 0.11, 0.3, ["#c96f4a", "#7d9b76", "#f7c948", "#7d9bb3"][i]!, -2 + i * 0.42, 1.2, -0.5, { rough: 0.4 });
      sign(["1998 老工坊重現", "THE FIRST WORKSHOP"], "#5b3a1e", "#fde68a", -8.5, 3.1, -34.6, 5.4, 0.25, 0.3);
    }
    woodChair(-5.2, -31.2, 0.7, OAK_D, "#b45309");     // 第一張椅子
    sign(["第一張椅子 1998"], "#ffffff", "#b45309", -5.2, 1.75, -31.2, 2.4, 0.7, 0.34);
    sofa(-15, -30.5, 0, "#a97c50", 3.2);               // 參觀休息沙發
    table(-15, -28.2, 0, 1.9, 0.95, OAK, 0.46);
    bookcase(-27.8, -28.5, Math.PI / 2, 4.2, 2.4, OAK, 12);
    kallax(-3.4, -27.8, 0, 4, 2);
    plant(-26.5, -25.2, 1.15); plant(-3.8, -35.8, 1.05, "#f1ece1");
    // product-making process line: 5 stations west side
    sign(["商品製作過程", "原木選材 → 裁切 → 打磨 → 組裝 → 品檢包裝"], "#0f766e", "#ffffff", -23.5, 4.1, -30.2, 8.6, Math.PI / 2, 0.3);
    const steps = ["1 原木選材", "2 精準裁切", "3 細緻打磨", "4 組裝鎖固", "5 品檢包裝"];
    steps.forEach((label, i) => {
      const z = -25.6 - i * 2.55;
      const g = groupAt(-27.6, z, Math.PI / 2);
      addBox(g, 2.3, 0.95, 1.05, i % 2 ? "#e9e2d2" : "#dbe7f5", 0, 0.48, 0, { collide: true, tex: "wood", repeat: 1.6 });
      addBox(g, 2.45, 0.08, 1.2, OAK, 0, 1.0, 0, { tex: "wood" });
      sign([label], "#0f766e", "#ffffff", -26.9, 1.85, z, 2.3, Math.PI / 2, 0.36);
      if (i === 0) for (let l = 0; l < 3; l++) addCyl(g, 0.17, 0.19, 1.7, "#a97c50", -0.6 + l * 0.55, 1.25, 0, { tex: "wood" }).rotation.z = Math.PI / 2;
      if (i === 1) { addBox(g, 1.5, 0.09, 0.6, PINE, 0, 1.1, 0, { tex: "wood" }); addCyl(g, 0.34, 0.34, 0.05, "#c7ccd4", 0.2, 1.32, 0, { rough: 0.3, metal: 0.85 }).rotation.x = Math.PI / 2; }
      if (i === 2) { addBox(g, 1.4, 0.14, 0.55, PINE, 0, 1.12, 0, { tex: "wood" }); addBox(g, 0.42, 0.2, 0.3, "#b45309", 0.3, 1.3, 0, {}); }
      if (i === 3) { addBox(g, 1.1, 0.5, 0.7, "#d6b48c", -0.3, 1.3, 0, { tex: "cardboard" }); addCyl(g, 0.045, 0.045, 0.5, "#c2410c", 0.65, 1.15, 0.2, {}).rotation.z = Math.PI / 2; }
      if (i === 4) { addBox(g, 1.5, 0.16, 0.95, "#c8a06e", 0, 1.13, 0, { tex: "cardboard" }); addBox(g, 0.8, 0.34, 0.04, "#ffffff", 0, 1.35, 0.5, { shadow: false }); sign(["✓ 32道檢驗"], "transparent", "#0a7a5c", -26.9, 1.35, z, 1.7, Math.PI / 2, 0.4); }
    });
  }

  // ================= Factory （工廠五部門） =================
  const factoryBoxes: THREE.Mesh[] = [];
  {
    sign(["製造展示工坊 DEMO", "五部門示範產線・真工廠請點選前往全新廠區"], "#1e3a5f", "#f5c542", 15, 4.9, -26.2, 11.5, 0, 0.3);
    // safety walkway lines
    for (const lz of [-26.6, -33.8]) addBox(world, 27, 0.02, 0.14, "#f7c948", 15, 0.045, lz, { shadow: false });
    const depts: { x: number; name: string; en: string; color: string }[] = [
      { x: 4.5, name: "設計部", en: "DESIGN", color: "#7c3aed" },
      { x: 10.5, name: "開發部", en: "DEVELOPMENT", color: "#2563eb" },
      { x: 16.5, name: "生產部", en: "PRODUCTION", color: "#b45309" },
      { x: 22.5, name: "製造部", en: "MANUFACTURING", color: "#0f766e" },
      { x: 27.8, name: "測試部", en: "TESTING", color: "#be123c" },
    ];
    depts.forEach((d, di) => {
      const g = groupAt(d.x, -30.6);
      // workbench + back machine wall + monitor
      addBox(g, 4.4, 0.95, 1.15, "#e8e4da", 0, 0.48, 0.6, { collide: true, tex: "speckle", repeat: 2, rough: 0.55 });
      addBox(g, 4.6, 0.09, 1.35, OAK, 0, 1.0, 0.6, { tex: "wood" });
      addBox(g, 4.4, 2.5, 0.5, d.color, 0, 1.25, -1.5, { collide: true, tex: "panel", repeat: 2, rough: 0.55 });
      addBox(g, 1.5, 0.95, 0.07, "#111827", -1.15, 1.75, 0.15, { rough: 0.25 });
      addBox(g, 1.34, 0.8, 0.04, ["#c4b5fd", "#93c5fd", "#fcd34d", "#6ee7b7", "#fda4af"][di]!, -1.15, 1.75, 0.2, { shadow: false, tex: "screen" });
      addBox(g, 0.1, 0.55, 0.1, "#1f2937", -1.15, 1.12, 0.15, {});
      sign([d.name, d.en], d.color, "#ffffff", d.x, 3.35, -31.6, 3.9, 0, 0.34);
      if (di === 0) { // design: drafting table + model house/chair
        const dt2 = addBox(g, 1.7, 0.08, 1.15, "#ffffff", 1.1, 1.18, 0.6, { tex: "speckle" });
        dt2.rotation.x = -0.32;
        addBox(g, 0.62, 0.5, 0.62, PINE, 1.75, 1.3, -0.35, { tex: "wood" });
        addBox(g, 0.75, 0.12, 0.75, "#b45309", 1.75, 1.62, -0.35, { tex: "wood" });
        for (let i = 0; i < 4; i++) addCyl(g, 0.035, 0.035, 0.5, ["#b91c1c", "#1d4ed8", "#047857", "#b45309"][i]!, 0.35 + i * 0.14, 1.08, 1.0, {}).rotation.z = Math.PI / 2;
      } else if (di === 1) { // development: prototype chair + parts
        woodChair(d.x + 1.35, -29.6, -0.5, PINE, "#93c5fd");
        for (let i = 0; i < 5; i++) addBox(g, 0.34, 0.2, 0.3, ["#c7ccd4", "#8b98a5", "#d6b48c"][i % 3]!, 0.45 + i * 0.44, 1.16, 0.85, { rough: 0.45, metal: 0.5 });
      } else if (di === 2) { // production: CNC cutter + boards
        addBox(g, 2.1, 1.15, 1.3, "#5b6672", 1.05, 1.62, -0.55, { rough: 0.4, metal: 0.6 });
        addBox(g, 1.7, 0.65, 0.06, "#7dd3fc", 1.05, 1.75, 0.12, { shadow: false, tex: "screen" });
        for (let i = 0; i < 3; i++) addBox(g, 1.6, 0.09, 0.7, PINE, -1.5, 1.1 + i * 0.12, 0.75, { tex: "wood" });
      } else if (di === 3) { // manufacturing: flat packs + tools
        for (let i = 0; i < 3; i++) addBox(g, 1.7, 0.2, 1.05, i % 2 ? "#d6b48c" : "#c8a06e", 1.15, 1.16 + i * 0.23, 0.6, { tex: "cardboard" });
        addCyl(g, 0.05, 0.05, 0.55, "#c2410c", -0.2, 1.1, 0.95, {}).rotation.z = Math.PI / 2;
        addBox(g, 0.5, 0.3, 0.34, "#0f766e", -1.75, 1.22, 0.8, {});
      } else { // testing: press rig + gauge
        addBox(g, 1.5, 2.0, 0.9, "#374151", 1.25, 1.0, -0.4, { rough: 0.45, metal: 0.55 });
        addBox(g, 1.1, 0.35, 0.7, "#f7c948", 1.25, 1.72, -0.4, { rough: 0.5 });
        addCyl(g, 0.3, 0.3, 0.08, "#ffffff", 1.25, 2.25, 0.08, { rough: 0.3 }).rotation.x = Math.PI / 2;
        woodChair(d.x + 1.25, -29.35, Math.PI, PINE, "#fda4af");
        sign(["承重測試中"], "#be123c", "#ffffff", d.x + 1.25, 2.75, -30.2, 2.0, 0, 0.38);
      }
      plant(d.x - 2.6, -27.4, 0.8, "#f1ece1");
    });
    // conveyor belt along the north side with moving flat-pack boxes
    const belt = groupAt(15, -35.6);
    addBox(belt, 26, 0.16, 1.15, "#2b3440", 0, 0.82, 0, { collide: true, rough: 0.5, metal: 0.4 });
    for (let i = 0; i < 9; i++) addBox(belt, 0.14, 0.82, 1.0, "#5b6672", -12 + i * 3, 0.41, 0, { rough: 0.45, metal: 0.6 });
    for (let i = 0; i < 14; i++) addCyl(belt, 0.09, 0.09, 1.05, "#8b98a5", -12.4 + i * 1.9, 0.94, 0, { rough: 0.35, metal: 0.8 }).rotation.x = Math.PI / 2;
    sign(["輸送帶 CONVEYOR", "平板包裝 → 倉庫"], "#334155", "#ffffff", 15, 2.6, -36.6, 6.4, 0, 0.3);
    for (let i = 0; i < 7; i++) {
      const bx = new THREE.Mesh(boxGeo(1.55, 0.42, 0.95), mat(i % 2 ? "#d6b48c" : "#c8a06e", 0.95, "cardboard"));
      bx.position.set(3.5 + i * 3.6, 1.16, -35.6);
      bx.castShadow = true;
      world.add(bx);
      factoryBoxes.push(bx);
    }
    // raw material racks west end of factory
    rack(2.2, -35.8, Math.PI / 2);
  }

  // ================= New areas: outdoor / sample rooms / clearance / designer =================
  {
    // ---- 戶外兒童遊戲區 (west, fenced, colourful safety mats) ----
    const kids = groupAt(-35.5, 30.2);
    const matCols = ["#f2b8c6", "#a8c8e8", "#f7c948", "#a8b8a5", "#f6a97c"];
    for (let ix = 0; ix < 5; ix++) for (let iz = 0; iz < 3; iz++)
      addBox(kids, 2.55, 0.07, 2.55, matCols[(ix + iz) % matCols.length]!, -5.2 + ix * 2.6, 0.035, -2.6 + iz * 2.6, { shadow: false, rough: 0.95 });
    // fence with a south entrance gap
    for (let i = 0; i <= 10; i++) {
      const fx = -6.5 + i * 1.3;
      addCyl(kids, 0.045, 0.045, 1.05, "#0f766e", fx, 0.52, -4.1, { rough: 0.4, metal: 0.6 });
      if (Math.abs(fx) > 1.2) addCyl(kids, 0.045, 0.045, 1.05, "#0f766e", fx, 0.52, 4.1, { rough: 0.4, metal: 0.6 });
    }
    for (let i = 0; i <= 6; i++) {
      const fz = -4.1 + i * 1.37;
      addCyl(kids, 0.045, 0.045, 1.05, "#0f766e", -6.5, 0.52, fz, { rough: 0.4, metal: 0.6 });
      addCyl(kids, 0.045, 0.045, 1.05, "#0f766e", 6.5, 0.52, fz, { rough: 0.4, metal: 0.6 });
    }
    for (const ry of [0.55, 1.0]) {
      addBox(kids, 13, 0.07, 0.07, "#14b8a6", 0, ry, -4.1, { shadow: false });
      addBox(kids, 5.2, 0.07, 0.07, "#14b8a6", -3.9, ry, 4.1, { shadow: false });
      addBox(kids, 5.2, 0.07, 0.07, "#14b8a6", 3.9, ry, 4.1, { shadow: false });
      addBox(kids, 0.07, 0.07, 8.2, "#14b8a6", -6.5, ry, 0, { shadow: false });
      addBox(kids, 0.07, 0.07, 8.2, "#14b8a6", 6.5, ry, 0, { shadow: false });
    }
    colliders.push({ x1: -35.5 * MAP_SCALE - 6.5, x2: -35.5 * MAP_SCALE + 6.5, z1: 30.2 * MAP_SCALE - 4.25, z2: 30.2 * MAP_SCALE - 3.95 });
    colliders.push({ x1: -35.5 * MAP_SCALE - 6.65, x2: -35.5 * MAP_SCALE - 6.35, z1: 30.2 * MAP_SCALE - 4.1, z2: 30.2 * MAP_SCALE + 4.1 });
    colliders.push({ x1: -35.5 * MAP_SCALE + 6.35, x2: -35.5 * MAP_SCALE + 6.65, z1: 30.2 * MAP_SCALE - 4.1, z2: 30.2 * MAP_SCALE + 4.1 });
    // slide tower
    addBox(kids, 1.7, 0.18, 1.7, "#f59e0b", -4.3, 1.75, -2.2, { collide: true, rough: 0.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addCyl(kids, 0.07, 0.07, 1.75, "#b45309", -4.3 + sx * 0.72, 0.87, -2.2 + sz * 0.72, { rough: 0.5, metal: 0.4 });
    addCyl(kids, 0.1, 1.45, 0.8, "#dc2626", -4.3, 2.85, -2.2, { seg: 10, rough: 0.7, tex: "fabric" });
    const slide = addBox(kids, 0.85, 0.12, 3.6, "#2563eb", -4.3, 0.95, 0.55, { rough: 0.35 });
    slide.rotation.x = 0.48;
    for (const sx of [-1, 1]) {
      const rail = addBox(kids, 0.09, 0.3, 3.6, "#f7c948", -4.3 + sx * 0.46, 1.08, 0.55, { shadow: false });
      rail.rotation.x = 0.48;
    }
    for (let i = 0; i < 4; i++) addBox(kids, 0.9, 0.09, 0.3, "#f8fafc", -4.3, 0.4 + i * 0.42, -3.55 + i * 0.28, { shadow: false });
    // swings (animated)
    for (const sx of [-1, 1]) {
      const leg = addCyl(kids, 0.06, 0.06, 2.7, "#0f766e", 3.4 + sx * 2.1, 1.3, -2.6, { rough: 0.4, metal: 0.6 });
      leg.rotation.z = sx * 0.28;
    }
    const swingBar = addCyl(kids, 0.06, 0.06, 4.6, "#0f766e", 3.4, 2.55, -2.6, { rough: 0.4, metal: 0.6 });
    swingBar.rotation.z = Math.PI / 2;
    for (const sx of [-1.15, 1.15]) {
      const pivot = new THREE.Group();
      pivot.position.set(3.4 + sx, 2.5, -2.6);
      kids.add(pivot);
      for (const cx of [-0.28, 0.28]) addCyl(pivot, 0.02, 0.02, 1.65, "#475569", cx, -0.82, 0, { shadow: false, rough: 0.4, metal: 0.7 });
      addBox(pivot, 0.78, 0.09, 0.42, sx < 0 ? "#dc2626" : "#2563eb", 0, -1.7, 0, { rough: 0.6 });
      swingPivots.push(pivot);
    }
    // seesaw (animated) + spring riders
    addCyl(kids, 0.16, 0.24, 0.62, "#b45309", 0.2, 0.31, 1.6, { collide: true, rough: 0.5 });
    const seesaw = new THREE.Group();
    seesaw.position.set(0.2, 0.68, 1.6);
    kids.add(seesaw);
    addBox(seesaw, 3.6, 0.12, 0.42, "#f59e0b", 0, 0, 0, { rough: 0.6 });
    for (const sx of [-1, 1]) {
      addBox(seesaw, 0.55, 0.1, 0.5, sx < 0 ? "#dc2626" : "#0f766e", sx * 1.45, 0.12, 0, { rough: 0.6 });
      addCyl(seesaw, 0.03, 0.03, 0.55, "#475569", sx * 1.05, 0.32, 0, { shadow: false }).rotation.z = Math.PI / 2;
    }
    seesawPivots.push(seesaw);
    for (const [rx, col] of [[-2.2, "#db2777"], [4.6, "#7c3aed"]] as const) {
      addCyl(kids, 0.09, 0.13, 0.55, "#475569", rx, 0.28, 2.7, { rough: 0.4, metal: 0.7 });
      cushion(kids, 0.95, 0.42, 0.45, mat(col, 0.8, "fabric"), rx, 0.82, 2.7);
      part(kids, sphGeo(0.27, 14, 10), mat(col, 0.8, "fabric"), rx + 0.55, 1.12, 2.7);
      addCyl(kids, 0.03, 0.03, 0.5, "#f7c948", rx + 0.32, 1.05, 2.7, { shadow: false }).rotation.z = Math.PI / 2;
    }
    // parent benches + shade umbrella
    for (const bx of [-3.4, 3.4]) {
      addBox(kids, 2.6, 0.12, 0.62, "#cfa878", bx, 0.5, 3.55, { collide: true, tex: "wood" });
      addBox(kids, 2.6, 0.55, 0.1, "#cfa878", bx, 0.9, 3.88, { tex: "wood" });
      for (const sx of [-1, 1]) addBox(kids, 0.12, 0.5, 0.55, "#475569", bx + sx * 1.1, 0.25, 3.55, { rough: 0.4, metal: 0.7 });
    }
    addCyl(kids, 0.05, 0.05, 2.7, "#475569", 0, 1.35, 3.5, { rough: 0.4, metal: 0.7 });
    addCyl(kids, 0.15, 2.1, 0.6, "#14b8a6", 0, 2.9, 3.5, { seg: 10, rough: 0.85, tex: "fabric" });
    sign(["戶外兒童遊戲區", "溜滑梯・鞦韆・翹翹板・家長休息椅"], "#0f766e", "#ffffff", -35.5, 3.1, 27.7, 7.2, 0, 0.3);

    // ---- 短暫停留取貨區 (east, 15-min yellow bays + lockers) ----
    for (let i = 0; i < 3; i++) {
      const bx = 34 + i * 1.2;
      addBox(world, 3.3, 0.03, 6.4, "#f7c948", bx, 0.015, 29.8, { shadow: false, rough: 0.9 });
      addBox(world, 2.9, 0.035, 5.9, "#4b5563", bx, 0.02, 29.8, { shadow: false, rough: 0.95 });
    }
    sign(["短暫停留取貨區", "限停 15 分鐘・掃碼取貨・協助上車"], "#d97706", "#ffffff", 35, 3.6, 26.2, 7.6, 0, 0.3);
    const pickupG = groupAt(35, 26.9);
    addBox(pickupG, 7.6, 0.18, 2.2, "#d97706", 0, 3.05, 0, { rough: 0.5 });
    for (const sx of [-3.5, 3.5]) addCyl(pickupG, 0.07, 0.07, 3.0, "#475569", sx, 1.5, 0.85, { collide: true, rough: 0.4, metal: 0.7 });
    counter(35, 26.9, 0, 4.6, "#d97706", "取貨櫃台 PICK-UP");
    const locker = groupAt(37.9, 26.9);
    addBox(locker, 2.4, 2.15, 0.62, "#f59e0b", 0, 1.08, 0, { collide: true, rough: 0.45, tex: "speckle" });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      addBox(locker, 0.66, 0.58, 0.05, r === 1 && c === 1 ? "#111827" : "#fff7ed", -0.75 + c * 0.75, 0.5 + r * 0.68, 0.34, { shadow: false, tex: r === 1 && c === 1 ? "screen" : undefined });
    }
    sign(["智慧取貨櫃"], "#92400e", "#ffffff", 37.9, 2.5, 26.9, 2.4, 0, 0.34);
    // flat-pack trolley waiting beside the counter
    const trolley = groupAt(33.1, 27.6, 0.4);
    addBox(trolley, 1.5, 0.1, 0.85, "#5b6672", 0, 0.32, 0, { rough: 0.4, metal: 0.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addCyl(trolley, 0.13, 0.13, 0.09, "#111827", sx * 0.6, 0.13, sz * 0.32, { rough: 0.9 }).rotation.x = Math.PI / 2;
    addBox(trolley, 1.45, 0.3, 0.8, "#d6b48c", 0, 0.55, 0, { tex: "cardboard" });
    addBox(trolley, 1.35, 0.26, 0.72, "#c8a06e", 0, 0.84, 0, { tex: "cardboard" });
    car(34, 29.8, Math.PI, "#0e7490"); car(36.4, 29.8, Math.PI, "#f8fafc");

    // ---- 餐廳開車點餐外帶得來速 (south-west lane) ----
    addBox(world, 15, 0.03, 3.4, "#374151", -35.5, 0.012, 25.4, { shadow: false, rough: 0.95 });
    for (let i = 0; i < 6; i++)
      addBox(world, 1.1, 0.04, 0.16, "#f7c948", -40.5 + i * 2.1, 0.03, 25.4, { shadow: false });
    sign(["開車點餐・外帶得來速", "DRIVE-THRU・不用下車・前方取餐窗"], "#b45309", "#ffffff", -35.5, 4.4, 23.6, 9.2, 0, 0.3);
    // menu board + order kiosk
    const menuG = groupAt(-36, 23.9);
    addBox(menuG, 2.5, 2.3, 0.22, "#7c2d12", 0, 1.65, 0, { collide: true, rough: 0.5 });
    sign(["得來速菜單", "肉丸 A$149・鮭魚 A$199", "兒童餐 A$99・濃湯 A$59"], "#fff8e6", "#7c4a03", -36, 1.85, 24.05, 2.35, 0, 0.62);
    const kiosk = groupAt(-34.6, 24.6);
    addBox(kiosk, 0.62, 1.45, 0.5, "#374151", 0, 0.72, 0, { collide: true, rough: 0.4, metal: 0.4 });
    addBox(kiosk, 0.5, 0.62, 0.05, "#111827", 0, 1.25, 0.27, { rough: 0.25 });
    addBox(kiosk, 0.42, 0.5, 0.03, "#fde68a", 0, 1.25, 0.3, { shadow: false, tex: "screen" });
    sign(["點餐機 ORDER"], "#b45309", "#ffffff", -34.6, 2.05, 24.6, 1.9, 0, 0.36);
    // pick-up window booth
    const booth = groupAt(-31, 24.1);
    addBox(booth, 3.4, 2.9, 1.7, "#fff7ed", 0, 1.45, 0, { collide: true, tex: "speckle", rough: 0.6 });
    addBox(booth, 3.9, 0.2, 2.2, "#b45309", 0, 3.05, 0, { rough: 0.5 });
    addBox(booth, 1.9, 1.05, 0.08, "#22364a", 0, 1.65, 0.88, { rough: 0.15, metal: 0.5 });
    addBox(booth, 2.2, 0.12, 0.55, "#c7ccd4", 0, 1.05, 1.05, { rough: 0.3, metal: 0.8 });
    sign(["取餐窗 PICK-UP", "外帶餐袋由此遞出"], "#0a7a5c", "#ffffff", -31, 3.55, 24.1, 3.6, 0, 0.34);
    for (let i = 0; i < 3; i++) {
      const dc = car(-40.5 + i * 2.05, 25.6, Math.PI / 2, ["#b91c1c", "#1d4ed8", "#f59e0b"][i]!);
      driveCars.push(dc);
    }

    // ---- 餐廳座位密集增加：第二排桌椅＋補第四張椅 ----
    for (let i = 0; i < 8; i++) {
      const tx = -13.1 + i * 1.35;
      table(tx, 14.55, 0, 1.7, 1.05, WHITE, 0.74, "marble");
      woodChair(tx - 0.16, 14.9, Math.PI, PINE, ["#c96f4a", "#7d9b76", "#7d9bb3", "#f2c14e"][i % 4]);
      woodChair(tx + 0.16, 14.9, Math.PI, PINE, ["#7d9bb3", "#f2c14e", "#c96f4a", "#7d9b76"][i % 4]);
      woodChair(tx - 0.16, 14.2, 0, PINE, "#7d9b76");
      woodChair(tx + 0.16, 14.2, 0, PINE, "#c96f4a");
      addCyl(world, 0.22, 0.17, 0.05, "#ffffff", tx, 0.8, 14.55, { rough: 0.3 });
    }
    for (const tx of [-13.1, -11.2, -9.5, -7.8, -6.1, -4.4, -2.7])
      woodChair(tx + 0.34, 16.2, -Math.PI / 2, PINE, "#f2b8c6");
    sign(["⑤ 餐廳樣品空間＋用餐區", "桌椅密集・排隊櫃檯・開車點餐外帶"], "#b45309", "#ffffff", -7.8, 3.55, 13.55, 7.4, Math.PI, 0.28);

    // ---- 樣品空間動線：編號招牌＋選物區 ----
    routeSign = sign(["樣品空間動線起點", "①客廳 → ②房間 → ③廚房 → ④廁所 → ⑤餐廳 → 各選物區"], BLUE, "#ffffff", -22.5, 3.6, 19.6, 8.6, 0, 0.3);
    const sampleSigns: [string, string, number, number, string][] = [
      ["① 客廳樣品空間", "沙發・電視櫃・茶几完整擺設", -20.5, 5.4, "#4d6b57"],
      ["② 房間樣品空間", "床組・衣櫃・梳妝台完整擺設", -20.5, -8.4, "#5b6b8c"],
      ["③ 廚房樣品空間", "廚櫃・中島・餐桌完整擺設", -9.5, -10.4, "#8c5b3f"],
      ["④ 廁所樣品空間", "浴缸・洗手台・淋浴完整擺設", 7.5, 2.2, "#3f7d8c"],
      ["沙發・客廳選物區", "看完樣品空間在此挑選", -17.9, 4.4, BLUE],
      ["寢具・房間選物區", "床包・枕頭・衣櫃配件", -18.2, -19.6, BLUE],
      ["廚具・餐椅選物區", "鍋具・餐具・餐椅挑選", -13.8, -13.6, BLUE],
      ["衛浴・燈具選物區", "毛巾・鏡櫃・燈具挑選", 7.8, 7.4, BLUE],
    ];
    for (const [title, sub, sx, sz, col] of sampleSigns)
      sign([title, sub], col, "#ffffff", sx, 3.35, sz, 6.4, 0, 0.3);
    gondola(-14.7, 7.6, Math.PI / 2, 3);   // 客廳小物選物貨架
    gondola(11.8, -10.4, 0, 6);             // 衛浴用品選物貨架
    priceTag(-20.5, 3.6, "客廳整組 A$24,900");
    priceTag(-20.5, -10.6, "房間整組 A$19,900");
    priceTag(-9.5, -12.2, "廚房整組 A$32,900");
    priceTag(7.5, 0.4, "廁所整組 A$15,900");

    // ---- 清倉打折區 (warehouse south) ----
    sign(["清倉打折區 CLEARANCE", "展示品・出清款 5 折起・售完為止"], "#b91c1c", "#ffffff", 12.5, 3.7, 21.4, 8.2, Math.PI, 0.3);
    for (const [tx, tz, label] of [[10.4, 20.3, "5 折"], [11.6, 20.3, "6 折"], [12.8, 20.3, "7 折"]] as const) {
      table(tx, tz, 0, 2.0, 1.1, "#e9e2d2", 0.78);
      sign([label], "#b91c1c", "#ffffff", tx, 1.75, tz, 1.15, Math.PI, 0.55);
      for (let i = 0; i < 3; i++)
        addBox(world, 0.52, 0.4, 0.42, ["#d6b48c", "#f2b8c6", "#a8c8e8"][i]!, tx - 0.18 + i * 0.18, 1.05, tz, { tex: "cardboard" });
    }
    woodChair(10.4, 19.55, 0, OAK_D, "#b91c1c");
    bookcase(14.6, 19.4, Math.PI, 2.2, 1.7, OAK, 9);
    priceTag(12.5, 19.2, "清倉展示椅 A$1,490");
    priceTag(14.4, 18.6, "清倉書架 A$1,790");

    // ---- 設計師設計款高價位區 (office east) ----
    vignetteWall(-2.2, -0.9, 7.5, 0, "#2f2a33");
    sign(["設計師設計款・高價位區", "聯名限量・手工工藝・獨立展台"], "#2f2a33", "#f7c948", -2.2, 3.6, -0.55, 7.6, 0, 0.3);
    const plinth = groupAt(-2.2, 0.7);
    addBox(plinth, 4.6, 0.22, 2.2, "#3f3a45", 0, 0.11, 0, { collide: true, rough: 0.4, tex: "marble" });
    sofa(-2.2, 0.7, 0, "#17171c", 3.6);
    floorLamp(-0.75, 1.9, "#f7e8c9");
    floorLamp(-3.65, 1.9, "#f7e8c9");
    plant(-4.1, 0.2, 1.05, "#2f2a33");
    sign(["設計師介紹", "聯名沙發 A$38,900・手工立燈 A$8,990"], "#ffffff", "#2f2a33", -0.6, 1.9, 2.6, 3.4, 0.35, 0.42);
    priceTag(-2.2, 2.5, "設計師聯名沙發 A$38,900");
  }

  // ================= Taipei-only annex: separate building =================
  const annexExtra: THREE.Object3D[] = [];
  {
    // South facade of the separate building (gaps at x=±15 align with the
    // two connector corridors from the main store north wall).
    const facadeColliderStart = colliders.length;
    for (const [fx, len] of [[-24.1, 11.8], [0, 23.6], [24.1, 11.8]] as const) {
      annexExtra.push(addBox(wallGroup, len, WALL_H, 0.3, "#f4f1ea", fx, WALL_H / 2, -22.0,
        { collide: true, rough: 0.94, tex: "speckle", repeat: 4, shadow: false }));
      annexExtra.push(addBox(wallGroup, len, WALL_H + 0.5, 0.34, "#7c2d12", fx, (WALL_H + 0.5) / 2, -21.64,
        { rough: 0.52, tex: "panel", repeat: Math.round(len / 3) }));
      annexExtra.push(addBox(wallGroup, len, 0.5, 0.36, YELLOW, fx, 0.55, -21.64, { shadow: false, rough: 0.6 }));
    }
    annexExtra.push(sign(["台北創始店・展示館＋獨立製造廠", "GD 系列外觀・定期製造展示・投稿設計客製化"],
      "#7c2d12", "#ffffff", 0, 6.4, -21.55, 17, 0, 0.26, wallGroup));
    for (let i = facadeColliderStart; i < colliders.length; i++) {
      const c = colliders[i]!;
      c.z1 -= 6; c.z2 -= 6; c.annex = true;
    }
    // ---- 定期製造展示舞台 (origin hall, south end) ----
    const stage = groupAt(-15, -24.2);
    annexExtra.push(stage);
    addBox(stage, 9.5, 3.2, 0.25, "#0f766e", 0, 1.6, -3.4, { collide: true, tex: "speckle", repeat: 3 });
    const turntable = new THREE.Group();
    turntable.position.set(-1.6, 0, -1.4);
    stage.add(turntable);
    demoTurntable = turntable;
    addBox(stage, 4.5, 0.3, 4.5, "#334155", -1.6, 0.15, -1.4, { collide: true, rough: 0.45, metal: 0.4 });
    addCyl(turntable, 2.15, 2.3, 0.38, "#475569", 0, 0.19, 0, { rough: 0.45, metal: 0.4 });
    addBox(turntable, 2.6, 0.55, 1.15, "#7d9b76", 0, 0.85, 0, { tex: "fabric", repeat: 2 });
    addBox(turntable, 2.6, 0.85, 0.35, "#6b8a64", 0, 1.35, -0.42, { tex: "fabric", repeat: 2 });
    for (const sx of [-1, 1]) addBox(turntable, 0.4, 0.75, 1.2, "#7d9b76", sx * 1.25, 1.0, 0, { tex: "fabric" });
    addBox(turntable, 1.5, 0.16, 0.9, "#d6b48c", 0, 0.52, 1.55, { tex: "cardboard" });
    // demo work table with tools + parts
    addBox(stage, 3.4, 0.16, 1.3, "#8a6d3b", 3.1, 0.98, -1.4, { collide: true, tex: "wood", repeat: 2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addBox(stage, 0.13, 0.92, 0.13, "#6b4423", 3.1 + sx * 1.5, 0.46, -1.4 + sz * 0.5, { tex: "wood" });
    addBox(stage, 1.3, 0.09, 0.55, PINE, 2.6, 1.12, -1.4, { tex: "wood" });
    addCyl(stage, 0.3, 0.3, 0.05, "#c7ccd4", 3.6, 1.3, -1.4, { rough: 0.3, metal: 0.85 }).rotation.x = Math.PI / 2;
    addCyl(stage, 0.045, 0.045, 0.55, "#c2410c", 4.2, 1.12, -1.1, {}).rotation.z = Math.PI / 2;
    // audience benches
    for (const bx of [-2.6, 0.4, 3.4]) {
      addBox(stage, 2.7, 0.12, 0.6, "#cfa878", bx, 0.5, 1.9, { collide: true, tex: "wood" });
      addBox(stage, 2.7, 0.55, 0.1, "#cfa878", bx, 0.92, 2.22, { tex: "wood" });
      for (const sx of [-1, 1]) addBox(stage, 0.12, 0.5, 0.55, "#475569", bx + sx * 1.15, 0.25, 1.9, { rough: 0.4, metal: 0.7 });
    }
    annexExtra.push(sign(["定期製造展示", "每天 10:00・14:00・18:00 現場示範裁切／組裝／品檢"],
      "#0f766e", "#ffffff", -15, 3.9, -25.35, 9.6, 0, 0.3));
    // ---- 投稿設計客製化服務台 (origin hall, east side) ----
    const studio = groupAt(-5.6, -26.9);
    annexExtra.push(studio);
    addBox(studio, 6.0, 1.08, 1.15, "#fdf2f8", 0, 0.54, 0.6, { collide: true, tex: "speckle", rough: 0.5 });
    addBox(studio, 6.3, 0.12, 1.4, "#db2777", 0, 1.14, 0.6, { rough: 0.45 });
    addBox(studio, 6.4, 3.1, 0.22, "#fbcfe8", 0, 1.55, -1.5, { collide: true, tex: "speckle", repeat: 3 });
    // design sketches + colour / material swatches on the wall
    for (let i = 0; i < 4; i++) {
      addBox(studio, 1.05, 1.35, 0.06, "#ffffff", -2.25 + i * 1.5, 2.05, -1.36, { shadow: false });
      addBox(studio, 0.85, 1.1, 0.04, ["#a8c8e8", "#f2c14e", "#a8b8a5", "#f2b8c6"][i]!, -2.25 + i * 1.5, 2.05, -1.32, { shadow: false, tex: "floral", accent: "#ffffff" });
    }
    for (let i = 0; i < 8; i++)
      addBox(studio, 0.52, 0.52, 0.05, ["#cfa878", "#f7f5f0", "#6b4423", "#94a3b8", "#17171c", "#f7c948", "#7d9b76", "#c96f4a"][i]!,
        -2.45 + i * 0.7, 0.95, -1.36, { shadow: false, tex: "fabric" });
    // submission box + sample custom wardrobe
    addBox(studio, 0.85, 1.15, 0.65, "#db2777", 2.35, 0.58, 1.65, { collide: true, rough: 0.5 });
    addBox(studio, 0.6, 0.07, 0.1, "#831843", 2.35, 1.05, 1.98, { shadow: false });
    addBox(studio, 1.7, 2.5, 0.75, "#e8e2d4", -3.6, 1.25, -0.6, { collide: true, tex: "wood", repeat: 2 });
    addBox(studio, 0.06, 2.2, 0.06, "#db2777", -3.6, 1.25, -0.2, { shadow: false });
    annexExtra.push(sign(["投稿設計・客製化服務台", "填表投稿 → 設計部審核 → 客製製作"],
      "#db2777", "#ffffff", -5.6, 3.75, -27.65, 7.8, 0, 0.3));
  }
  // Collect every annex object (shell, origin hall, factory, new stage /
  // studio) into one group shifted north, so the exhibition hall + factory
  // read as a separate building beside the main store — Taipei only.
  {
    annexGroup = new THREE.Group();
    annexGroup.name = "taipei-annex";
    annexGroup.position.z = -2; // authored units => -6m rendered gap
    world.add(annexGroup);
    for (const parent of [world, wallGroup, overheadGroup]) {
      for (const child of [...parent.children]) {
        if (child === annexGroup || child === overheadGroup || child === wallGroup) continue;
        if (child.position.z < -23 && Math.abs(child.position.x) < 32) annexGroup.add(child);
      }
    }
    for (const obj of annexExtra) annexGroup.add(obj);
    for (const c of colliders) {
      if (c.annex) continue;
      const cx = (c.x1 + c.x2) / 2, cz = (c.z1 + c.z2) / 2;
      if (cz < -69 && Math.abs(cx) < 95) {
        c.z1 -= 6; c.z2 -= 6; c.annex = true;
      }
    }
    // Connector corridors across the gap at the two north-wall openings
    corridorGroup = new THREE.Group();
    corridorGroup.name = "scaled-root";
    world.add(corridorGroup);
    for (const gx of [-15, 15]) {
      const corr = groupAt(gx, -23.35);
      corridorGroup.add(corr);
      if (gx > 0) eastCorridorGroup = corr;
      addBox(corr, 6.6, 0.09, 5.8, "#d6d3cd", 0, 0.045, 0, { tex: "concrete", repeat: 3, rough: 0.7 });
      for (const sx of [-1, 1]) {
        const start = colliders.length;
        addBox(corr, 0.28, 3.6, 5.8, "#e8e4da", sx * 3.25, 1.8, 0, { collide: true, tex: "speckle", repeat: 2 });
        addBox(corr, 0.34, 0.5, 5.8, YELLOW, sx * 3.25, 0.55, 0, { shadow: false });
        for (let i = start; i < colliders.length; i++) {
          colliders[i]!.corridor = true;
          if (gx > 0) { colliders[i]!.off = true; sealedColliders.add(colliders[i]!); }
        }
      }
      addBox(corr, 7.2, 0.22, 6.2, BLUE, 0, 3.85, 0, { rough: 0.5 });
      addBox(corr, 7.2, 0.16, 0.26, YELLOW, 0, 3.7, 3.05, { shadow: false });
    }
    sign(["展示館獨立棟 →", "定期製造展示・投稿設計"], "#b45309", "#ffffff", -15, 4.35, -23.35, 6.4, 0, 0.3, corridorGroup);
    sign(["獨立製造廠・全新廠區", "請由分店選項點選前往巡視體驗"], "#17171c", "#f5c542", 15, 4.35, -23.35, 6.4, 0, 0.3, corridorGroup);
    // Closure panels for non-Taipei branches (annex hidden, openings sealed)
    closureGroup = new THREE.Group();
    closureGroup.name = "scaled-root";
    world.add(closureGroup);
    closureGroup.visible = false;
    for (const gx of [-15, 15]) {
      const panel = groupAt(gx, -22.35);
      closureGroup.add(panel);
      if (gx > 0) eastClosureGroup = panel; else westClosureGroup = panel;
      const start = colliders.length;
      addBox(panel, 6.5, 5.1, 0.32, "#f4f1ea", 0, 2.55, 0, { collide: true, tex: "speckle", repeat: 3 });
      addBox(panel, 6.5, 0.5, 0.38, BLUE, 0, 0.55, 0.1, { shadow: false });
      for (let i = start; i < colliders.length; i++) {
        colliders[i]!.closure = true;
        // West opening opens in Taipei; east (factory) opening stays sealed
        // forever — the independent factory is entered via branch selection.
        colliders[i]!.off = gx < 0;
        if (gx > 0) sealedColliders.add(colliders[i]!);
      }
    }
    westClosureSign = sign(["展示館＋獨立製造廠", "只在台北創始店・本分店無此建築"], BLUE, "#ffffff", -15, 3.6, -22.05, 6.2, 0, 0.3, closureGroup);
    sign(["獨立製造廠・全新廠區", "由分店選項點選前往巡視品質"], "#17171c", "#f5c542", 15, 3.6, -22.05, 6.2, 0, 0.3, closureGroup);
  }

  // ================= Promotion: billboard / TV screen / promo wall =================
  const billboardAd = new THREE.Group();
  let billboardGroup: THREE.Group | null = null;
  {
    const g = groupAt(40, 54, -0.35);
    billboardGroup = g;
    for (const sx of [-3.4, 3.4]) addCyl(g, 0.22, 0.28, 7.2, "#475569", sx, 3.6, 0, { collide: true, rough: 0.4, metal: 0.7 });
    addBox(g, 12.4, 4.6, 0.35, "#334155", 0, 9.2, 0, { rough: 0.5, metal: 0.4 });
    const empty = sign(["廣告位招租", "G-Dragon FURNITURE 宣傳"], "#e2e8f0", "#64748b", 0, 0, 0, 11.6, 0, 0.36, g);
    empty.position.set(0, 9.2, 0.22);
    billboardAd.position.set(0, 9.2, 0.3);
    g.add(billboardAd);
    const adTex = textTexture(["G-Dragon FURNITURE", "全館特價・沙發床墊 8 折起！"], BLUE, YELLOW, 1400, 460);
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(11.9, 4.3), new THREE.MeshBasicMaterial({ map: adTex }));
    billboardAd.add(ad);
    billboardAd.visible = false;
  }
  const tvPromo = new THREE.Group();
  {
    const g = groupAt(-26.5, 20.6, 0.5);
    addBox(g, 3.6, 2.15, 0.14, "#111827", 0, 2.5, 0, { rough: 0.3 });
    const screenTex = textTexture(["電視廣告 ON AIR", "G-Dragon FURNITURE 新品上市"], "#7c3aed", "#ffffff", 1100, 560);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 1.9), new THREE.MeshBasicMaterial({ map: screenTex }));
    scr.position.set(0, 2.5, 0.09);
    tvPromo.add(scr);
    g.add(tvPromo);
    tvPromo.visible = false;
    const offTex = textTexture(["賣場電視牆", "TV WALL"], "#1f2937", "#9ca3af", 900, 460);
    const off = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 1.9), new THREE.MeshBasicMaterial({ map: offTex }));
    off.position.set(0, 2.5, 0.08);
    g.add(off);
    addCyl(g, 0.06, 0.08, 1.45, "#475569", 0, 0.72, 0, { collide: true, rough: 0.4, metal: 0.7 });
  }
  const internetPromo = new THREE.Group();
  let promoWallGroup: THREE.Group | null = null;
  {
    // promo wall on the west entrance wall: TV / internet / billboard posters
    const g = groupAt(-29.7, 12.6, Math.PI / 2);
    promoWallGroup = g;
    addBox(g, 5.6, 3.2, 0.18, "#f4f1ea", 0, 1.9, 0, { collide: true, tex: "speckle", repeat: 2 });
    const posters: [string, string, string][] = [
      ["電視廣告", "TV CM", "#7c3aed"], ["網路宣傳", "SOCIAL", "#db2777"], ["路邊廣告牌", "BILLBOARD", BLUE],
    ];
    posters.forEach(([a, b, c], i) => {
      const tex = textTexture([a, b], c, "#ffffff", 520, 640);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.95), new THREE.MeshBasicMaterial({ map: tex }));
      m.position.set(-1.85 + i * 1.85, 1.95, 0.12);
      g.add(m);
    });
    sign(["宣傳牆 PROMOTION"], YELLOW, BLUE_D, -29.55, 3.85, 12.6, 4.2, Math.PI / 2, 0.3);
    const liveTex = textTexture(["網路宣傳進行中", "社群熱議・打卡送小龍玩偶"], "#db2777", "#ffffff", 1100, 380);
    const live = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.75), new THREE.MeshBasicMaterial({ map: liveTex }));
    live.position.set(0, 1.95, 0.16);
    internetPromo.add(live);
    g.add(internetPromo);
    internetPromo.visible = false;
  }

  // ================= Delivery: online / COD service area + staging warehouse =================
  // Service counter inside by the checkout exit; standalone staging warehouse
  // outside near the exit with 4 logo trucks. Truck drivers (staff role) walk
  // the loop between the two (see staffSpot).
  let warehouseBeaconMat: THREE.MeshStandardMaterial | null = null;
  {
    // --- 網上購物・現場購物送貨到付服務區 (inside, south-east by the exit) ---
    counter(26.5, 20.4, Math.PI, 4.4, "#17171c", "送貨服務 DELIVERY");
    sign(["網上購物・現場購物送貨到付", "ONLINE SHOPPING & COD DELIVERY"], "#17171c", "#ffffff",
      26.5, 3.15, 20.4, 5.8, Math.PI, 0.3);
    sign(["貨到付款 COD"], YELLOW, BLUE_D, 26.5, 1.72, 20.4, 2.3, Math.PI, 0.32);
    // online-shopping self-service kiosks flanking the counter
    for (const kx of [24.75, 28.25]) {
      const k = groupAt(kx, 20.4, Math.PI);
      addBox(k, 0.72, 1.28, 0.46, "#17171c", 0, 0.64, 0, { collide: true, rough: 0.45 });
      addBox(k, 0.6, 0.78, 0.05, "#7dd3fc", 0, 1.18, 0.24, { shadow: false, tex: "screen", rough: 0.15 });
      addBox(k, 0.5, 0.1, 0.04, YELLOW, 0, 0.68, 0.24, { shadow: false });
      const kt = textTexture(["網上購物", "ONLINE"], "#ffffff", "#17171c", 420, 200, 800);
      const km = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshBasicMaterial({ map: kt }));
      km.position.set(0, 1.62, 0.1); k.add(km);
    }
    // parcel shelves behind the counter, against the south wall
    {
      const sh = groupAt(26.5, 21.55);
      addBox(sh, 4.8, 2.3, 0.14, "#334155", 0, 1.15, -0.3, { collide: true, rough: 0.6 });
      for (let lvl = 0; lvl < 3; lvl++) {
        addBox(sh, 4.7, 0.07, 0.62, "#94a3b8", 0, 0.35 + lvl * 0.72, 0, { rough: 0.4, metal: 0.6 });
        for (let i = 0; i < 5; i++) {
          const bw = 0.55 + ((i + lvl) % 3) * 0.16;
          addBox(sh, bw, 0.42, 0.46, (i + lvl) % 2 ? "#d6b48c" : "#c8a06e",
            -1.85 + i * 0.93, 0.6 + lvl * 0.72, 0, { tex: "cardboard", rough: 0.95 });
          addBox(sh, 0.3, 0.16, 0.02, "#ffffff", -1.85 + i * 0.93, 0.62 + lvl * 0.72, 0.24, { shadow: false });
        }
      }
      sign(["待送包裹 PARCELS"], "#17171c", "#ffffff", 26.5, 2.62, 21.4, 3.2, Math.PI, 0.3);
    }
    // trolley loaded with flat-packs beside the counter
    {
      const t = groupAt(29.6, 19.7, 0.4);
      addBox(t, 1.1, 0.08, 0.7, "#64748b", 0, 0.32, 0, { collide: true, rough: 0.4, metal: 0.7 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        addCyl(t, 0.11, 0.11, 0.07, "#1f2937", sx * 0.45, 0.11, sz * 0.26, { rough: 0.8 }).rotation.z = Math.PI / 2;
      addBox(t, 0.95, 0.5, 0.6, "#d6b48c", 0, 0.62, 0, { tex: "cardboard" });
      addBox(t, 0.8, 0.42, 0.52, "#c8a06e", 0.04, 1.08, 0, { tex: "cardboard" });
      addBox(t, 0.06, 0.85, 0.06, "#64748b", -0.55, 0.75, 0.3, { rough: 0.4, metal: 0.7 });
      addBox(t, 0.06, 0.85, 0.06, "#64748b", -0.55, 0.75, -0.3, { rough: 0.4, metal: 0.7 });
      addBox(t, 0.06, 0.06, 0.66, "#64748b", -0.55, 1.18, 0, { rough: 0.4, metal: 0.7 });
    }
    // queue line on the floor in front of the counter
    addBox(world, 4.6, 0.02, 0.16, YELLOW, 26.5, 0.012, 18.75, { shadow: false, rough: 0.9 });

    // --- 送貨暫存倉庫獨棟 + 4 台企業商標貨車 (outside, east of the exit) ---
    const wh = groupAt(42, 14); // rendered centre (126, 42)
    addBox(wh, 30, 0.06, 34, "#9aa5b1", 0, 0.03, 9, { tex: "concrete", repeat: 6, rough: 0.9 }); // yard apron
    for (let i = 0; i < 4; i++) // truck bay markings (wide bays, clear of the warehouse face)
      addBox(wh, 0.16, 0.02, 11, YELLOW, -9 + i * 6, 0.075, 19, { shadow: false, rough: 0.9 });
    addBox(wh, 16, 6.4, 11, "#e8eef4", 0, 3.2, 0, { collide: true, tex: "panel", repeat: 4, rough: 0.65 });
    addBox(wh, 16.15, 0.75, 11.15, PINK, 0, 5.05, 0, { shadow: false, rough: 0.55 }); // brand band
    addBox(wh, 16.15, 0.22, 11.15, YELLOW, 0, 4.55, 0, { shadow: false });
    addBox(wh, 16.7, 0.55, 11.7, "#334155", 0, 6.68, 0, { rough: 0.6 }); // roof parapet
    addBox(wh, 3.2, 0.9, 2.4, "#94a3b8", -4.5, 7.35, -2, { rough: 0.5, metal: 0.4 }); // roof plant
    addBox(wh, 2.2, 0.7, 1.8, "#94a3b8", 3.8, 7.25, 1.5, { rough: 0.5, metal: 0.4 });
    const whSign = textTexture(
      ["送貨暫存倉庫 DELIVERY STAGING", "G-Dragon FURNITURE・網上購物 / 現場購物送貨到付"],
      BLUE, "#ffffff", 1600, 300);
    const whSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 2.5),
      new THREE.MeshBasicMaterial({ map: whSign }));
    whSignMesh.position.set(0, 5.85, 5.62); wh.add(whSignMesh);
    // three roller-shutter doors on the south face; middle one open with parcels
    for (const dx of [-4.9, 0, 4.9]) {
      addBox(wh, 3.7, 3.9, 0.18, "#475569", dx, 1.95, 5.52, { rough: 0.5, metal: 0.5 });
      if (dx === 0) {
        addBox(wh, 3.4, 3.6, 0.1, "#1e293b", dx, 1.8, 5.58, { shadow: false, rough: 0.9 });
        addBox(wh, 3.4, 0.85, 0.12, "#94a3b8", dx, 3.35, 5.66, { tex: "panel", repeat: 2, rough: 0.45, metal: 0.6 });
        for (let i = 0; i < 4; i++)
          addBox(wh, 0.72, 0.55 + (i % 2) * 0.3, 0.55, i % 2 ? "#d6b48c" : "#c8a06e",
            dx - 1.2 + i * 0.8, 0.45 + (i % 2) * 0.15, 5.85, { tex: "cardboard" });
      } else {
        addBox(wh, 3.4, 3.6, 0.12, "#94a3b8", dx, 1.8, 5.6, { tex: "panel", repeat: 2, rough: 0.45, metal: 0.6 });
        for (let slat = 0; slat < 5; slat++)
          addBox(wh, 3.4, 0.05, 0.03, "#64748b", dx, 0.55 + slat * 0.68, 5.68, { shadow: false, metal: 0.6 });
      }
      addBox(wh, 1.5, 0.42, 0.06, YELLOW, dx, 4.15, 5.6, { shadow: false });
    }
    // office windows + door on the south-east corner
    for (const wx of [-7.1, 7.1])
      addBox(wh, 1.15, 1.0, 0.08, "#bae6fd", wx, 3.15, 5.56, { shadow: false, tex: "screen", rough: 0.15 });
    addBox(wh, 1.0, 2.15, 0.1, BLUE_D, 7.1, 1.08, 5.56, { rough: 0.5 });
    // parcel cages + stacked flat-packs waiting on the apron
    for (const cx of [-7.6, 7.6]) {
      addBox(wh, 1.5, 0.1, 1.1, "#64748b", cx, 0.12, 7.6, { collide: true, rough: 0.4, metal: 0.7 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        addBox(wh, 0.06, 1.5, 0.06, "#64748b", cx + sx * 0.7, 0.85, 7.6 + sz * 0.5, { rough: 0.4, metal: 0.7 });
      addBox(wh, 1.25, 0.85, 0.9, "#d6b48c", cx, 0.62, 7.6, { tex: "cardboard" });
      addBox(wh, 1.05, 0.6, 0.8, "#c8a06e", cx, 1.35, 7.6, { tex: "cardboard" });
    }
    // amber beacon on the roof corner (pulses in the frame loop)
    warehouseBeaconMat = new THREE.MeshStandardMaterial({
      color: "#f59e0b", emissive: "#f59e0b", emissiveIntensity: 0.6, roughness: 0.4 });
    const beaconBall = new THREE.Mesh(sphGeo(0.22, 16, 12), warehouseBeaconMat);
    beaconBall.position.set(7.6, 7.25, 5.2); wh.add(beaconBall);
    addCyl(wh, 0.05, 0.05, 0.5, "#475569", 7.6, 6.85, 5.2, { rough: 0.4, metal: 0.7 });

    // 4 delivery trucks with the company logo on both sides + rear
    const truckLogo = (() => {
      const c = document.createElement("canvas"); c.width = 1200; c.height = 300;
      const ctx = canvasContext(c);
      if (!ctx) return solidTexture("transparent");
      drawDaisy(ctx, 150, 150, 118, "#17171c", "#f5c542");
      drawDaisy(ctx, 1050, 150, 82, "#f7a8c4", "#17171c");
      ctx.fillStyle = "#17171c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `900 104px "Noto Sans TC", "Arial Black", sans-serif`;
      ctx.fillText("G-Dragon FURNITURE", 600, 108);
      ctx.fillStyle = "#d14d8b";
      ctx.font = `800 64px "Noto Sans TC", sans-serif`;
      ctx.fillText("送貨到府・貨到付款 COD", 600, 216);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      return tex;
    })();
    const logoTruck = (x: number, z: number) => {
      const t = groupAt(x, z, 0); // cab faces south, ready to roll out
      addBox(t, 2.5, 2.6, 6.2, "#f8fafc", 0, 1.95, -0.7, { collide: true, rough: 0.45, tex: "panel", repeat: 3 });
      addBox(t, 2.54, 0.5, 6.24, PINK, 0, 1.05, -0.7, { shadow: false, rough: 0.5 });
      addBox(t, 2.54, 0.18, 6.24, YELLOW, 0, 1.42, -0.7, { shadow: false });
      addBox(t, 2.3, 1.7, 1.9, BLUE, 0, 1.25, 3.35, { collide: true, rough: 0.4, metal: 0.3 });
      addBox(t, 2.05, 0.85, 0.08, "#22364a", 0, 1.62, 4.32, { rough: 0.15, metal: 0.5 });
      addBox(t, 2.34, 0.34, 0.1, "#1e293b", 0, 0.62, 4.32, { rough: 0.6 });
      for (const sx of [-1, 1]) {
        addBox(t, 0.44, 0.2, 0.06, "#fef9c3", sx * 0.78, 0.95, 4.33, { shadow: false, rough: 0.2 });
        addBox(t, 0.3, 0.16, 0.06, "#dc2626", sx * 0.9, 0.95, -3.83, { shadow: false, rough: 0.2 });
        const side = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.35),
          new THREE.MeshBasicMaterial({ map: truckLogo, transparent: true }));
        side.position.set(sx * 1.27, 2.45, -0.7);
        side.rotation.y = sx * Math.PI / 2;
        t.add(side);
        addBox(t, 0.08, 0.42, 0.2, "#1e293b", sx * 1.28, 1.78, 4.05, { rough: 0.5 }); // mirror
      }
      const rear = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.62),
        new THREE.MeshBasicMaterial({ map: truckLogo, transparent: true }));
      rear.position.set(0, 2.5, -3.82); rear.rotation.y = Math.PI; t.add(rear);
      for (const sx of [-1, 1]) for (const sz of [-2.7, 3.2]) {
        const wheel = addCyl(t, 0.48, 0.48, 0.3, "#111827", sx * 1.12, 0.48, sz, { rough: 0.9 });
        wheel.rotation.z = Math.PI / 2;
        const hub = addCyl(t, 0.2, 0.2, 0.32, "#cbd5e1", sx * 1.12, 0.48, sz, { rough: 0.3, metal: 0.8 });
        hub.rotation.z = Math.PI / 2;
      }
      return t;
    };
    // Trucks parked well south of the warehouse with wide gaps so the
    // warehouse and trucks never overlap on screen.
    logoTruck(39.3, 23.4); logoTruck(41.1, 23.4); logoTruck(42.9, 23.4); logoTruck(44.7, 23.4);
  }

  // ================= Taipei campus: HQ tower + factory logistics =================
  // GD series exterior (cream + pink daisy band + black sign band + gold
  // trim), Taipei only. HQ tower on the empty land west of the founding
  // store; logistics yard north of the independent factory with CIS trucks,
  // a G-Dragon AIR cargo plane and CIS shipping containers.
  {
    const campusStart = colliders.length;
    const cisTex = (line2: string) => {
      const c = document.createElement("canvas"); c.width = 1200; c.height = 300;
      const ctx = canvasContext(c);
      if (!ctx) return solidTexture("transparent");
      drawDaisy(ctx, 150, 150, 118, "#17171c", "#f5c542");
      drawDaisy(ctx, 1050, 150, 82, "#f7a8c4", "#17171c");
      ctx.fillStyle = "#17171c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `900 104px "Noto Sans TC", "Arial Black", sans-serif`;
      ctx.fillText("G-Dragon FURNITURE", 600, 108);
      ctx.fillStyle = "#d14d8b";
      ctx.font = `800 64px "Noto Sans TC", sans-serif`;
      ctx.fillText(line2, 600, 216);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      return tex;
    };
    // ---- HQ tower (west empty land): full office floor, every department
    // and every area walkable, planned like a real company HQ in GD series
    // style (cream + pink daisy + black/gold). Footprint 44x30m: lobby and
    // reception south, eight department neighbourhoods (6 seats each,
    // Google flat squads for R&D/design, Apple functional partitions
    // for the rest, service booths rotating 9-21)
    // around a central core (elevators/stairs), glass meeting rooms,
    // pantry-cafeteria, restrooms, print/archive + server room, phone
    // booths, and G-Dragon's own boss office in the north-east corner.
    // All partitions have wide door gaps; nothing is locked.
    const hq = groupAt(-42, 14); // rendered centre (-126, 42)
    hqGroup = hq;
    addBox(hq, 54, 0.06, 42, "#d6d3cd", 0, 0.03, 5, { tex: "concrete", repeat: 8, rough: 0.9, shadow: false }); // plaza
    addBox(hq, 44, 0.12, 30, "#f7f1e6", 0, 0.06, 0, { tex: "marble", repeat: 8, rough: 0.35, shadow: false }); // office floor
    // shell: north/back + side walls, glass front (south) with centre door
    addBox(hq, 44, 4.4, 0.35, "#fff7f0", 0, 2.2, -15, { collide: true, tex: "speckle", repeat: 8, shadow: false });
    for (const sx of [-1, 1])
      addBox(hq, 0.35, 4.4, 30, "#fff7f0", sx * 22, 2.2, 0, { collide: true, tex: "speckle", repeat: 6, shadow: false });
    for (const sx of [-1, 1]) {
      // Wide open entrance (7.2m gap): the old 4.8m door funnelled the
      // player straight into the reception desk and felt stuck.
      addBox(hq, 18.4, 4.4, 0.3, "#bae6fd", sx * 12.8, 2.2, 15, { collide: true, tex: "screen", rough: 0.15, shadow: false });
      addBox(hq, 18.4, 0.5, 0.36, PINK, sx * 12.8, 0.55, 15.05, { shadow: false });
    }
    addBox(hq, 7.6, 0.7, 0.36, BLUE, 0, 4.05, 15.05, { shadow: false }); // door header
    // window strips inside north/east/west walls (daylight office feel)
    addBox(hq, 42, 1.7, 0.08, "#bae6fd", 0, 2.9, -14.78, { shadow: false, tex: "screen", rough: 0.15 });
    for (const sx of [-1, 1])
      addBox(hq, 0.08, 1.7, 28, "#bae6fd", sx * 21.78, 2.9, 0, { shadow: false, tex: "screen", rough: 0.15 });
    // GD stripe band around the interior walls
    addBox(hq, 43.8, 0.34, 0.06, "#17171c", 0, 1.02, -14.8, { shadow: false });
    addBox(hq, 43.8, 0.14, 0.06, YELLOW, 0, 1.28, -14.8, { shadow: false });
    // ceiling light strips (tower slab above is the ceiling)
    for (const lz of [-11, -3.5, 4, 12.5])
      addBox(hq, 40, 0.07, 0.5, "#fffbe8", 0, 4.32, lz, { shadow: false, rough: 0.3 });
    // structural columns
    for (const [cx, cz] of [[-11, -6], [-11, 4], [11, 4]] as const)
      addBox(hq, 0.55, 4.4, 0.55, "#f1e8da", cx, 2.2, cz, { collide: true, tex: "speckle", shadow: false });
    // tower above the office floor (GD series: cream, pink daisy band,
    // black sign band with gold letters, window bands per floor)
    addBox(hq, 44, 21, 30, "#fff7f0", 0, 14.9, 0, { tex: "panel", repeat: 10, rough: 0.6, shadow: false });
    addBox(hq, 44.3, 1.1, 30.3, PINK, 0, 5.2, 0, { shadow: false, rough: 0.55 });
    addBox(hq, 44.3, 0.28, 30.3, YELLOW, 0, 4.55, 0, { shadow: false });
    for (let row = 0; row < 5; row++) {
      const wy = 8 + row * 3.1;
      const wc = row % 2 ? "#22364a" : "#7dd3fc";
      addBox(hq, 40, 1.8, 0.1, wc, 0, wy, 15.06, { shadow: false, tex: "screen", rough: 0.15 });
      addBox(hq, 40, 1.8, 0.1, "#22364a", 0, wy, -15.06, { shadow: false, rough: 0.15 });
      for (const sx of [-1, 1])
        addBox(hq, 0.1, 1.8, 26, "#22364a", sx * 22.06, wy, 0, { shadow: false, rough: 0.15 });
    }
    addBox(hq, 44.4, 3.4, 30.4, BLUE, 0, 24.2, 0, { tex: "panel", repeat: 8, rough: 0.5, shadow: false });
    addBox(hq, 44.5, 0.35, 30.5, YELLOW, 0, 22.35, 0, { shadow: false });
    addBox(hq, 45, 0.5, 31, "#334155", 0, 26.1, 0, { rough: 0.6, shadow: false });
    const hqSign = new THREE.Mesh(new THREE.PlaneGeometry(34, 2.9),
      new THREE.MeshBasicMaterial({ map: textTexture(["✿ G-Dragon FURNITURE 總部", "HEADQUARTERS・企業管理系統"], "#17171c", "#f5c542", 1800, 280) }));
    hqSign.position.set(0, 24.2, 15.25); hq.add(hqSign);
    const hqSignBack = hqSign.clone(); hqSignBack.position.z = -15.25; hqSignBack.rotation.y = Math.PI; hq.add(hqSignBack);
    // entrance canopy + flags
    addBox(hq, 9, 0.25, 3.4, BLUE, 0, 3.6, 16.8, { rough: 0.5 });
    addBox(hq, 9, 0.18, 0.3, YELLOW, 0, 3.42, 18.4, { shadow: false });
    for (const sx of [-1, 1]) addCyl(hq, 0.07, 0.07, 3.6, "#475569", sx * 4.2, 1.8, 18.2, { collide: true, rough: 0.4, metal: 0.7 });
    sign(["總部辦公大樓", "混搭制・每部門 6 人・固定班 9-18・客服輪班 9-21・全部門全區域可走動"], BLUE, "#ffffff", 0, 4.35, 15.4, 13, 0, 0.22, hq);
    for (const fx of [-14, 14]) {
      addCyl(hq, 0.05, 0.07, 7.5, "#c7ccd4", fx, 3.75, 19, { collide: true, rough: 0.3, metal: 0.85 });
      sign(["G-Dragon", "HQ ✿"], BLUE, YELLOW, fx + 0.75, 6.2, 19, 1.5, 0, 1.15, hq);
    }
    // The office-floor interior (~600 small meshes: 7 department benches,
    // chairs, monitors, meeting/pantry/rest/server rooms, boss office) lives
    // in its own group that only renders when the player is near the HQ.
    // WebGL has no occlusion culling, so without this the whole interior was
    // drawn behind the tower from the mall/parking, and the whole mall was
    // drawn behind the HQ walls from inside — the extra draw/GPU load when
    // entering the HQ/boss office could kill the phone webview （閃退）.
    // The glass front is opaque, so hiding the interior from afar is
    // invisible. Inside this block `hq` is the interior group.
    const hqInterior = new THREE.Group();
    hq.add(hqInterior);
    hqInteriorGroup = hqInterior;
    {
    const hq = hqInterior;
    // ---- helpers for the office floor ----
    const hqChair = (parent: THREE.Object3D, x: number, z: number, ry: number, color: string) => {
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; parent.add(c);
      // Two meshes per chair (solid base + back) instead of three: the HQ
      // floor has ~100 chairs, so this alone removes ~100 draw calls.
      addBox(c, 0.46, 0.47, 0.44, color, 0, 0.235, 0, { shadow: false, rough: 0.7, tex: "fabric" });
      addBox(c, 0.46, 0.55, 0.08, color, 0, 0.82, -0.24, { shadow: false, rough: 0.7, tex: "fabric" });
    };
    // Department neighbourhood, hybrid model, 6 seats per department:
    // Google flat teams (R&D/design) sit 3+3 around one open bench with
    // an OKR whiteboard and no manager desk (the lead sits with the
    // team); Apple functional departments get partitioned focus desks
    // (5 specialists) plus the department head's desk, frosted
    // dividers for confidentiality. Customer service booths are taller
    // soundproof dividers for the 9-21 rotation. Fewer seats than the
    // old 10-person benches also cuts HQ interior draw calls.
    const deptBench = (cx: number, cz: number, ry: number, name: string, en: string,
      color: string, model: "google" | "apple", hours: string) => {
      const d = new THREE.Group(); d.position.set(cx, 0, cz); d.rotation.y = ry; hq.add(d);
      addBox(d, 9.6, 0.04, 5.6, color, 0, 0.14, 0, { shadow: false, tex: "rug", accent: "#ffffff", rough: 0.95 });
      if (model === "google") {
        addBox(d, 4.6, 0.12, 1.7, "#f8fafc", -0.6, 0.76, 0, { collide: true, rough: 0.4, shadow: false });
        addBox(d, 4.6, 0.62, 0.1, color, -0.6, 0.42, 0.82, { shadow: false });
        addBox(d, 4.6, 0.62, 0.1, color, -0.6, 0.42, -0.82, { shadow: false });
        for (const sx of [-1, 1]) addBox(d, 0.12, 0.76, 1.5, "#94a3b8", -0.6 + sx * 2.15, 0.38, 0, { shadow: false, rough: 0.4, metal: 0.6 });
        for (let m = 0; m < 3; m++) {
          const mx = -2.05 + m * 1.45;
          addBox(d, 0.56, 0.38, 0.05, "#7dd3fc", mx, 1.14, -0.28, { shadow: false, tex: "screen", rough: 0.15 });
          addBox(d, 0.56, 0.38, 0.05, "#bae6fd", mx, 1.14, 0.28, { shadow: false, tex: "screen", rough: 0.15 });
          hqChair(d, mx, 1.45, Math.PI, "#334155");
          hqChair(d, mx, -1.45, 0, "#475569");
        }
        addBox(d, 3.4, 1.7, 0.08, "#ffffff", 3.6, 1.55, -1.9, { shadow: false, tex: "speckle", rough: 0.35 });
        addBox(d, 3.4, 0.2, 0.1, color, 3.6, 2.48, -1.9, { shadow: false });
        sign(["OKR 白板", "20% 創新時間"], color, "#ffffff", 3.6, 2.85, -1.9, 2.6, 0, 0.3, d);
        addBox(d, 2.6, 1.15, 0.45, "#e8e2d4", 3.6, 0.58, 0.4, { collide: true, tex: "wood", repeat: 2, shadow: false });
        addBox(d, 2.2, 0.55, 0.95, color, 3.6, 0.42, 2.15, { collide: true, tex: "fabric", shadow: false });
        addBox(d, 2.2, 0.55, 0.24, color, 3.6, 0.85, 2.55, { shadow: false, tex: "fabric" });
      } else {
        const booth = name === "客服部";
        addBox(d, 6.6, 0.12, 1.7, "#f8fafc", -0.6, 0.76, 0, { collide: true, rough: 0.4, shadow: false });
        addBox(d, 6.6, 0.62, 0.1, color, -0.6, 0.42, 0.82, { shadow: false });
        addBox(d, 6.6, 0.62, 0.1, color, -0.6, 0.42, -0.82, { shadow: false });
        for (const sx of [-1, 1]) addBox(d, 0.12, 0.76, 1.5, "#94a3b8", -0.6 + sx * 3.1, 0.38, 0, { shadow: false, rough: 0.4, metal: 0.6 });
        for (let m = 0; m < 4; m++) {
          const dx = -2.55 + m * 1.3;
          addBox(d, 0.06, booth ? 1.5 : 0.95, 1.6, booth ? "#334155" : "#bae6fd",
            dx, booth ? 1.05 : 0.95, 0, { shadow: false, rough: 0.2, metal: 0.2 });
        }
        for (let m = 0; m < 5; m++) {
          const mx = -3.2 + m * 1.3;
          const side = m % 2 === 0 ? 1 : -1;
          addBox(d, 0.56, 0.38, 0.05, side > 0 ? "#bae6fd" : "#7dd3fc",
            mx, 1.14, side * 0.28, { shadow: false, tex: "screen", rough: 0.15 });
          hqChair(d, mx, side * 1.45, side > 0 ? Math.PI : 0, side > 0 ? "#334155" : "#475569");
        }
        addBox(d, 1.7, 0.1, 0.85, "#17171c", 3.9, 0.74, 0, { collide: true, rough: 0.45, shadow: false });
        addBox(d, 0.6, 0.42, 0.05, "#f5c542", 3.9, 1.08, -0.15, { shadow: false, tex: "screen", rough: 0.15 });
        hqChair(d, 3.9, 0.95, Math.PI, color);
        addBox(d, 2.6, 1.5, 0.08, "#ffffff", -3.9, 1.45, -2.2, { shadow: false, tex: "speckle", rough: 0.35 });
        addBox(d, 2.6, 0.16, 0.1, color, -3.9, 2.28, -2.2, { shadow: false });
        sign(["RACI 分工牆", booth ? "客服輪班 9-21" : "功能型・保密"], color, "#ffffff", -3.9, 2.6, -2.2, 2.6, 0, 0.3, d);
        addBox(d, 1.9, 1.15, 0.45, "#e8e2d4", -3.9, 0.58, 2.25, { collide: true, tex: "wood", repeat: 2, shadow: false });
      }
      const modelLabel = model === "google" ? "Google 扁平小隊" : "Apple 功能型";
      sign([name, `${en}・6 人・${modelLabel}・${hours}`], color, "#ffffff", 0, 2.6, 0, 4.6, 0, 0.3, d);
      sign([name, `${en}・6 人・${modelLabel}・${hours}`], color, "#ffffff", 0, 2.6, 0, 4.6, Math.PI, 0.3, d);
    };
    // glass partition segment with a wide door gap (walk straight through)
    const glassWall = (x: number, z: number, len: number, ry: number, gapAt: number, gapW = 1.9) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; hq.add(g);
      const a = gapAt - gapW / 2 + len / 2; // length of first segment
      const b = len - a - gapW;
      if (a > 0.3) addBox(g, a, 2.9, 0.09, "#bae6fd", -len / 2 + a / 2, 1.45, 0, { collide: true, rough: 0.12, metal: 0.3, shadow: false });
      if (b > 0.3) addBox(g, b, 2.9, 0.09, "#bae6fd", len / 2 - b / 2, 1.45, 0, { collide: true, rough: 0.12, metal: 0.3, shadow: false });
      addBox(g, len, 0.22, 0.14, "#17171c", 0, 3.0, 0, { shadow: false });
      addBox(g, len, 0.3, 0.12, PINK, 0, 0.15, 0, { shadow: false });
    };
    // ---- lobby (south strip): reception, waiting lounge, brand wall ----
    // Reception desk sits east of the entrance so the central corridor
    // from the front door into the office floor is completely open.
    addBox(hq, 4.4, 1.1, 1.2, BLUE, 6.4, 0.55, 12.7, { collide: true, rough: 0.45, shadow: false });
    addBox(hq, 4.6, 0.12, 1.4, YELLOW, 6.4, 1.16, 12.7, { shadow: false });
    sign(["總部櫃台 RECEPTION", "企業管理系統・訪客登記"], "#ffffff", "#17171c", 6.4, 2.2, 12.7, 5.4, 0, 0.3, hq);
    for (const gx of [-4.8, 4.8]) { // access gates (wide open middle)
      addBox(hq, 0.32, 1.05, 1.5, "#334155", gx, 0.53, 10.9, { collide: true, rough: 0.4, metal: 0.5, shadow: false });
      addBox(hq, 0.34, 0.1, 1.5, "#22c55e", gx, 1.1, 10.9, { shadow: false });
    }
    sign(["員工通道 STAFF", "全部門全區域可走動"], "#166534", "#ffffff", 0, 2.5, 10.9, 4.6, 0, 0.3, hq);
    // waiting lounge west + daisy brand wall east
    addBox(hq, 8.5, 0.04, 3.4, "#f7a8c4", -15.5, 0.14, 13, { shadow: false, tex: "rug", accent: "#17171c" });
    addBox(hq, 3.4, 0.55, 1.05, "#17171c", -17.5, 0.42, 13.9, { collide: true, tex: "fabric", shadow: false });
    addBox(hq, 3.4, 0.55, 0.28, "#17171c", -17.5, 0.85, 14.35, { shadow: false, tex: "fabric" });
    addBox(hq, 1.6, 0.42, 0.85, "#f5c542", -13.6, 0.36, 13, { collide: true, tex: "fabric", shadow: false });
    addBox(hq, 1.9, 0.1, 0.95, "#ffffff", -15.5, 0.42, 12.2, { collide: true, tex: "marble", rough: 0.3, shadow: false });
    sign(["✿ GD 系列品牌牆", "雛菊・黑金・粉紅"], "#17171c", "#f5c542", 15.5, 2.5, 14.72, 9, Math.PI, 0.3, hq);
    for (let i = 0; i < 4; i++)
      addBox(hq, 1.5, 1.9, 0.07, ["#ec6fa5", "#fff7f0", "#17171c", "#f7a8c4"][i]!, 11.8 + i * 2.5, 1.15, 14.7, { shadow: false, tex: "floral", accent: "#ffffff" });
    sign(["樓層導覽 DIRECTORY", "Google 扁平：研發・設計開放協作區（北）／Apple 功能型：事業・營運・會計・業務・公關新聞分區／客服隔音艙輪班 9-21・其餘固定班 9-18"],
      "#ffffff", "#17171c", -8.5, 2.3, 14.72, 7.5, Math.PI, 0.26, hq);
    // ---- eight department neighbourhoods (6 seats each, hybrid) ----
    // North open collaboration zone: R&D + design (Google flat squads);
    // functional partitions elsewhere (Apple), service booths rotate
    // 9-21, everyone else works fixed 9-18 with no evening shift.
    deptBench(-16.5, -10.5, 0, "研發部", "R&D", "#2563eb", "google", "9-18");
    deptBench(-5.5, -10.5, 0, "設計部", "DESIGN", "#db2777", "google", "9-18");
    deptBench(5.5, -10.5, 0, "事業部", "BUSINESS", "#7c3aed", "apple", "9-18");
    deptBench(-16.5, -0.5, Math.PI / 2, "營運部", "OPERATIONS", "#0f766e", "apple", "9-18");
    deptBench(16.5, -0.5, -Math.PI / 2, "會計部", "ACCOUNTING", "#b45309", "apple", "9-18");
    deptBench(-16.5, 7.5, 0, "客服部", "SERVICE", "#0891b2", "apple", "輪班 9-21");
    deptBench(16.5, 7.5, 0, "業務部", "SALES", "#d14d8b", "apple", "9-18");
    // PR/news department in the central media zone (former meeting room
    // A): news-release wall, sentiment-monitoring screens and a press
    // backdrop, walk-in from the south corridor like every department.
    deptBench(-8, -1.7, 0, "公關新聞部", "PR & NEWS", "#c2410c", "apple", "9-18");
    sign(["新聞發布牆 PRESS RELEASE", "正面消息吸引投資人認購"], "#c2410c", "#ffffff", -8, 3.35, -4.55, 6.4, 0, 0.26, hq);
    sign(["輿情監測 SENTIMENT", "負面消息即時警報・危機處理"], "#17171c", "#f5c542", -8, 3.35, 1.35, 6.4, Math.PI, 0.26, hq);
    for (let i = 0; i < 3; i++)
      addBox(hq, 1.5, 0.95, 0.07, i === 1 ? "#f5c542" : "#7dd3fc", -10.2 + i * 2.2, 1.85, -4.5, { shadow: false, tex: "screen", rough: 0.15 });
    // press-conference backdrop + camera on tripod (south-east corner)
    addBox(hq, 3.2, 2.1, 0.09, "#fff7f0", -4.6, 1.25, 0.9, { shadow: false, tex: "floral", accent: "#c2410c" });
    sign(["✿ G-Dragon FURNITURE", "記者會 PRESS CONFERENCE"], "#17171c", "#f5c542", -4.6, 2.15, 0.82, 3.0, Math.PI, 0.3, hq);
    addBox(hq, 0.55, 0.35, 0.8, "#17171c", -4.6, 1.45, -0.6, { collide: true, rough: 0.4, shadow: false });
    addCyl(hq, 0.035, 0.035, 1.3, "#475569", -4.6, 0.65, -0.6, { shadow: false, rough: 0.4, metal: 0.7 });
    // ---- G-Dragon boss office (north-east corner, glass walls, open door) ----
    {
      addBox(hq, 10.6, 0.05, 9.6, "#17171c", 16.5, 0.15, -10, { shadow: false, tex: "rug", accent: "#f5c542", rough: 0.95 });
      // Open south entrance: only short glass stubs at both ends, the
      // middle is completely open so the boss office can be walked into
      // and inspected from the accounting / board-room side without
      // hunting for a narrow offset door gap in a glass wall (the old
      // 2.1m east gap behind the accounting bench read as "stuck").
      addBox(hq, 1.6, 2.9, 0.09, "#bae6fd", 11.8, 1.45, -5, { collide: true, rough: 0.12, metal: 0.3, shadow: false });
      addBox(hq, 1.6, 2.9, 0.09, "#bae6fd", 21.2, 1.45, -5, { collide: true, rough: 0.12, metal: 0.3, shadow: false });
      addBox(hq, 11, 0.22, 0.14, "#17171c", 16.5, 3.0, -5, { shadow: false });
      addBox(hq, 11, 0.3, 0.12, PINK, 16.5, 0.15, -5, { shadow: false });
      sign(["✿ 老闆辦公室入口 OPEN", "自由進出巡視"], "#17171c", "#f5c542", 16.5, 3.45, -5, 5.2, 0, 0.3, hq);
      glassWall(11, -10, 10, Math.PI / 2, -3, 3.2); // west glass, wide door gap south
      // big black/gold desk facing south + boss chair + monitors
      addBox(hq, 3.6, 0.14, 1.5, "#17171c", 16.5, 0.78, -12.9, { collide: true, tex: "marble", rough: 0.3, shadow: false });
      addBox(hq, 3.6, 0.66, 0.12, "#f5c542", 16.5, 0.4, -12.2, { shadow: false, rough: 0.35, metal: 0.6 });
      for (const sx of [-1, 1]) addBox(hq, 0.14, 0.78, 1.3, "#334155", 16.5 + sx * 1.65, 0.39, -12.9, { shadow: false, rough: 0.4, metal: 0.6 });
      addBox(hq, 0.85, 0.52, 0.06, "#7dd3fc", 15.9, 1.2, -13.15, { shadow: false, tex: "screen", rough: 0.15 });
      addBox(hq, 0.85, 0.52, 0.06, "#f5c542", 17.15, 1.2, -13.15, { shadow: false, tex: "screen", rough: 0.15 });
      hqChair(hq, 16.5, -14, 0, "#17171c");
      hqChair(hq, 15.6, -11.6, Math.PI, "#7c3aed");
      hqChair(hq, 17.4, -11.6, Math.PI, "#db2777");
      sign(["✿ G-Dragon 老闆專屬辦公室", "BOSS OFFICE・全公司決策中心"], "#17171c", "#f5c542", 16.5, 3.1, -14.72, 8.6, 0, 0.28, hq);
      // daisy art + bookshelf + wardrobe along the east wall
      for (let i = 0; i < 3; i++)
        addBox(hq, 0.07, 1.7, 1.35, ["#ec6fa5", "#17171c", "#fff7f0"][i]!, 21.72, 1.9, -13.4 + i * 1.7, { shadow: false, tex: "floral", accent: "#ffffff" });
      addBox(hq, 0.5, 2.2, 3.4, "#3f3a33", 21.55, 1.1, -8.6, { collide: true, tex: "wood", repeat: 2, shadow: false });
      for (let i = 0; i < 6; i++)
        addBox(hq, 0.34, 0.5, 0.16, ["#db2777", "#2563eb", "#f5c542", "#0f766e", "#7c3aed", "#b45309"][i]!, 21.42, 1.55, -9.9 + i * 0.42, { shadow: false });
      addBox(hq, 1.9, 2.3, 0.65, "#17171c", 12.3, 1.15, -14.55, { collide: true, tex: "panel", repeat: 2, shadow: false });
      // lounge sofa set + small meeting table
      addBox(hq, 2.9, 0.55, 1.0, "#f7a8c4", 13.6, 0.42, -7.6, { collide: true, tex: "fabric", shadow: false });
      addBox(hq, 2.9, 0.55, 0.26, "#f7a8c4", 13.6, 0.85, -8.05, { shadow: false, tex: "fabric" });
      addBox(hq, 1.5, 0.1, 0.8, "#ffffff", 13.6, 0.42, -6.5, { collide: true, tex: "marble", rough: 0.3, shadow: false });
      addCyl(hq, 0.95, 0.95, 0.1, "#17171c", 19.3, 0.76, -7.6, { collide: true, rough: 0.4, shadow: false });
      addCyl(hq, 0.09, 0.09, 0.72, "#475569", 19.3, 0.36, -7.6, { shadow: false, rough: 0.4, metal: 0.7 });
      hqChair(hq, 18.2, -7.6, Math.PI / 2, "#334155");
      hqChair(hq, 20.4, -7.6, -Math.PI / 2, "#334155");
      hqChair(hq, 19.3, -6.5, Math.PI, "#334155");
    }
    // ---- central core: elevators + stairs (walk around it) ----
    {
      addBox(hq, 6.4, 3.4, 4.2, "#e8e2d4", 0, 1.7, -2.2, { collide: true, tex: "panel", repeat: 3, shadow: false });
      for (const ex of [-1.7, 1.7]) {
        addBox(hq, 1.5, 2.5, 0.1, "#94a3b8", ex, 1.25, -0.05, { shadow: false, rough: 0.3, metal: 0.75 });
        addBox(hq, 0.06, 2.5, 0.12, "#334155", ex, 1.25, -0.03, { shadow: false });
        addBox(hq, 0.5, 0.22, 0.06, "#f5c542", ex, 2.75, -0.03, { shadow: false });
      }
      sign(["電梯・樓梯 CORE", "總部大樓垂直動線"], "#17171c", "#ffffff", 0, 3.15, -0.02, 4.4, 0, 0.3, hq);
      for (let i = 0; i < 5; i++) // stair flight visual on the core's west face
        addBox(hq, 0.85, 0.16, 0.62, "#cbd5e1", -3.65, 0.28 + i * 0.34, -3.6 + i * 0.62, { shadow: false, rough: 0.5 });
    }
    // ---- glass board room (east), walk-in; west side is the PR dept ----
    const meetingRoom = (cx: number, label: string, en: string) => {
      glassWall(cx, -4.6, 6.4, 0, 0, 2.8);
      glassWall(cx, 1.2, 6.4, 0, 0, 2.8);
      addBox(hq, 3.6, 0.12, 1.5, "#ffffff", cx, 0.76, -1.7, { collide: true, tex: "marble", rough: 0.3, shadow: false });
      for (let i = 0; i < 3; i++) {
        hqChair(hq, cx - 1.3 + i * 1.3, -0.65, Math.PI, "#334155");
        hqChair(hq, cx - 1.3 + i * 1.3, -2.75, 0, "#475569");
      }
      addBox(hq, 2.8, 1.5, 0.08, "#17171c", cx, 1.8, -4.35, { shadow: false, tex: "screen", rough: 0.2 });
      sign([label, en], "#17171c", "#f5c542", cx, 3.15, 1.25, 4.2, 0, 0.3, hq);
    };
    meetingRoom(7.4, "董事會議室", "BOARD ROOM");
    // ---- phone booths + print/archive (centre band) ----
    for (const bx of [-9.6, -7.9]) {
      addBox(hq, 1.35, 2.5, 1.35, "#334155", bx, 1.25, 3.1, { collide: true, tex: "panel", repeat: 1, shadow: false });
      addBox(hq, 0.9, 1.7, 0.07, "#bae6fd", bx, 1.35, 3.8, { shadow: false, tex: "screen", rough: 0.15 });
    }
    sign(["電話亭 PHONE BOOTH"], "#334155", "#ffffff", -8.75, 2.75, 3.85, 3.2, 0, 0.34, hq);
    addBox(hq, 2.2, 1.15, 0.85, "#e8eef4", 8.2, 0.58, 3.1, { collide: true, tex: "panel", repeat: 2, shadow: false }); // printer/copier
    addBox(hq, 0.8, 0.4, 0.06, "#7dd3fc", 8.2, 1.32, 3.1, { shadow: false, tex: "screen", rough: 0.15 });
    addBox(hq, 0.5, 2.1, 2.6, "#94a3b8", 10.35, 1.05, 3.1, { collide: true, tex: "panel", repeat: 2, shadow: false }); // archive shelves
    sign(["影印・檔案區 PRINT & ARCHIVE"], "#475569", "#ffffff", 9.3, 2.6, 3.9, 4.4, 0, 0.3, hq);
    // ---- restrooms (west) + server/IT room (east), both walk-in ----
    {
      glassWall(-8.75, 10.6, 3.6, 0, 0, 2.6);
      addBox(hq, 0.09, 2.9, 5.6, "#bae6fd", -6.9, 1.45, 7.8, { collide: true, rough: 0.12, shadow: false });
      for (let i = 0; i < 3; i++) {
        addBox(hq, 1.05, 2.0, 0.09, "#e2e8f0", -9.9, 1.0, 6.1 + i * 1.55, { shadow: false, tex: "tile", repeat: 1 });
        addBox(hq, 0.55, 0.62, 0.7, "#ffffff", -10.35, 0.31, 6.1 + i * 1.55, { collide: true, rough: 0.3, shadow: false });
      }
      addBox(hq, 2.6, 0.85, 0.55, "#f8fafc", -8.6, 0.43, 5.35, { collide: true, tex: "tile", repeat: 2, shadow: false });
      addBox(hq, 2.6, 1.1, 0.06, "#bae6fd", -8.6, 1.7, 5.1, { shadow: false, rough: 0.12, metal: 0.4 });
      sign(["洗手間 RESTROOM"], "#0891b2", "#ffffff", -8.75, 2.9, 10.65, 3.4, 0, 0.34, hq);
    }
    {
      glassWall(8.75, 10.6, 3.6, 0, 0, 2.6);
      addBox(hq, 0.09, 2.9, 5.6, "#bae6fd", 6.9, 1.45, 7.8, { collide: true, rough: 0.12, shadow: false });
      for (let i = 0; i < 3; i++) {
        addBox(hq, 0.85, 2.2, 0.7, "#1e293b", 10.25, 1.1, 6.2 + i * 1.5, { collide: true, tex: "panel", repeat: 1, shadow: false });
        addBox(hq, 0.06, 0.5, 0.5, i % 2 ? "#22c55e" : "#f5c542", 9.8, 1.6, 6.2 + i * 1.5, { shadow: false });
      }
      addBox(hq, 2.4, 0.1, 0.9, "#334155", 8.4, 0.74, 5.6, { collide: true, rough: 0.45, shadow: false });
      addBox(hq, 0.7, 0.45, 0.05, "#7dd3fc", 8.4, 1.1, 5.45, { shadow: false, tex: "screen", rough: 0.15 });
      sign(["機房・IT SERVER"], "#1e293b", "#7dd3fc", 8.75, 2.9, 10.65, 3.4, 0, 0.34, hq);
    }
    // ---- pantry / staff cafeteria (centre-south) ----
    {
      addBox(hq, 11, 0.04, 5.8, "#fdeeda", 0, 0.14, 7.6, { shadow: false, tex: "rug", accent: "#db2777" });
      // Split counter with a centre walk-through gap on the main corridor.
      for (const sx of [-1, 1]) {
        addBox(hq, 3.2, 0.95, 0.95, "#17171c", sx * 2.7, 0.48, 4.95, { collide: true, rough: 0.45, shadow: false });
        addBox(hq, 3.4, 0.1, 1.1, "#f5c542", sx * 2.7, 1.0, 4.95, { shadow: false });
      }
      addBox(hq, 0.85, 1.5, 0.7, "#c7ccd4", -4.6, 0.75, 4.95, { collide: true, rough: 0.3, metal: 0.7, shadow: false }); // fridge
      addBox(hq, 0.7, 0.85, 0.6, "#7c2d12", 3.2, 1.45, 4.95, { shadow: false, rough: 0.5 }); // coffee machine
      addBox(hq, 0.55, 0.35, 0.05, "#f5c542", 3.2, 1.55, 5.28, { shadow: false });
      sign(["茶水間・員工餐廳 PANTRY", "咖啡・微波・員工休息"], "#7c2d12", "#ffffff", 0, 2.7, 4.6, 6.4, 0, 0.3, hq);
      for (const [tx, tz] of [[-4.2, 7.6], [4.2, 7.6], [-4.2, 9.8]] as const) {
        addCyl(hq, 0.85, 0.85, 0.09, "#ffffff", tx, 0.74, tz, { collide: true, tex: "marble", rough: 0.3, shadow: false });
        addCyl(hq, 0.08, 0.08, 0.7, "#475569", tx, 0.35, tz, { shadow: false, rough: 0.4, metal: 0.7 });
        hqChair(hq, tx - 1.15, tz, Math.PI / 2, "#db2777");
        hqChair(hq, tx + 1.15, tz, -Math.PI / 2, "#7c3aed");
        hqChair(hq, tx, tz + 1.15, Math.PI, "#0f766e");
      }
      addBox(hq, 3.2, 0.55, 1.0, "#f7a8c4", 4.6, 0.42, 10.1, { collide: true, tex: "fabric", shadow: false });
      addBox(hq, 3.2, 0.55, 0.26, "#f7a8c4", 4.6, 0.85, 10.5, { shadow: false, tex: "fabric" });
    }
    } // end HQ interior group (hq = hqInterior above)
    // ---- Factory logistics yard (north of the independent factory) ----
    const yard = groupAt(15, -52); // rendered centre (45, -156)
    logisticsGroup = yard;
    addBox(yard, 84, 0.06, 40, "#9aa5b1", 0, 0.03, 0, { tex: "concrete", repeat: 8, rough: 0.9 });
    for (let i = 0; i < 6; i++)
      addBox(yard, 0.18, 0.02, 13, YELLOW, -30 + i * 7, 0.075, 11, { shadow: false, rough: 0.9 });
    sign(["獨立製造廠・全球物流區", "陸運車隊・空運・貨櫃海運 → 世界分店"], BLUE, "#ffffff", 0, 6.4, 19.5, 20, 0, 0.24, yard);
    for (const sx of [-9, 9]) addCyl(yard, 0.14, 0.18, 6.4, "#475569", sx, 3.2, 19.5, { collide: true, rough: 0.4, metal: 0.7 });
    const truckTex = cisTex("全球物流・送往全部分店");
    const cisTruck = (x: number, z: number, ry: number, container?: string) => {
      const t = new THREE.Group();
      t.position.set(x, 0, z); t.rotation.y = ry;
      yard.add(t);
      if (container) {
        addBox(t, 2.5, 2.6, 7.2, container, 0, 2.15, -1.1, { collide: true, tex: "panel", repeat: 3, rough: 0.55 });
        addBox(t, 2.4, 0.35, 7.6, "#334155", 0, 0.75, -1.1, { rough: 0.6 });
      } else {
        addBox(t, 2.5, 2.6, 6.2, "#f8fafc", 0, 1.95, -0.7, { collide: true, tex: "panel", repeat: 3, rough: 0.45 });
        addBox(t, 2.54, 0.5, 6.24, PINK, 0, 1.05, -0.7, { shadow: false, rough: 0.5 });
        addBox(t, 2.54, 0.18, 6.24, YELLOW, 0, 1.42, -0.7, { shadow: false });
      }
      addBox(t, 2.3, 1.7, 1.9, BLUE, 0, 1.25, 3.35, { collide: true, rough: 0.4, metal: 0.3 });
      addBox(t, 2.05, 0.85, 0.08, "#22364a", 0, 1.62, 4.32, { rough: 0.15, metal: 0.5 });
      for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.35),
          new THREE.MeshBasicMaterial({ map: truckTex, transparent: true }));
        side.position.set(sx * 1.27, container ? 2.3 : 2.45, container ? -1.1 : -0.7);
        side.rotation.y = sx * Math.PI / 2;
        t.add(side);
      }
      for (const sx of [-1, 1]) for (const sz of [-3.2, -1.6, 3.2]) {
        const wheel = addCyl(t, 0.48, 0.48, 0.3, "#111827", sx * 1.12, 0.48, sz, { rough: 0.9 });
        wheel.rotation.z = Math.PI / 2;
      }
      return t;
    };
    cisTruck(-26, 11, 0); cisTruck(-19, 11, 0); cisTruck(-12, 11, 0);
    cisTruck(2, 11, 0, "#db2777"); // CIS container truck
    sign(["陸運車隊 CIS", "運輸車送往全部分店"], BLUE, "#ffffff", -19, 4.6, 16.5, 9, 0, 0.28, yard);
    // cargo plane (G-Dragon AIR)
    const plane = new THREE.Group();
    plane.position.set(-24, 0, -9); plane.rotation.y = 0.5;
    yard.add(plane);
    const fus = addCyl(plane, 1.7, 1.7, 24, "#f8fafc", 0, 2.6, 0, { collide: true, seg: 20, rough: 0.35, metal: 0.3 });
    fus.rotation.x = Math.PI / 2;
    const nose = part(plane, sphGeo(1.7, 20, 14), mat("#f8fafc", 0.35), 0, 2.6, 12);
    nose.scale.set(1, 1, 1.5);
    addBox(plane, 2.2, 0.9, 0.14, "#22364a", 0, 3.3, 13.2, { shadow: false, rough: 0.15 });
    addBox(plane, 21, 0.2, 3.4, "#e8eef4", 0, 2.1, 0.5, { rough: 0.4, metal: 0.3 });
    addBox(plane, 21.2, 0.24, 0.5, PINK, 0, 2.1, 2.1, { shadow: false });
    addBox(plane, 8, 0.18, 2.2, "#e8eef4", 0, 3.4, -11.4, { rough: 0.4 });
    addBox(plane, 0.24, 4.2, 3, BLUE, 0, 5.2, -11.6, { rough: 0.45 });
    addBox(plane, 0.28, 1, 3.1, YELLOW, 0, 6.6, -11.6, { shadow: false });
    for (const sx of [-1, 1]) {
      const eng = addCyl(plane, 0.85, 0.85, 2.6, "#334155", sx * 5.5, 1.25, 1.8, { seg: 16, rough: 0.4, metal: 0.5 });
      eng.rotation.x = Math.PI / 2;
      const side = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.9),
        new THREE.MeshBasicMaterial({ map: cisTex("G-Dragon AIR 空運"), transparent: true }));
      side.position.set(sx * 1.72, 2.85, 1);
      side.rotation.y = sx * Math.PI / 2;
      plane.add(side);
      addCyl(plane, 0.09, 0.09, 1.4, "#475569", sx * 1.2, 0.7, 6, { rough: 0.4, metal: 0.7 });
      const w = addCyl(plane, 0.42, 0.42, 0.28, "#111827", sx * 1.2, 0.42, 6, { rough: 0.9 });
      w.rotation.z = Math.PI / 2;
    }
    sign(["空運 G-Dragon AIR", "貨機送往亞洲・大洋洲分店"], "#1e3a5f", "#ffffff", -24, 5.2, 3.5, 11, 0, 0.28, yard);
    // CIS containers + gantry crane
    const contCols = ["#db2777", "#17171c", "#f7a8c4", "#f5c542", "#0f766e", "#fff7f0"];
    for (let i = 0; i < 6; i++) {
      const cx = 16 + (i % 3) * 7, cz = -12 + Math.floor(i / 3) * 4.2;
      addBox(yard, 6.2, 2.6, 2.5, contCols[i]!, cx, 1.3, cz, { collide: true, tex: "panel", repeat: 3, rough: 0.55 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4),
        new THREE.MeshBasicMaterial({ map: truckTex, transparent: true }));
      face.position.set(cx, 1.45, cz + 1.27);
      yard.add(face);
      if (i % 2 === 0) addBox(yard, 6.2, 2.6, 2.5, contCols[(i + 3) % 6]!, cx, 3.9, cz, { tex: "panel", repeat: 3, rough: 0.55 });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addBox(yard, 0.45, 11, 0.45, "#b45309", 23 + sx * 11, 5.5, -10 + sz * 4.5, { collide: true, rough: 0.5, metal: 0.5 });
    addBox(yard, 23, 0.7, 0.7, "#b45309", 23, 11.2, -10, { rough: 0.5, metal: 0.5 });
    addBox(yard, 0.7, 0.7, 9.5, "#92400e", 23, 10.6, -10, { rough: 0.5, metal: 0.5 });
    addBox(yard, 6.2, 2.6, 2.5, "#db2777", 23, 7.6, -10, { tex: "panel", repeat: 3, rough: 0.55 });
    sign(["貨櫃海運 CIS", "貨櫃送往歐洲・美洲分店"], "#7c2d12", "#ffffff", 23, 5.4, -3.2, 11, 0, 0.28, yard);
    // factory north facade GD band + sign
    const fac = new THREE.Group();
    fac.position.set(0, 0, 35.4); // on the factory north wall (rendered z ≈ -120.6)
    yard.add(fac);
    addBox(fac, 86, 1.1, 0.3, PINK, 0, 7.6, 0, { shadow: false, rough: 0.55 });
    addBox(fac, 86, 0.28, 0.32, YELLOW, 0, 6.9, 0, { shadow: false });
    sign(["✿ 獨立製造廠 G-Dragon FACTORY", "設計・開發・生產・製造・測試"], BLUE, "#f5c542", 0, 9.6, -0.3, 30, Math.PI, 0.24, fac);

    // ---- Independent factory: brand-new campus map (north, own grounds) ----
    // A separate map you select and travel to for inspection/experience:
    // gated grounds, production hall with the five departments, finished-
    // goods warehouse, CIS logistics yard, staff parking and guard booth.
    // GD series exterior (cream + pink band + black sign + gold trim).
    {
      const fac = groupAt(0, -78.33); // rendered centre (0, -235)
      factoryCampusGroup = fac;
      addBox(fac, 150, 0.06, 86, "#9aa5b1", 0, 0.03, 0, { tex: "concrete", repeat: 14, rough: 0.9, shadow: false });
      addBox(fac, 150, 0.04, 10, "#7fb069", 0, 0.05, 38, { tex: "grass", repeat: 12, rough: 1, shadow: false });
      // perimeter fence with a south gate gap
      const fence = (x: number, z: number, len: number, ry: number) => {
        const f = new THREE.Group(); f.position.set(x, 0, z); f.rotation.y = ry; fac.add(f);
        addBox(f, len, 0.09, 0.09, "#475569", 0, 2.15, 0, { shadow: false, rough: 0.4, metal: 0.7 });
        addBox(f, len, 0.09, 0.09, "#475569", 0, 0.55, 0, { shadow: false, rough: 0.4, metal: 0.7 });
        addBox(f, len, 2.2, 0.06, "#cbd5e1", 0, 1.1, 0, { collide: true, rough: 0.5, metal: 0.5, shadow: false });
      };
      fence(0, -42, 148, 0);
      fence(-74, 0, 84, Math.PI / 2);
      fence(74, 0, 84, Math.PI / 2);
      fence(-40, 42, 68, 0);
      fence(40, 42, 68, 0);
      // gate arch + guard booth + flags
      for (const sx of [-1, 1]) addCyl(fac, 0.16, 0.2, 6.4, "#334155", sx * 6.4, 3.2, 42, { collide: true, rough: 0.4, metal: 0.7 });
      addBox(fac, 14.5, 1.5, 0.4, BLUE, 0, 6.2, 42, { tex: "panel", repeat: 4, rough: 0.5 });
      sign(["✿ 獨立製造廠 G-Dragon FACTORY", "全新廠區・設計・開發・生產・製造・測試"], BLUE, "#f5c542", 0, 6.2, 42.25, 13.5, 0, 0.24, fac);
      addBox(fac, 2.6, 2.7, 2.6, "#fff7f0", 9.5, 1.35, 40.5, { collide: true, tex: "speckle", repeat: 2, shadow: false });
      addBox(fac, 3.0, 0.22, 3.0, PINK, 9.5, 2.85, 40.5, { shadow: false });
      addBox(fac, 2.2, 1.0, 0.08, "#bae6fd", 9.5, 1.75, 41.85, { shadow: false, tex: "screen", rough: 0.15 });
      sign(["警衛亭 GUARD"], "#17171c", "#ffffff", 9.5, 3.25, 41.9, 2.6, 0, 0.36, fac);
      for (const fx of [-12, 12]) {
        addCyl(fac, 0.05, 0.07, 8, "#c7ccd4", fx, 4, 40, { collide: true, rough: 0.3, metal: 0.85 });
        sign(["G-Dragon", "FACTORY ✿"], BLUE, YELLOW, fx + 0.85, 6.7, 40, 1.7, 0, 1.05, fac);
      }
      // main road from gate to hall + safety walkways
      addBox(fac, 9, 0.03, 36, "#4b5563", 0, 0.07, 24, { tex: "asphalt", repeat: 6, rough: 0.95, shadow: false });
      for (let i = 0; i < 6; i++) addBox(fac, 0.22, 0.02, 2.4, "#f8fafc", 0, 0.09, 10 + i * 5.6, { shadow: false });
      // ---- production hall: x[-58,18] z[-34,6], open south roller doors ----
      const hall = new THREE.Group(); fac.add(hall);
      addBox(hall, 76, 0.1, 40, "#c3ccd6", -20, 0.08, -14, { tex: "concrete", repeat: 12, rough: 0.55, shadow: false });
      addBox(hall, 76, 7, 0.4, "#fff7f0", -20, 3.5, -34, { collide: true, tex: "panel", repeat: 14, rough: 0.6, shadow: false });
      addBox(hall, 0.4, 7, 40, "#fff7f0", -58, 3.5, -14, { collide: true, tex: "panel", repeat: 8, rough: 0.6, shadow: false });
      addBox(hall, 0.4, 7, 40, "#fff7f0", 18, 3.5, -14, { collide: true, tex: "panel", repeat: 8, rough: 0.6, shadow: false });
      // south wall segments with three wide open roller-door gaps
      for (const [sx, sw] of [[-53.5, 9], [-35, 12], [-15, 12], [5, 12], [15.5, 5]] as const)
        addBox(hall, sw, 7, 0.4, "#fff7f0", sx, 3.5, 6, { collide: true, tex: "panel", repeat: 4, rough: 0.6, shadow: false });
      for (const dx of [-45, -25, -5]) { // rolled-up shutter above each gap
        addBox(hall, 8, 1.1, 0.3, "#94a3b8", dx, 6.35, 6.1, { tex: "panel", repeat: 3, rough: 0.45, metal: 0.6, shadow: false });
        addBox(hall, 8.2, 0.35, 0.34, YELLOW, dx, 5.65, 6.1, { shadow: false });
      }
      addBox(hall, 76.4, 1.0, 40.4, PINK, -20, 5.6, -14, { shadow: false, rough: 0.55 });
      addBox(hall, 76.4, 0.26, 40.4, YELLOW, -20, 4.95, -14, { shadow: false });
      addBox(hall, 77, 0.55, 41, "#334155", -20, 7.25, -14, { rough: 0.6 }); // roof parapet slab edge
      for (let i = 0; i < 6; i++) // skylight strips + trusses (no solid roof: daylight in)
        addBox(hall, 72, 0.18, 1.1, "#bae6fd", -20, 7.05, -30 + i * 6.4, { shadow: false, tex: "screen", rough: 0.2 });
      sign(["✿ 生產大樓 PRODUCTION HALL", "設計部・開發部・生產部・製造部・測試部"], BLUE, "#f5c542", -20, 6.6, 6.35, 34, 0, 0.22, hall);
      for (let i = 0; i < 8; i++) // clerestory windows north wall inside
        addBox(hall, 6.5, 1.6, 0.08, "#bae6fd", -52 + i * 9.2, 5.9, -33.75, { shadow: false, tex: "screen", rough: 0.15 });
      // five department stations along the north wall
      const facDepts = [
        { x: -50, name: "設計部", en: "DESIGN", color: "#7c3aed" },
        { x: -35, name: "開發部", en: "DEVELOPMENT", color: "#2563eb" },
        { x: -20, name: "生產部", en: "PRODUCTION", color: "#b45309" },
        { x: -5, name: "製造部", en: "MANUFACTURING", color: "#0f766e" },
        { x: 10, name: "測試部", en: "TESTING", color: "#be123c" },
      ];
      facDepts.forEach((d, di) => {
        const g = new THREE.Group(); g.position.set(d.x, 0, -29); hall.add(g);
        addBox(g, 12.6, 0.04, 8.6, d.color, 0, 0.14, 0.6, { shadow: false, tex: "rug", accent: "#ffffff", rough: 0.95 });
        addBox(g, 7.5, 0.95, 1.5, "#e8e4da", 0, 0.48, 0.8, { collide: true, tex: "speckle", repeat: 3, rough: 0.55, shadow: false });
        addBox(g, 7.7, 0.1, 1.7, "#cfa878", 0, 1.0, 0.8, { tex: "wood", shadow: false });
        addBox(g, 8.5, 3.1, 0.55, d.color, 0, 1.55, -2.2, { collide: true, tex: "panel", repeat: 3, rough: 0.55, shadow: false });
        addBox(g, 2.2, 1.25, 0.08, "#7dd3fc", -2.2, 2.1, -1.88, { shadow: false, tex: "screen", rough: 0.15 });
        sign([d.name, d.en], d.color, "#ffffff", 1.8, 3.6, -1.9, 4.6, 0, 0.34, g);
        if (di === 0) { // design: drafting tables + model chairs
          for (const tx of [2.6, 4.4]) {
            const dt2 = addBox(g, 1.6, 0.08, 1.1, "#ffffff", tx, 1.15, 0.8, { tex: "speckle", shadow: false });
            dt2.rotation.x = -0.3;
          }
          addBox(g, 0.8, 0.9, 0.8, "#db2777", -4.6, 0.45, 0.6, { collide: true, tex: "fabric", shadow: false });
        } else if (di === 1) { // development: prototype frames + parts bins
          for (let i = 0; i < 4; i++)
            addBox(g, 0.7, 0.45, 0.55, ["#c7ccd4", "#8b98a5", "#d6b48c", "#94a3b8"][i]!, 2.2 + i * 0.95, 1.28, 0.8, { shadow: false, rough: 0.45, metal: 0.5 });
          addBox(g, 1.1, 1.5, 0.7, "#2563eb", -4.8, 0.75, 0.4, { collide: true, tex: "panel", repeat: 1, shadow: false });
        } else if (di === 2) { // production: CNC machines + board stacks
          for (const mx of [2.8, 5.2])
            addBox(g, 2.0, 1.7, 1.5, "#5b6672", mx, 0.85, -0.6, { collide: true, rough: 0.4, metal: 0.6, shadow: false });
          for (let i = 0; i < 4; i++)
            addBox(g, 2.4, 0.12, 1.0, "#e3c493", -4.4, 0.35 + i * 0.16, 0.7, { tex: "wood", shadow: false });
        } else if (di === 3) { // manufacturing: flat-pack stacks + packing bench
          for (let i = 0; i < 4; i++)
            addBox(g, 2.2, 0.28, 1.3, i % 2 ? "#d6b48c" : "#c8a06e", 3.6, 0.32 + i * 0.3, 0.7, { collide: i === 0, tex: "cardboard", shadow: false });
          addBox(g, 1.4, 1.1, 0.9, "#0f766e", -4.7, 0.55, 0.5, { collide: true, tex: "panel", repeat: 1, shadow: false });
        } else { // testing: press rig + gauge + test chairs
          addBox(g, 2.0, 2.6, 1.2, "#374151", 3.4, 1.3, -0.5, { collide: true, rough: 0.45, metal: 0.55, shadow: false });
          addBox(g, 1.5, 0.4, 0.9, "#f7c948", 3.4, 2.2, -0.5, { shadow: false });
          addCyl(g, 0.38, 0.38, 0.09, "#ffffff", 3.4, 2.95, 0.15, { shadow: false, rough: 0.3 }).rotation.x = Math.PI / 2;
          sign(["承重測試中"], "#be123c", "#ffffff", 3.4, 3.6, 0.4, 2.6, 0, 0.38, g);
          addBox(g, 0.75, 0.95, 0.75, "#fda4af", -4.5, 0.48, 0.6, { collide: true, tex: "fabric", shadow: false });
        }
      });
      // conveyor line across the hall with moving flat-pack boxes
      addBox(hall, 68, 0.16, 1.5, "#2b3440", -20, 0.85, -17, { collide: true, rough: 0.5, metal: 0.4, shadow: false });
      for (let i = 0; i < 10; i++) addBox(hall, 0.16, 0.85, 1.3, "#5b6672", -52 + i * 7.2, 0.43, -17, { shadow: false, rough: 0.45, metal: 0.6 });
      sign(["輸送帶 CONVEYOR", "平板包裝 → 成品倉庫 → 物流出貨"], "#334155", "#ffffff", -20, 3.1, -18.6, 13, 0, 0.26, hall);
      for (let i = 0; i < 8; i++) {
        const bx = new THREE.Mesh(boxGeo(2.0, 0.5, 1.15), mat(i % 2 ? "#d6b48c" : "#c8a06e", 0.95, "cardboard"));
        bx.position.set(-50 + i * 8.4, 1.2, -17);
        hall.add(bx);
        factoryCampusBoxes.push(bx);
      }
      // raw-material racks west + pallet stacks + forklift
      for (let r = 0; r < 3; r++) {
        const rx = -54 + r * 0.1, rz = -11 + r * 4.6;
        addBox(hall, 3.2, 4.4, 1.1, "#b45309", rx, 2.2, rz, { collide: true, tex: "panel", repeat: 2, rough: 0.6, shadow: false });
        for (let lvl = 0; lvl < 3; lvl++)
          addBox(hall, 2.9, 0.55, 0.85, lvl % 2 ? "#d6b48c" : "#e3c493", rx, 0.75 + lvl * 1.35, rz + 0.75, { tex: "cardboard", shadow: false });
      }
      sign(["原料倉 RAW MATERIALS"], "#92400e", "#ffffff", -54, 5.1, -3.4, 6.4, 0, 0.3, hall);
      for (const [px, pz] of [[-38, -6], [-24, -5], [2, -7], [12, -13]] as const)
        for (let i = 0; i < 3; i++)
          addBox(hall, 2.3, 0.42, 1.5, i % 2 ? "#d6b48c" : "#c8a06e", px, 0.35 + i * 0.45, pz, { collide: i === 0, tex: "cardboard", shadow: false });
      { // forklift
        const fk = new THREE.Group(); fk.position.set(-12, 0, -10.5); fk.rotation.y = 0.5; hall.add(fk);
        addBox(fk, 1.15, 0.85, 2.2, "#f7c948", 0, 0.62, 0, { collide: true, rough: 0.45, metal: 0.4, shadow: false });
        addBox(fk, 1.05, 0.12, 1.1, "#334155", 0, 1.95, -0.25, { shadow: false });
        for (const sx of [-1, 1]) {
          addBox(fk, 0.09, 1.9, 0.09, "#334155", sx * 0.48, 1.0, -0.72, { shadow: false });
          addBox(fk, 0.09, 2.5, 0.12, "#475569", sx * 0.42, 1.25, 1.18, { shadow: false, rough: 0.4, metal: 0.7 });
          addBox(fk, 0.14, 0.06, 1.15, "#94a3b8", sx * 0.42, 0.16, 1.75, { shadow: false, metal: 0.7 });
        }
        addBox(fk, 1.5, 0.65, 1.1, "#d6b48c", 0, 0.52, 1.85, { tex: "cardboard", shadow: false });
      }
      // factory office + staff rest room (glass, south-west inside hall)
      addBox(hall, 13, 0.04, 7.5, "#fdeeda", -50.5, 0.14, 1.8, { shadow: false, tex: "rug", accent: "#17171c" });
      addBox(hall, 5.2, 0.12, 1.6, "#17171c", -52, 0.76, 0.4, { collide: true, tex: "marble", rough: 0.3, shadow: false });
      addBox(hall, 1.1, 0.65, 0.07, "#7dd3fc", -52, 1.2, 0.1, { shadow: false, tex: "screen", rough: 0.15 });
      addBox(hall, 3.2, 0.55, 1.05, "#f7a8c4", -47.5, 0.42, 3.6, { collide: true, tex: "fabric", shadow: false });
      addBox(hall, 3.2, 0.55, 0.26, "#f7a8c4", -47.5, 0.85, 4.05, { shadow: false, tex: "fabric" });
      sign(["廠務辦公室・員工休息室", "FACTORY OFFICE & REST ROOM"], "#17171c", "#ffffff", -50.5, 3.2, 5.6, 8.5, 0, 0.28, hall);
      // QC lab glass room (south-east inside hall)
      addBox(hall, 9, 0.04, 7.5, "#ffe4ef", 12.5, 0.14, 1.8, { shadow: false, tex: "rug", accent: "#be123c" });
      addBox(hall, 4.6, 0.95, 1.4, "#f8fafc", 12.5, 0.48, 0.6, { collide: true, tex: "speckle", repeat: 2, rough: 0.4, shadow: false });
      addBox(hall, 1.3, 0.8, 0.07, "#fda4af", 11.6, 1.35, 0.35, { shadow: false, tex: "screen", rough: 0.15 });
      addBox(hall, 0.9, 1.5, 0.8, "#374151", 15.6, 0.75, 2.8, { collide: true, tex: "panel", repeat: 1, shadow: false });
      sign(["品管實驗室 QC LAB", "甲醛檢測・承重抽檢"], "#be123c", "#ffffff", 12.5, 3.2, 5.6, 7.5, 0, 0.28, hall);
      // ---- finished-goods warehouse (east building, walk-in racks) ----
      const wh2 = new THREE.Group(); fac.add(wh2);
      addBox(wh2, 34, 0.1, 30, "#c3ccd6", 42, 0.08, -16, { tex: "concrete", repeat: 8, rough: 0.55, shadow: false });
      addBox(wh2, 34, 6.4, 0.4, "#e8eef4", 42, 3.2, -31, { collide: true, tex: "panel", repeat: 8, rough: 0.6, shadow: false });
      addBox(wh2, 0.4, 6.4, 30, "#e8eef4", 25, 3.2, -16, { collide: true, tex: "panel", repeat: 6, rough: 0.6, shadow: false });
      addBox(wh2, 0.4, 6.4, 30, "#e8eef4", 59, 3.2, -16, { collide: true, tex: "panel", repeat: 6, rough: 0.6, shadow: false });
      for (const [sx, sw] of [[29, 8], [42, 10], [55, 8]] as const)
        addBox(wh2, sw, 6.4, 0.4, "#e8eef4", sx, 3.2, -1, { collide: true, tex: "panel", repeat: 3, rough: 0.6, shadow: false });
      addBox(wh2, 34.4, 0.95, 30.4, PINK, 42, 5.15, -16, { shadow: false, rough: 0.55 });
      addBox(wh2, 34.4, 0.24, 30.4, YELLOW, 42, 4.55, -16, { shadow: false });
      addBox(wh2, 35, 0.5, 31, "#334155", 42, 6.65, -16, { rough: 0.6 });
      sign(["成品倉庫 WAREHOUSE", "平板包裝・待出貨"], BLUE, "#ffffff", 42, 5.9, -0.7, 16, 0, 0.26, wh2);
      for (let r = 0; r < 4; r++) {
        const rz = -26 + r * 6.2;
        addBox(wh2, 26, 4.6, 1.2, "#0f766e", 42, 2.3, rz, { collide: true, tex: "panel", repeat: 6, rough: 0.6, shadow: false });
        for (let i = 0; i < 6; i++)
          addBox(wh2, 3.4, 0.8, 0.95, i % 2 ? "#d6b48c" : "#c8a06e", 31.5 + i * 4.2, 1.0 + (i % 2) * 1.5, rz + 1.05, { tex: "cardboard", shadow: false });
      }
      // ---- logistics yard (south-east): CIS trucks + containers ----
      const truckTex2 = cisTex("全球物流・送往全部分店");
      const campusTruck = (x: number, z: number, container?: string) => {
        const t = new THREE.Group(); t.position.set(x, 0, z); fac.add(t);
        if (container) addBox(t, 2.5, 2.6, 7.2, container, 0, 2.15, -1.1, { collide: true, tex: "panel", repeat: 3, rough: 0.55, shadow: false });
        else {
          addBox(t, 2.5, 2.6, 6.2, "#f8fafc", 0, 1.95, -0.7, { collide: true, tex: "panel", repeat: 3, rough: 0.45, shadow: false });
          addBox(t, 2.54, 0.5, 6.24, PINK, 0, 1.05, -0.7, { shadow: false, rough: 0.5 });
          addBox(t, 2.54, 0.18, 6.24, YELLOW, 0, 1.42, -0.7, { shadow: false });
        }
        addBox(t, 2.3, 1.7, 1.9, BLUE, 0, 1.25, 3.35, { collide: true, rough: 0.4, metal: 0.3, shadow: false });
        addBox(t, 2.05, 0.85, 0.08, "#22364a", 0, 1.62, 4.32, { shadow: false, rough: 0.15, metal: 0.5 });
        for (const sx of [-1, 1]) {
          const side = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.35),
            new THREE.MeshBasicMaterial({ map: truckTex2, transparent: true }));
          side.position.set(sx * 1.27, container ? 2.3 : 2.45, container ? -1.1 : -0.7);
          side.rotation.y = sx * Math.PI / 2;
          t.add(side);
        }
        for (const sx of [-1, 1]) for (const sz of [-3.2, 3.2]) {
          const wheel = addCyl(t, 0.48, 0.48, 0.3, "#111827", sx * 1.12, 0.48, sz, { shadow: false, rough: 0.9 });
          wheel.rotation.z = Math.PI / 2;
        }
      };
      campusTruck(30, 12); campusTruck(38, 12); campusTruck(46, 12, "#db2777");
      sign(["物流出貨區 LOGISTICS", "CIS 車隊送往全部分店"], BLUE, "#ffffff", 38, 5.2, 18.5, 13, 0, 0.26, fac);
      const contCols2 = ["#db2777", "#17171c", "#f7a8c4", "#f5c542"];
      for (let i = 0; i < 4; i++) {
        const cx = 56 + (i % 2) * 7.5, cz = 6 + Math.floor(i / 2) * 4.4;
        addBox(fac, 6.2, 2.6, 2.5, contCols2[i]!, cx, 1.3, cz, { collide: true, tex: "panel", repeat: 3, rough: 0.55, shadow: false });
        const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4),
          new THREE.MeshBasicMaterial({ map: truckTex2, transparent: true }));
        face.position.set(cx, 1.45, cz + 1.27);
        fac.add(face);
      }
      sign(["貨櫃區 CONTAINERS", "海運送往歐洲・美洲分店"], "#7c2d12", "#ffffff", 59.5, 4.6, 14.5, 11, 0, 0.28, fac);
      // ---- staff parking (south-west) + canteen block ----
      addBox(fac, 42, 0.04, 20, "#4b5563", -42, 0.07, 24, { tex: "asphalt", repeat: 8, rough: 0.95, shadow: false });
      for (let i = 0; i <= 8; i++) addBox(fac, 0.16, 0.02, 6.2, "#f8fafc", -60 + i * 4.6, 0.09, 19, { shadow: false });
      const carCols2 = ["#334155", "#b91c1c", "#e2e8f0", "#1d4ed8", "#0f766e", "#f59e0b"];
      carCols2.forEach((cc, i) => {
        const cx = -57.7 + i * 4.6;
        addBox(fac, 1.85, 0.52, 4.4, cc, cx, 0.55, 19, { collide: true, rough: 0.32, metal: 0.55, shadow: false });
        addBox(fac, 1.62, 0.55, 2.2, "#22364a", cx, 1.08, 18.85, { shadow: false, rough: 0.12, metal: 0.5 });
        addBox(fac, 1.7, 0.09, 2.3, cc, cx, 1.4, 18.85, { shadow: false, rough: 0.32, metal: 0.55 });
      });
      sign(["員工停車場 PARKING"], "#334155", "#ffffff", -42, 3.4, 14.5, 9, 0, 0.3, fac);
      addBox(fac, 16, 3.6, 9, "#fff7f0", -42, 1.8, 34.5, { collide: true, tex: "speckle", repeat: 4, shadow: false });
      addBox(fac, 16.3, 0.7, 9.3, PINK, -42, 3.35, 34.5, { shadow: false });
      addBox(fac, 16.6, 0.4, 9.6, "#334155", -42, 3.85, 34.5, { shadow: false, rough: 0.6 });
      sign(["員工餐廳・宿舍 CANTEEN", "製造廠員工用餐休息"], "#7c2d12", "#ffffff", -42, 2.9, 29.9, 11, 0, 0.28, fac);
      // planters + daisy totem by the gate road
      for (const [px, pz] of [[-8, 30], [8, 30], [-8, 16], [8, 16]] as const) {
        addBox(fac, 2.4, 0.55, 0.9, "#b4653a", px, 0.28, pz, { collide: true, tex: "speckle", rough: 0.9, shadow: false });
        part(fac, sphGeo(0.55, 14, 10), mat("#3d9a4c", 0.95, "speckle"), px, 0.95, pz);
      }
    }
    for (let i = campusStart; i < colliders.length; i++) colliders[i]!.campus = true;
  }

  // ================= Celebrity endorsement ad surfaces =================
  // Typographic posters only (name + product + slogan) — no likeness/photos.
  const celebrityMats: THREE.MeshBasicMaterial[] = [];
  const celebritySurfaces: THREE.Mesh[] = [];
  let celebrityAdState: CelebrityAd | null = null;
  function celebrityTexture(ad: CelebrityAd, w: number, h: number): THREE.CanvasTexture {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = canvasContext(c);
    if (!ctx) return solidTexture(ad.color) as THREE.CanvasTexture;
    ctx.fillStyle = ad.color; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = shade(ad.color, 0.72);
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w * 0.72, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.5;
    drawDaisy(ctx, w * 0.1, h * 0.18, Math.min(w, h) * 0.09, "#ffffff", "#17171c");
    drawDaisy(ctx, w * 0.92, h * 0.62, Math.min(w, h) * 0.07, "#f7a8c4", "#17171c");
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const fit = (text: string, weight: number, size: number, maxW: number) => {
      let s2 = size;
      ctx.font = `${weight} ${s2}px "Noto Sans TC", "Arial Black", sans-serif`;
      const tw = ctx.measureText(text).width;
      if (tw > maxW) { s2 *= maxW / tw; ctx.font = `${weight} ${s2}px "Noto Sans TC", "Arial Black", sans-serif`; }
      return s2;
    };
    ctx.fillStyle = "#f5c542";
    fit(`${ad.city}店 明星代言`, 900, h * 0.085, w * 0.9);
    ctx.fillText(`${ad.city}店 明星代言`, w / 2, h * 0.13);
    ctx.fillStyle = "#ffffff";
    fit(ad.name, 900, h * 0.21, w * 0.92);
    ctx.fillText(ad.name, w / 2, h * 0.36);
    fit(`代言推薦・${ad.product}`, 800, h * 0.1, w * 0.9);
    ctx.fillText(`代言推薦・${ad.product}`, w / 2, h * 0.56);
    ctx.globalAlpha = 0.95;
    fit(ad.slogan, 700, h * 0.082, w * 0.9);
    ctx.fillText(ad.slogan, w / 2, h * 0.7);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#f5c542"; ctx.fillRect(0, h * 0.84, w, h * 0.16);
    ctx.fillStyle = "#17171c";
    fit("G-Dragon FURNITURE", 900, h * 0.095, w * 0.92);
    ctx.fillText("G-Dragon FURNITURE", w / 2, h * 0.92);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
  {
    const mkSurface = (parent: THREE.Object3D, w: number, h: number, x: number, y: number, z: number, ry = 0) => {
      const m = new THREE.MeshBasicMaterial({ color: "#ffffff" });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.visible = false;
      parent.add(mesh);
      celebrityMats.push(m); celebritySurfaces.push(mesh);
      return mesh;
    };
    if (billboardGroup) mkSurface(billboardGroup, 11.9, 4.3, 0, 9.2, 0.4); // roadside billboard
    if (promoWallGroup) mkSurface(promoWallGroup, 1.72, 2.32, 0, 1.95, 0.22); // promo wall centre
    // entrance standee just inside the west door
    const standee = groupAt(-18.8, 19.8, 0.35);
    addBox(standee, 1.3, 0.09, 0.55, "#334155", 0, 0.045, 0, { collide: true, rough: 0.5, metal: 0.4 });
    addBox(standee, 1.24, 1.86, 0.06, "#1e293b", 0, 1.02, -0.03, { rough: 0.45 });
    mkSurface(standee, 1.14, 1.76, 0, 1.02, 0.005);
    const cap = textTexture(["明星代言 CELEBRITY"], YELLOW, BLUE_D, 640, 130, 900);
    const capMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.25), new THREE.MeshBasicMaterial({ map: cap }));
    capMesh.position.set(0, 2.08, 0.005); standee.add(capMesh);
  }
  function applyCelebrityAd(ad: CelebrityAd | null) {
    const same = JSON.stringify(ad) === JSON.stringify(celebrityAdState);
    celebrityAdState = ad;
    if (!ad) { for (const m of celebritySurfaces) m.visible = false; return; }
    if (same && celebritySurfaces[0]?.visible) return;
    const sizes: [number, number][] = [[1400, 506], [700, 945], [640, 990]];
    celebrityMats.forEach((m, i) => {
      const [w, h] = sizes[i] ?? [800, 800];
      const old = m.map;
      m.map = celebrityTexture(ad, w, h);
      m.needsUpdate = true;
      if (old) old.dispose();
    });
    for (const m of celebritySurfaces) m.visible = true;
  }

  // ================= Branch theme: city decor + landmark =================
  // Visiting a branch redecorates the store in that city's colours: facade
  // strips + welcome signs, a named landmark model on the plaza, and a
  // themed interior showroom (back wall, sofa set, banners, lanterns and a
  // miniature of the landmark) just inside the entrance.
  const themeAccentMat = new THREE.MeshStandardMaterial({ color: "#e11d48", roughness: 0.55 });
  const themeSecondaryMat = new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.55 });
  {
    const strip = new THREE.Mesh(boxGeo(61.5, 0.42, 0.52), themeAccentMat);
    strip.position.set(0, 4.02, 22.55);
    wallGroup.add(strip);
    const strip2 = new THREE.Mesh(boxGeo(61.5, 0.3, 0.52), themeSecondaryMat);
    strip2.position.set(0, 8.62, 22.55);
    wallGroup.add(strip2);
    // themed runner carpet from the entrance doors into the store
    const runner = new THREE.Mesh(boxGeo(3.4, 0.05, 7.5), themeAccentMat);
    runner.position.set(-22.5, 0.06, 18.6);
    runner.scale.x = 1 / MAP_SCALE;
    runner.receiveShadow = true;
    runner.userData.lux = luxCarpet;
    wallGroup.add(runner);
    const runnerTrim = new THREE.Mesh(boxGeo(3.7, 0.04, 7.8), themeSecondaryMat);
    runnerTrim.position.set(-22.5, 0.045, 18.6);
    runnerTrim.scale.x = 1 / MAP_SCALE;
    runnerTrim.userData.lux = mat(LUX.gold, 0.3, undefined, undefined, 1, 0.85);
    wallGroup.add(runnerTrim);
  }
  const branchSignMat = new THREE.MeshBasicMaterial({ map: textTexture(["台北店 TAIPEI", "台北明亮夜市風・雛菊花園・地標 台北101"], "#e11d48", "#ffffff", 1400, 380) });
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1), branchSignMat);
    m.position.set(-22.5, 5.05, 22.85);
    m.scale.x = 1 / MAP_SCALE;
    wallGroup.add(m);
    const m2 = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1), branchSignMat);
    m2.position.set(22.5, 5.05, 22.85);
    m2.scale.x = 1 / MAP_SCALE;
    wallGroup.add(m2);
  }
  const landmarkGroup = new THREE.Group();
  let landmarkColliderAdded = false;
  landmarkGroup.position.set(0, 0, 30.5 * MAP_SCALE);
  scene.add(landmarkGroup);

  // One recognisable landmark model per city, built into any group so the
  // plaza gets the full-size version and the interior theme a miniature.
  function buildLandmarkInto(g: THREE.Group, branchId: string, accent: string, secondary: string) {
    const base = part(g, cylGeo(2.6, 3.0, 0.5, 24), mat("#d6d3cd", 0.8, "concrete"), 0, 0.25, 0);
    base.castShadow = true;
    const bx = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => {
      const m = part(g, boxGeo(w, h, d), mat(c, 0.6), x, y, z);
      m.castShadow = true;
      return m;
    };
    const cone = (r: number, h: number, c: string, x: number, y: number, z: number, seg = 12) => {
      const m = part(g, coneGeo(r, h, seg), mat(c, 0.6), x, y, z);
      m.castShadow = true;
      return m;
    };
    const houses = (cols: string[], canal: string) => {
      // row of gabled canal / harbour houses over water
      bx(5.6, 0.32, 1.7, canal, 0, 0.62, 1.15);
      cols.forEach((c, i) => {
        const hx = -2.25 + i * 1.12;
        const hh = 2.5 + (i % 3) * 0.55;
        bx(1.02, hh, 1.0, c, hx, 0.5 + hh / 2, -0.35);
        const roof = cone(0.78, 0.85, "#334155", hx, 0.5 + hh + 0.4, -0.35, 4);
        roof.rotation.y = Math.PI / 4;
        roof.scale.z = 0.72;
        bx(0.2, 0.3, 0.06, "#fef9c3", hx, 0.5 + hh * 0.62, 0.18);
        bx(0.2, 0.3, 0.06, "#fef9c3", hx, 0.5 + hh * 0.32, 0.18);
      });
    };
    if (branchId === "taipei") {
      for (let i = 0; i < 6; i++) bx(1.9 - i * 0.16, 1.35, 1.9 - i * 0.16, i % 2 ? "#5b8a72" : "#7fb069", 0, 1.15 + i * 1.32, 0);
      cone(0.32, 1.7, "#475569", 0, 9.6, 0, 10);
    } else if (branchId === "taichung") {
      for (let i = 0; i < 4; i++) bx(3.6 - i * 0.5, 1.15, 2.6 - i * 0.3, "#f8f6f1", (i % 2 ? 0.35 : -0.35), 1.05 + i * 1.12, 0);
      bx(1.1, 0.9, 0.1, "#7dd3fc", 0, 1.2, 1.32);
    } else if (branchId === "kaohsiung") {
      bx(1.5, 6.4, 1.5, "#7dd3fc", -0.9, 3.7, 0);
      bx(1.1, 4.6, 1.1, "#38bdf8", 0.95, 2.8, 0);
      bx(3.6, 0.28, 0.28, "#e07b39", 0, 6.9, 0);
      bx(0.24, 1.6, 0.24, "#e07b39", 1.6, 6.1, 0);
    } else if (branchId === "tokyo") {
      for (const sx of [-1, 1]) part(g, cylGeo(0.24, 0.3, 4.6, 14), mat("#dc2626", 0.6), sx * 1.55, 2.8, 0);
      bx(4.6, 0.42, 0.5, "#dc2626", 0, 5.25, 0);
      bx(3.9, 0.34, 0.42, "#b91c1c", 0, 4.35, 0);
      for (const sx of [-1, 1]) {
        part(g, cylGeo(0.13, 0.18, 1.9, 10), mat("#6b4423", 0.85, "wood"), sx * 2.9, 1.4, 0.6);
        part(g, sphGeo(1.05, 16, 12), mat("#f9a8d4", 0.95, "floral", "#ffffff"), sx * 2.9, 3.0, 0.6);
        part(g, sphGeo(0.8, 14, 10), mat("#fbcfe8", 0.95, "floral", "#ffffff"), sx * 2.45, 3.65, 0.6);
      }
    } else if (branchId === "osaka") {
      // Osaka Castle: stone base, tiered white walls, green-gold roofs
      bx(3.6, 1.5, 3.0, "#78716c", 0, 1.2, 0);
      bx(2.7, 1.1, 2.3, "#f8f6f1", 0, 2.45, 0);
      cone(2.15, 0.85, "#166534", 0, 3.4, 0, 4).rotation.y = Math.PI / 4;
      bx(1.9, 1.0, 1.7, "#f8f6f1", 0, 4.15, 0);
      cone(1.55, 0.8, "#15803d", 0, 5.0, 0, 4).rotation.y = Math.PI / 4;
      bx(1.2, 0.9, 1.1, "#fef9c3", 0, 5.75, 0);
      cone(1.0, 0.75, "#166534", 0, 6.55, 0, 4).rotation.y = Math.PI / 4;
      for (const sx of [-1, 1]) part(g, sphGeo(0.22, 10, 8), mat("#eab308", 0.35, undefined, undefined, 1, 0.8), sx * 0.55, 7.05, 0);
    } else if (branchId === "seoul") {
      bx(3.8, 1.7, 2.4, "#f3e9d7", 0, 1.35, 0);
      const roof = cone(3.1, 1.5, "#334155", 0, 2.95, 0, 4);
      roof.scale.set(1.25, 1, 0.85); roof.rotation.y = Math.PI / 4;
      bx(4.9, 0.3, 3.1, "#0f766e", 0, 2.32, 0);
      for (const sx of [-1.4, 0, 1.4]) bx(0.75, 1.25, 0.08, "#b45309", sx, 1.25, 1.24);
    } else if (branchId === "hongkong") {
      // Victoria Harbour skyline + junk boat with red sails
      bx(5.8, 0.3, 2.2, "#0e7490", 0, 0.62, 0.9);
      [2.6, 4.4, 3.4, 5.2, 3.0].forEach((h, i) =>
        bx(0.92, h, 0.92, ["#334155", "#475569", "#1e3a5f", "#64748b", "#334155"][i]!, -2.2 + i * 1.1, 0.5 + h / 2, -0.85));
      bx(1.7, 0.32, 0.55, "#7c2d12", 0.4, 0.95, 1.25);
      for (const [mx, mh] of [[0.05, 1.7], [0.75, 1.35]] as const) {
        part(g, cylGeo(0.035, 0.045, mh, 8), mat("#44403c", 0.7), mx, 1.1 + mh / 2, 1.25);
        const sail = cone(0.52, mh * 0.92, "#dc2626", mx + 0.3, 1.1 + mh / 2, 1.25, 4);
        sail.scale.z = 0.16; sail.rotation.y = Math.PI / 4;
      }
    } else if (branchId === "shanghai") {
      // Oriental Pearl Tower: twin spheres on a column with spire
      bx(3.4, 0.5, 3.4, "#e7e5e4", 0, 0.72, 0);
      for (const sx of [-1, 0, 1]) part(g, cylGeo(0.14, 0.2, 3.4, 10), mat("#94a3b8", 0.45, undefined, undefined, 1, 0.6), sx * 0.55, 2.6, 0);
      part(g, sphGeo(1.05, 20, 14), mat("#db2777", 0.4), 0, 3.1, 0);
      part(g, cylGeo(0.3, 0.42, 2.6, 12), mat("#cbd5e1", 0.45, undefined, undefined, 1, 0.6), 0, 5.2, 0);
      part(g, sphGeo(0.72, 18, 12), mat("#ec4899", 0.4), 0, 6.9, 0);
      cone(0.16, 1.9, "#64748b", 0, 8.5, 0, 8);
    } else if (branchId === "bangkok") {
      // Grand Palace: white walls, tiered orange roofs, golden chedi spires
      bx(4.4, 1.3, 2.6, "#f8f6f1", 0, 1.15, 0);
      cone(3.2, 1.15, "#ea580c", 0, 2.35, 0, 4).rotation.y = Math.PI / 4;
      bx(2.6, 0.9, 1.8, "#fef3c7", 0, 2.9, 0);
      cone(2.0, 0.95, "#c2410c", 0, 3.8, 0, 4).rotation.y = Math.PI / 4;
      for (const [sx, sh] of [[-1.9, 3.6], [0, 5.2], [1.9, 3.6]] as const) {
        part(g, cylGeo(0.34, 0.52, sh * 0.45, 12), mat("#eab308", 0.35, undefined, undefined, 1, 0.75), sx, 0.5 + sh * 0.22, 0.95);
        cone(0.42, sh * 0.62, "#f59e0b", sx, 0.5 + sh * 0.45 + sh * 0.31, 0.95, 12);
      }
    } else if (branchId === "kualalumpur") {
      // Petronas Twin Towers + skybridge
      for (const sx of [-1, 1]) {
        part(g, cylGeo(0.52, 0.78, 6.4, 14), mat("#cbd5e1", 0.35, undefined, undefined, 1, 0.75), sx * 1.25, 3.7, 0);
        cone(0.3, 1.7, "#94a3b8", sx * 1.25, 7.7, 0, 10);
        for (let i = 0; i < 4; i++) part(g, cylGeo(0.8 - i * 0.07, 0.8 - i * 0.07, 0.14, 14), mat("#0f766e", 0.5), sx * 1.25, 1.6 + i * 1.5, 0);
      }
      bx(2.5, 0.34, 0.5, "#e2e8f0", 0, 3.6, 0);
    } else if (branchId === "singapore") {
      for (const [lx, lz, lh] of [[-1.7, 0.4, 4.6], [0, -0.5, 6.0], [1.7, 0.4, 5.2]] as const) {
        part(g, cylGeo(0.2, 0.42, lh, 12), mat("#8a6d3b", 0.8, "wood"), lx, lh / 2 + 0.4, lz);
        part(g, cylGeo(1.35, 0.55, 0.85, 16), mat("#22c55e", 0.9, "speckle"), lx, lh + 0.8, lz);
        part(g, sphGeo(0.5, 12, 10), mat("#f2b8c6", 0.9, "floral", "#ffffff"), lx, lh + 1.35, lz);
      }
    } else if (branchId === "sydney") {
      for (let i = 0; i < 4; i++) {
        const sail = cone(1.05 - i * 0.14, 3.6 - i * 0.45, "#f8f6f1", -1.7 + i * 1.05, 2.1 - i * 0.2, 0, 14);
        sail.scale.z = 0.42;
        sail.rotation.z = 0.28 - i * 0.1;
      }
      bx(4.8, 0.7, 2.5, "#c9a876", 0, 0.85, 0);
    } else if (branchId === "london") {
      bx(1.35, 6.8, 1.35, "#c9a876", 0, 3.9, 0);
      bx(1.6, 1.15, 1.6, "#a97c50", 0, 7.6, 0);
      const clock = part(g, cylGeo(0.52, 0.52, 0.1, 24), mat("#ffffff", 0.35), 0, 7.6, 0.84);
      clock.rotation.x = Math.PI / 2;
      cone(0.95, 1.9, "#334155", 0, 9.1, 0, 4).rotation.y = Math.PI / 4;
      bx(0.85, 2.0, 0.85, "#dc2626", 1.9, 1.5, 0.5);
      bx(0.95, 0.18, 0.95, "#991b1b", 1.9, 2.58, 0.5);
    } else if (branchId === "paris") {
      for (let i = 0; i < 5; i++) bx(2.7 - i * 0.48, 1.5, 2.7 - i * 0.48, "#8a6d3b", 0, 1.2 + i * 1.45, 0);
      cone(0.3, 1.8, "#6b4423", 0, 9.2, 0, 8);
      bx(1.5, 0.3, 0.3, "#f7c948", 0, 4.1, 0);
    } else if (branchId === "amsterdam") {
      houses(["#7c2d12", "#1e3a5f", "#78350f", "#334155", "#831843"], "#155e75");
      bx(1.5, 0.28, 0.6, "#92400e", 0.6, 0.95, 1.3);
      part(g, cylGeo(0.3, 0.3, 0.08, 14), mat("#111827", 0.6), -1.9, 1.0, 1.35).rotation.x = Math.PI / 2;
    } else if (branchId === "berlin") {
      // Brandenburg Gate: sandstone colonnade + quadriga
      for (let i = 0; i < 6; i++) part(g, cylGeo(0.21, 0.24, 3.6, 12), mat("#d6c7a8", 0.8, "concrete"), -2.1 + i * 0.84, 2.3, 0);
      bx(5.4, 0.75, 1.15, "#c9b896", 0, 4.45, 0);
      bx(5.4, 0.4, 1.3, "#b8a582", 0, 5.0, 0);
      bx(1.5, 0.65, 0.6, "#57534e", 0, 5.55, 0);
      for (const sx of [-0.55, 0.55]) bx(0.32, 0.8, 0.32, "#44403c", sx, 5.6, 0.35);
      part(g, sphGeo(0.3, 12, 10), mat("#f59e0b", 0.4, undefined, undefined, 1, 0.7), 0, 6.25, 0);
    } else if (branchId === "rome") {
      // Colosseum: elliptical ring of arches
      const ring1 = part(g, cylGeo(2.5, 2.6, 1.5, 28), mat("#d8c49a", 0.85, "concrete"), 0, 1.25, 0);
      ring1.scale.z = 0.78;
      const ring2 = part(g, cylGeo(2.42, 2.5, 1.4, 28), mat("#c9b896", 0.85, "concrete"), 0, 2.7, 0);
      ring2.scale.z = 0.78;
      const inner = part(g, cylGeo(1.85, 1.85, 3.3, 24), mat("#8a6d3b", 0.95), 0, 2.1, 0);
      inner.scale.z = 0.78;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        bx(0.34, 1.05, 0.14, "#57534e", Math.cos(a) * 2.52, 1.25, Math.sin(a) * 1.97)
          .rotation.y = -a + Math.PI / 2;
      }
      bx(0.9, 1.6, 0.5, "#a16207", 2.2, 1.3, 1.5);
    } else if (branchId === "barcelona") {
      // Sagrada Familia spires with mosaic pinnacles
      bx(3.8, 1.2, 2.2, "#d6c7a8", 0, 1.1, 0);
      [-1.65, -0.55, 0.55, 1.65].forEach((sx, i) => {
        const h = 4.6 + (i % 2) * 0.9;
        part(g, cylGeo(0.3, 0.52, h, 12), mat("#e3d5b8", 0.8, "concrete"), sx, 0.5 + h / 2, 0);
        cone(0.42, 1.15, ["#0891b2", "#f97316", "#16a34a", "#db2777"][i]!, sx, 0.5 + h + 0.55, 0, 10);
        part(g, sphGeo(0.17, 10, 8), mat("#f7c948", 0.4), sx, 0.5 + h + 1.25, 0);
      });
    } else if (branchId === "vienna") {
      // Prater giant Ferris wheel
      for (const sx of [-1, 1]) {
        const leg = bx(0.24, 3.6, 0.24, "#881337", sx * 1.15, 2.1, 0);
        leg.rotation.z = sx * 0.32;
      }
      const wheel = part(g, torusGeo(2.35, 0.11, 10, 40), mat("#9f1239", 0.5), 0, 4.35, 0);
      wheel.castShadow = true;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        bx(0.62, 0.55, 0.5, i % 2 ? "#eab308" : "#f8f6f1", Math.cos(a) * 2.35, 4.35 + Math.sin(a) * 2.35, 0);
        const spoke = bx(0.07, 2.35, 0.07, "#881337", Math.cos(a) * 1.17, 4.35 + Math.sin(a) * 1.17, 0);
        spoke.rotation.z = a - Math.PI / 2;
      }
      part(g, sphGeo(0.34, 14, 10), mat("#eab308", 0.4), 0, 4.35, 0);
    } else if (branchId === "copenhagen") {
      houses(["#f59e0b", "#dc2626", "#0ea5e9", "#f8fafc", "#16a34a"], "#0369a1");
      bx(1.8, 0.3, 0.65, "#7c2d12", -0.5, 0.95, 1.35);
      part(g, cylGeo(0.035, 0.045, 1.5, 8), mat("#44403c", 0.7), -0.5, 1.8, 1.35);
    } else if (branchId === "stockholm") {
      // City Hall tower with three golden crowns
      bx(3.6, 1.7, 2.4, "#9f1239", 0.7, 1.35, 0);
      bx(1.35, 6.2, 1.35, "#881337", -1.35, 3.6, 0);
      cone(0.95, 1.5, "#0f766e", -1.35, 7.45, 0, 4).rotation.y = Math.PI / 4;
      for (const [cx, cy] of [[-1.65, 8.35], [-1.05, 8.35], [-1.35, 8.75]] as const)
        cone(0.2, 0.42, "#eab308", cx, cy, 0, 6);
      for (let i = 0; i < 3; i++) bx(0.42, 0.85, 0.08, "#fef9c3", 0.1 + i * 0.95, 1.4, 1.24);
    } else if (branchId === "beijing") {
      part(g, cylGeo(2.2, 2.5, 0.7, 20), mat("#e8e4da", 0.8, "concrete"), 0, 0.85, 0);
      part(g, cylGeo(1.5, 1.7, 1.6, 16), mat("#b91c1c", 0.6), 0, 2.0, 0);
      cone(2.1, 1.5, "#1d4ed8", 0, 3.55, 0, 16);
      cone(1.4, 1.2, "#2563eb", 0, 4.7, 0, 16);
      part(g, sphGeo(0.28, 12, 10), mat("#eab308", 0.4), 0, 5.5, 0);
    } else if (branchId === "busan") {
      for (const sx of [-1.9, 1.9]) bx(0.32, 5.6, 0.32, "#e2e8f0", sx, 3.3, 0);
      bx(6.2, 0.3, 0.9, "#0284c7", 0, 2.2, 0);
      for (let i = 0; i < 7; i++) bx(0.07, 2.6 - Math.abs(i - 3) * 0.55, 0.07, "#f472b6", -2.7 + i * 0.9, 3.6 - Math.abs(i - 3) * 0.28, 0);
      bx(6.2, 0.55, 1.7, "#0ea5e9", 0, 0.8, 0);
    } else if (branchId === "jakarta") {
      bx(0.85, 7.6, 0.85, "#e8e4da", 0, 4.3, 0);
      part(g, sphGeo(0.62, 14, 10), mat("#eab308", 0.35), 0, 8.55, 0);
      cone(0.34, 1.1, "#f59e0b", 0, 9.5, 0, 10);
      bx(3.4, 0.5, 3.4, "#16a34a", 0, 0.75, 0);
    } else if (branchId === "mumbai") {
      bx(4.4, 5.2, 1.2, "#d6c7a8", 0, 3.1, 0);
      bx(1.7, 3.1, 1.3, "#451a03", 0, 2.05, 0);
      part(g, cylGeo(0.85, 0.85, 1.3, 16), mat("#451a03", 0.7), 0, 3.6, 0).rotation.x = Math.PI / 2;
      for (const sx of [-1.7, 1.7]) { bx(0.9, 6.0, 0.9, "#cbb894", sx, 3.5, 0); }
    } else if (branchId === "dubai") {
      for (let i = 0; i < 8; i++) bx(1.7 - i * 0.17, 1.25, 1.7 - i * 0.17, i % 2 ? "#cbd5e1" : "#94a3b8", (i % 2 ? 0.14 : -0.14), 1.1 + i * 1.22, 0);
      cone(0.18, 2.6, "#e2e8f0", 0, 12.0, 0, 8);
    } else if (branchId === "madrid") {
      part(g, cylGeo(0.4, 0.55, 3.4, 12), mat("#7c4a2d", 0.85, "wood"), 0.7, 2.2, 0);
      part(g, sphGeo(1.25, 14, 10), mat("#16a34a", 0.9, "floral", "#f472b6"), 0.7, 4.6, 0);
      bx(0.85, 1.7, 0.7, "#57534e", -0.75, 1.35, 0.3);
      part(g, sphGeo(0.42, 12, 10), mat("#57534e", 0.7), -0.75, 2.55, 0.3);
    } else if (branchId === "milan") {
      bx(4.6, 3.2, 2.4, "#f1f5f9", 0, 2.1, 0);
      for (let i = 0; i < 6; i++) cone(0.3, 2.2 + (i === 2 || i === 3 ? 1.6 : 0), "#e2e8f0", -2.0 + i * 0.8, 4.8 + (i === 2 || i === 3 ? 0.8 : 0), 0, 6);
      part(g, sphGeo(0.26, 10, 8), mat("#eab308", 0.4), -0.4, 7.3, 0);
    } else if (branchId === "zurich") {
      bx(3.6, 2.6, 2.2, "#d6d3cd", 0, 1.8, 0);
      for (const sx of [-1.25, 1.25]) {
        bx(1.05, 5.4, 1.05, "#cbd5e1", sx, 3.2, 0);
        cone(0.85, 1.7, "#0f766e", sx, 6.75, 0, 4).rotation.y = Math.PI / 4;
      }
      bx(5.8, 0.4, 1.6, "#38bdf8", 0, 0.7, 1.5);
    } else if (branchId === "losangeles") {
      bx(6.4, 2.6, 2.6, "#a8a29e", 0, 1.6, -0.6);
      for (let i = 0; i < 7; i++) bx(0.62, 0.95, 0.14, "#f8fafc", -2.55 + i * 0.85, 3.35, -0.6);
      for (const sx of [-2.6, 2.6]) {
        part(g, cylGeo(0.14, 0.2, 3.4, 8), mat("#7c4a2d", 0.85, "wood"), sx, 2.2, 1.3);
        part(g, sphGeo(0.95, 12, 8), mat("#16a34a", 0.9), sx, 4.2, 1.3).scale.y = 0.55;
      }
    } else if (branchId === "chicago") {
      bx(1.9, 8.6, 1.9, "#334155", -0.9, 4.8, 0);
      bx(1.5, 6.4, 1.5, "#475569", 1.25, 3.7, 0);
      const bean = part(g, sphGeo(1.05, 18, 12), mat("#cbd5e1", 0.25), 0.2, 1.35, 1.9);
      bean.scale.set(1.25, 0.85, 0.9);
    } else if (branchId === "toronto") {
      part(g, cylGeo(0.34, 0.95, 8.8, 14), mat("#cbd5e1", 0.6), 0, 4.9, 0);
      part(g, cylGeo(1.05, 1.05, 0.85, 16), mat("#0284c7", 0.5), 0, 7.6, 0);
      cone(0.14, 2.2, "#e2e8f0", 0, 10.4, 0, 8);
    } else if (branchId === "vancouver") {
      bx(5.6, 1.6, 2.4, "#e8e4da", 0, 1.3, 0);
      for (let i = 0; i < 5; i++) cone(0.85, 2.5, "#f8fafc", -2.2 + i * 1.1, 3.3, 0, 4).rotation.y = Math.PI / 4;
      bx(6.0, 0.4, 1.7, "#0ea5e9", 0, 0.7, 1.8);
    } else if (branchId === "mexicocity") {
      part(g, cylGeo(0.5, 0.75, 6.4, 14), mat("#d6d3cd", 0.8, "concrete"), 0, 3.7, 0);
      part(g, sphGeo(0.5, 12, 10), mat("#eab308", 0.35), 0, 7.35, 0);
      bx(1.9, 0.28, 0.5, "#f59e0b", 0, 7.15, -0.45);
      bx(3.2, 0.6, 3.2, "#a8a29e", 0, 0.8, 0);
    } else if (branchId === "saopaulo") {
      bx(3.8, 3.6, 2.4, "#57534e", 0, 2.3, 0);
      for (const sx of [-1.55, 1.55]) {
        bx(0.95, 6.2, 0.95, "#44403c", sx, 3.6, 0);
        cone(0.8, 2.0, "#292524", sx, 7.7, 0, 4).rotation.y = Math.PI / 4;
      }
      part(g, sphGeo(1.15, 16, 10), mat("#16a34a", 0.6), 0, 4.6, 0).scale.y = 0.8;
    } else if (branchId === "melbourne") {
      bx(5.6, 2.7, 2.0, "#d97706", 0, 1.85, 0);
      bx(1.25, 5.2, 1.25, "#b45309", 0, 3.1, 0);
      cone(1.0, 1.7, "#0f766e", 0, 6.55, 0, 4).rotation.y = Math.PI / 4;
      part(g, cylGeo(0.52, 0.52, 0.14, 20), mat("#f8fafc", 0.5), 0, 4.6, 0.68).rotation.x = Math.PI / 2;
    } else if (branchId === "auckland") {
      part(g, cylGeo(0.3, 0.85, 8.6, 14), mat("#cbd5e1", 0.6), 0, 4.8, 0);
      part(g, cylGeo(1.0, 1.0, 1.1, 16), mat("#0369a1", 0.5), 0, 7.9, 0);
      cone(0.13, 2.0, "#e2e8f0", 0, 10.6, 0, 8);
      bx(5.4, 0.4, 1.6, "#0ea5e9", 0, 0.7, 1.8);
    } else if (branchId === "doha") {
      for (let i = 0; i < 4; i++) bx(3.4 - i * 0.55, 0.95, 3.4 - i * 0.55, i % 2 ? "#e8dcc8" : "#d6c7a8", 0, 1.0 + i * 0.92, 0);
      bx(1.5, 1.6, 1.5, "#cbb894", 0, 5.0, 0);
      cone(1.15, 1.2, "#7c2d4e", 0, 6.4, 0, 4).rotation.y = Math.PI / 4;
      bx(6.0, 0.4, 1.7, "#38bdf8", 0, 0.7, 2.0);
    } else if (branchId === "abudhabi") {
      bx(5.2, 1.9, 2.8, "#f8fafc", 0, 1.45, 0);
      part(g, sphGeo(1.35, 16, 10), mat("#f1f5f9", 0.5), 0, 2.9, 0).scale.y = 0.85;
      cone(0.16, 1.2, "#eab308", 0, 4.6, 0, 8);
      for (const sx of [-2.5, 2.5]) {
        part(g, cylGeo(0.3, 0.42, 5.6, 12), mat("#f8fafc", 0.5), sx, 3.3, 0);
        cone(0.5, 1.5, "#d97706", sx, 6.85, 0, 10);
      }
    } else if (branchId === "nagoya") {
      // Nagoya Castle: stone base, white keep, green roofs, golden shachihoko
      bx(3.8, 1.4, 3.2, "#78716c", 0, 1.2, 0);
      bx(2.9, 1.15, 2.5, "#f8f6f1", 0, 2.45, 0);
      cone(2.35, 0.9, "#166534", 0, 3.45, 0, 4).rotation.y = Math.PI / 4;
      bx(2.0, 1.05, 1.8, "#f8f6f1", 0, 4.2, 0);
      cone(1.7, 0.85, "#15803d", 0, 5.1, 0, 4).rotation.y = Math.PI / 4;
      bx(1.3, 0.85, 1.2, "#fef9c3", 0, 5.85, 0);
      cone(1.1, 0.8, "#166534", 0, 6.65, 0, 4).rotation.y = Math.PI / 4;
      for (const sx of [-1, 1]) {
        const fish = cone(0.3, 0.95, "#eab308", sx * 0.62, 7.35, 0, 8);
        fish.rotation.z = sx * 0.5;
      }
    } else if (branchId === "munich") {
      // New Town Hall: neo-Gothic facade + tall clock tower
      bx(5.2, 2.6, 1.6, "#e8dcc8", 0, 1.8, -0.4);
      for (let i = 0; i < 6; i++) cone(0.34, 1.0, "#57534e", -2.25 + i * 0.9, 3.6, -0.4, 4).rotation.y = Math.PI / 4;
      bx(1.25, 6.6, 1.25, "#d6c7a8", 0, 3.8, 0.35);
      const clock = part(g, cylGeo(0.46, 0.46, 0.1, 24), mat("#ffffff", 0.35), 0, 6.1, 1.02);
      clock.rotation.x = Math.PI / 2;
      cone(0.95, 2.2, "#334155", 0, 8.2, 0.35, 4).rotation.y = Math.PI / 4;
      for (const sx of [-1, 1]) bx(0.55, 1.5, 0.1, "#0284c7", sx * 1.9, 1.35, 0.45);
    } else if (branchId === "oslo") {
      // Opera House: sloped white marble roof rising from the fjord
      bx(6.2, 0.4, 2.4, "#0369a1", 0, 0.7, 1.6);
      const slope = bx(5.4, 0.5, 3.4, "#f8fafc", 0, 2.1, -0.3);
      slope.rotation.x = -0.42;
      const slope2 = bx(3.4, 0.45, 2.6, "#e2e8f0", -0.9, 3.1, -0.9);
      slope2.rotation.x = -0.42;
      bx(4.6, 1.5, 0.35, "#38bdf8", 0, 1.25, 0.95);
      bx(1.1, 2.4, 1.1, "#cbd5e1", 2.2, 1.7, -1.0);
    } else if (branchId === "sanfrancisco") {
      // Golden Gate Bridge: international-orange towers + cables over the bay
      bx(6.4, 0.4, 2.2, "#155e75", 0, 0.7, 0);
      for (const sx of [-1.9, 1.9]) {
        for (const sz of [-0.45, 0.45]) bx(0.34, 5.6, 0.34, "#ea580c", sx, 3.3, sz);
        for (const cy of [2.2, 3.9, 5.6]) bx(0.4, 0.34, 1.25, "#c2410c", sx, cy, 0);
      }
      bx(6.4, 0.32, 1.15, "#9a3412", 0, 1.75, 0);
      for (const sz of [-0.55, 0.55]) {
        const cable = bx(4.1, 0.09, 0.09, "#f97316", 0, 4.55, sz);
        cable.rotation.z = 0.0;
        for (let i = 0; i < 5; i++) bx(0.06, 2.5 - Math.abs(i - 2) * 0.85, 0.06, "#fdba74", -1.6 + i * 0.8, 3.15 - Math.abs(i - 2) * 0.42, sz);
      }
    } else if (branchId === "seattle") {
      // Space Needle: slender legs, flying-saucer top
      for (const [lx, lz] of [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]] as const) {
        const leg = part(g, cylGeo(0.13, 0.2, 6.4, 10), mat("#cbd5e1", 0.5), lx * 0.55, 3.6, lz * 0.55);
        leg.rotation.z = lx > 0 ? 0.16 : -0.16;
        leg.rotation.x = lz > 0 ? -0.12 : 0.12;
      }
      part(g, cylGeo(0.42, 0.55, 6.2, 12), mat("#94a3b8", 0.5), 0, 3.6, 0);
      part(g, cylGeo(1.75, 0.85, 0.85, 20), mat("#166534", 0.55), 0, 7.15, 0);
      part(g, cylGeo(1.5, 1.5, 0.5, 20), mat("#38bdf8", 0.4), 0, 7.8, 0);
      cone(0.16, 1.6, "#e2e8f0", 0, 8.85, 0, 8);
    } else if (branchId === "boston") {
      // Zakim Bridge: white cable-stayed towers over the Charles River
      bx(6.4, 0.4, 2.2, "#155e75", 0, 0.7, 0);
      for (const sx of [-0.55, 0.55]) {
        const tower = bx(0.42, 6.4, 0.42, "#f8fafc", sx, 3.7, 0);
        tower.rotation.z = sx > 0 ? -0.07 : 0.07;
      }
      bx(1.5, 0.4, 0.5, "#e2e8f0", 0, 5.6, 0);
      bx(6.4, 0.34, 1.2, "#57534e", 0, 1.8, 0);
      for (const dir of [-1, 1]) for (let i = 0; i < 4; i++) {
        const stay = bx(0.06, 3.4 - i * 0.45, 0.06, "#f8fafc", dir * (1.15 + i * 0.62), 3.6 - i * 0.32, 0);
        stay.rotation.z = dir * (0.72 - i * 0.13);
      }
      bx(1.6, 1.3, 1.0, "#9a3412", -2.4, 1.15, -1.5);
    } else if (branchId === "brisbane") {
      // Story Bridge: steel cantilever truss over the Brisbane River
      bx(6.4, 0.4, 2.2, "#0369a1", 0, 0.7, 0);
      bx(6.4, 0.32, 1.15, "#475569", 0, 1.85, 0);
      for (const sx of [-1.7, 1.7]) bx(0.4, 3.9, 0.9, "#64748b", sx, 2.85, 0);
      const arch = bx(4.6, 0.3, 0.5, "#94a3b8", 0, 4.85, 0);
      arch.rotation.z = 0;
      for (let i = 0; i < 7; i++) {
        const diag = bx(0.09, 2.5 - Math.abs(i - 3) * 0.42, 0.09, "#cbd5e1", -2.1 + i * 0.7, 3.35 - Math.abs(i - 3) * 0.2, 0);
        diag.rotation.z = i < 3 ? 0.5 : i > 3 ? -0.5 : 0;
      }
      for (const sx of [-2.7, 2.7]) part(g, sphGeo(0.55, 12, 8), mat("#dc2626", 0.9, "floral", "#ffffff"), sx, 1.5, 1.3).scale.y = 0.7;
    } else if (branchId === "perth") {
      // Swan Bell Tower: copper-and-glass sail tower by the river
      bx(6.0, 0.4, 2.0, "#0369a1", 0, 0.7, 1.4);
      const sail = cone(1.15, 7.2, "#b45309", 0, 4.4, -0.4, 4);
      sail.rotation.y = Math.PI / 4; sail.scale.z = 0.55;
      const glass = cone(0.8, 5.6, "#38bdf8", 0, 3.9, 0.15, 4);
      glass.rotation.y = Math.PI / 4; glass.scale.z = 0.5;
      bx(2.6, 1.1, 1.8, "#e8dcc8", 0, 1.05, -0.4);
      for (const sx of [-2.3, 2.3]) part(g, sphGeo(0.6, 12, 8), mat("#a855f7", 0.9, "floral", "#ffffff"), sx, 1.35, 0.9).scale.y = 0.65;
    } else if (branchId === "frankfurt") {
      // Main Tower + skyline with Römer gabled houses in front
      bx(1.7, 8.4, 1.7, "#94a3b8", -1.3, 4.7, -0.7);
      part(g, cylGeo(0.28, 0.28, 2.4, 10), mat("#e2e8f0", 0.4), -1.3, 10.0, -0.7);
      bx(1.3, 6.2, 1.3, "#475569", 0.75, 3.6, -0.9);
      bx(1.05, 4.8, 1.05, "#64748b", 2.2, 2.9, -0.7);
      ["#b45309", "#9a3412", "#78350f"].forEach((c, i) => {
        const hx = -1.5 + i * 1.5;
        bx(1.35, 1.9, 1.1, c, hx, 1.45, 1.15);
        cone(1.05, 1.15, "#334155", hx, 2.95, 1.15, 4).rotation.y = Math.PI / 4;
      });
    } else if (branchId === "brussels") {
      // Atomium: nine steel spheres joined by tubes
      const sphereAt = (x: number, y: number, z: number) =>
        part(g, sphGeo(0.62, 18, 12), mat("#cbd5e1", 0.3, undefined, undefined, 1, 0.85), x, y, z);
      const tube = (x: number, y: number, z: number, rz: number, len = 2.1) => {
        const t = part(g, cylGeo(0.17, 0.17, len, 10), mat("#94a3b8", 0.45), x, y, z);
        t.rotation.z = rz;
      };
      sphereAt(0, 4.6, 0);
      for (const [sx, sy] of [[-1.75, 6.1], [1.75, 6.1], [-1.75, 3.1], [1.75, 3.1]] as const) {
        sphereAt(sx, sy, 0);
        tube(sx / 2, (sy + 4.6) / 2, 0, sx > 0 ? -0.86 : 0.86, 2.45);
      }
      sphereAt(0, 7.35, 0);
      tube(0, 5.98, 0, 0, 1.6);
      for (const sx of [-1.75, 1.75]) tube(sx, 1.75, 0, sx > 0 ? 0.22 : -0.22, 2.6);
      bx(4.6, 0.45, 2.2, "#451a03", 0, 0.72, 0);
    } else if (branchId === "newyork") {
      // Manhattan skyline with an Empire-State-style stepped tower
      bx(1.5, 5.2, 1.5, "#c9b896", 0, 3.1, -0.4);
      bx(1.15, 1.6, 1.15, "#b8a582", 0, 6.5, -0.4);
      cone(0.55, 1.7, "#f59e0b", 0, 8.1, -0.4, 4).rotation.y = Math.PI / 4;
      cone(0.1, 1.3, "#e2e8f0", 0, 9.5, -0.4, 8);
      [3.4, 4.6, 3.0].forEach((h, i) =>
        bx(0.95, h, 0.95, ["#64748b", "#475569", "#334155"][i]!, [-2.2, 2.2, 3.1][i]!, 0.5 + h / 2, i === 2 ? 0.5 : -0.5));
      bx(0.7, 1.9, 0.7, "#0f766e", -3.0, 1.45, 0.6);
      part(g, sphGeo(0.34, 12, 10), mat("#14b8a6", 0.6), -3.0, 2.65, 0.6);
    } else {
      const heights = [3.2, 5.4, 4.1, 6.6, 4.8, 3.6];
      heights.forEach((h, i) => bx(0.95, h, 0.95, ["#64748b", "#475569", "#94a3b8"][i % 3]!, -2.5 + i * 1.02, h / 2 + 0.45, (i % 2) * 0.7 - 0.35));
      bx(0.55, 2.1, 0.55, "#2dd4bf", 0.2, 1.5, 1.25);
      part(g, sphGeo(0.3, 12, 10), mat("#2dd4bf", 0.6), 0.2, 2.85, 1.25);
    }
    void accent; void secondary;
  }
  function buildLandmark(theme: BranchTheme) {
    while (landmarkGroup.children.length) removeAndDispose(landmarkGroup.children[0]!);
    buildLandmarkInto(landmarkGroup, theme.branchId, theme.accent, theme.secondary);
    // name plate so the landmark is identified, not just decorative
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.05),
      new THREE.MeshBasicMaterial({
        map: textTexture([`${theme.city}・${theme.landmark}`, theme.style], theme.accent, "#ffffff", 1200, 300),
        side: THREE.DoubleSide,
      }));
    plate.position.set(0, 0.95, 3.55);
    landmarkGroup.add(plate);
    for (const sx of [-1.9, 1.9]) part(landmarkGroup, cylGeo(0.05, 0.05, 0.95, 8), mat("#475569", 0.4, undefined, undefined, 1, 0.7), sx, 0.48, 3.55);
    if (!landmarkColliderAdded) { landmarkColliderAdded = true; colliders.push({ x1: -3.4, x2: 3.4, z1: 30.5 * MAP_SCALE - 3.4, z2: 30.5 * MAP_SCALE + 3.9 }); }
  }
  const TAIPEI_THEME: BranchTheme = {
    branchId: "taipei", city: "台北", style: "台北夜市霓虹風・紅磚與燈籠",
    accent: "#e11d48", secondary: "#f59e0b", wall: "#7f1d2d",
    landmark: "台北101", decor: "紅磚背牆＋夜市燈籠串＋霓虹招牌字",
  };
  buildLandmark(TAIPEI_THEME);

  // ---- Interior theme showroom inside the entrance: city back wall, sofa
  // set in city colours, banners + lanterns, and a miniature landmark. ----
  const interiorThemeGroup = new THREE.Group();
  interiorThemeGroup.position.set(-57, 0, 45);
  scene.add(interiorThemeGroup);
  function buildInteriorTheme(theme: BranchTheme) {
    while (interiorThemeGroup.children.length) removeAndDispose(interiorThemeGroup.children[0]!);
    const g = interiorThemeGroup;
    const { accent, secondary } = theme;
    // AB 版：當地牆色一律提亮成明亮傢俱店風（不要夜店暗牆），B 粉紅沙發＋雛菊地毯
    const wall = brighten(theme.wall, 0.78);
    addBox(g, 8.6, 0.14, 5.2, "#f7a8c4", 0, 0.07, 0, { shadow: false, rough: 0.95, tex: "rug", accent: secondary });
    addBox(g, 8.6, 3.9, 0.2, wall, 0, 1.95, -2.45, { rough: 0.9, tex: "speckle", accent: secondary });
    addBox(g, 0.2, 3.9, 5.2, secondary, -4.2, 1.95, 0, { rough: 0.9 });
    addBox(g, 0.2, 3.9, 5.2, accent, 4.2, 1.95, 0, { rough: 0.9 });
    addBox(g, 8.6, 0.34, 0.24, secondary, 0, 4.02, -2.45, { shadow: false });
    sign([`${theme.city}店主題裝潢`, `${theme.decor}・地標 ${theme.landmark}`], "#ffffff", accent, 0, 3.05, -2.28, 7.4, 0, 0.3, g);
    // sofa set in the city palette
    addBox(g, 3.1, 0.55, 1.2, "#f7a8c4", -1.7, 0.45, -0.9, { tex: "fabric" });
    addBox(g, 3.1, 0.9, 0.3, "#f7a8c4", -1.7, 0.98, -1.42, { tex: "fabric" });
    addBox(g, 0.34, 0.72, 1.2, "#f7a8c4", -3.35, 0.64, -0.9, { tex: "fabric" });
    addBox(g, 0.34, 0.72, 1.2, "#f7a8c4", -0.05, 0.64, -0.9, { tex: "fabric" });
    for (const [cx, cc] of [[-2.55, secondary], [-1.7, "#ffffff"], [-0.85, secondary]] as const) {
      const cushionMesh = addBox(g, 0.62, 0.62, 0.18, cc, cx, 0.95, -1.18, { tex: "fabric" });
      cushionMesh.rotation.x = -0.18;
    }
    addBox(g, 1.7, 0.1, 0.85, "#ffffff", -1.7, 0.44, 0.35, { rough: 0.4 });
    addBox(g, 0.12, 0.42, 0.12, "#334155", -2.4, 0.21, 0.35, { rough: 0.4, metal: 0.6 });
    addBox(g, 0.12, 0.42, 0.12, "#334155", -1.0, 0.21, 0.35, { rough: 0.4, metal: 0.6 });
    part(g, sphGeo(0.3, 12, 10), mat(secondary, 0.8, "floral", "#ffffff"), -1.7, 0.72, 0.35);
    // miniature landmark on a pedestal, labelled
    addBox(g, 2.5, 0.85, 2.5, "#f1f5f9", 2.65, 0.43, -0.9, { rough: 0.6, tex: "concrete" });
    addBox(g, 2.7, 0.12, 2.7, secondary, 2.65, 0.9, -0.9, { shadow: false });
    const mini = new THREE.Group();
    mini.position.set(2.65, 0.96, -0.9);
    mini.scale.setScalar(0.34);
    g.add(mini);
    buildLandmarkInto(mini, theme.branchId, accent, secondary);
    sign([theme.landmark], accent, "#ffffff", 2.65, 0.45, 0.42, 2.3, 0, 0.34, g);
    // hanging banners + lanterns in city colours
    for (let i = 0; i < 5; i++) {
      addBox(g, 0.66, 1.85, 0.05, [accent, "#ffffff", secondary][i % 3]!, -3.2 + i * 1.6, 3.75, 2.15, { shadow: false, rough: 0.9, tex: "fabric" });
    }
    addBox(g, 7.8, 0.08, 0.08, "#334155", 0, 4.72, 2.15, { shadow: false });
    for (let i = 0; i < 4; i++) {
      const lantern = part(g, sphGeo(0.34, 14, 10),
        new THREE.MeshStandardMaterial({ color: i % 2 ? secondary : accent, emissive: i % 2 ? secondary : accent, emissiveIntensity: 0.55, roughness: 0.7 }),
        -3.0 + i * 2.0, 3.35, 1.15, 1, 0.82, 1);
      lantern.castShadow = false;
      addBox(g, 0.035, 0.75, 0.035, "#334155", -3.0 + i * 2.0, 3.95, 1.15, { shadow: false });
    }
    // planters flanking the vignette
    for (const px of [-3.7, 3.7]) {
      addBox(g, 0.85, 0.55, 0.85, secondary, px, 0.28, 1.7, { tex: "speckle" });
      part(g, sphGeo(0.52, 12, 10), mat("#2f7d3b", 0.95, "speckle"), px, 0.95, 1.7);
      part(g, sphGeo(0.36, 10, 8), mat(accent, 0.9, "floral", "#ffffff"), px + 0.25, 1.25, 1.7);
    }
  }
  buildInteriorTheme(TAIPEI_THEME);

  // ---- Emergency / utility visuals (power outage, water outage, typhoon) ----
  const emergencyGroup = new THREE.Group();
  emergencyGroup.name = "scaled-root";
  emergencyGroup.visible = false;
  world.add(emergencyGroup);
  for (const [ex, ez, label] of [
    [-22.5, 21.9, "緊急出口 EXIT"], [22.5, 21.9, "緊急出口 EXIT"],
    [-7.5, 7, "緊急照明"], [7.5, -7, "緊急照明"], [-22.5, -7, "緊急照明"],
  ] as const) {
    const tex = textTexture([label], "#065f46", "#ffffff", 640, 160, 800);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    m.position.set(ex, 3.4, ez);
    m.scale.x = 1 / MAP_SCALE;
    emergencyGroup.add(m);
    const glow = part(emergencyGroup, sphGeo(0.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#bbf7d0", emissive: "#22c55e", emissiveIntensity: 2.2 }), ex, 3.05, ez);
    glow.castShadow = false;
  }
  const waterSignGroup = new THREE.Group();
  waterSignGroup.name = "scaled-root";
  waterSignGroup.visible = false;
  world.add(waterSignGroup);
  for (const [wx, wz] of [[2.9, 19.3], [-6.0, 19.15]] as const) {
    const tex = textTexture(["停水維修中", "WATER OUTAGE"], "#b45309", "#ffffff", 640, 256, 800);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.95),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    m.position.set(wx, 1.7, wz);
    m.rotation.y = Math.PI;
    m.scale.x = 1 / MAP_SCALE;
    waterSignGroup.add(m);
    const post = new THREE.Mesh(boxGeo(0.07, 1.25, 0.07), mat("#8b98a5", 0.4, undefined, undefined, 1, 0.7));
    post.position.set(wx, 0.62, wz);
    waterSignGroup.add(post);
  }
  // Rain / snow fall over the plaza + parking (outside the glass facade),
  // so the weather reads clearly when you arrive at a branch.
  const RAIN_COUNT = 1100;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = -165 + Math.random() * 330;
    rainPos[i * 3 + 1] = Math.random() * 22;
    rainPos[i * 3 + 2] = 58 + Math.random() * 135;
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: "#bfdbfe", size: 0.17, transparent: true, opacity: 0.8,
  }));
  rain.visible = false;
  scene.add(rain);
  const SNOW_COUNT = 1300;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = -165 + Math.random() * 330;
    snowPos[i * 3 + 1] = Math.random() * 24;
    snowPos[i * 3 + 2] = 55 + Math.random() * 140;
  }
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    color: "#ffffff", size: 0.3, transparent: true, opacity: 0.95,
  }));
  snow.visible = false;
  scene.add(snow);

  // ---- Environment: hour (9:00 open -> 21:00 close) x city weather ----
  // Keyframes sweep morning -> noon -> afternoon -> sunset -> dusk -> night;
  // weather then dims/greys the result and toggles rain/snow/fog/clouds.
  const utility: UtilityState = { powerOut: false, waterOut: false, typhoon: false };
  const envState: { hour: number; weather: WeatherKind } = { hour: 9, weather: "sunny" };
  interface SkyKey { h: number; sky: string; sun: string; sunI: number; hemiI: number; fillI: number; envI: number; expo: number }
  const SKY_KEYS: SkyKey[] = [
    { h: 9,    sky: "#a8d4f2", sun: "#fff2dc", sunI: 2.0,  hemiI: 0.95, fillI: 0.4,  envI: 0.35, expo: 1.08 },
    { h: 12,   sky: "#8ec9f5", sun: "#ffffff", sunI: 2.35, hemiI: 1.0,  fillI: 0.45, envI: 0.38, expo: 1.1 },
    { h: 16,   sky: "#a5cdef", sun: "#ffe9c4", sunI: 1.9,  hemiI: 0.92, fillI: 0.38, envI: 0.34, expo: 1.07 },
    { h: 17.6, sky: "#f6b17a", sun: "#ff9a3c", sunI: 1.45, hemiI: 0.78, fillI: 0.3,  envI: 0.28, expo: 1.06 },
    { h: 18.6, sky: "#d97757", sun: "#ff7a2f", sunI: 0.95, hemiI: 0.62, fillI: 0.24, envI: 0.22, expo: 1.04 },
    { h: 19.6, sky: "#4a4e7a", sun: "#c7d2fe", sunI: 0.38, hemiI: 0.48, fillI: 0.2,  envI: 0.16, expo: 1.02 },
    { h: 21,   sky: "#101a33", sun: "#aebfff", sunI: 0.16, hemiI: 0.36, fillI: 0.16, envI: 0.12, expo: 1.0 },
  ];
  // 台北店黑金夜景內裝（其他分店維持原樣）
  const taipeiInterior = buildTaipeiInterior(renderer, luxPlaces);
  scene.add(taipeiInterior.solids, taipeiInterior.glows);
  for (const c of taipeiInterior.colliders) colliders.push({ ...c, lux: true });
  let luxMix = 0, luxStepped = -1;
  const NIGHT_LIGHTS = nightLights.map((pl) => pl.position.toArray() as [number, number, number]);
  // 店內燈位比燈多：只點亮離玩家最近的七處，每處照 38 公尺內，換燈時看不出來
  const LUX_SPOTS: [number, number][] = [[-70, 53], [-55, 34], [-22, 46], [10, 40], [36, 56], [68, 34], [78, 57], [-69, 2], [-26, -3], [8, 0], [32, -14], [66, 3], [-67, -45], [-25, -48], [13, -49], [36, -40], [59, -38], [80, -42]];
  let luxLights = LUX_SPOTS.slice(0, 7);
  const litFrom = new THREE.Vector2(1e6, 0);
  function placeLights() {
    const lux = luxMix > 0.5;
    nightLights.forEach((pl, i) => { if (lux) pl.position.set(luxLights[i]![0], 6.2, luxLights[i]![1]); else pl.position.set(...NIGHT_LIGHTS[i]!); pl.distance = lux ? 38 : 115; });
  }
  let baseFov = 94, runBoost = 1;
  function updateLuxMix() {
    const { x, y: z } = playerPos, indoors = isTaipeiBranch && Math.abs(x) < 91 && z > -66.5;
    luxMix = indoors ? THREE.MathUtils.clamp((70.5 - z) / 5, 0, 1) : 0;
    const step = Math.round(luxMix * 24);
    if (step !== luxStepped) { luxStepped = step; applyEnvironment(); camera.fov = baseFov - luxMix * 12; camera.updateProjectionMatrix(); }
    if (indoors && litFrom.distanceToSquared(playerPos) > 9) {
      litFrom.copy(playerPos); const far = ([a, b]: [number, number]) => (a - x) ** 2 + (b - z) ** 2;
      luxLights = [...LUX_SPOTS].sort((a, b) => far(a) - far(b)).slice(0, 7); placeLights();
    }
    taipeiInterior.setReflections(luxMix > 0.2 && quality !== "smooth");
  }
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();
  function applyEnvironment() {
    emergencyGroup.visible = utility.powerOut;
    waterSignGroup.visible = utility.waterOut;
    const hour = Math.max(9, Math.min(21, envState.hour));
    let k0 = SKY_KEYS[0]!;
    let k1 = SKY_KEYS[SKY_KEYS.length - 1]!;
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      if (hour >= SKY_KEYS[i]!.h && hour <= SKY_KEYS[i + 1]!.h) { k0 = SKY_KEYS[i]!; k1 = SKY_KEYS[i + 1]!; break; }
    }
    const t = k1.h === k0.h ? 0 : (hour - k0.h) / (k1.h - k0.h);
    const lerp = (a: number, b: number) => a + (b - a) * t;
    const sky = tmpColorA.set(k0.sky).lerp(tmpColorB.set(k1.sky), t).clone();
    const sunCol = tmpColorA.set(k0.sun).lerp(tmpColorB.set(k1.sun), t).clone();
    let sunI = lerp(k0.sunI, k1.sunI);
    let hemiI = lerp(k0.hemiI, k1.hemiI);
    let fillI = lerp(k0.fillI, k1.fillI);
    let envI = lerp(k0.envI, k1.envI);
    let expo = lerp(k0.expo, k1.expo);
    const night = THREE.MathUtils.clamp((hour - 18.4) / 1.8, 0, 1);
    // weather shaping
    const w = utility.typhoon ? "rain" : envState.weather;
    let fogNear = 340, fogFar = 980;
    let cloudOpacity = 0.35, cloudTint = "#ffffff";
    if (w === "cloudy") {
      sunI *= 0.55; hemiI *= 0.92; sky.lerp(tmpColorB.set("#b8c4cf"), 0.45);
      cloudOpacity = 0.92; cloudTint = "#e8edf2"; fogNear = 260; fogFar = 820;
    } else if (w === "rain") {
      sunI *= utility.typhoon ? 0.3 : 0.42; hemiI *= 0.85;
      sky.lerp(tmpColorB.set("#7d94a8"), utility.typhoon ? 0.75 : 0.6);
      cloudOpacity = 0.97; cloudTint = "#9fb2c1"; fogNear = 180; fogFar = 680;
    } else if (w === "snow") {
      sunI *= 0.72; hemiI *= 1.02; sky.lerp(tmpColorB.set("#dbe7f2"), 0.5);
      cloudOpacity = 0.9; cloudTint = "#f2f6fb"; fogNear = 200; fogFar = 720;
    } else if (w === "fog") {
      sunI *= 0.4; hemiI *= 0.95; sky.lerp(tmpColorB.set("#c3ccd4"), 0.72);
      cloudOpacity = 0.75; cloudTint = "#d5dce2"; fogNear = 26; fogFar = 165;
    }
    if (utility.powerOut) {
      // blackout: emergency lighting only, whatever the sky is doing
      sunI *= 0.35; hemiI = Math.min(hemiI, 0.3); fillI = 0.08; envI = 0.05; expo = 0.98;
      sky.lerp(tmpColorB.set("#334155"), 0.55);
    }
    (scene.background as THREE.Color).copy(sky);
    const fog = scene.fog as THREE.Fog;
    fog.color.copy(sky).lerp(tmpColorB.set("#ffffff"), 0.18);
    fog.near = fogNear; fog.far = fogFar;
    hemi.intensity = hemiI;
    hemi.color.copy(sky).lerp(tmpColorB.set("#ffffff"), 0.65);
    sun.intensity = sunI;
    sun.color.copy(sunCol);
    fill.intensity = fillI;
    scene.environmentIntensity = envI;
    renderer.toneMappingExposure = expo;
    // sun travels east -> west and sinks into the sunset; moon takes over
    const dayT = (hour - 9) / 12;
    const sunAngle = Math.PI * (0.08 + dayT * 0.92);
    const sunX = Math.cos(sunAngle) * 230;
    const sunY = Math.max(6, Math.sin(sunAngle) * 190 - dayT * 55);
    sunDir.set(sunX, Math.max(55, sunY), 120 - dayT * 60);
    sunDisc.position.set(sunX * 1.9, sunY * 1.9, 260 - dayT * 120);
    sunHalo.position.copy(sunDisc.position);
    const sunVisible = hour < 19.3 && w !== "rain" && w !== "fog";
    sunDisc.visible = sunVisible;
    sunHalo.visible = sunVisible;
    (sunDisc.material as THREE.MeshBasicMaterial).color.copy(sunCol);
    (sunHalo.material as THREE.SpriteMaterial).color.copy(sunCol);
    (sunHalo.material as THREE.SpriteMaterial).opacity = w === "cloudy" || w === "snow" ? 0.25 : 0.55;
    moonDisc.visible = hour > 18.7 && w !== "rain" && w !== "fog";
    moonDisc.position.set(180 - dayT * 160, 150 + night * 90, -320);
    (stars.material as THREE.PointsMaterial).opacity =
      night * (w === "sunny" ? 0.95 : w === "cloudy" || w === "snow" ? 0.3 : 0.05);
    cloudMat.opacity = cloudOpacity * (1 - night * 0.55);
    cloudMat.color.set(cloudTint).lerp(tmpColorB.set("#2b3350"), night * 0.75);
    cloudGroup.visible = w !== "sunny" || cloudOpacity > 0.3;
    // night: warm store lights + parking lamp glows (off in a blackout)
    const lampLevel = utility.powerOut ? 0 : night;
    for (const pl of nightLights) pl.intensity = lampLevel * 520;
    taipeiInterior.setTime(THREE.MathUtils.smoothstep(hour, 16.8, 18.8), !utility.powerOut);
    // 台北店內：陽光被天花板擋住，改由暖色燈光照明；走出店外慢慢換回天光
    const inside = luxMix, on = utility.powerOut ? 0.25 : 1;
    if (inside > 0) {
      const to = (a: number, b: number) => a + (b - a) * inside;
      sun.intensity = to(sun.intensity, 0.55 * on); sun.color.lerp(tmpColorB.set("#ffd9ac"), inside); sun.shadow.intensity = 1 - inside;
      hemi.intensity = to(hemi.intensity, 0.85 * on); hemi.color.lerp(tmpColorB.set("#ffdcb8"), inside); hemi.groundColor.set("#cbb894").lerp(tmpColorB.set("#4a382c"), inside);
      fill.intensity = to(fill.intensity, 0.35 * on); scene.environmentIntensity = to(envI, 0.9 * on);
      renderer.toneMappingExposure = to(expo, 1.12);
      fog.near = to(fog.near, 400); fog.far = to(fog.far, 1200);
      for (const pl of nightLights) pl.intensity = to(pl.intensity, 70 * on);
    } else { sun.shadow.intensity = 1; hemi.groundColor.set("#cbb894"); }
    scene.environment = inside > 0.5 ? taipeiInterior.environment : environmentTexture;
    placeLights();
    lampGlowMat.opacity = lampLevel * 0.85;
    rain.visible = w === "rain" && luxMix < 0.5; // 台北店有天花板，雨雪不飄進店裡
    snow.visible = w === "snow" && luxMix < 0.5;
    snowGroundMat.opacity = w === "snow" ? 0.88 : 0;
  }
  function applyUtility() { applyEnvironment(); }
  applyEnvironment();

  // ================= People in the world =================
  // The player character IS G-Dragon the boss from the very start: black/
  // gold outfit with daisy pin, beret and sunglasses. Starts in the parking
  // lot facing the facade, then walks in through the entrance.
  const player = makePerson({
    shirt: "#17171c", pants: "#17171c", skin: "#f2c49b", hair: "#2b211b",
    hairStyle: 0, uniform: true, manager: true, seed: 7,
  });
  addRoleAccessories(player);
  setPersonRole(player, "boss");
  const PLAYER_START = { x: -22.5 * MAP_SCALE, z: 35.5 * MAP_SCALE };
  player.group.position.set(PLAYER_START.x, 0, PLAYER_START.z);
  player.group.visible = false; // first-person: you see through their eyes
  scene.add(player.group);
  const playerPos = new THREE.Vector2(PLAYER_START.x, PLAYER_START.z);
  const customerPerson = makePerson({
    shirt: "#f7a8c4", pants: "#17171c", skin: "#e8b088", hair: "#4a2f1d",
    hairStyle: 2, pattern: "floral", accent: "#ffffff", seed: 42,
  });
  customerPerson.group.visible = false;
  scene.add(customerPerson.group);
  let playerMode: "manager" | "customer" = "manager";
  const activePerson = () => (playerMode === "customer" ? customerPerson : player);

  // ---- First-person hands + tool (workstation experience view) ----
  // Reference photos: you stand at the counter and see both hands reaching
  // over the worktop, holding the tool of the job. The hands ride on the
  // camera so they stay in frame while you look around the station.
  scene.add(camera);
  const handsGroup = new THREE.Group();
  handsGroup.visible = false;
  camera.add(handsGroup);
  const sleeveMats: THREE.MeshStandardMaterial[] = [];
  const makeHand = (side: 1 | -1) => {
    const hand = new THREE.Group();
    hand.position.set(side * 0.34, -0.36, -0.62);
    hand.rotation.set(0.5, side * -0.32, side * 0.18);
    const skin = mat("#eebd94", 0.62);
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: makeTexture("stripe", "#ffffff", "#17171c"), roughness: 0.85 });
    sleeveMats.push(sleeveMat);
    const forearm = part(hand, capsuleGeo(0.052, 0.34, 6, 14), skin, side * 0.1, -0.13, 0.14);
    forearm.rotation.set(1.15, 0, side * 0.55);
    const sleeve = part(hand, capsuleGeo(0.068, 0.2, 6, 14), sleeveMat, side * 0.17, -0.22, 0.27);
    sleeve.rotation.set(1.15, 0, side * 0.55);
    const palm = part(hand, sphGeo(0.078, 18, 14), skin, 0, 0, -0.02, 1, 0.42, 1.35);
    palm.rotation.x = 0.35;
    for (let f = 0; f < 4; f++) {
      const finger = part(hand, capsuleGeo(0.016, 0.075, 4, 10), skin,
        -0.045 + f * 0.03, -0.018 - Math.abs(f - 1.5) * 0.006, -0.13);
      finger.rotation.x = 1.25;
    }
    const thumb = part(hand, capsuleGeo(0.018, 0.065, 4, 10), skin, side * -0.075, -0.01, -0.07);
    thumb.rotation.set(1.05, 0, side * 0.75);
    // GD 風飾品：金戒指＋銀戒指＋鍊手環（明亮藝術家工作室第一人稱）
    const ringGold = part(hand, torusGeo(0.02, 0.006, 8, 20),
      mat("#d4a017", 0.25, undefined, undefined, 1, 0.9), -0.015, -0.028, -0.115);
    ringGold.rotation.x = 1.25;
    const ringSilver = part(hand, torusGeo(0.019, 0.005, 8, 20),
      mat("#cbd5e1", 0.25, undefined, undefined, 1, 0.9), 0.045, -0.03, -0.11);
    ringSilver.rotation.x = 1.25;
    const bracelet = part(hand, torusGeo(0.058, 0.009, 8, 26),
      mat("#9ca3af", 0.3, undefined, undefined, 1, 0.9), side * 0.055, -0.075, 0.045);
    bracelet.rotation.set(1.15, 0, side * 0.55);
    const daisyPin = part(hand, cylGeo(0.026, 0.026, 0.012, 16), mat("#ffffff", 0.5), side * 0.14, -0.16, 0.24);
    daisyPin.rotation.set(1.15, 0, side * 0.55);
    handsGroup.add(hand);
    return hand;
  };
  const leftHand = makeHand(-1);
  const rightHand = makeHand(1);
  const toolGroups = new Map<string, THREE.Group>();
  const makeTool = (kind: string, build: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    g.position.set(0.02, 0.035, -0.13);
    g.rotation.set(0.5, -0.25, 0.1);
    g.visible = false;
    build(g);
    rightHand.add(g);
    toolGroups.set(kind, g);
  };
  makeTool("scanner", (g) => {
    part(g, boxGeo(0.055, 0.16, 0.07), mat("#1f2937", 0.45), 0, -0.02, 0);
    part(g, boxGeo(0.09, 0.06, 0.13), mat("#374151", 0.4), 0, 0.07, -0.03);
    part(g, boxGeo(0.055, 0.012, 0.012), mat("#ef4444", 0.25), 0, 0.07, -0.1);
  });
  makeTool("spatula", (g) => {
    const handle = part(g, cylGeo(0.014, 0.014, 0.2, 10), mat("#1f2937", 0.5), 0, 0.02, 0.02);
    handle.rotation.x = 1.1;
    part(g, boxGeo(0.09, 0.012, 0.12), mat("#c7ccd4", 0.28, undefined, undefined, 1, 0.85), 0, 0.1, -0.12);
  });
  makeTool("hexkey", (g) => {
    const shaft = part(g, cylGeo(0.011, 0.011, 0.17, 8), mat("#8b98a5", 0.3, undefined, undefined, 1, 0.85), 0, 0.03, -0.04);
    shaft.rotation.x = 1.2;
    const grip = part(g, cylGeo(0.012, 0.012, 0.09, 8), mat("#be123c", 0.5), 0.035, -0.015, 0.035);
    grip.rotation.z = 1.2;
  });
  makeTool("spray", (g) => {
    part(g, cylGeo(0.04, 0.045, 0.16, 14), mat("#38bdf8", 0.4), 0, 0, 0);
    part(g, boxGeo(0.09, 0.035, 0.045), mat("#0369a1", 0.45), 0, 0.1, -0.025);
    part(g, boxGeo(0.045, 0.07, 0.02), mat("#fde68a", 0.9, "fabric"), -0.06, -0.04, -0.03);
  });
  makeTool("radio", (g) => {
    part(g, boxGeo(0.07, 0.15, 0.045), mat("#111827", 0.5), 0, 0, 0);
    part(g, cylGeo(0.006, 0.006, 0.18, 6), mat("#111827", 0.5), 0.025, 0.15, 0);
    part(g, boxGeo(0.04, 0.025, 0.012), mat("#22c55e", 0.3), 0, 0.035, -0.03);
  });
  makeTool("tray", (g) => {
    part(g, cylGeo(0.17, 0.14, 0.018, 22), mat("#b45309", 0.65), 0, 0.02, -0.05);
    part(g, cylGeo(0.09, 0.07, 0.025, 18), mat("#ffffff", 0.3), -0.03, 0.045, -0.05);
    for (let i = 0; i < 4; i++)
      part(g, sphGeo(0.028, 10, 8), mat("#8a5a3b", 0.7), -0.03 + Math.cos(i * 1.6) * 0.04, 0.07, -0.05 + Math.sin(i * 1.6) * 0.035);
  });
  makeTool("pencil", (g) => {
    const pencil = part(g, cylGeo(0.011, 0.011, 0.2, 8), mat("#f59e0b", 0.55), 0, 0.03, -0.04);
    pencil.rotation.set(1.15, 0, 0.35);
    part(g, boxGeo(0.2, 0.012, 0.26), mat("#ffffff", 0.85), -0.08, -0.045, -0.06);
  });
  makeTool("caliper", (g) => {
    part(g, boxGeo(0.025, 0.018, 0.24), mat("#c7ccd4", 0.3, undefined, undefined, 1, 0.85), 0, 0.03, -0.05);
    part(g, boxGeo(0.07, 0.05, 0.07), mat("#374151", 0.4), 0, 0.035, -0.02);
    part(g, boxGeo(0.05, 0.018, 0.09), mat("#8b98a5", 0.3, undefined, undefined, 1, 0.85), 0.025, 0.03, -0.16);
  });
  makeTool("clipboard", (g) => {
    part(g, boxGeo(0.2, 0.014, 0.28), mat("#b45309", 0.8, "wood"), 0, 0, -0.05);
    part(g, boxGeo(0.17, 0.008, 0.24), mat("#ffffff", 0.85), 0, 0.014, -0.05);
    part(g, boxGeo(0.07, 0.02, 0.035), mat("#8b98a5", 0.35, undefined, undefined, 1, 0.8), 0, 0.025, -0.18);
  });
  makeTool("box", (g) => {
    part(g, boxGeo(0.24, 0.16, 0.2), mat("#d6b48c", 0.95, "cardboard"), 0, 0.02, -0.08);
    part(g, boxGeo(0.16, 0.025, 0.21), mat("#b45309", 0.8), 0, 0.11, -0.08);
  });
  makeTool("catalog", (g) => {
    part(g, boxGeo(0.2, 0.016, 0.27), mat("#ec6fa5", 0.65, "floral", "#ffffff"), 0, 0, -0.06);
    part(g, boxGeo(0.16, 0.01, 0.1), mat("#f5c542", 0.6), 0, 0.016, -0.12);
  });
  makeTool("card", (g) => {
    part(g, boxGeo(0.16, 0.008, 0.1), mat("#0a7a5c", 0.4), 0, 0.02, -0.07);
    part(g, boxGeo(0.16, 0.01, 0.025), mat("#111827", 0.4), 0, 0.026, -0.1);
  });
  const ROLE_TOOL: Record<string, string> = {
    boss: "clipboard", manager: "clipboard", sales: "catalog", warehouse: "scanner", cashier: "scanner",
    assembly: "hexkey", service: "clipboard", cleaning: "spray", security: "radio",
    chef: "spatula", server: "tray", designer: "pencil", developer: "caliper",
    production: "caliper", manufacturing: "hexkey", tester: "clipboard", driver: "box", customer: "card",
  };
  const ROLE_SLEEVE: Record<string, string> = {
    boss: "#f5c542", manager: "#17171c", sales: "#ec6fa5", warehouse: "#57534e", cashier: "#d14d8b",
    assembly: "#17171c", service: "#2a9d8f", cleaning: "#7fc8a9", security: "#17171c",
    chef: "#f7a8c4", server: "#d14d8b", designer: "#ec6fa5", developer: "#2a9d8f",
    production: "#d97706", manufacturing: "#17171c", tester: "#d14d8b", driver: "#17171c", customer: "#f7a8c4",
  };
  let handsPulseUntil = 0;
  interface TrashPile { group: THREE.Group; x: number; z: number }
  const trashPiles: TrashPile[] = [];
  let persuadeTimer = 0;
  interface IncidentActors {
    group: THREE.Group; a: Person; b: Person; type: IncidentKind;
    x: number; z: number; t: number;
    thiefState?: "fleeing" | "caught" | "escaped";
    guardBoost?: boolean;
    notified?: boolean;
  }
  let incident: IncidentActors | null = null;
  let customerNear = false;
  let playerAngle = Math.PI; // facing the store (-z)
  // First-person look: lookYaw uses the same convention as playerAngle
  // (direction = sin/cos), lookPitch > 0 looks up.
  let lookYaw = Math.PI;
  let lookPitch = 0.05;
  let poseTimer = 0;
  let poseKind: "sit" | "lie" | "stand" | "work" | null = null;
  let poseBaseY = 0;
  let returnPos: THREE.Vector2 | null = null;

  interface StaffNpc { person: Person; mode: StaffMode; zone: ZoneId; target: THREE.Vector2; path: THREE.Vector2[]; id: number; role: string; key: string; female: boolean;
    steps: WorkStep[]; step: WorkStep | null; settled: boolean; doing: number; turn: number; travel: number; held: number; seated: boolean; expecting: boolean; pace: number; lane: number; pile: TrashPile | null }
  const STAFF_POOL = 54; // branch representatives (up to 36 rendered; roster unlimited) + factory 10 + 8 HQ department heads
  const staffNpcs: StaffNpc[] = [];
  void loadStaffModels(async () => {
    const [male, female] = await Promise.all([import("./staffModels/male"), import("./staffModels/female")]);
    return { male: male.default, female: female.default };
  }).then((ok) => {
    if (ok || disposed) return;
    // 新模型載入失敗（例如瀏覽器不支援）：換回簡單模型，店員不會消失
    for (const [i, npc] of staffNpcs.entries()) {
      const female = npc.female, role = npc.role || null;
      const old = makePerson({ shirt: "#ffffff", pants: female ? "#2a2a30" : "#17171c", uniform: true, female, skirt: female, hairStyle: female ? 2 : 0, seed: i + 1 });
      npc.person.group.remove(npc.person.body); npc.person.group.add(old.body); npc.person.group.scale.copy(old.group.scale);
      Object.assign(npc.person, { body: old.body, legL: old.legL, legR: old.legR, armL: old.armL, armR: old.armR, uniform: undefined });
      addRoleAccessories(npc.person); setPersonRole(npc.person, role);
    }
  });
  for (let i = 0; i < STAFF_POOL; i++) {
    // 先當作預備人員，員工上場時才換成本人的外觀（見 setStaff）
    const female = i % 2 === 1, model = makeUniformPerson(staffLook({ female, face: 0, style: 0, hair: 0, skin: 0 }), i + 1, makeStaffHat);
    const p: Person = { ...model, uniform: model };
    p.group.visible = false;
    scene.add(p.group);
    staffNpcs.push({ person: p, mode: "off", zone: "entrance", target: new THREE.Vector2(0, 0), path: [], id: i, role: "", key: "", female,
      steps: [], step: null, settled: false, doing: 0, turn: i, travel: 0, held: 0, seated: false, expecting: false, pace: 1, lane: -1, pile: null });
  }
  // Plan a staff route with A* (short hops stay direct inside findPath)
  function setStaffTarget(npc: StaffNpc, target: THREE.Vector2) {
    npc.target = target;
    const pos = npc.person.group.position;
    npc.path = findPath(pos.x, pos.z, target.x, target.y, ((npc.id % 5) - 2) * 0.45);
  }
  function followStaffPath(npc: StaffNpc, speed: number, dt: number): boolean {
    const replan = () => {
      const pos = npc.person.group.position;
      npc.path = findPath(pos.x, pos.z, npc.target.x, npc.target.y, ((npc.id % 7) - 3) * 0.55);
    };
    const waypoint = npc.path[0];
    if (!waypoint) return moveToward(npc.person, npc.target, speed, dt, true, replan);
    if (moveToward(npc.person, waypoint, speed, dt, true, replan)) npc.path.shift();
    return npc.path.length === 0 &&
      Math.hypot(npc.person.group.position.x - npc.target.x, npc.person.group.position.z - npc.target.y) < 0.95;
  }
  interface Customer {
    person: Person;
    path: THREE.Vector2[];
    state: "walk" | "browse" | "try" | "help" | "queue" | "desk" | "leave"; // help＝停下來等銷售員，desk＝在客服櫃台等
    needs: boolean;      // 需要銷售員介紹才會決定買不買
    helped: boolean;
    asked: number;       // 已經等店員幾秒
    wait: number;
    lane: number;        // personal lane offset so shoppers don't stack up
    tryId?: string;
    tryPose?: "sit" | "lie" | "stand" | "work";
    trySpot?: { x: number; z: number; y: number; face: number };
    tryName?: string;
    browsesLeft: number;
    mystery?: boolean;
    cart?: THREE.Group;
    // ---- 真實人數 ----
    opts: PersonOpts;
    look: CrowdLook;
    dress: (body: THREE.Group) => void; // 帽子、圍巾等配件（完整模型才加）
    light: { body: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh };
    detailed: boolean;
    hasCart: boolean;
    bag: boolean;
    laneIdx: number; // 排在哪一條收銀線，-1 = 沒在排
    order: number;   // 排隊先後
    waited: number;  // 已排隊秒數
    patience: number;
    priceTier: number;
    arrived: boolean; // 已經走到隊伍裡（還在路上的不算排隊）
    travel: number;  // 這段路走了幾秒，太久就換目的地
    dest: THREE.Vector2; // 目前要去的地方；沒走到就重新找路
    retries: number;
    door: THREE.Vector2;   // 自己進門走的那一點，錯開才不會全擠在門口
    lastIn: THREE.Vector2 | null; // 最後一次站在店裡的位置；null = 還沒進門
  }
  // Products shoppers actually sit/lie on or use, aligned to the furniture
  const TRY_PRODUCTS = INTERACTABLES.filter((it) =>
    ["sofa", "armchair", "bed", "dining", "kidsbed", "desk", "bathtub", "wardrobe", "plush", "lamp", "mirror", "kitchen",
     "cornerSofa", "rocking", "vanity", "gamingChair", "originHall", "originProcess"].includes(it.id));
  const customers: Customer[] = [];
  const tryOccupied = new Set<string>();
  // ================= 店員實際在做的工作（內容見 staffWork.ts，只影響畫面） =================
  const hostOf = new Map<Customer, StaffNpc>(); // 客人正由哪位店員服務
  const DISPLAYS = INTERACTABLES.filter((it) => ["sofa", "armchair", "bed", "wardrobe", "duvet", "dining", "kidsbed", "plush", "desk", "shelf", "mirror", "lamp",
    "marketShelf", "cornerSofa", "rocking", "vanity", "gamingChair", "designer"].includes(it.id));
  const working = (npc: StaffNpc) => staffNpcs.filter((n) => n.mode === npc.mode && (npc.mode === "rest" || n.role === npc.role));
  const guestSpot = (c: Customer) => (c.state === "walk" ? { x: c.dest.x, z: c.dest.y } : { x: c.person.group.position.x, z: c.person.group.position.z });
  /** 還沒有店員服務的客人。需要介紹的客人在試用、看商品時就可以先招呼 */
  function openGuests(): Guest[] {
    const guests: Guest[] = [];
    for (const c of customers) {
      if (hostOf.has(c) || c.mystery) continue;
      const pos = c.person.group.position, at = { x: pos.x, z: pos.z, ref: c, waited: c.asked };
      if (c.state === "help" || ((c.state === "browse" || c.state === "try") && c.needs && !c.helped && c.browsesLeft === 0)) guests.push({ ...at, kind: "help" });
      else if (c.state === "walk" && c.lastIn && c.needs && !c.helped && c.browsesLeft === 0 && Math.hypot(c.dest.x - pos.x, c.dest.y - pos.z) < 40)
        guests.push({ kind: "help", ref: c, waited: 0, x: c.dest.x, z: c.dest.y }); // 快走到展示品了，先過去迎接
      else if ((c.state === "browse" && c.wait > 3) || (c.state === "try" && c.wait > 4)) guests.push({ ...at, kind: "browse" });
      else if (c.state === "queue" && c.arrived) guests.push({ ...at, kind: "queue" });
      else if (c.state === "desk" && c.arrived) guests.push({ ...at, kind: "desk" });
    }
    return guests;
  }
  function planFor(npc: StaffNpc): WorkStep[] {
    const mates = working(npc), rank = Math.max(0, mates.indexOf(npc)), here = npc.person.group.position;
    if (npc.mode === "rest") return planRest(rank, npc.turn);
    const guests = openGuests();
    return planWork(npc.role, {
      rank: npc.role === "cashier" ? Math.max(0, npc.lane) : rank, turn: npc.turn, here: { x: here.x, z: here.z }, random: Math.random, guests,
      displays: DISPLAYS.filter((it) => !tryOccupied.has(it.id)).map((it) => ({ at: { x: it.x, z: it.z }, look: { x: it.x + (it.spot.x - it.x) * 3, z: it.z + (it.spot.z - it.z) * 3 } })),
      lane: (i) => ({ at: { x: laneX(i % 6), z: 33.3 }, look: { x: laneX(i % 6), z: 38 }, open: i < openLanes, waiting: laneBusy(i) }),
      counterWaiting: patronWaiting(),
      diners: patrons.filter((pt) => pt.state === "eat").map((pt) => ({ x: pt.person.group.position.x, z: pt.person.group.position.z })),
      hqDepartment: npc.role.startsWith("hq") ? Number(npc.role.slice(2)) : 0,
    });
  }
  /** 餐廳櫃台第一位客人正在等人點餐 */
  const patronWaiting = () => patrons.some((pt) => pt.state === "order" || (pt.state === "queue" && pt.slot === 0));
  const posted = (role: string, act: string) => staffNpcs.some((n) => n.role === role && n.mode === "work" && n.settled && n.step?.act === act);
  /** 收銀員固定站同一條線；只有人數變少、自己那條線要關時才換位置 */
  function assignLanes() {
    const cashiers = staffNpcs.filter((n) => n.role === "cashier" && n.mode === "work"), used = new Set<number>();
    for (const n of cashiers) if (n.lane >= 0 && n.lane < cashiers.length && !used.has(n.lane)) used.add(n.lane); else n.lane = -1;
    for (const n of cashiers) if (n.lane < 0) { let li = 0; while (used.has(li)) li += 1; n.lane = li; used.add(li); resetWork(n); }
  }
  /** 這條收銀線現在有人（或自助機）能結帳嗎 */
  const laneStaffed = (li: number) => {
    if (li >= cashierLanes) return li < openLanes;
    const cashier = staffNpcs.find((n) => n.role === "cashier" && n.mode === "work" && n.lane === li);
    return cashier !== undefined && cashier.settled && Math.abs(cashier.person.group.position.x - laneX(li)) < 1.6;
  };
  const laneBusy = (i: number) => i < openLanes && customers.some((c) => c.laneIdx === i && c.arrived);
  /** 站到客人旁邊：找一個沒有被家具擋住、離自己最近的位置 */
  function besideGuest(npc: StaffNpc, g: { x: number; z: number }): THREE.Vector2 {
    const here = npc.person.group.position, from = Math.atan2(here.z - g.z, here.x - g.x);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6]) for (const r of [1.5, 2.1]) {
      const x = g.x + Math.cos(from + turn) * r, z = g.z + Math.sin(from + turn) * r;
      if (!insideCollider(x, z, 0.4)) return new THREE.Vector2(x, z);
    }
    return nearestFreePoint(g.x + 1.5, g.z);
  }
  function dropGuest(npc: StaffNpc) {
    for (const [c, host] of hostOf) if (host === npc) hostOf.delete(c);
  }
  function resetWork(npc: StaffNpc) { dropGuest(npc); npc.steps = []; npc.step = null; npc.settled = false; npc.seated = false; npc.pile = null; npc.path = []; }
  function nextStep(npc: StaffNpc) {
    if (!npc.steps.length) { dropGuest(npc); npc.turn += 1; npc.steps = planFor(npc); }
    const step = npc.step = npc.steps.shift()!;
    npc.doing = step.seconds * (0.85 + Math.random() * 0.3); npc.seated = false; npc.expecting = false; npc.travel = 0; npc.settled = !step.at && !step.guest;
    if (step.guest) {
      const c = step.guest.ref as Customer;
      if (hostOf.get(c) === npc) npc.settled = true; else { hostOf.set(c, npc); setStaffTarget(npc, step.at ? new THREE.Vector2(step.at.x, step.at.z) : besideGuest(npc, step.guest)); }
    } else if (step.at) setStaffTarget(npc, new THREE.Vector2(step.at.x, step.at.z));
  }
  const guestGone = (step: WorkStep) => {
    const c = step.guest!.ref as Customer;
    if (!customers.includes(c)) return true;
    if (step.guest!.kind === "queue" || step.guest!.kind === "desk") return c.state !== step.guest!.kind;
    const g = guestSpot(c);
    return !["walk", "browse", "try", "help"].includes(c.state) || Math.hypot(g.x - step.guest!.x, g.z - step.guest!.z) > 2.8;
  };
  /** 客人還在走過來：先站著等，走近了才開始招呼 */
  const expecting = (step: WorkStep, pos: THREE.Vector3) => {
    const c = step.guest?.ref as Customer | undefined;
    return c !== undefined && c.state === "walk" && Math.hypot(c.person.group.position.x - pos.x, c.person.group.position.z - pos.z) > 4.5;
  };
  const face = (person: Person, x: number, z: number, dt: number) => {
    const pos = person.group.position, dx = x - pos.x, dz = z - pos.z;
    if (Math.hypot(dx, dz) < 0.05) return;
    let diff = Math.atan2(dx, dz) - person.group.rotation.y;
    diff -= Math.round(diff / (Math.PI * 2)) * Math.PI * 2;
    person.group.rotation.y += diff * Math.min(1, dt * 6);
  };
  /** 走到定位後做事；玩家看不到的路程直接算時間，不找路也不算姿勢 */
  function workStaff(npc: StaffNpc, dt: number) {
    if (npc.step?.guest && guestGone(npc.step)) { dropGuest(npc); npc.steps = []; npc.step = null; }
    if (!npc.step) nextStep(npc);
    const step = npc.step!, person = npc.person, pos = person.group.position;
    if (!npc.settled) {
      const seat = step.act === "sit" || step.act === "sitPhone";
      const left = Math.hypot(pos.x - npc.target.x, pos.z - npc.target.y), own = person.uniform?.gait().speed ?? 1.7;
      const unseen = Math.min(Math.hypot(pos.x - playerPos.x, pos.z - playerPos.y), Math.hypot(npc.target.x - playerPos.x, npc.target.y - playerPos.y)) > 55 || !personVisibleAt(pos.x, pos.z);
      // 有客人在等時快步走；看不到的路程用同樣的速度計時，數據不會因玩家站哪裡而不同
      const speed = step.guest ? Math.max(2.9, own * 1.5) : own * (left > 14 ? 1.3 : 1.04);
      npc.travel += dt;
      if (unseen) {
        if (npc.travel < (left * 1.12) / speed) return;
        pos.set(npc.target.x, 0, npc.target.y); npc.settled = true;
      } else if (left > (seat ? 1.9 : 0.95) || npc.path.length > 1) {
        if (followStaffPath(npc, speed, dt) && left > 0.95 && npc.travel > 1) {
          if (step.at && left < 5 && !insideCollider(npc.target.x, npc.target.y, 0.3)) { pos.x = npc.target.x; pos.z = npc.target.y; } // 只差幾步被擋住：直接站到崗位，不能空著
          npc.settled = true;
        }
        if (npc.travel > 90) npc.settled = true;
        return;
      } else {
        // 最後一小步站到準確位置，手才碰得到桌面
        if (left > 0.1 && npc.travel < 91 && (seat || !insideCollider(npc.target.x, npc.target.y, 0.3))) {
          const k = Math.min(1, (0.9 * dt) / left); pos.x += (npc.target.x - pos.x) * k; pos.z += (npc.target.y - pos.z) * k; npc.seated = seat;
          return;
        }
        npc.settled = true;
      }
      npc.seated = seat;
    }
    if (step.guest) { const g = (step.guest.ref as Customer).person.group.position; face(person, g.x, g.z, dt); }
    else if (step.look) face(person, step.look.x, step.look.z, dt);
    if (!person.uniform) {   // 備用的簡單模型：只做雙手忙碌的樣子
      animatePerson(person, dt, false);
      for (const [arm, sign] of [[person.armL, 1], [person.armR, -1]] as const) (arm.parent as THREE.Group).rotation.x = -0.85 + sign * Math.sin(elapsed * 5 + npc.id) * 0.3;
    }
    npc.expecting = expecting(step, pos);
    if (npc.expecting) return;
    npc.doing -= dt * npc.pace;
    // 客人來結帳時，收銀員放下手邊的雜事
    if (npc.role === "cashier" && npc.mode === "work" && !["checkoutScan", "bagging", "payment", "handover"].includes(step.act) && npc.doing > 0.4 && laneBusy(npc.lane)) npc.doing = 0.4;
    // 有客人在等時，放下手邊的雜事去服務
    if (!step.guest && npc.mode === "work" && npc.doing > 0 && (npc.role === "sales" || npc.role === "service")) {
      const kind = npc.role === "sales" ? "help" : "desk";
      if (openGuests().some((g) => g.kind === kind)) { npc.steps = []; npc.doing = 0; }
    }
    if (npc.role === "server" && npc.mode === "work" && step.act !== "takeOrder" && !npc.steps.length && patronWaiting()) npc.doing = Math.min(npc.doing, 0.5);
    // 整套服務做完，客人才會往下走
    if (npc.doing <= 0 && step.guest && !npc.steps.length) {
      const c = step.guest.ref as Customer;
      if ((npc.role === "sales" && step.guest.kind === "help") || (npc.role === "service" && step.guest.kind === "desk")) c.helped = true;
    }
    if (npc.doing <= 0) nextStep(npc);
  }
  /** 更新姿勢：看不到的不算，遠的隔幾格算一次 */
  function poseStaff(npc: StaffNpc, dt: number) {
    const person = npc.person, u = person.uniform;
    npc.held += dt;
    if (!u || !person.group.visible) return;
    const dx = person.group.position.x - playerPos.x, dz = person.group.position.z - playerPos.y, d = Math.hypot(dx, dz);
    const behind = d > 9 && dx * Math.sin(lookYaw) + dz * Math.cos(lookYaw) < -2, every = d < 26 ? 1 : d < 50 ? 2 : 4;
    if (behind || (frameCount + npc.id) % every) return;
    const chasing = npc.pile !== null;
    u.act(Math.min(npc.held, 0.5), chasing ? (npc.settled ? "pickup" : null) : npc.settled && !npc.expecting ? npc.step?.act ?? null : null, npc.settled ? null : npc.step?.carry ?? null);
    npc.held = 0;
  }
  const SHIRTS = ["#c96f4a", "#7d9b76", "#7d9bb3", "#e3d5c3", "#a86a8a", "#5b7a99", "#d9a441", "#6b7280", "#8a9a5b", "#4a7a8a"];
  let footfallPerMinute = 6;
  // 店內同時最多 100 位客人，每一位都是真的在店裡走動的個體。
  const MAX_CUSTOMERS = 100;
  const crowd = new Crowd(scene, MAX_CUSTOMERS + 1);
  const CHECKOUT_FRONT_Z = 13.3 * MAP_SCALE;
  const QUEUE_GAP = 1.9;
  const QUEUE_MAX = 11; // 每條線最多排幾人，再長客人看一眼就走
  const laneX = (li: number) => (18.6 + li * 1.8) * MAP_SCALE;
  let openLanes = 1;     // 顧客能排的線；沒有人能結帳時仍留一條，客人會排著等
  let cashierLanes = 1;  // 前幾條線由收銀員結帳，其餘是自助結帳機
  let serviceSeconds = 2;
  let queueOrder = 0;
  let doorsOpen = true;
  let spawnTimer = 0.8;
  // Guided-route polyline (raw coords). Shoppers travel along it with a
  // personal lane offset, then step off to their display — nobody walks
  // the exact same line or piles onto the same waypoint any more.
  const ROUTE_RAW: [number, number][] = [
    [-22.5, 21.5], [-16.2, 21.5], [-16.2, -8.2], [16.2, -8.2], [16.2, 8.2],
    [-0.9, 8.2], [-0.9, 14.5], [22.5, 14.5],
  ];
  function routePoint(i: number, lane: number): THREE.Vector2 {
    const [rx, rz] = ROUTE_RAW[Math.max(0, Math.min(ROUTE_RAW.length - 1, i))]!;
    const [nx, nz] = ROUTE_RAW[Math.max(0, Math.min(ROUTE_RAW.length - 1, i + 1))]!;
    const dx = nx - rx, dz = nz - rz;
    const len = Math.hypot(dx, dz) || 1;
    return new THREE.Vector2(rx * MAP_SCALE + (-dz / len) * lane, rz * MAP_SCALE + (dx / len) * lane);
  }
  function nearestRouteIdx(x: number, z: number): number {
    let best = 0; let bestD = Infinity;
    ROUTE_RAW.forEach(([rx, rz], i) => {
      const d = Math.hypot(rx * MAP_SCALE - x, rz * MAP_SCALE - z);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }
  function routePath(fromX: number, fromZ: number, toX: number, toZ: number, lane: number): THREE.Vector2[] {
    const a = nearestRouteIdx(fromX, fromZ);
    const b = nearestRouteIdx(toX, toZ);
    const pts: THREE.Vector2[] = [];
    if (a <= b) for (let i = a; i <= b; i++) pts.push(routePoint(i, lane));
    else for (let i = a; i >= b; i--) pts.push(routePoint(i, lane));
    pts.push(new THREE.Vector2(toX, toZ));
    return pts;
  }
  // ---- Grid A* over the collider map: NPCs plan a real route around
  // furniture, counters and walls instead of walking straight lines and
  // grinding against whatever is in the way (the old "stuck" behaviour).
  // Covers the mall + delivery yard, the HQ office floor (x -148..-104)
  // and the factory campus (z -277..-193), so HQ heads and factory staff
  // pathfind on the real collider map instead of a clamped mall edge.
  const NAV = { x1: -152, z1: -284, cell: 2, cols: 151, rows: 207 };
  let navBlocked: Uint8Array | null = null;
  function buildNav() {
    navBlocked = new Uint8Array(NAV.cols * NAV.rows);
    // Mark cells covered by each collider (expanded by the body pad) instead
    // of testing every one of the ~31k cells against the collider hash:
    // the old per-cell scan ran synchronously on the first pathfind after
    // every branch switch (including travelling to the HQ) and froze the
    // main thread long enough to look like a crash on phones.
    const pad = 0.52;
    for (const col of colliders) {
      if (col.off) continue;
      const c1 = Math.max(0, Math.ceil((col.x1 - pad - NAV.x1) / NAV.cell));
      const c2 = Math.min(NAV.cols - 1, Math.floor((col.x2 + pad - NAV.x1) / NAV.cell));
      const r1 = Math.max(0, Math.ceil((col.z1 - pad - NAV.z1) / NAV.cell));
      const r2 = Math.min(NAV.rows - 1, Math.floor((col.z2 + pad - NAV.z1) / NAV.cell));
      for (let r = r1; r <= r2; r++) {
        const rowBase = r * NAV.cols;
        for (let c = c1; c <= c2; c++) navBlocked[rowBase + c] = 1;
      }
    }
  }
  function losClear(ax: number, az: number, bx: number, bz: number, pad = 0.42): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(dist / 1.35));
    for (let i = 1; i < steps; i++) {
      const d = (i / steps) * dist;
      if (d < 0.85 || dist - d < 0.85) continue; // endpoints may hug furniture
      const t = i / steps;
      if (insideCollider(ax + (bx - ax) * t, az + (bz - az) * t, pad)) return false;
    }
    return true;
  }
  // Reused A* scratch buffers: allocating three 14k-cell arrays per route
  // was a visible GC hitch whenever several NPCs replanned at once.
  const navTotal = NAV.cols * NAV.rows;
  const navG = new Float32Array(navTotal).fill(Infinity);
  const navF = new Float32Array(navTotal).fill(Infinity);
  const navCame = new Int32Array(navTotal).fill(-1);
  const navClosed = new Uint8Array(navTotal);
  const navHeap: number[] = [];
  const navVisited: number[] = [];
  // Pathfinding budget: at most a handful of A* searches per frame window.
  // Extra NPCs walk direct this frame and replan on a later frame instead
  // of every replan landing on the same main-thread slice.
  let navWindowStart = 0;
  let navSearchesInWindow = 0;
  function nearestFreePoint(x: number, z: number): THREE.Vector2 {
    if (!insideCollider(x, z, 0.46)) return new THREE.Vector2(x, z);
    for (let rad = 1.2; rad <= 7.2; rad += 1.2) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
        if (!insideCollider(px, pz, 0.46)) return new THREE.Vector2(px, pz);
      }
    }
    return new THREE.Vector2(x, z);
  }
  function findPath(fromX: number, fromZ: number, toX: number, toZ: number, lane = 0): THREE.Vector2[] {
    // Never aim inside furniture: snap the destination to open floor first,
    // otherwise the NPC pushes against the display forever.
    const snapped = nearestFreePoint(toX, toZ);
    toX = snapped.x; toZ = snapped.y;
    const target = new THREE.Vector2(toX, toZ);
    if (Math.hypot(toX - fromX, toZ - fromZ) < 1.2) return [target];
    if (losClear(fromX, fromZ, toX, toZ)) return [target];
    const navNow = performance.now();
    if (navNow - navWindowStart > 16) { navWindowStart = navNow; navSearchesInWindow = 0; }
    if (navSearchesInWindow >= 8) return [target];
    navSearchesInWindow += 1;
    if (!navBlocked) buildNav();
    const blocked = navBlocked!;
    const toCell = (x: number, z: number) => ({
      c: Math.max(0, Math.min(NAV.cols - 1, Math.round((x - NAV.x1) / NAV.cell))),
      r: Math.max(0, Math.min(NAV.rows - 1, Math.round((z - NAV.z1) / NAV.cell))),
    });
    const nearestFree = (c0: number, r0: number) => {
      if (!blocked[r0 * NAV.cols + c0]) return { c: c0, r: r0 };
      for (let rad = 1; rad <= 7; rad++) {
        for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
          const c = c0 + dc, r = r0 + dr;
          if (c < 0 || r < 0 || c >= NAV.cols || r >= NAV.rows) continue;
          if (!blocked[r * NAV.cols + c]) return { c, r };
        }
      }
      return { c: c0, r: r0 };
    };
    const sc = toCell(fromX, fromZ);
    const gc = toCell(toX, toZ);
    const start = nearestFree(sc.c, sc.r);
    const goal = nearestFree(gc.c, gc.r);
    const startIdx = start.r * NAV.cols + start.c;
    const goalIdx = goal.r * NAV.cols + goal.c;
    // Reused scratch buffers, reset only for visited cells afterwards:
    // filling all ~31k cells three times per route was a GC/CPU hitch.
    const gScore = navG;
    const fScore = navF;
    const came = navCame;
    const closed = navClosed;
    const heap = navHeap;
    heap.length = 0;
    navVisited.length = 0;
    navVisited.push(startIdx);
    heap.push(startIdx);
    gScore[startIdx] = 0;
    const heuristic = (idx: number) => {
      const c = idx % NAV.cols, r = Math.floor(idx / NAV.cols);
      const dc = Math.abs(c - goal.c), dr = Math.abs(r - goal.r);
      return (Math.max(dc, dr) + 0.4142 * Math.min(dc, dr)) * NAV.cell;
    };
    fScore[startIdx] = heuristic(startIdx);
    const heapPush = (idx: number) => {
      heap.push(idx);
      let i = heap.length - 1;
      while (i > 0) {
        const parent = Math.floor((i - 1) / 2);
        if (fScore[heap[parent]!]! <= fScore[heap[i]!]!) break;
        [heap[parent], heap[i]] = [heap[i]!, heap[parent]!];
        i = parent;
      }
    };
    const heapPop = (): number => {
      const top = heap[0]!;
      const lastIdx = heap.pop()!;
      if (heap.length) {
        heap[0] = lastIdx;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let smallest = i;
          if (l < heap.length && fScore[heap[l]!]! < fScore[heap[smallest]!]!) smallest = l;
          if (r < heap.length && fScore[heap[r]!]! < fScore[heap[smallest]!]!) smallest = r;
          if (smallest === i) break;
          [heap[smallest], heap[i]] = [heap[i]!, heap[smallest]!];
          i = smallest;
        }
      }
      return top;
    };
    let found = false;
    let expansions = 0;
    while (heap.length && expansions < 16000) {
      const cur = heapPop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      expansions += 1;
      if (cur === goalIdx) { found = true; break; }
      const cc = cur % NAV.cols, cr = Math.floor(cur / NAV.cols);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= NAV.cols || nr >= NAV.rows) continue;
        const nIdx = nr * NAV.cols + nc;
        if (blocked[nIdx] || closed[nIdx]) continue;
        if (dc && dr && (blocked[cr * NAV.cols + nc] || blocked[nr * NAV.cols + cc])) continue; // no corner cutting
        const cost = (dc && dr ? 1.4142 : 1) * NAV.cell;
        const tentative = gScore[cur]! + cost;
        if (tentative < gScore[nIdx]!) {
          if (gScore[nIdx] === Infinity) navVisited.push(nIdx);
          came[nIdx] = cur;
          gScore[nIdx] = tentative;
          fScore[nIdx] = tentative + heuristic(nIdx);
          heapPush(nIdx);
        }
      }
    }
    const resetNavScratch = () => {
      for (const idx of navVisited) {
        gScore[idx] = Infinity;
        fScore[idx] = Infinity;
        came[idx] = -1;
        closed[idx] = 0;
      }
      navVisited.length = 0;
      heap.length = 0;
    };
    if (!found) {
      resetNavScratch();
      // The guided mall route is only a sane fallback inside the mall.
      // HQ/factory/yard NPCs walk direct (they are teleported into their
      // own area) rather than being routed through the store.
      const inMall = (x: number, z: number) => x > -100 && x < 100 && z > -110 && z < 110;
      return inMall(fromX, fromZ) && inMall(toX, toZ)
        ? routePath(fromX, fromZ, toX, toZ, lane)
        : [target];
    }
    const cells: THREE.Vector2[] = [];
    let cur = goalIdx;
    while (cur !== -1) {
      cells.push(new THREE.Vector2(NAV.x1 + (cur % NAV.cols) * NAV.cell, NAV.z1 + Math.floor(cur / NAV.cols) * NAV.cell));
      if (cur === startIdx) break;
      cur = came[cur]!;
    }
    cells.reverse();
    resetNavScratch();
    // Downsample long grid paths before string-pulling so smoothing stays
    // O(n) instead of probing every cell against every later cell.
    const coarse = cells.length > 28
      ? cells.filter((_, idx) => idx % 2 === 0 || idx === cells.length - 1)
      : cells;
    cells.length = 0;
    cells.push(...coarse, target);
    // String-pulling: skip every waypoint we can see past, so paths are
    // smooth diagonals down aisles instead of staircase grid steps.
    const smooth: THREE.Vector2[] = [];
    let anchorX = fromX, anchorZ = fromZ;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !losClear(anchorX, anchorZ, cells[j]!.x, cells[j]!.y)) j -= 1;
      const pt = cells[j]!;
      smooth.push(pt);
      anchorX = pt.x; anchorZ = pt.y;
      i = j + 1;
    }
    // Personal lane offset (in metres) so shoppers don't walk in single file
    if (lane && smooth.length > 1) {
      for (let k = 0; k < smooth.length - 1; k++) {
        const pt = smooth[k]!;
        const next = smooth[k + 1]!;
        const dx = next.x - pt.x, dz = next.y - pt.y;
        const len = Math.hypot(dx, dz) || 1;
        const ox = pt.x + (-dz / len) * lane;
        const oz = pt.y + (dx / len) * lane;
        if (!insideCollider(ox, oz, 0.45)) { pt.x = ox; pt.y = oz; }
      }
    }
    return smooth;
  }
  function makeCartMesh(): { group: THREE.Group; items: THREE.Group } {
    const g = new THREE.Group();
    addBox(g, 0.95, 0.06, 1.25, "#9fb2c1", 0, 0.45, 0, { rough: 0.35, metal: 0.7 });
    for (const sx of [-1, 1]) {
      addBox(g, 0.04, 0.52, 1.25, "#9fb2c1", sx * 0.47, 0.74, 0, { rough: 0.35, metal: 0.7, shadow: false });
      for (let b = 0; b < 5; b++)
        addBox(g, 0.025, 0.52, 0.025, "#c7d3de", sx * 0.47, 0.74, -0.52 + b * 0.26, { shadow: false, rough: 0.35, metal: 0.7 });
    }
    addBox(g, 0.95, 0.52, 0.04, "#9fb2c1", 0, 0.74, 0.63, { rough: 0.35, metal: 0.7, shadow: false });
    addBox(g, 0.95, 0.52, 0.04, "#9fb2c1", 0, 0.74, -0.63, { rough: 0.35, metal: 0.7, shadow: false });
    addBox(g, 0.88, 0.1, 0.11, BLUE, 0, 1.04, -0.72, { rough: 0.5 });
    addBox(g, 0.6, 0.16, 0.05, YELLOW, 0, 0.82, 0.66, { shadow: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      addCyl(g, 0.1, 0.1, 0.07, "#334155", sx * 0.38, 0.1, sz * 0.48, {}).rotation.z = Math.PI / 2;
    const items = new THREE.Group();
    g.add(items);
    return { group: g, items };
  }
  // The player's own shopping cart, pushed in front of the first-person view
  const playerCart = makeCartMesh();
  playerCart.group.visible = false;
  scene.add(playerCart.group);
  let cartActive = false;
  function setCartItemsVisual(n: number) {
    while (playerCart.items.children.length) removeAndDispose(playerCart.items.children[0]!);
    const cols = ["#d6b48c", "#f2b8c6", "#a8c8e8", "#a8b8a5", "#f7c948", "#c96f4a", "#e3d5c3", "#7d9bb3"];
    for (let i = 0; i < Math.min(8, n); i++) {
      const m = part(playerCart.items, boxGeo(0.52, 0.34, 0.42), mat(cols[i % cols.length]!, 0.9, "cardboard"),
        (i % 2 ? 0.22 : -0.22), 0.68 + Math.floor(i / 2) * 0.3, (i % 3 - 1) * 0.3);
      m.rotation.y = (i % 3 - 1) * 0.18;
      m.castShadow = true;
    }
  }
  // 客人皮膚依分店地區隨機生成：膚色、髮型髮色、穿著配色對應當地特色
  // （廣泛多元的地區調色盤，每位客人亂數組合，男女款式不同）
  interface RegionLook {
    skin: string[]; hair: string[]; shirts: string[]; pants: string[];
    hairStyles: number[]; skirtChance: number; patterns: TexKind[];
    accessory: "cap" | "scarf" | "hat" | "none"; accessoryChance: number;
  }
  const REGION_LOOKS: Record<string, RegionLook> = {
    taiwan: { skin: ["#f7d2ae", "#f2c49b", "#e8b088", "#d99a68"], hair: ["#111111", "#2b211b", "#4a2f1d", "#6b4423"],
      shirts: ["#f7a8c4", "#ffffff", "#a8d8c8", "#f5c542", "#7d9bb3", "#17171c"], pants: ["#334155", "#17171c", "#7c4a2d", "#5b7a99"],
      hairStyles: [0, 1, 2, 2], skirtChance: 0.35, patterns: ["stripe", "floral", "fabric"], accessory: "cap", accessoryChance: 0.25 },
    japan: { skin: ["#f7d2ae", "#f2c49b", "#eebd94"], hair: ["#111111", "#2b211b", "#8a6d3b", "#c9a86a"],
      shirts: ["#fdf2f8", "#f7a8c4", "#ffffff", "#17171c", "#a8c8e8", "#e8e4da"], pants: ["#17171c", "#3f3f46", "#7c4a2d"],
      hairStyles: [0, 1, 2, 3], skirtChance: 0.45, patterns: ["floral", "stripe", "fabric"], accessory: "none", accessoryChance: 0 },
    korea: { skin: ["#f7d2ae", "#f2c49b", "#eebd94"], hair: ["#111111", "#2b211b", "#6b4423", "#b08968"],
      shirts: ["#ffffff", "#17171c", "#f7a8c4", "#e8e4da", "#a8d8c8"], pants: ["#17171c", "#334155", "#5b7a99"],
      hairStyles: [0, 2, 2, 1], skirtChance: 0.4, patterns: ["stripe", "fabric", "floral"], accessory: "cap", accessoryChance: 0.2 },
    china: { skin: ["#f7d2ae", "#f2c49b", "#e8b088"], hair: ["#111111", "#2b211b", "#4a2f1d"],
      shirts: ["#dc2626", "#f5c542", "#ffffff", "#17171c", "#ec6fa5", "#2a9d8f"], pants: ["#17171c", "#334155", "#3f3f46"],
      hairStyles: [0, 1, 2], skirtChance: 0.35, patterns: ["floral", "stripe", "fabric"], accessory: "none", accessoryChance: 0 },
    southeast: { skin: ["#e8b088", "#d99a68", "#c98a5e", "#a9713f"], hair: ["#111111", "#2b211b", "#1f2937"],
      shirts: ["#f59e0b", "#16a34a", "#ec6fa5", "#38bdf8", "#ffffff", "#f97316"], pants: ["#334155", "#7c4a2d", "#e8e4da"],
      hairStyles: [0, 1, 2], skirtChance: 0.4, patterns: ["floral", "floral", "stripe"], accessory: "hat", accessoryChance: 0.3 },
    europe: { skin: ["#f7d2ae", "#f2c49b", "#e8b088", "#c98a5e", "#8a5a3b"], hair: ["#111111", "#4a2f1d", "#8a6d3b", "#c9a86a", "#e8d8b0", "#6b7280"],
      shirts: ["#334155", "#881337", "#14532d", "#e8e4da", "#17171c", "#7d9bb3", "#b45309"], pants: ["#1e293b", "#3f3f46", "#7c4a2d"],
      hairStyles: [0, 1, 2, 3], skirtChance: 0.3, patterns: ["stripe", "fabric", "speckle"], accessory: "scarf", accessoryChance: 0.35 },
    oceania: { skin: ["#f7d2ae", "#f2c49b", "#e8b088", "#c98a5e", "#8a5a3b", "#6b4423"], hair: ["#111111", "#4a2f1d", "#8a6d3b", "#c9a86a", "#e8d8b0"],
      shirts: ["#38bdf8", "#ffffff", "#f5c542", "#16a34a", "#f7a8c4", "#17171c"], pants: ["#334155", "#7c4a2d", "#e8e4da"],
      hairStyles: [0, 1, 2, 3], skirtChance: 0.35, patterns: ["stripe", "floral", "fabric"], accessory: "hat", accessoryChance: 0.4 },
    americas: { skin: ["#f7d2ae", "#f2c49b", "#e8b088", "#c98a5e", "#8a5a3b", "#5b3a1e"], hair: ["#111111", "#2b211b", "#4a2f1d", "#8a6d3b", "#c9a86a", "#374151"],
      shirts: ["#dc2626", "#2563eb", "#ffffff", "#17171c", "#f59e0b", "#16a34a", "#ec6fa5"], pants: ["#1e3a5f", "#17171c", "#334155"],
      hairStyles: [0, 1, 2, 3], skirtChance: 0.3, patterns: ["stripe", "speckle", "fabric"], accessory: "cap", accessoryChance: 0.35 },
    southasia: { skin: ["#c98a5e", "#a9713f", "#8a5a3b", "#6b4423"], hair: ["#111111", "#2b211b"],
      shirts: ["#f59e0b", "#dc2626", "#ec4899", "#0e7490", "#16a34a", "#ffffff"], pants: ["#7c4a2d", "#334155", "#e8e4da"],
      hairStyles: [0, 1, 2], skirtChance: 0.5, patterns: ["floral", "floral", "stripe"], accessory: "scarf", accessoryChance: 0.3 },
    middleeast: { skin: ["#e8b088", "#d99a68", "#c98a5e", "#a9713f"], hair: ["#111111", "#2b211b", "#4a2f1d"],
      shirts: ["#ffffff", "#e8e4da", "#17171c", "#d97706", "#1e3a5f"], pants: ["#e8e4da", "#334155", "#17171c"],
      hairStyles: [0, 1], skirtChance: 0.25, patterns: ["fabric", "stripe", "speckle"], accessory: "scarf", accessoryChance: 0.35 },
    africa: { skin: ["#8a5a3b", "#6b4423", "#5b3a1e", "#3f2812"], hair: ["#111111", "#2b211b"],
      shirts: ["#f59e0b", "#16a34a", "#dc2626", "#eab308", "#ec4899", "#ffffff"], pants: ["#334155", "#7c4a2d", "#17171c"],
      hairStyles: [0, 3, 1], skirtChance: 0.45, patterns: ["floral", "stripe", "speckle"], accessory: "hat", accessoryChance: 0.3 },
    latin: { skin: ["#f2c49b", "#e8b088", "#c98a5e", "#a9713f", "#8a5a3b"], hair: ["#111111", "#2b211b", "#4a2f1d", "#6b4423"],
      shirts: ["#ec4899", "#f59e0b", "#16a34a", "#ffffff", "#dc2626", "#38bdf8"], pants: ["#1e3a5f", "#334155", "#e8e4da"],
      hairStyles: [0, 1, 2, 3], skirtChance: 0.45, patterns: ["floral", "stripe", "fabric"], accessory: "cap", accessoryChance: 0.3 },
  };
  const BRANCH_REGION: Record<string, string> = {
    taipei: "taiwan", taichung: "taiwan", kaohsiung: "taiwan",
    tokyo: "japan", osaka: "japan", nagoya: "japan", seoul: "korea", busan: "korea",
    hongkong: "china", shanghai: "china", beijing: "china",
    bangkok: "southeast", kualalumpur: "southeast", singapore: "southeast",
    jakarta: "southeast", mumbai: "southasia",
    dubai: "middleeast", doha: "middleeast", abudhabi: "middleeast",
    sydney: "oceania", melbourne: "oceania", brisbane: "oceania", perth: "oceania", auckland: "oceania",
    newyork: "americas", losangeles: "americas", sanfrancisco: "americas", seattle: "americas",
    chicago: "americas", toronto: "americas", vancouver: "americas", boston: "americas",
    mexicocity: "latin", saopaulo: "latin", madrid: "latin", barcelona: "latin",
  };
  let currentBranchId = "taipei";
  const regionLook = () => REGION_LOOKS[BRANCH_REGION[currentBranchId] ?? "europe"]!;
  const pickFrom = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]!;
  let spawnCount = 0;
  // 只有骨架、沒有模型的人：走動與姿勢照常計算，外觀由 Crowd 或
  // 靠近時換上的完整模型負責。
  function makeLightPerson(opts: PersonOpts): Person {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    group.scale.setScalar(0.97 + ((opts.seed ?? 0) % 5) * 0.02);
    const limb = (x: number, y: number, tilt = 0) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      pivot.rotation.z = tilt;
      body.add(pivot);
      const mesh = new THREE.Mesh(boxGeo(0.01, 0.01, 0.01));
      mesh.visible = false;
      pivot.add(mesh);
      return mesh;
    };
    return { group, body, legL: limb(-0.125, 0.92), legR: limb(0.125, 0.92),
      armL: limb(-0.335, 1.46, -0.11), armR: limb(0.335, 1.46, 0.11), walkPhase: Math.random() * 6 };
  }
  function addShoppingBag(body: THREE.Group) {
    const bag = new THREE.Mesh(boxGeo(0.44, 0.56, 0.3), mat(YELLOW, 0.9, "stripe", BLUE));
    bag.position.set(0.5, 0.52, 0.08);
    body.add(bag);
    for (const sx of [-1, 1]) {
      const handle = part(body, torusGeo(0.11, 0.016, 8, 18), mat(BLUE, 0.7), 0.5 + sx * 0.1, 0.84, 0.08);
      handle.rotation.y = Math.PI / 2;
    }
  }
  // 換裝時保留位置、方向與目前姿勢，只替換身體。
  function swapBody(c: Customer, next: Pick<Person, "body" | "legL" | "legR" | "armL" | "armR">) {
    const p = c.person;
    next.body.position.copy(p.body.position);
    next.body.rotation.copy(p.body.rotation);
    for (const key of ["legL", "legR", "armL", "armR"] as const)
      next[key].parent!.rotation.copy(p[key].parent!.rotation);
    p.body.removeFromParent();
    p.group.add(next.body);
    p.body = next.body;
    p.legL = next.legL; p.legR = next.legR; p.armL = next.armL; p.armR = next.armR;
  }
  function setDetailed(c: Customer, on: boolean) {
    if (c.detailed === on) return;
    c.detailed = on;
    if (on) {
      const full = makePerson(c.opts);
      c.dress(full.body);
      if (c.bag) addShoppingBag(full.body);
      swapBody(c, full);
      if (c.hasCart) {
        const cart = makeCartMesh();
        const seed = c.opts.seed ?? 0;
        const cols = ["#d6b48c", "#f2b8c6", "#a8c8e8", "#f7c948"];
        for (let i = 0; i < 1 + (seed % 3); i++)
          part(cart.items, boxGeo(0.52, 0.34, 0.42), mat(cols[(seed + i) % cols.length]!, 0.9, "cardboard"),
            (i % 2 ? 0.22 : -0.22), 0.68 + Math.floor(i / 2) * 0.3, (i % 3 - 1) * 0.3);
        c.cart = cart.group;
        placeCart(c);
        scene.add(cart.group);
      }
    } else {
      const old = c.person.body;
      swapBody(c, c.light);
      disposeObject3D(old);
      if (c.cart) { removeAndDispose(c.cart); c.cart = undefined; }
    }
  }
  function placeCart(c: Customer) {
    if (!c.cart) return;
    const pp = c.person.group.position, ry = c.person.group.rotation.y;
    c.cart.position.set(pp.x + Math.sin(ry) * 0.95, 0, pp.z + Math.cos(ry) * 0.95);
    c.cart.rotation.y = ry;
    c.cart.visible = c.state !== "try" && c.person.group.visible;
  }
  function removeCustomer(i: number) {
    const c = customers[i]!;
    if (c.tryId) tryOccupied.delete(c.tryId);
    hostOf.delete(c);
    setDetailed(c, false);
    perfSample.delete(c.person.group.id);
    removeAndDispose(c.person.group);
    customers.splice(i, 1);
  }
  const customerDist = (c: Customer) =>
    Math.hypot(c.person.group.position.x - playerPos.x, c.person.group.position.z - playerPos.y);
  // 最靠近玩家的幾位用完整模型，其餘用輕量模型；人數不因畫質改變。
  let detailTimer = 0;
  function updateCrowdLook(dt: number) {
    detailTimer -= dt;
    if (detailTimer <= 0) {
      detailTimer = 0.25;
      const budget = quality === "smooth" ? 6 : quality === "balanced" ? 10 : 14;
      const ranked = customers.filter((c) => c.person.group.visible)
        .map((c) => ({ c, d: customerDist(c) - (c.detailed ? 3 : 0) }))
        .sort((a, b) => a.d - b.d);
      const wanted = new Set(ranked.slice(0, budget).filter((x) => x.d < 24).map((x) => x.c));
      for (const c of customers) if (c.detailed && !wanted.has(c)) setDetailed(c, false);
      let built = 0;
      for (const c of wanted) if (!c.detailed && built < 2) { setDetailed(c, true); built += 1; }
    }
    crowd.begin();
    for (const c of customers) {
      if (c.detailed || !c.person.group.visible) continue;
      c.person.group.updateMatrixWorld(true);
      crowd.add(c.person, c.person.group, c.look, c.bag, c.hasCart && c.state !== "try");
    }
    crowd.end();
  }
  // 逛的地方：先找沒人用的展示品；都有人用時，到各區貨架前看商品。
  const BROWSE_ZONES = ZONES.filter((z) =>
    ["bedroom", "kitchen", "kids", "living", "office", "bathroom", "lighting", "market", "warehouse"].includes(z.id));
  function pickDestination(c: Customer | null): Pick<Customer, "tryId" | "tryPose" | "trySpot" | "tryName"> & { x: number; z: number } {
    if (c?.tryId) tryOccupied.delete(c.tryId);
    const free = TRY_PRODUCTS.filter((it) => !tryOccupied.has(it.id)
      && (isTaipeiBranch || (it.id !== "originHall" && it.id !== "originProcess")));
    if (free.length && Math.random() < 0.7) {
      const it = free[Math.floor(Math.random() * free.length)]!;
      tryOccupied.add(it.id);
      return { x: it.x, z: it.z, tryId: it.id, tryPose: it.pose, trySpot: it.spot, tryName: it.name };
    }
    const z = BROWSE_ZONES[Math.floor(Math.random() * BROWSE_ZONES.length)]!;
    const spot = nearestFreePoint(z.x1 + 5 + Math.random() * (z.x2 - z.x1 - 10), z.z1 + 5 + Math.random() * (z.z2 - z.z1 - 10));
    return { x: spot.x, z: spot.y, tryId: undefined, tryPose: undefined, trySpot: undefined, tryName: undefined };
  }
  const nearText = (c: Customer, text: string, color?: string) => {
    if (customerDist(c) < 40) floatText(text, c.person.group.position.x, c.person.group.position.z, color);
  };
  // 還在店外的人一定先走進大門，不會沿著外牆亂走。
  const outside = (x: number, z: number) => z > 22.2 * MAP_SCALE || Math.abs(x) > 30.3 * MAP_SCALE
    || (z < -22.3 * MAP_SCALE && !isTaipeiBranch); // 台北北側連著展示館與製造展示工坊
  function routeTo(c: Customer, x: number, z: number): THREE.Vector2[] {
    const pos = c.person.group.position;
    if (!outside(pos.x, pos.z) || outside(x, z)) return findPath(pos.x, pos.z, x, z, c.lane);
    const gate = new THREE.Vector2(c.door.x, 26 * MAP_SCALE);
    const atDoor = pos.z < gate.y + 1 && Math.abs(pos.x - gate.x) < 4;
    return [...(atDoor ? [] : Math.abs(pos.x - gate.x) < 4 ? [gate] : findPath(pos.x, pos.z, gate.x, gate.y, 0)),
      c.door, ...findPath(c.door.x, c.door.y, x, z, c.lane)];
  }
  // 牆很薄，人多互推時可能被擠到牆外：沒進門的一定走大門，進來的不會穿牆出去。
  function keepInside(c: Customer) {
    if (c.state === "try") return;
    const pos = c.person.group.position;
    if (!outside(pos.x, pos.z)) {
      if (c.lastIn) c.lastIn.set(pos.x, pos.z); else c.lastIn = new THREE.Vector2(pos.x, pos.z);
      return;
    }
    if (!c.lastIn) {
      if (c.travel > 30) { pos.x = c.door.x; pos.z = c.door.y; } // 門口擠太久，直接進門
      if (!c.path.includes(c.door)) c.path = routeTo(c, c.dest.x, c.dest.y);
      return;
    }
    if (c.state === "leave" && pos.z > 0 && Math.abs(pos.x) < 30 * MAP_SCALE) return; // 從南側出口離開
    pos.x = c.lastIn.x; pos.z = c.lastIn.y;
  }
  function leaveStore(c: Customer) {
    c.laneIdx = -1;
    c.arrived = false;
    c.travel = 0;
    c.state = "leave";
    c.path = [
      ...findPath(c.person.group.position.x, c.person.group.position.z,
        22.5 * MAP_SCALE + c.lane, 26 * MAP_SCALE, c.lane),
      new THREE.Vector2(22.5 * MAP_SCALE + (Math.random() - 0.5) * 9, 36 * MAP_SCALE),
    ];
  }
  // 依實際到達隊伍的先後排隊；還在走過去的人不占順位。
  const laneQueue = (li: number) =>
    customers.filter((o) => o.laneIdx === li && o.arrived).sort((a, b) => a.order - b.order);
  // 每條線可以排到哪裡：遇到櫃檯或貨架就停，不讓人站進家具裡。
  let laneMaxCache: number[] | null = null;
  const laneMax = (li: number): number => {
    laneMaxCache ??= Array.from({ length: 6 }, (_, k) => {
      let n = 1;
      while (n < QUEUE_MAX && !insideCollider(laneX(k), CHECKOUT_FRONT_Z + n * QUEUE_GAP, 0.3)) n += 1;
      return n;
    });
    return laneMaxCache[li] ?? 1;
  };
  const laneLength = (li: number, except?: Customer) => customers.reduce((n, o) => n + Number(o !== except && o.laneIdx === li), 0);
  function joinQueue(c: Customer): boolean {
    let best = 0, bestLen = Infinity, bestCost = Infinity;
    for (let li = 0; li < openLanes; li++) {
      const len = laneLength(li, c), cost = len + (laneStaffed(li) ? 0 : 3); // 沒人站的收銀台，客人比較不想排
      if (len < laneMax(li) && cost < bestCost) { best = li; bestLen = len; bestCost = cost; }
    }
    if (!Number.isFinite(bestLen)) return false;
    c.laneIdx = best;
    c.arrived = false;
    c.travel = 0;
    c.state = "queue";
    c.wait = -1;
    c.path = routeTo(c, laneX(best), CHECKOUT_FRONT_Z + bestLen * QUEUE_GAP);
    return true;
  }
  function giveUp(c: Customer, reason: "sales" | "checkout" | "service" = "checkout") {
    cb.onCustomerGaveUp(reason);
    nearText(c, reason === "sales" ? "沒人來介紹，先走了" : reason === "service" ? "櫃台沒人，不等了" : "排太久，先走了", "#b91c1c");
    leaveStore(c);
  }
  /** 結完帳還有事要辦：到客服櫃台前排隊 */
  function goToDesk(c: Customer) {
    const ahead = customers.filter((o) => o.state === "desk").length;
    c.laneIdx = -1; c.arrived = false; c.travel = 0; c.helped = false; c.asked = 0;
    c.state = "desk";
    c.dest.set(79.5 + ((ahead % 3) - 1) * 1.7, 55 + Math.floor(ahead / 3) * 1.7);
    c.path = routeTo(c, c.dest.x, c.dest.y);
  }
  function spawnCustomer(mystery = false) {
    if (customers.length >= MAX_CUSTOMERS) {
      if (!mystery) return;
      // 滿 100 人時請一位正要離開或還在逛的客人先走，神秘顧客才進得來，人數不會變 101
      const i = customers.findIndex((c) => c.state === "leave");
      removeCustomer(i >= 0 ? i : Math.max(0, customers.findIndex((c) => c.state === "walk" || c.state === "browse")));
    }
    const seed = Math.floor(Math.random() * 1000);
    const look = regionLook();
    const female = !mystery && Math.random() < 0.52;
    const opts: PersonOpts = {
      shirt: mystery ? "#17171c" : pickFrom(look.shirts),
      pants: pickFrom(look.pants),
      skin: pickFrom(look.skin),
      hair: pickFrom(look.hair),
      hairStyle: pickFrom(look.hairStyles),
      pattern: pickFrom(look.patterns),
      accent: "#ffffff",
      seed,
      female,
      skirt: female && Math.random() < look.skirtChance + 0.35,
    };
    const accessory = !mystery && Math.random() < look.accessoryChance ? look.accessory : "none";
    const accessoryColor = accessory === "cap" ? pickFrom(["#17171c", "#dc2626", "#2563eb", "#ec6fa5", "#ffffff"])
      : pickFrom(["#881337", "#14532d", "#b45309", "#334155", "#ec6fa5"]);
    // 地區穿著配件：棒球帽／圍巾／寬簷帽隨機
    const dress = (body: THREE.Group) => {
      if (accessory === "cap") {
        const capCol = accessoryColor;
        part(body, sphGeo(0.225, 20, 12), mat(capCol, 0.8, "fabric"), 0, 1.96, -0.01, 0.98, 0.72, 1);
        part(body, cylGeo(0.15, 0.175, 0.028, 18), mat(capCol, 0.8, "fabric"), 0, 1.92, 0.24, 1.15, 1, 1.3);
      } else if (accessory === "scarf") {
        const scarf = part(body, torusGeo(0.13, 0.045, 10, 22),
          mat(accessoryColor, 0.92, "fabric"), 0, 1.56, 0.03);
        scarf.rotation.x = 1.2;
        part(body, boxGeo(0.13, 0.34, 0.04), mat("#881337", 0.92, "fabric"), 0.1, 1.32, 0.19);
      } else if (accessory === "hat") {
        part(body, cylGeo(0.34, 0.36, 0.03, 24), mat("#e8d8b0", 0.9, "fabric"), 0, 1.98, 0);
        part(body, cylGeo(0.19, 0.21, 0.16, 20), mat("#e8d8b0", 0.9, "fabric"), 0, 2.05, 0);
        part(body, cylGeo(0.215, 0.215, 0.05, 20), mat("#ec6fa5", 0.85, "fabric"), 0, 1.99, 0);
      }
    if (mystery) {
      // sunglasses + clipboard: the mystery shopper is rating the store
      addBox(body, 0.34, 0.09, 0.05, "#111827", 0, 1.87, 0.2, { rough: 0.25 });
      const board = addBox(body, 0.34, 0.46, 0.04, "#b45309", -0.42, 1.05, 0.22, { tex: "wood" });
      board.rotation.x = -0.25;
      addBox(body, 0.28, 0.38, 0.02, "#ffffff", -0.42, 1.06, 0.25, { shadow: false });
    }
    };
    const p = makeLightPerson(opts);
    // Entrance lanes: entering shoppers keep to one side in staggered
    // files, leaving shoppers use the other side — no head-on door jam.
    const lane = -1.9 + (spawnCount++ % 3) * 1.55 + (Math.random() - 0.5) * 0.5;
    p.group.position.set(-22.5 * MAP_SCALE + lane, 0, 34 * MAP_SCALE);
    scene.add(p.group);
    const dest = pickDestination(null);
    const door = new THREE.Vector2(-22.5 * MAP_SCALE + lane, 20 * MAP_SCALE);
    const path = [new THREE.Vector2(door.x, 26 * MAP_SCALE), door, ...findPath(door.x, door.y, dest.x, dest.z, lane)];
    customers.push({
      person: p, path, state: "walk", wait: 0, lane,
      tryId: dest.tryId, tryPose: dest.tryPose, trySpot: dest.trySpot, tryName: dest.tryName,
      browsesLeft: Math.random() < 0.55 ? 1 : 0, needs: !mystery && Math.random() < HELP_SHARE, helped: false, asked: 0, mystery, opts, dress,
      look: { shirt: opts.shirt, pants: opts.pants, skin: opts.skin ?? "#f2c49b", hair: opts.hair ?? "#3b2a20",
        longHair: opts.hairStyle === 2, skirt: opts.skirt === true },
      light: { body: p.body, legL: p.legL, legR: p.legR, armL: p.armL, armR: p.armR },
      detailed: false, hasCart: !mystery && Math.random() < 0.45, bag: false,
      laneIdx: -1, order: 0, waited: 0, patience: 45 + Math.random() * 35,
      priceTier: 1, arrived: false, travel: 0, dest: new THREE.Vector2(dest.x, dest.z), retries: 0, door, lastIn: null,
    });
    if (mystery) floatText("神秘顧客進店評鑑中…", p.group.position.x, p.group.position.z, "#7c3aed");
    customers[customers.length - 1]!.priceTier = cb.onCustomerEnter();
  }

  // Restaurant patrons: queue at the counter, order, carry a tray to a table,
  // eat, then leave and rejoin the queue — the queue counter in action.
  interface Patron {
    person: Person;
    state: "toQueue" | "queue" | "order" | "toTable" | "eat" | "leave";
    slot: number;
    wait: number;
    tray: THREE.Group;
    tableX: number;
    path: THREE.Vector2[];
    pathKey: string;
  }
  const QUEUE_SLOTS: [number, number][] = [[-6.5, 19.25], [-6.5, 18.3], [-6.5, 17.35], [-6.5, 16.4], [-6.5, 15.45], [-6.5, 14.5]]
    .map((pt): [number, number] => [pt[0]! * MAP_SCALE, pt[1]! * MAP_SCALE]);
  const patrons: Patron[] = [];
  for (let i = 0; i < 6; i++) {
    const seed = 60 + i * 7;
    const p = makePerson({
      uniqueMats: true,
      female: i % 2 === 1,
      shirt: SHIRTS[seed % SHIRTS.length]!,
      pants: ["#334155", "#7c4a2d", "#17171c", "#3f3f46"][seed % 4]!,
      skin: ["#f2c49b", "#e8b088", "#c98a5e", "#f7d2ae"][seed % 4],
      hair: ["#2b211b", "#4a2f1d", "#111111", "#8a6d3b"][seed % 4],
      hairStyle: seed % 4,
      pattern: (["stripe", "floral", "fabric", "speckle"] as TexKind[])[seed % 4],
      accent: "#ffffff",
      seed,
      skirt: seed % 5 === 2,
    });
    const tray = new THREE.Group();
    const trayPlate = part(tray, cylGeo(0.26, 0.22, 0.03, 18), mat("#b45309", 0.7), 0, 0, 0);
    trayPlate.castShadow = true;
    part(tray, cylGeo(0.16, 0.13, 0.05, 16), mat("#ffffff", 0.3), -0.05, 0.04, 0);
    for (let b = 0; b < 4; b++)
      part(tray, sphGeo(0.05, 10, 8), mat("#8a5a3b", 0.7), -0.05 + Math.cos(b * 1.6) * 0.08, 0.09, Math.sin(b * 1.6) * 0.07);
    part(tray, cylGeo(0.045, 0.04, 0.12, 12), mat("#c2410c", 0.4), 0.14, 0.07, 0.05);
    tray.position.set(0, 1.02, 0.42);
    tray.visible = false;
    p.body.add(tray);
    p.group.position.set((-13 + i * 0.8) * MAP_SCALE, 0, 13.5 * MAP_SCALE);
    scene.add(p.group);
    patrons.push({ person: p, state: "toQueue", slot: i, wait: i * 1.5, tray, tableX: [-13.1, -11.2, -9.5, -7.8, -6.1, -4.4][i]! * MAP_SCALE, path: [], pathKey: "" });
  }

  interface FloatText { sprite: THREE.Sprite; life: number }
  const floats: FloatText[] = [];
  function floatText(text: string, x: number, z: number, color = "#0a7a5c") {
    if (floats.length >= 6) return;
    const tex = textTexture([text], "transparent", color, 512, 128, 800);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(3.2, 0.8, 1);
    sprite.position.set(x, 2.6, z);
    scene.add(sprite);
    floats.push({ sprite, life: 0 });
  }

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 36),
    new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.visible = false;
  scene.add(ring);
  const beacon = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 3; beacon.add(beam);
  const beaconArrow = new THREE.Mesh(coneGeo(0.5, 1.0, 4), mat("#f59e0b", 0.5));
  beaconArrow.rotation.x = Math.PI; beaconArrow.position.y = 3.4; beacon.add(beaconArrow);
  beacon.visible = false;
  scene.add(beacon);

  // ================= Input =================
  const joy = { x: 0, y: 0 };
  const keys = new Set<string>();
  let paused = false;
  let simulateHidden = false;
  let simLast = performance.now();
  const onKeyDown = (e: KeyboardEvent) => { keys.add(e.key.toLowerCase()); };
  const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  const activePointers = new Map<number, { x: number; y: number }>();
  let lastDragX = 0; let lastDragY = 0;
  const onPointerDown = (e: PointerEvent) => {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastDragX = e.clientX; lastDragY = e.clientY;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // Drag right = turn right, drag up = look up (first-person head turn).
    lookYaw -= (e.clientX - lastDragX) * 0.0052;
    lookPitch = THREE.MathUtils.clamp(lookPitch - (e.clientY - lastDragY) * 0.0042, -1.05, 1.05);
    lastDragX = e.clientX; lastDragY = e.clientY;
  };
  const onPointerUp = (e: PointerEvent) => {
    activePointers.delete(e.pointerId);
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  function resize() {
    const parent = canvas.parentElement;
    const w = parent?.clientWidth ?? window.innerWidth;
    const h = parent?.clientHeight ?? window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    // Wider FOV in portrait so the left/right view opens up on phones
    // without the heavy distortion of an ultra-wide lens.
    baseFov = camera.aspect < 1 ? 94 : 86; camera.fov = baseFov - luxMix * 12;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  window.addEventListener("resize", resize);

  // Spatial hash over colliders: collide() only tests boxes near the
  // mover instead of every collider in the (now 2x) store, every substep,
  // for every NPC — the main fluency win.
  const CELL = 9;
  const colliderGrid = new Map<string, Collider[]>();
  let gridBuilt = false;
  function buildColliderGrid() {
    colliderGrid.clear();
    for (const c of colliders) {
      const gx1 = Math.floor(c.x1 / CELL), gx2 = Math.floor(c.x2 / CELL);
      const gz1 = Math.floor(c.z1 / CELL), gz2 = Math.floor(c.z2 / CELL);
      for (let gx = gx1; gx <= gx2; gx++) for (let gz = gz1; gz <= gz2; gz++) {
        const key = gx + "," + gz;
        const arr = colliderGrid.get(key);
        if (arr) arr.push(c); else colliderGrid.set(key, [c]);
      }
    }
    gridBuilt = true;
  }
  const nearbyCache = new Map<string, Collider[]>();
  function nearbyColliders(x: number, z: number): Collider[] {
    if (!gridBuilt) { buildColliderGrid(); nearbyCache.clear(); }
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    const cacheKey = gx + "," + gz;
    const cached = nearbyCache.get(cacheKey);
    if (cached) return cached;
    const out: Collider[] = [];
    const seen = new Set<Collider>();
    for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) {
      const arr = colliderGrid.get(ix + "," + iz);
      if (arr) for (const c of arr) if (!seen.has(c)) { seen.add(c); out.push(c); }
    }
    nearbyCache.set(cacheKey, out);
    return out;
  }
  function insideCollider(x: number, z: number, pad: number): boolean {
    for (const c of nearbyColliders(x, z)) {
      if (c.off) continue;
      if (x > c.x1 - pad && x < c.x2 + pad && z > c.z1 - pad && z < c.z2 + pad) return true;
    }
    return false;
  }
  function collide(pos: THREE.Vector2, r: number) {
    pos.x = THREE.MathUtils.clamp(pos.x, -54 * MAP_SCALE, 54 * MAP_SCALE);
    pos.y = THREE.MathUtils.clamp(pos.y, -292, 62 * MAP_SCALE); // north edge covers the new factory campus
    // Two push-out passes: the second resolves corners where two colliders
    // meet, so the player slides along walls instead of sticking to them.
    for (let pass = 0; pass < 2; pass++) for (const c of nearbyColliders(pos.x, pos.y)) {
      if (c.off) continue;
      const nx = THREE.MathUtils.clamp(pos.x, c.x1, c.x2);
      const nz = THREE.MathUtils.clamp(pos.y, c.z1, c.z2);
      const dx = pos.x - nx, dz = pos.y - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 0.0001) {
          const d = Math.sqrt(d2);
          pos.x = nx + (dx / d) * r;
          pos.y = nz + (dz / d) * r;
        } else {
          const left = pos.x - c.x1, right = c.x2 - pos.x, top = pos.y - c.z1, bot = c.z2 - pos.y;
          const m = Math.min(left, right, top, bot);
          if (m === left) pos.x = c.x1 - r;
          else if (m === right) pos.x = c.x2 + r;
          else if (m === top) pos.y = c.z1 - r;
          else pos.y = c.z2 + r;
        }
      }
    }
  }

  // Area-aware person culling: people inside the HQ are only drawn when
  // the player is inside the HQ, and mall/factory people are not drawn
  // from inside the boss office (the old 135m radius drew ~50 people
  // through the HQ walls).
  const inHqRect = (x: number, z: number) => x > -150 && x < -102 && z > 25 && z < 59;
  function personVisibleAt(x: number, z: number): boolean {
    if (isTaipeiBranch && inHqRect(playerPos.x, playerPos.y) !== inHqRect(x, z)) return false;
    return Math.hypot(x - playerPos.x, z - playerPos.y) < 135;
  }

  let nearId: string | null = null;
  let currentZone: ZoneId = "entrance";
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;
  let disposed = false;
  let contextLost = false;
  let sceneFailed = false;
  let frameErrorCount = 0;
  let lastFrameErrorLog = 0;
  const onContextLost = (e: Event) => {
    // preventDefault tells the browser we want the context back; without
    // it a GPU reset / memory-pressure loss is permanent (black screen).
    e.preventDefault();
    contextLost = true;
    keys.clear();
    activePointers.clear();
    cb.onContextLost?.();
  };
  const onContextRestored = () => {
    contextLost = false;
    frameErrorCount = 0;
    last = performance.now();
    resize();
    renderer.shadowMap.needsUpdate = true;
    const generator = new THREE.PMREMGenerator(renderer);
    environmentTexture = generator.fromScene(new RoomEnvironment(), 0.04).texture; generator.dispose();
    taipeiInterior.rebuildEnvironment(); applyEnvironment();
    void restoreStaffTextures();
    startWarmUp(); // 圖片要全部重傳，一樣分批
    cb.onContextRestored?.();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  const npcTmp = new THREE.Vector2();
  // Per-person stuck watchdog: if someone makes almost no progress toward
  // their target for a moment, they detour sideways around the blocker;
  // if even that fails, the waypoint is skipped so nobody grinds against
  // furniture forever. This plus A* paths and separation is what stops
  // people bunching up and freezing in the aisles.
  interface MoveState {
    winT: number; winDist: number; detour: THREE.Vector2 | null; detourT: number; detours: number;
    lastX: number; lastZ: number; stillT: number; recoveries: number;
  }
  const moveStates = new WeakMap<Person, MoveState>();
  let stuckRecoveries = 0;
  function moveToward(
    p: Person, target: THREE.Vector2, speed: number, dt: number, solid = true,
    onStuck?: () => void,
  ): boolean {
    const pos = p.group.position;
    let st = moveStates.get(p);
    if (!st) {
      st = {
        winT: 0, winDist: -1, detour: null, detourT: 0, detours: 0,
        lastX: pos.x, lastZ: pos.z, stillT: 0, recoveries: 0,
      };
      moveStates.set(p, st);
    }
    let eff = target;
    if (st.detour) {
      st.detourT -= dt;
      if (Math.hypot(st.detour.x - pos.x, st.detour.y - pos.z) < 0.5 || st.detourT <= 0) {
        st.detour = null;
        st.winT = 0; st.winDist = -1;
      } else eff = st.detour;
    }
    const dx = eff.x - pos.x, dz = eff.y - pos.z;
    const dist = Math.hypot(dx, dz);
    const finalDist = Math.hypot(target.x - pos.x, target.y - pos.z);
    if (finalDist < 0.42 || (finalDist < 0.95 && insideCollider(target.x, target.y, 0.3))) {
      st.detour = null; st.detours = 0; st.winT = 0; st.winDist = -1;
      st.stillT = 0; st.recoveries = 0;
      animatePerson(p, dt, false);
      return true;
    }
    // Displacement watchdog: catches oscillation / head-on deadlock that a
    // distance-only check misses. First ask the caller to replan with A*;
    // if that keeps failing, step out to the nearest open floor point.
    const displaced = Math.hypot(pos.x - st.lastX, pos.z - st.lastZ);
    st.lastX = pos.x; st.lastZ = pos.z;
    if (displaced > speed * dt * 0.22) st.stillT = 0;
    else st.stillT += dt;
    if (st.stillT > 1.35 && finalDist > 1.05) {
      st.stillT = 0;
      st.recoveries += 1;
      stuckRecoveries += 1;
      st.detour = null; st.detours = 0; st.winT = 0; st.winDist = -1;
      if (onStuck && st.recoveries <= 2) {
        onStuck();
        return false;
      }
      const escape = nearestFreePoint(
        pos.x + (Math.random() - 0.5) * 3.2,
        pos.z + (Math.random() - 0.5) * 3.2,
      );
      pos.x = escape.x; pos.z = escape.y;
      st.recoveries = 0;
      if (onStuck) onStuck();
      return false;
    }
    // stuck watchdog (only while actually trying to travel)
    st.winT += dt;
    if (st.winDist < 0) st.winDist = dist;
    if (st.winT >= 0.55) {
      const progressed = st.winDist - dist;
      if (progressed < speed * 0.55 * 0.22 && dist > 0.8) {
        if (st.detour || st.detours >= 2) {
          // give up on this waypoint: caller advances to the next one
          st.detour = null; st.detours = 0; st.winT = 0; st.winDist = -1;
          return true;
        }
        const ux = dx / dist, uz = dz / dist;
        const candidates = [1, -1].map((side) => new THREE.Vector2(
          pos.x + (-uz * side) * 2.4 + ux * 1.3,
          pos.z + (ux * side) * 2.4 + uz * 1.3,
        ));
        const free = candidates.filter((c) => !insideCollider(c.x, c.y, 0.5));
        const pick = free.find((c) => losClear(c.x, c.y, target.x, target.y)) ?? free[0];
        if (pick) {
          st.detour = pick;
          st.detourT = 2.6;
          st.detours += 1;
        } else {
          st.detours = 0; st.winT = 0; st.winDist = -1;
          return true;
        }
      } else if (progressed > speed * 0.3) {
        st.detours = 0;
      }
      st.winT = 0; st.winDist = dist;
    }
    const pace = speed * (0.92 + (p.group.id % 5) * 0.04);
    // 店員要先轉身再邁步，不會倒著或橫著滑
    const facing = p.uniform ? Math.max(0.3, Math.cos(Math.atan2(dx, dz) - p.group.rotation.y)) : 1;
    const step = Math.min(dist, pace * facing * dt);
    const beforeX = pos.x, beforeZ = pos.z;
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    if (solid) {
      npcTmp.set(pos.x, pos.z);
      collide(npcTmp, 0.34);
      pos.x = npcTmp.x; pos.z = npcTmp.y;
      // Blocked: slide tangentially around the obstacle, choosing the side
      // that is actually free so corners don't trap anyone.
      const progressed = Math.hypot(pos.x - beforeX, pos.z - beforeZ);
      if (progressed < step * 0.35) {
        const preferred = p.group.id % 2 === 0 ? 1 : -1;
        for (const side of [preferred, -preferred]) {
          const tx = beforeX + (-dz / dist) * step * side;
          const tz = beforeZ + (dx / dist) * step * side;
          if (insideCollider(tx, tz, 0.4)) continue;
          pos.x = tx; pos.z = tz;
          npcTmp.set(pos.x, pos.z);
          collide(npcTmp, 0.34);
          pos.x = npcTmp.x; pos.z = npcTmp.y;
          break;
        }
      }
    }
    const targetAngle = Math.atan2(dx, dz);
    let diff = targetAngle - p.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.group.rotation.y += diff * Math.min(1, dt * (p.uniform ? 6 : 10));
    animatePerson(p, dt, true);
    return false;
  }

  // Personal-space separation: nobody stands inside anybody else, so queues
  // and aisle crossings spread out instead of stacking into one blob.
  function separatePeople() {
    const people: Person[] = [];
    for (const c of customers) if (c.state !== "try") people.push(c.person);
    for (const npc of staffNpcs) if (npc.mode !== "off" && !npc.seated && npc.person.group.visible) people.push(npc.person);
    for (const patron of patrons) if (patron.state !== "eat") people.push(patron.person);
    const pushed = new Set<Person>();
    // Spatial buckets (2m cells): only neighbours can overlap, so this is
    // linear instead of comparing every pair of people every frame.
    const buckets = new Map<string, Person[]>();
    for (const person of people) {
      const a = person.group.position;
      const pdx = a.x - playerPos.x, pdz = a.z - playerPos.y;
      const pd = Math.hypot(pdx, pdz);
      if (pd > 0.001 && pd < 0.95) {
        a.x += (pdx / pd) * (0.95 - pd) * 0.6;
        a.z += (pdz / pd) * (0.95 - pd) * 0.6;
        pushed.add(person);
      }
      const key = Math.floor(a.x / 2) + "," + Math.floor(a.z / 2);
      const arr = buckets.get(key);
      if (arr) arr.push(person); else buckets.set(key, [person]);
    }
    for (const person of people) {
      const a = person.group.position;
      const gx = Math.floor(a.x / 2), gz = Math.floor(a.z / 2);
      for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const arr = buckets.get(ix + "," + iz);
        if (!arr) continue;
        for (const other of arr) {
          if (other === person || other.group.id <= person.group.id) continue;
          const b = other.group.position;
          const dx = b.x - a.x, dz = b.z - a.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.85 * 0.85 || d2 < 0.000001) continue;
          const d = Math.sqrt(d2);
          const push = ((0.85 - d) / 2) * 0.72;
          const ux = dx / d, uz = dz / d;
          a.x -= ux * push; a.z -= uz * push;
          b.x += ux * push; b.z += uz * push;
          pushed.add(person); pushed.add(other);
        }
      }
    }
    for (const person of pushed) {
      npcTmp.set(person.group.position.x, person.group.position.z);
      collide(npcTmp, 0.34);
      person.group.position.x = npcTmp.x;
      person.group.position.z = npcTmp.y;
    }
  }

  function updateCustomers(dt: number) {
    spawnTimer -= dt;
    if (spawnTimer <= 0 && doorsOpen) {
      const doorBusy = customers.some((c) =>
        Math.hypot(c.person.group.position.x + 22.5 * MAP_SCALE, c.person.group.position.z - 34 * MAP_SCALE) < 1.8);
      if (doorBusy) {
        spawnTimer = 0.25; // retry shortly, entrance is crowded
      } else {
        spawnCustomer();
        const base = 60 / Math.max(0.5, footfallPerMinute);
        spawnTimer = base * (0.55 + Math.random() * 0.9);
      }
    }
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i]!;
      keepInside(c);
      // Distance culling: shoppers deep in the mall are not drawn while
      // the player is inside the HQ/boss office (and vice versa).
      c.person.group.visible = personVisibleAt(
        c.person.group.position.x, c.person.group.position.z);
      if (c.state === "walk" || c.state === "leave") {
        c.travel += dt;
        if (c.travel > 90) { // 一直走不到：離場的直接離開，逛街的就地看看
          if (c.state === "leave") { removeCustomer(i); continue; }
          c.trySpot = undefined;
          c.path = [];
        }
        const here = c.person.group.position;
        if (c.state === "walk" && !c.path.length && c.travel <= 90 && c.retries < 4 &&
            Math.hypot(here.x - c.dest.x, here.z - c.dest.y) > 3) {
          c.retries += 1; // 中途放棄了路點、其實還沒到：重新找路
          c.path = routeTo(c, c.dest.x, c.dest.y);
        }
        const target = c.path[0];
        if (!target) {
          c.travel = 0;
          if (c.state === "walk" && c.trySpot) {
            // step onto the product itself and use it for real
            c.state = "try";
            c.wait = 4.5 + Math.random() * 3.5;
            c.person.group.position.set(c.trySpot.x, c.trySpot.y, c.trySpot.z);
            c.person.group.rotation.y = c.trySpot.face;
            nearText(c, `試用中：${c.tryName ?? "商品"}`, "#17171c");
          } else if (c.state === "walk") { c.state = "browse"; c.wait = 4 + Math.random() * 6; }
          else {
            removeCustomer(i);
            continue;
          }
        } else if (moveToward(c.person, target, 4.7, dt, true, () => {
            const dest = c.path[c.path.length - 1] ?? target;
            const pos = c.person.group.position;
            c.lane = Math.max(-2, Math.min(2, c.lane >= 0 ? -c.lane - 0.7 : -c.lane + 0.7));
            c.path = c.state === "leave" ? findPath(pos.x, pos.z, dest.x, dest.y, c.lane) : routeTo(c, dest.x, dest.y);
          })) {
          c.path.shift();
        }
        placeCart(c);
      } else if (c.state === "try") {
        const person = c.person;
        const t = Math.min(1, (7 - c.wait) / 0.5);
        const ease = Math.sin(Math.max(0, t) * Math.PI / 2);
        if (c.tryPose === "sit") {
          (person.legL.parent as THREE.Group).rotation.x = -1.08 * ease;
          (person.legR.parent as THREE.Group).rotation.x = -1.08 * ease;
          person.body.rotation.x = 0.06 * ease;
          (person.armL.parent as THREE.Group).rotation.x = -0.35 * ease;
          (person.armR.parent as THREE.Group).rotation.x = -0.35 * ease + Math.sin(elapsed * 2.2) * 0.08;
        } else if (c.tryPose === "lie") {
          person.body.rotation.x = -1.42 * ease;
          person.body.position.y = 0.12 * ease;
          (person.armL.parent as THREE.Group).rotation.x = -0.25 * ease;
          (person.armR.parent as THREE.Group).rotation.x = -0.25 * ease;
        } else if (c.tryPose === "work") {
          (person.armL.parent as THREE.Group).rotation.x = -0.85 + Math.sin(elapsed * 7) * 0.4;
          (person.armR.parent as THREE.Group).rotation.x = -0.85 - Math.sin(elapsed * 7) * 0.4;
          person.body.rotation.x = 0.2 * ease;
        } else {
          (person.armR.parent as THREE.Group).rotation.z = -1.9 * ease;
          (person.armR.parent as THREE.Group).rotation.x = Math.sin(elapsed * 5) * 0.3;
          person.body.rotation.x = 0.08 * ease;
        }
        c.wait -= dt;
        if (c.wait <= 0) {
          // get up, restore posture, head to checkout
          person.group.position.y = 0;
          person.body.rotation.x = 0;
          person.body.position.y = 0;
          (person.legL.parent as THREE.Group).rotation.x = 0;
          (person.legR.parent as THREE.Group).rotation.x = 0;
          (person.armR.parent as THREE.Group).rotation.z = 0.11;
          if (c.tryId) { tryOccupied.delete(c.tryId); c.tryId = undefined; }
          c.state = "browse";
          c.wait = 0.6;
        }
      } else if (c.state === "browse") {
        animatePerson(c.person, dt, false);
        const host = hostOf.get(c);
        if (host?.settled) face(c.person, host.person.group.position.x, host.person.group.position.z, dt); // 有店員服務時面向店員
        c.wait -= dt;
        if (c.wait <= 0) {
          if (c.browsesLeft > 0 && doorsOpen) {
            // wander to a second, unoccupied display before checkout
            c.browsesLeft -= 1;
            const dest = pickDestination(c);
            c.tryId = dest.tryId; c.tryPose = dest.tryPose;
            c.trySpot = dest.trySpot; c.tryName = dest.tryName;
            c.dest.set(dest.x, dest.z);
            c.retries = 0;
            c.path = routeTo(c, dest.x, dest.z);
            c.state = "walk";
          } else {
            if (c.needs && !c.helped) { c.state = "help"; c.asked = 0; continue; } // 停下來等銷售員
            const wish = c.mystery ? "buy" : cb.wantsToBuy(c.helped);
            if (wish === "soldout") nearText(c, "想買的賣完了…", "#b91c1c");
            if (wish !== "buy") leaveStore(c); // 只逛不買，或想買的缺貨
            else if (!joinQueue(c)) giveUp(c);
          }
        }
      } else if (c.state === "queue") {
        // 換班後收銀線變少：改排還開著的線
        if (c.laneIdx >= openLanes && !joinQueue(c)) { giveUp(c); continue; }
        const queue = laneQueue(c.laneIdx);
        const index = c.arrived ? queue.indexOf(c) : Math.min(queue.length, laneMax(c.laneIdx) - 1);
        const spotX = laneX(c.laneIdx), spotZ = CHECKOUT_FRONT_Z + index * QUEUE_GAP;
        const pos = c.person.group.position;
        const off = Math.hypot(pos.x - spotX, pos.z - spotZ);
        const target = c.path[0];
        if (target && off > 0.9) {
          if (moveToward(c.person, target, 4.7, dt, true, () => {
            c.path = routeTo(c, spotX, spotZ);
          })) c.path.shift();
          placeCart(c);
        } else {
          c.path = [];
          animatePerson(c.person, dt, false);
          if (off > 1.1) c.path = routeTo(c, spotX, spotZ); // 往前遞補
          else c.person.group.rotation.y = Math.PI;
        }
        if (!c.arrived) {
          c.travel += dt;
          if (off < 2.6) { c.arrived = true; c.order = ++queueOrder; c.travel = 0; }
          else if (c.travel > 75) leaveStore(c); // 走不到收銀台
          continue;
        }
        c.waited += dt;
        if (index > 0) {
          if (c.waited > c.patience) giveUp(c);
          // 旁邊有人結帳的線明顯比較短：換過去排（已經等的時間照算）
          else if (index >= queue.length - 1 && Math.random() < dt * 0.7) {
            const mine = laneStaffed(c.laneIdx) ? index : index + 3;
            for (let li = 0; li < openLanes; li++) if (li !== c.laneIdx && laneStaffed(li) && laneLength(li) + 1 < mine) { joinQueue(c); break; }
          }
          continue;
        }
        // 排到第一位：要有收銀員站在收銀台（或自助結帳機）才會開始結帳，否則繼續等
        if (!laneStaffed(c.laneIdx)) { if (c.waited > c.patience) giveUp(c); continue; }
        c.waited = Math.min(c.waited, c.patience - 5); // 已經輪到了，不會結到一半走掉
        if (c.wait < 0) {
          c.travel += dt;
          if (off < 2.2) { c.wait = Math.max(0.4, serviceSeconds - 0.5); c.travel = 0; }
          else if (c.travel > 8) { pos.x = spotX; pos.z = spotZ; c.path = []; } // 被擠開時不能卡住整條線
          continue;
        }
        c.wait -= dt;
        if (c.wait <= 0) {
          const sale = cb.requestSale(c.priceTier);
          if (sale.converted) {
            nearText(c, `+A$${sale.amount.toLocaleString()}`);
            c.bag = true;
            if (c.detailed) addShoppingBag(c.person.body);
          }
          if (sale.converted && !c.mystery && doorsOpen && Math.random() < DESK_SHARE) goToDesk(c);
          else leaveStore(c);
        }
      } else if (c.state === "help" || (c.state === "desk" && c.arrived)) {
        // 沒有店員處理就停在這裡等，等太久才離開
        animatePerson(c.person, dt, false);
        const host = hostOf.get(c), desk = c.state === "desk";
        if (c.helped) {
          if (desk) { nearText(c, "辦好了，謝謝"); leaveStore(c); } else { c.state = "browse"; c.wait = 0.3; }
          continue;
        }
        if (host?.settled) { face(c.person, host.person.group.position.x, host.person.group.position.z, dt); continue; }
        if (desk) face(c.person, c.person.group.position.x, 0, dt);
        c.asked += dt;
        if (c.asked > c.patience + (host ? 25 : 0)) giveUp(c, desk ? "service" : "sales"); // 店員已經在路上就多等一下
      } else if (c.state === "desk") {
        c.travel += dt;
        const target = c.path[0], pos = c.person.group.position;
        if (Math.hypot(pos.x - c.dest.x, pos.z - c.dest.y) < 1.2) { c.path = []; c.arrived = true; c.asked = 0; }
        else if (c.travel > 60) leaveStore(c); // 走不到櫃台
        else if (!target) c.path = routeTo(c, c.dest.x, c.dest.y);
        else if (moveToward(c.person, target, 4.7, dt, true, () => { c.path = routeTo(c, c.dest.x, c.dest.y); })) c.path.shift();
        placeCart(c);
      }
    }
  }
  // 畫面再慢，客人也照真實時間行動：慢的時候一次多算幾小步。
  /** 店員和客人用同樣的時間推進；畫面慢或玩家在做職位任務時，服務也照常進行 */
  function stepStaff(seconds: number) {
    const total = Math.min(1.2, seconds), steps = Math.max(1, Math.ceil(total / 0.05));
    for (let i = 0; i < steps; i++) updateStaff(total / steps);
  }
  function updateStaff(dt: number) {
    for (const npc of staffNpcs) {
      if (npc.mode === "off") { npc.person.group.visible = false; continue; }
      // Distance culling (movement still updates): HQ heads are not
      // drawn from the mall, mall/factory staff not from the HQ office.
      npc.person.group.visible = personVisibleAt(
        npc.person.group.position.x, npc.person.group.position.z);
      // 警衛追捕扒手：值班警衛自動衝向逃跑的扒手攔截
      if (npc.role === "security" && npc.mode === "work" && incident?.type === "thief" && incident.thiefState === "fleeing") {
        const thiefPos = incident.a.group.position;
        const chaseTarget = new THREE.Vector2(thiefPos.x, thiefPos.z);
        moveToward(npc.person, chaseTarget, incident.guardBoost ? 7.6 : 6.2, dt);
        npc.step = null; npc.steps = []; npc.settled = false;
        const d = Math.hypot(npc.person.group.position.x - thiefPos.x, npc.person.group.position.z - thiefPos.z);
        if (d < 0.95) {
          incident.thiefState = "caught";
          floatText("警衛攔截成功！", thiefPos.x, thiefPos.z, "#1e3a5f");
          if (!incident.notified) { incident.notified = true; cb.onThiefCaught?.(); }
        }
        continue;
      }
      // 打掃人員主動前往清理客人亂丟的垃圾：每人負責一堆，不會全擠在同一處
      if (npc.role === "cleaning" && npc.mode === "work" && trashPiles.length > 0) {
        if (npc.pile && !trashPiles.includes(npc.pile)) npc.pile = null;
        if (!npc.pile) {
          const here = npc.person.group.position, open = trashPiles.filter((t) => !staffNpcs.some((n) => n !== npc && n.pile === t));
          const pile = open.sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z))[0];
          if (pile) { resetWork(npc); npc.pile = pile; npc.doing = 1.7; npc.travel = 0; setStaffTarget(npc, new THREE.Vector2(pile.x, pile.z)); }
        }
        const pile = npc.pile;
        if (pile) {
          const pos = npc.person.group.position;
          if (!npc.settled) {
            const unseen = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.y) > 55;
            npc.travel += dt;
            if (Math.hypot(pos.x - pile.x, pos.z - pile.z) < 1.05 || followStaffPath(npc, unseen ? 6 : 3.1, dt) || npc.travel > 60) npc.settled = true;
          } else {
            face(npc.person, pile.x, pile.z, dt);
            npc.doing -= dt;
            if (npc.doing <= 0) {
              removeAndDispose(pile.group);
              trashPiles.splice(trashPiles.indexOf(pile), 1);
              floatText("清理完成", pile.x, pile.z, "#0e7490");
              cb.onTrashCleaned?.();
              resetWork(npc);
            }
          }
          continue;
        }
      } else npc.pile = null;
      workStaff(npc, dt);
    }
  }
  function stepCustomers(seconds: number) {
    const total = Math.min(1.2, seconds);
    const steps = Math.max(1, Math.ceil(total / 0.05));
    for (let i = 0; i < steps; i++) updateCustomers(total / steps);
  }

  function endPose() {
    poseTimer = 0;
    poseKind = null;
    poseBaseY = 0;
    const ap = activePerson();
    ap.body.rotation.x = 0;
    ap.body.position.y = 0;
    ap.body.position.z = 0;
    (ap.armR.parent as THREE.Group).rotation.z = 0.11;
    (ap.legL.parent as THREE.Group).rotation.x = 0;
    (ap.legR.parent as THREE.Group).rotation.x = 0;
    if (returnPos) {
      playerPos.copy(returnPos);
      returnPos = null;
    }
    lookPitch = 0;
  }

  let frameCount = 0;
  let movingNow = false;
  // Adaptive quality: if frames stay slow, first stretch the shadow update,
  // then drop render resolution a notch — movement stays responsive instead
  // of the whole game (and every tap) waiting on the GPU.
  let fpsEma = 60;
  let frameMsEma = 16;
  let quality: PerfStats["quality"] = "high";
  let qualityCooldown = 0;
  const RESOLUTIONS = [0.6, 0.82, 1, 1.25, 1.5]; // 螢幕清晰度分段，一開始用 1
  let resolution = 2, resolutionCap = RESOLUTIONS.length - 1, smoothFor = 0;
  const perfSample = new Map<number, { x: number; z: number }>();
  let perfMoving = 0;
  let perfPeople = 0;
  let perfSampleT = 0;
  // ================= Speech bubbles over every customer & employee =================
  // Pooled sprites with cached canvas textures: at any moment only a few
  // people near the player speak, but every customer, patron and staff member
  // (all roles incl. factory + truck driver) is eligible over time.
  const CUSTOMER_LINES = [
    "這張沙發好舒服！", "肉丸套餐在哪裡？", "兒童區好熱鬧", "這價格很划算",
    "衣櫃收納好大", "想買小龍玩偶", "動線很清楚", "燈光氣氛真好",
    "床墊躺起來好舒服", "餐廳排隊好香", "清倉區挖到寶了", "設計師款好有質感",
    "可以送貨到府嗎？", "貨到付款好方便", "網上購物也能訂耶", "這盞燈好漂亮",
    "書櫃尺寸剛剛好", "先去餐廳吃肉丸", "樣品房佈置好美", "平板包裝好搬嗎？",
  ];
  const CUSTOMER_STATE_LINES: Record<string, string[]> = {
    queue: ["快輪到我結帳了", "推車裝滿了", "送貨到付好方便"],
    try: ["試坐看看…", "好舒服，不想起來", "躺起來剛剛好"],
    leave: ["買到想要的了！", "下次再來逛", "送貨單辦好了"],
    browse: CUSTOMER_LINES,
    walk: CUSTOMER_LINES,
  };
  const PATRON_LINES = ["肉丸好好吃", "排隊等點餐", "兒童餐附玩具耶", "馬鈴薯泥好綿", "外帶回家吃"];
  const STAFF_LINES: Record<string, string[]> = {
    boss: ["全公司目標一致", "品質與品味都要顧", "八部門巡視中"],
    hq0: ["研發新品進行中", "材料測試通過"], hq1: ["事業企劃推進中", "全球布局評估中"],
    hq2: ["營運督導完成", "全球物流調度中"], hq3: ["本週結算核對中", "帳目清楚"],
    hq4: ["GD 系列設計更新中", "雛菊系列打樣中"], hq5: ["全球客服回訪中", "客訴追蹤完成"],
    hq6: ["企業團購提案中", "代言合作洽談中"],
    hq7: ["正面消息發布中", "輿情監測中", "投資人簡報準備中"],
    manager: ["各區覆蓋正常", "注意客人動線", "今天客流不錯"],
    sales: ["需要幫忙介紹嗎？", "這款很受歡迎", "明星代言這款喔"],
    warehouse: ["補貨中…", "A-12 找到貨了", "待送包裹推去暫存倉"],
    cashier: ["下一位客人請結帳", "找零請收好", "需要送貨到付嗎？"],
    assembly: ["螺絲鎖緊了", "組裝完成！", "六角扳手在這"],
    service: ["退換貨在這裡辦", "我來協助您", "送貨到付這邊受理"],
    cleaning: ["保持走道乾淨", "垃圾清理好了", "地面擦亮了"],
    security: ["巡邏中，一切正常", "請注意隨身物品", "出口動線順暢"],
    chef: ["牛肉丸出餐！", "火候剛剛好", "下一鍋準備中"],
    server: ["三號餐好了！", "請到櫃檯點餐", "外帶餐點好了"],
    driver: ["送貨出發！", "貨到付款請簽收", "暫存倉庫裝車中", "網上訂單核對好了"],
    designer: ["新設計圖完成", "投稿設計審核中"],
    developer: ["打樣測試中", "尺寸再確認一次"],
    production: ["裁切精準完成", "板材備料好了"],
    manufacturing: ["打包出貨中", "封箱完成"],
    tester: ["承重測試通過", "品質檢查合格"],
    rest: ["休息一下補充體力", "喝杯茶再上工", "等等換我值班"],
  };
  const bubbleTexCache = new Map<string, THREE.CanvasTexture>();
  function bubbleTexture(kind: "customer" | "staff" | "wait", text: string): THREE.CanvasTexture {
    const key = `${kind}|${text}`;
    const hit = bubbleTexCache.get(key);
    if (hit) return hit;
    const w = 512, h = 168;
    const paint = () => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = canvasContext(c);
    if (!ctx) return c;
    const accent = kind === "staff" ? "#17171c" : kind === "wait" ? "#b91c1c" : "#d97706";
    ctx.fillStyle = kind === "wait" ? "rgba(255,226,120,0.97)" : kind === "staff" ? "rgba(255,248,214,0.96)" : "rgba(255,255,255,0.96)";
    ctx.strokeStyle = accent; ctx.lineWidth = 6;
    const r = 34, bw = w - 16, bh = h - 42;
    ctx.beginPath();
    ctx.moveTo(8 + r, 8);
    ctx.lineTo(8 + bw - r, 8); ctx.arcTo(8 + bw, 8, 8 + bw, 8 + r, r);
    ctx.lineTo(8 + bw, 8 + bh - r); ctx.arcTo(8 + bw, 8 + bh, 8 + bw - r, 8 + bh, r);
    ctx.lineTo(w / 2 + 20, 8 + bh); ctx.lineTo(w / 2, h - 6); ctx.lineTo(w / 2 - 20, 8 + bh);
    ctx.lineTo(8 + r, 8 + bh); ctx.arcTo(8, 8 + bh, 8, 8 + bh - r, r);
    ctx.lineTo(8, 8 + r); ctx.arcTo(8, 8, 8 + r, 8, r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#1c1c1e"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let size = 52;
    ctx.font = `800 ${size}px "Noto Sans TC", sans-serif`;
    const tw = ctx.measureText(text).width;
    if (tw > bw - 44) { size *= (bw - 44) / tw; ctx.font = `800 ${size}px "Noto Sans TC", sans-serif`; }
    ctx.fillText(text, w / 2, 8 + bh / 2 + 2);
    return c;
    };
    const tex = lazyCanvasTexture(paint);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (bubbleTexCache.size < 300) bubbleTexCache.set(key, markShared(tex));
    return tex;
  }
  interface SpeechBubble { sprite: THREE.Sprite; person: Person; life: number; dur: number; baseY: number }
  const speechBubbles: SpeechBubble[] = [];
  const speakingPeople = new Set<Person>();
  const bubblePool: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      transparent: true, opacity: 0, depthTest: true, depthWrite: false }));
    sprite.visible = false;
    sprite.renderOrder = 10;
    scene.add(sprite);
    bubblePool.push(sprite);
  }
  // 在等店員的客人頭上顯示等誰、等了多久
  const waitTags = Array.from({ length: 10 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: true, depthWrite: false }));
    sprite.visible = false; sprite.renderOrder = 11; sprite.scale.set(2, 2 * (168 / 512), 1);
    scene.add(sprite);
    return sprite;
  });
  let tagTimer = 0, tagged: { person: Person; text: string; y: number }[] = [];
  function updateWaitTags(dt: number) {
    tagTimer -= dt;
    if (tagTimer <= 0) {
      tagTimer = 0.3;
      const list: typeof tagged = [], label = (who: string, t: number) => `等${who} ${Math.floor(t / 10) * 10} 秒`;
      for (const c of customers) {
        if (c.state === "help" && !hostOf.get(c)?.settled) list.push({ person: c.person, text: label("店員", c.asked), y: 2.75 });
        else if (c.state === "desk" && c.arrived && !hostOf.get(c)?.settled) list.push({ person: c.person, text: label("客服", c.asked), y: 2.75 });
        else if (c.state === "queue" && c.arrived && !laneStaffed(c.laneIdx)) list.push({ person: c.person, text: label("收銀", c.waited), y: 2.75 });
      }
      for (const pt of patrons) if (pt.state === "queue" && pt.slot === 0 && !posted("server", "takeOrder")) list.push({ person: pt.person, text: "等服務員點餐", y: 2.75 });
      const far = (x: { person: Person }) => Math.hypot(x.person.group.position.x - playerPos.x, x.person.group.position.z - playerPos.y);
      tagged = list.filter((x) => x.person.group.visible && far(x) < 60).sort((a, b) => far(a) - far(b)).slice(0, waitTags.length);
    }
    waitTags.forEach((sprite, i) => {
      const t = tagged[i];
      sprite.visible = t !== undefined && t.person.group.visible && t.person.group.parent !== null;
      if (!t || !sprite.visible) return;
      const map = bubbleTexture("wait", t.text), m = sprite.material as THREE.SpriteMaterial;
      if (m.map !== map) { m.map = map; m.needsUpdate = true; }
      sprite.position.set(t.person.group.position.x, t.y, t.person.group.position.z);
    });
  }
  let bubbleTimer = 0.6;
  const pickLine = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)] ?? lines[0]!;
  function spawnSpeechBubble() {
    const cap = quality === "high" ? 8 : quality === "balanced" ? 6 : 4;
    if (speechBubbles.length >= cap) return;
    const sprite = bubblePool.find((sp) => !sp.visible);
    if (!sprite) return;
    interface Cand { person: Person; kind: "customer" | "staff"; line: string; baseY: number }
    const cands: Cand[] = [];
    const near = (person: Person) =>
      Math.hypot(person.group.position.x - playerPos.x, person.group.position.z - playerPos.y) < 44;
    for (const c of customers) {
      if (!c.person.group.visible || c.state === "help" || c.state === "desk" || speakingPeople.has(c.person) || !near(c.person)) continue;
      const celeb = celebrityAdState;
      const line = celeb && Math.random() < 0.22
        ? `${celeb.name}代言這款耶！`
        : pickLine(CUSTOMER_STATE_LINES[c.state] ?? CUSTOMER_LINES);
      cands.push({ person: c.person, kind: "customer", line,
        baseY: c.state === "try" ? 1.55 : 2.42 });
    }
    for (const pt of patrons) {
      if (!pt.person.group.visible || speakingPeople.has(pt.person) || !near(pt.person)) continue;
      cands.push({ person: pt.person, kind: "customer", line: pickLine(PATRON_LINES),
        baseY: pt.state === "eat" ? 1.6 : 2.42 });
    }
    for (const npc of staffNpcs) {
      if (npc.mode === "off" || !npc.person.group.visible || speakingPeople.has(npc.person) || !near(npc.person)) continue;
      const lines = npc.mode === "rest" ? STAFF_LINES.rest! : (STAFF_LINES[npc.role] ?? STAFF_LINES.sales!);
      cands.push({ person: npc.person, kind: "staff", line: pickLine(lines), baseY: 2.5 });
    }
    if (cands.length === 0) return;
    const pick = cands[Math.floor(Math.random() * cands.length)]!;
    const mat2 = sprite.material as THREE.SpriteMaterial;
    mat2.map = bubbleTexture(pick.kind, pick.line);
    mat2.opacity = 0;
    mat2.needsUpdate = true;
    const bw = Math.min(4.4, Math.max(1.8, 1.35 + pick.line.length * 0.17));
    sprite.scale.set(bw, bw * (168 / 512), 1);
    sprite.visible = true;
    speakingPeople.add(pick.person);
    cb.onSpeechBubble?.(pick.kind, pick.line);
    speechBubbles.push({ sprite, person: pick.person, life: 0,
      dur: 3.2 + Math.random() * 1.6, baseY: pick.baseY });
  }
  function updateSpeechBubbles(dt: number) {
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) {
      bubbleTimer = 0.75 + Math.random() * 0.7;
      spawnSpeechBubble();
      if (Math.random() < 0.45) spawnSpeechBubble();
    }
    for (let i = speechBubbles.length - 1; i >= 0; i--) {
      const b = speechBubbles[i]!;
      b.life += dt;
      const pos = b.person.group.position;
      b.sprite.position.set(pos.x, pos.y + b.baseY + Math.sin(elapsed * 2.6 + i) * 0.045, pos.z);
      const fadeIn = Math.min(1, b.life / 0.25);
      const fadeOut = Math.min(1, Math.max(0, (b.dur - b.life) / 0.35));
      (b.sprite.material as THREE.SpriteMaterial).opacity = Math.min(fadeIn, fadeOut) * 0.97;
      if (b.life >= b.dur || !b.person.group.visible) {
        b.sprite.visible = false;
        speakingPeople.delete(b.person);
        speechBubbles.splice(i, 1);
      }
    }
    if (warehouseBeaconMat)
      warehouseBeaconMat.emissiveIntensity = 0.45 + (Math.sin(elapsed * 3.2) * 0.5 + 0.5) * 1.1;
  }

  let stepAcc = 0;
  const lookDirV = new THREE.Vector3();
  const camTargetV = new THREE.Vector3();
  function frame(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    frameCount += 1;
    if (contextLost || sceneFailed) { last = now; return; }
    if (document.hidden) { last = now; return; }
    if (warmList) { // 圖片分批上傳中：先維持上一格畫面
      try { if (warmUp()) { last = now; return; } } catch { warmList = null; }
      if (loadingCity) { loadingCity = ""; cb.onBranchLoading?.(""); }
    }
    // Paused (start screen, any panel/workstation overlay, manual pause):
    // render the backdrop only every 15th frame. Rendering the full mall
    // behind an open panel saturated the main thread on phones — tapping
    // 物流送貨 (delivery panel) froze/killed the webview. ~4fps backdrop
    // keeps the scene visible while panels stay responsive.
    // 體驗職位時畫面被工作站蓋住，但店照常營業：客人繼續走動與結帳。
    if (paused && simulateHidden) {
      if (frameCount % 4 === 0) {
        try { const gone = (now - simLast) / 1000; stepCustomers(gone); stepStaff(gone); separatePeople(); } catch { /* 下一格再試 */ }
        simLast = now;
      }
    } else simLast = now;
    if (paused && frameCount % 15 !== 0) { last = now; return; }
    const rawDt = Math.max(0.001, (now - last) / 1000);
    const dt = Math.min(0.05, rawDt);
    last = now;
    if (!paused) {
      // Time-weighted EMA: on a very slow device each frame is long, so a
      // fixed per-frame alpha took ~20s to notice and drop quality while
      // every tap queued behind full-quality frames. Weight by elapsed
      // time so slow frames move the average immediately.
      const emaAlpha = Math.min(0.6, Math.max(0.045, rawDt * 1.6));
      fpsEma += (Math.min(120, 1 / rawDt) - fpsEma) * emaAlpha;
      frameMsEma += (Math.min(500, rawDt * 1000) - frameMsEma) * emaAlpha;
      qualityCooldown -= rawDt;
      if (qualityCooldown <= 0) {
        qualityCooldown = 1.2;
        // 解析度分段調整：夠順才提高清晰度，不順先降一階；升上去又撐不住就記住上限，不來回跳
        const top = Math.min(RESOLUTIONS.length - 1, resolutionCap), before = resolution;
        if (fpsEma < 24 && quality !== "smooth") {
          quality = "smooth";
          resolution = fpsEma < 14 ? 0 : 1;
          sun.castShadow = false;
          camera.far = 560; // cull distant mall geometry on slow devices
          camera.updateProjectionMatrix();
        } else if (fpsEma < 40) {
          if (quality === "high") quality = "balanced";
          if (resolution > 2) { resolutionCap = resolution - 1; resolution -= 1; }
          smoothFor = 0;
        } else if (fpsEma > 55) {
          smoothFor += 1;
          if (quality !== "high" && smoothFor >= 2) {
            quality = "high";
            resolution = Math.max(2, resolution);
            sun.castShadow = true;
            camera.far = 1600;
            camera.updateProjectionMatrix();
            renderer.shadowMap.needsUpdate = true;
          } else if (smoothFor >= 3 && resolution < top) { resolution += 1; smoothFor = 0; }
        } else smoothFor = 0;
        if (resolution !== before) {
          renderer.setPixelRatio(Math.min(RESOLUTIONS[resolution]!, Math.max(1, window.devicePixelRatio || 1)));
          resize();
          qualityCooldown = 3;
        }
      }
      // Sample who is actually moving (for the fluency readout): compare
      // positions every 2 seconds instead of trusting a screenshot.
      perfSampleT += rawDt;
      if (perfSampleT >= 2) {
        perfSampleT = 0;
        let moving = 0, total = 0;
        const check = (person: Person, active: boolean) => {
          if (!active) return;
          total += 1;
          const prev = perfSample.get(person.group.id);
          const pos = person.group.position;
          if (prev && Math.hypot(pos.x - prev.x, pos.z - prev.z) > 0.55) moving += 1;
          perfSample.set(person.group.id, { x: pos.x, z: pos.z });
        };
        for (const c of customers) check(c.person, c.state === "walk" || c.state === "leave" || c.state === "queue");
        for (const npc of staffNpcs) check(npc.person, npc.mode !== "off" && npc.person.group.visible);
        for (const patron of patrons) check(patron.person, patron.state !== "eat" && patron.state !== "order");
        perfMoving = moving;
        perfPeople = total;
      }
    }
    try {
      if (!paused) {
        elapsed += dt;
        updateSpeechBubbles(dt);
        updateWaitTags(dt);
        let mx = joy.x, my = joy.y;
        if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
        if (keys.has("d") || keys.has("arrowright")) mx += 1;
        if (keys.has("w") || keys.has("arrowup")) my -= 1;
        if (keys.has("s") || keys.has("arrowdown")) my += 1;
        const mag = Math.hypot(mx, my);
        movingNow = mag > 0.12 && poseTimer <= 0;
        if (movingNow) {
          stepAcc += (cartActive ? 9.2 : 11.5) * runBoost * dt;
          if (stepAcc >= 3.1) {
            stepAcc = 0;
            cb.onFootstep?.(playerPos.y > 22.4 * MAP_SCALE, cartActive);
          }
        } else stepAcc = Math.min(stepAcc, 1.4);
        const moving = movingNow;
        if (moving) {
          const nx = mx / Math.max(1, mag), ny = my / Math.max(1, mag);
          // First person: joystick up walks where you look, sideways strafes.
          const fx = Math.sin(lookYaw), fz = Math.cos(lookYaw);
          const rx = -Math.cos(lookYaw), rz = Math.sin(lookYaw);
          const vx = rx * nx + fx * -ny;
          const vz = rz * nx + fz * -ny;
          const speed = (cartActive ? 9.2 : 11.5) * runBoost; // 2x map, brisker walk (cart a touch slower)
          // Axis-separated substeps: move x, resolve, move z, resolve, in
          // slices smaller than the body radius. This slides smoothly along
          // walls/furniture and can never tunnel through a thin wall.
          const steps = Math.max(1, Math.ceil((speed * dt) / 0.11));
          for (let i = 0; i < steps; i++) {
            playerPos.x += (vx * speed * dt) / steps;
            collide(playerPos, 0.45);
            playerPos.y += (vz * speed * dt) / steps;
            collide(playerPos, 0.45);
          }
        }
        playerAngle = lookYaw;
        const ap = activePerson();
        ap.group.position.set(playerPos.x, poseTimer > 0 ? poseBaseY : 0, playerPos.y);
        ap.group.rotation.y = playerAngle;
        if (poseTimer > 0) {
          poseTimer -= dt;
          const t = Math.min(1, (6 - poseTimer) / 0.45);
          const ease = Math.sin(t * Math.PI / 2);
          if (poseKind === "sit") {
            // hips rest on the seat cushion; thighs forward, shins down
            (ap.legL.parent as THREE.Group).rotation.x = -1.08 * ease;
            (ap.legR.parent as THREE.Group).rotation.x = -1.08 * ease;
            ap.body.rotation.x = 0.06 * ease;
            (ap.armL.parent as THREE.Group).rotation.x = -0.35 * ease;
            (ap.armR.parent as THREE.Group).rotation.x = -0.35 * ease;
          } else if (poseKind === "lie") {
            // whole body reclines onto the mattress, head toward the pillows
            ap.body.rotation.x = -1.42 * ease;
            ap.body.position.y = 0.12 * ease;
            (ap.armL.parent as THREE.Group).rotation.x = -0.25 * ease;
            (ap.armR.parent as THREE.Group).rotation.x = -0.25 * ease;
          } else if (poseKind === "work") {
            (ap.armL.parent as THREE.Group).rotation.x = -0.85 + Math.sin(elapsed * 9) * 0.45;
            (ap.armR.parent as THREE.Group).rotation.x = -0.85 - Math.sin(elapsed * 9) * 0.45;
            ap.body.rotation.x = 0.22 * ease;
          } else if (poseKind === "stand") {
            (ap.armR.parent as THREE.Group).rotation.z = -2.35 * ease;
            (ap.armR.parent as THREE.Group).rotation.x = Math.sin(elapsed * 8) * 0.35;
          }
          if (poseTimer <= 0) endPose();
        } else {
          animatePerson(ap, dt, moving);
        }

        const zn = playerPos.y > 22.4 * MAP_SCALE ? ZONES.find((z) => z.id === "entrance")! : zoneAt(playerPos.x, playerPos.y);
        if (zn.id !== currentZone) { currentZone = zn.id; cb.onZone(zn.id); }
        let best: string | null = null; let bestD = 3.6;
        for (const it of INTERACTABLES) {
          if (!isTaipeiBranch && (it.zone === "origin" || it.zone === "factory" || it.zone === "hq")) continue;
          const d = Math.hypot(it.x - playerPos.x, it.z - playerPos.y);
          if (d < bestD) { bestD = d; best = it.id; }
        }
        if (best !== nearId) { nearId = best; cb.onNear(best); }
        if (best) {
          const it = INTERACTABLES.find((i) => i.id === best)!;
          ring.visible = true;
          ring.position.set(it.x, 0.06, it.z);
          const s = 1 + Math.sin(elapsed * 5) * 0.12;
          ring.scale.set(s, s, 1);
        } else ring.visible = false;
        if (beacon.visible) beaconArrow.position.y = 3.4 + Math.sin(elapsed * 3.5) * 0.35;

        stepCustomers(rawDt);

        if (persuadeTimer > 0) persuadeTimer -= dt;
        // weather particles: rain slants, snow drifts, clouds sail by
        if (rain.visible && frameCount % 2 === 0) {
          const pos = rainGeo.attributes.position as THREE.BufferAttribute;
          const slant = utility.typhoon ? 9 : 3.5;
          for (let i = 0; i < RAIN_COUNT; i++) {
            let y = pos.getY(i) - dt * 34;
            let x = pos.getX(i) - dt * slant * 2;
            if (y < 0) { y = 19 + Math.random() * 3; x = -165 + Math.random() * 330; }
            pos.setY(i, y); pos.setX(i, x < -168 ? 165 : x);
          }
          pos.needsUpdate = true;
        }
        if (snow.visible && frameCount % 2 === 0) {
          const pos = snowGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < SNOW_COUNT; i++) {
            let y = pos.getY(i) - dt * (3.2 + (i % 5) * 0.7);
            let x = pos.getX(i) + Math.sin(elapsed * 1.4 + i) * dt * 2.2;
            if (y < 0) { y = 21 + Math.random() * 3; x = -165 + Math.random() * 330; }
            pos.setY(i, y); pos.setX(i, x > 168 ? -165 : x);
          }
          pos.needsUpdate = true;
        }
        if (cloudGroup.visible) {
          const drift = dt * (utility.typhoon ? 7 : 1.6);
          for (const cloud of cloudGroup.children) {
            cloud.position.x += drift;
            if (cloud.position.x > 300) cloud.position.x = -300;
          }
        }
        // restaurant patrons queue -> order -> tray to table -> eat -> rejoin
        {
          const restaurantClosed = utility.waterOut || utility.powerOut;
          for (const patron of patrons) {
            const person = patron.person;
            person.group.visible = personVisibleAt(
              person.group.position.x, person.group.position.z);
            if (patron.state === "toQueue" || patron.state === "queue") {
              const [qx, qz] = QUEUE_SLOTS[Math.min(patron.slot, QUEUE_SLOTS.length - 1)]!;
              const key = `q${patron.slot}`;
              if (patron.pathKey !== key) {
                patron.pathKey = key;
                patron.path = findPath(person.group.position.x, person.group.position.z, qx, qz, (patron.slot % 3 - 1) * 0.4);
              }
              const wp = patron.path[0];
              let arrived = false;
              if (wp) { if (moveToward(person, wp, 4.2, dt, true, () => { patron.pathKey = ""; })) patron.path.shift(); }
              else arrived = moveToward(person, new THREE.Vector2(qx, qz), 4.2, dt, true, () => { patron.pathKey = ""; });
              if (arrived) {
                person.group.rotation.y = 0; // face the counter
                patron.state = "queue";
                if (patron.slot === 0) {
                  // 要有服務員在櫃台才點得了餐
                  if (posted("server", "takeOrder")) patron.wait -= dt;
                  if (patron.wait <= 0 && !restaurantClosed) {
                    patron.state = "order";
                    patron.wait = 2.2;
                  }
                }
              }
            } else if (patron.state === "order") {
              animatePerson(person, dt, false);
              (person.armR.parent as THREE.Group).rotation.x = -0.9 + Math.sin(elapsed * 5) * 0.2;
              if (staffNpcs.some((n) => n.role === "chef" && n.mode === "work")) patron.wait -= dt; // 沒有廚師就出不了餐
              if (patron.wait <= 0) {
                patron.tray.visible = true;
                patron.state = "toTable";
                // everyone behind shuffles one slot forward
                for (const other of patrons) if (other !== patron && other.slot > 0) other.slot -= 1;
                patron.slot = QUEUE_SLOTS.length - 1;
              }
            } else if (patron.state === "toTable") {
              if (patron.pathKey !== "table") {
                patron.pathKey = "table";
                patron.path = findPath(person.group.position.x, person.group.position.z,
                  patron.tableX + 0.45, 17.35 * MAP_SCALE);
              }
              const wp = patron.path[0];
              let arrived = false;
              if (wp) {
                // final approach to the chair may brush the table
                if (moveToward(person, wp, 4.0, dt, patron.path.length > 1, () => { patron.pathKey = ""; })) patron.path.shift();
              } else arrived = true;
              if (arrived) {
                patron.state = "eat";
                patron.wait = 7 + Math.random() * 5;
                person.group.rotation.y = Math.PI;
                person.group.position.y = -0.4;
                (person.legL.parent as THREE.Group).rotation.x = -1.08;
                (person.legR.parent as THREE.Group).rotation.x = -1.08;
              }
            } else if (patron.state === "eat") {
              (person.armR.parent as THREE.Group).rotation.x = -0.85 + Math.sin(elapsed * 3.2) * 0.35;
              patron.wait -= dt;
              if (patron.wait <= 0) {
                patron.tray.visible = false;
                person.group.position.y = 0;
                (person.legL.parent as THREE.Group).rotation.x = 0;
                (person.legR.parent as THREE.Group).rotation.x = 0;
                patron.state = "leave";
              }
            } else {
              if (patron.pathKey !== "leave") {
                patron.pathKey = "leave";
                patron.path = findPath(person.group.position.x, person.group.position.z,
                  -13.5 * MAP_SCALE, 13.8 * MAP_SCALE);
              }
              const wp = patron.path[0];
              let arrived = false;
              if (wp) { if (moveToward(person, wp, 4.3, dt, true, () => { patron.pathKey = ""; })) patron.path.shift(); }
              else arrived = true;
              if (arrived) {
                patron.state = "toQueue";
                patron.pathKey = "";
                patron.wait = 2.5 + Math.random() * 2;
              }
            }
          }
        }
        if (incident) {
          incident.t += dt;
          const inc = incident;
          if (inc.type === "kid") {
            const a = inc.t * 2.4;
            inc.a.group.position.set(inc.x + Math.cos(a) * 1.7, Math.abs(Math.sin(inc.t * 9)) * 0.09, inc.z + Math.sin(a) * 1.7);
            inc.a.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2;
            animatePerson(inc.a, dt, true);
            inc.b.group.position.set(inc.x + 2.3, 0, inc.z + 0.8);
            inc.b.group.rotation.y = Math.atan2(inc.a.group.position.x - (inc.x + 2.3), inc.a.group.position.z - (inc.z + 0.8));
            (inc.b.armR.parent as THREE.Group).rotation.x = -1.9 + Math.sin(inc.t * 7) * 0.4;
          } else if (inc.type === "thief") {
            // pickpocket flees toward the entrance; the security guard chases
            const thief = inc.a;
            const victim = inc.b;
            victim.group.position.set(inc.x + 0.9, 0, inc.z + 0.4);
            victim.group.rotation.y = Math.atan2(thief.group.position.x - victim.group.position.x, thief.group.position.z - victim.group.position.z);
            (victim.armR.parent as THREE.Group).rotation.x = -2.2 + Math.sin(inc.t * 9) * 0.4;
            animatePerson(victim, dt, false);
            if (inc.thiefState === "fleeing") {
              const exit = new THREE.Vector2(-22.5 * MAP_SCALE, 36 * MAP_SCALE);
              const arrived = moveToward(thief, exit, 5.4, dt);
              if (arrived || thief.group.position.z > 31 * MAP_SCALE) {
                inc.thiefState = "escaped";
                floatText("扒手逃出賣場了！", thief.group.position.x, thief.group.position.z, "#b91c1c");
                if (!inc.notified) { inc.notified = true; cb.onThiefEscaped?.(); }
              }
            } else if (inc.thiefState === "caught") {
              animatePerson(thief, dt, false);
              (thief.armL.parent as THREE.Group).rotation.z = 2.5;
              (thief.armR.parent as THREE.Group).rotation.z = -2.5;
            }
          } else if (inc.type === "earthquake") {
            // building shakes, hanging signs sway, people crouch by furniture
            const shake = Math.max(0, 1 - inc.t / 9) * 0.14;
            world.position.x = (Math.random() - 0.5) * shake;
            world.position.z = (Math.random() - 0.5) * shake;
            inc.a.group.position.set(inc.x - 0.8, -0.28, inc.z);
            inc.b.group.position.set(inc.x + 0.8, -0.28, inc.z + 0.5);
            inc.a.body.rotation.x = 0.55;
            inc.b.body.rotation.x = 0.55;
            (inc.a.armL.parent as THREE.Group).rotation.z = 2.4;
            (inc.b.armR.parent as THREE.Group).rotation.z = -2.4;
          } else if (inc.type === "typhoon" || inc.type === "power" || inc.type === "water") {
            inc.a.group.position.set(inc.x - 0.7, 0, inc.z);
            inc.b.group.position.set(inc.x + 0.7, 0, inc.z + 0.3);
            inc.a.group.rotation.y = Math.PI / 2;
            inc.b.group.rotation.y = -Math.PI / 2;
            (inc.a.armR.parent as THREE.Group).rotation.x = -1.4 + Math.sin(inc.t * 6) * 0.4;
            animatePerson(inc.a, dt, false);
            animatePerson(inc.b, dt, false);
          } else {
            inc.a.group.position.set(inc.x - 0.65, Math.abs(Math.sin(inc.t * 6)) * 0.04, inc.z);
            inc.b.group.position.set(inc.x + 0.65, Math.abs(Math.cos(inc.t * 6)) * 0.04, inc.z);
            inc.a.group.rotation.y = Math.PI / 2;
            inc.b.group.rotation.y = -Math.PI / 2;
            (inc.a.armR.parent as THREE.Group).rotation.x = -1.6 + Math.sin(inc.t * 8) * 0.55;
            (inc.b.armL.parent as THREE.Group).rotation.x = -1.6 + Math.cos(inc.t * 8) * 0.55;
            animatePerson(inc.a, dt, false);
            animatePerson(inc.b, dt, false);
          }
        } else if (world.position.x !== 0 || world.position.z !== 0) {
          world.position.set(0, 0, 0);
        }
        // nearest shopper for talk interaction
        {
          let nearCust = false;
          for (const c of customers) {
            if (Math.hypot(c.person.group.position.x - playerPos.x, c.person.group.position.z - playerPos.y) < 3.4) { nearCust = true; break; }
          }
          if (nearCust !== customerNear) { customerNear = nearCust; cb.onCustomerNear?.(nearCust); }
        }
        pumpStaffModels();
        stepStaff(rawDt);
        for (const npc of staffNpcs) {
          npc.person.uniform?.setDetail(Math.hypot(npc.person.group.position.x - playerPos.x, npc.person.group.position.z - playerPos.y));
          poseStaff(npc, dt);
        }

        if (frameCount % 2 === 0) separatePeople();
        for (let i = floats.length - 1; i >= 0; i--) {
          const f = floats[i]!;
          f.life += dt;
          f.sprite.position.y += dt * 1.1;
          (f.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - f.life / 1.8);
          if (f.life > 1.8) { removeAndDispose(f.sprite); floats.splice(i, 1); }
        }
      }

      // Player cart rolls along in front of the first-person view
      if (cartActive) {
        playerCart.group.visible = poseTimer <= 0;
        const fx = Math.sin(lookYaw), fz = Math.cos(lookYaw);
        playerCart.group.position.set(playerPos.x + fx * 1.05, 0, playerPos.y + fz * 1.05);
        playerCart.group.rotation.y = lookYaw;
      } else playerCart.group.visible = false;
      // factory conveyor boxes drift toward the warehouse end, then loop
      if (!paused) for (const bx of factoryBoxes) {
        bx.position.x += dt * 0.85;
        if (bx.position.x > 28.5) bx.position.x = 2.5;
      }
      if (!paused && isTaipeiBranch) for (const bx of factoryCampusBoxes) {
        bx.position.x += dt * 1.6;
        if (bx.position.x > 13) bx.position.x = -52;
      }
      if (!paused) {
        swingPivots.forEach((pivot, i) => { pivot.rotation.x = Math.sin(elapsed * 1.7 + i * 1.9) * 0.34; });
        seesawPivots.forEach((pivot) => { pivot.rotation.z = Math.sin(elapsed * 1.15) * 0.13; });
        for (const dc of driveCars) {
          dc.position.x += dt * 0.5;
          if (dc.position.x > -33.2) dc.position.x = -41.6;
        }
        if (demoTurntable && isTaipeiBranch) demoTurntable.rotation.y += dt * 0.35;
      }
      // Area visibility + view distance (HQ crash fix): the HQ interior only
      // renders near the HQ precinct, and inside the HQ/boss office the far
      // plane shrinks so the mall behind the office walls is frustum-culled
      // instead of drawn every frame. Both restore automatically outside.
      if (hqInteriorGroup) {
        const nearHq = isTaipeiBranch && playerPos.x < -84 && playerPos.y > 6 && playerPos.y < 88;
        if (hqInteriorGroup.visible !== nearHq) hqInteriorGroup.visible = nearHq;
      }
      {
        const insideHq = isTaipeiBranch
          && playerPos.x > -147 && playerPos.x < -105
          && playerPos.y > 28 && playerPos.y < 56;
        if (insideHq && !hqCullRestore) {
          hqCullRestore = new Map();
          for (const child of world.children) {
            if (child === hqGroup) continue;
            hqCullRestore.set(child, child.visible);
            child.visible = false;
          }
          renderer.shadowMap.needsUpdate = true;
        } else if (!insideHq && hqCullRestore) {
          for (const [child, visible] of hqCullRestore) child.visible = visible;
          hqCullRestore = null;
          // Re-apply branch visibility in case the branch changed while
          // culled (teleporting out of the HQ to another branch).
          if (annexGroup) annexGroup.visible = isTaipeiBranch;
          if (corridorGroup) corridorGroup.visible = isTaipeiBranch;
          if (eastCorridorGroup) eastCorridorGroup.visible = false;
          if (closureGroup) closureGroup.visible = true;
          if (westClosureGroup) westClosureGroup.visible = !isTaipeiBranch;
          if (westClosureSign) westClosureSign.visible = !isTaipeiBranch;
          if (eastClosureGroup) eastClosureGroup.visible = true;
          if (hqGroup) hqGroup.visible = isTaipeiBranch;
          if (logisticsGroup) logisticsGroup.visible = isTaipeiBranch;
          if (factoryCampusGroup) factoryCampusGroup.visible = isTaipeiBranch;
          renderer.shadowMap.needsUpdate = true;
        }
      }
      {
        const inHq = isTaipeiBranch
          && playerPos.x > -152 && playerPos.x < -100
          && playerPos.y > 23 && playerPos.y < 61;
        const wantFar = inHq ? 88 : quality === "smooth" ? 560 : 1600;
        if (camera.far !== wantFar) {
          camera.far = wantFar;
          camera.updateProjectionMatrix();
        }
      }
      const shadowEvery = quality === "high" ? 3 : quality === "balanced" ? 5 : 8;
      if (frameCount % shadowEvery === 0) {
        sun.position.set(playerPos.x + sunDir.x, sunDir.y, playerPos.y + sunDir.z);
        sun.target.position.set(playerPos.x, 0, playerPos.y);
        sun.target.updateMatrixWorld();
        if (luxMix < 1) renderer.shadowMap.needsUpdate = true;
      }
      if (handsGroup.visible) {
        const pulse = Math.max(0, handsPulseUntil - performance.now()) / 300;
        const reach = Math.sin(Math.min(1, pulse) * Math.PI);
        const sway = movingNow && !paused ? Math.sin(elapsed * 7) * 0.008 : 0;
        handsGroup.position.set(sway, -reach * 0.035 + Math.sin(elapsed * 1.8) * 0.004, -reach * 0.07);
        rightHand.rotation.x = 0.5 - reach * 0.38;
        leftHand.rotation.x = 0.5 - reach * 0.18;
      }
      // First-person camera: at the player's eyes, looking where they look.
      // Sitting/lying on a product lowers the eye to that product's height.
      const eyeY = poseTimer > 0
        ? (poseKind === "lie" ? poseBaseY + 0.62 : poseKind === "sit" ? 1.28 + poseBaseY : 1.62)
        : 1.62;
      const bob = movingNow && poseTimer <= 0 && !paused ? Math.sin(elapsed * 9) * 0.035 : 0;
      camera.position.set(playerPos.x, eyeY + bob, playerPos.y);
      lookDirV.set(
        Math.sin(lookYaw) * Math.cos(lookPitch),
        Math.sin(lookPitch),
        Math.cos(lookYaw) * Math.cos(lookPitch),
      );
      camera.lookAt(camTargetV.copy(camera.position).add(lookDirV));
      updateLuxMix();
      updateCrowdLook(rawDt);
      renderer.render(scene, camera);
      frameErrorCount = 0;
    } catch (err) {
      frameErrorCount += 1;
      // Throttle logging: an error every frame must not flood the console
      // (that alone can freeze a phone webview). After repeated failures,
      // stop the scene and let the App show its recovery overlay; the
      // save data is untouched either way.
      if (now - lastFrameErrorLog > 5000) {
        lastFrameErrorLog = now;
        console.error(err);
      }
      if (frameErrorCount >= 5 && !sceneFailed) {
        sceneFailed = true;
        cb.onSceneError?.(err instanceof Error ? err.message : String(err));
      }
    }
  }
  // 建築與陳列都蓋好了：合併固定零件，手機每格少畫上千次
  markShared(staticSolidMaterial());
  const changing = new Set<THREE.Material>([themeAccentMat, themeSecondaryMat, ...(warehouseBeaconMat ? [warehouseBeaconMat] : [])]);
  {
    // 台北店的第二套顏色：只標記主賣場裡的零件，總部、工廠、展示館與戶外不變
    const skip = new Set<THREE.Object3D | null>([annexGroup, corridorGroup, closureGroup, hqGroup, hqInteriorGroup, logisticsGroup, factoryCampusGroup,
      eastCorridorGroup, eastClosureGroup, westClosureGroup, emergencyGroup, waterSignGroup]);
    const changingText = new Set<THREE.Object3D>(celebritySurfaces), luxText = new Map<string, THREE.MeshBasicMaterial>();
    const luxBranchSign = new THREE.MeshBasicMaterial({ map: textTexture(["台北店 TAIPEI", "黑金夜景・雛菊花園・地標 台北101"], "#141317", "#e9c988", 1024, 256) });
    const inWalls = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (o === wallGroup) return true; return false; };
    const size = new THREE.Vector3(), centre = new THREE.Vector3(), bounds = new THREE.Box3();
    world.updateMatrixWorld(true);
    const mark = (o: THREE.Object3D) => {
      if (skip.has(o)) return;
      for (const c of o.children) mark(c);
      const mesh = o as THREE.Mesh, m = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (!mesh.isMesh || !m || mesh.userData.lux) return;
      bounds.setFromObject(mesh, false).getCenter(centre); bounds.getSize(size);
      const indoors = Math.abs(centre.x) < 91.3 && centre.z > -67.3 && centre.z < 67.5;
      // 門面：外牆、招牌、遮陽棚、花壇與燈柱；停車場、遊戲區、得來速車道不變
      const facade = !indoors && centre.z > -46 && centre.z < 79.5 && Math.abs(centre.x) < 132
        && (inWalls(mesh) || (!!mesh.userData.sign && centre.z < 72) || (Math.abs(centre.x) < 92 && centre.z > 67 && size.y > 0.06));
      if (!indoors && !facade) return;
      if (m === themeAccentMat || m === themeSecondaryMat) { mesh.userData.lux = mat(m === themeAccentMat ? LUX.black : LUX.gold, 0.35, undefined, undefined, 1, m === themeAccentMat ? 0.1 : 0.85); return; }
      if (m as THREE.Material === branchSignMat) { mesh.userData.lux = luxBranchSign; return; }
      const label = mesh.userData.sign as { lines: string[]; bg: string; fg: string; hRatio: number } | undefined;
      if (label) {
        const clear = label.bg === "transparent";
        mesh.userData.lux = new THREE.MeshBasicMaterial({ map: signTexture(label.lines, clear ? label.bg : "#141317", "#e9c988", label.hRatio), side: THREE.DoubleSide, transparent: clear });
        return;
      }
      const written = m instanceof THREE.MeshBasicMaterial && !changingText.has(mesh) ? m.map?.userData as { lines?: string[]; bg: string; w: number; h: number; weight: number } | undefined : undefined;
      if (written?.lines) {
        const clear = written.bg === "transparent", key = `${written.lines.join()}|${clear}|${written.w}|${written.h}`;
        let lux = luxText.get(key);
        if (!lux) luxText.set(key, lux = new THREE.MeshBasicMaterial({ map: textTexture(written.lines, clear ? "transparent" : "#141317", "#e9c988", Math.min(512, written.w), Math.round(written.h * Math.min(1, 512 / written.w)), written.weight), side: m.side, transparent: m.transparent }));
        mesh.userData.lux = lux;
        return;
      }
      const spec = m.userData.spec as MatSpec | undefined, to = spec && luxSpec(spec, Math.max(size.x, size.y, size.z));
      if (to) mesh.userData.lux = mat(to.color, to.rough, to.kind as TexKind | undefined, to.accent, to.repeat, to.metal);
    };
    mark(world);
    const present = (list: (THREE.Object3D | null)[]) => new Set(list.filter((o): o is THREE.Object3D => o !== null));
    batchStatic(world, present([overheadGroup, wallGroup, annexGroup, corridorGroup, closureGroup, hqGroup, hqInteriorGroup, logisticsGroup,
      factoryCampusGroup, eastCorridorGroup, eastClosureGroup, westClosureGroup, emergencyGroup, waterSignGroup]),
    present([billboardAd, tvPromo, internetPromo, westClosureSign, demoTurntable, ...celebritySurfaces, ...swingPivots, ...seesawPivots,
      ...factoryBoxes, ...factoryCampusBoxes, ...driveCars]), changing);
  }
  batchStatic(taipeiInterior.solids, new Set(), new Set(), changing);
  // 換店時的圖片：先把原本那套退出顯示卡，再把鏡頭看得到的每格最多送 12 張。
  // 以前是一格內送完整套，又沒先清掉舊的，手機會在那一刻被系統關掉。
  let warmList: THREE.Texture[] | "collect" | null = null, loadingCity = "";
  function startWarmUp() { warmList = "collect"; }
  function warmUp(): boolean {
    if (warmList === "collect") {
      updateLuxMix();
      camera.position.set(playerPos.x, 1.62, playerPos.y);
      camera.lookAt(playerPos.x + Math.sin(lookYaw) * Math.cos(lookPitch), 1.62 + Math.sin(lookPitch), playerPos.y + Math.cos(lookYaw) * Math.cos(lookPitch));
      camera.updateMatrixWorld(); scene.updateMatrixWorld();
      const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), found = new Set<THREE.Texture>();
      const visit = (o: THREE.Object3D) => {
        if (!o.visible) return;
        const mesh = o as THREE.Mesh, map = (mesh.material as THREE.MeshStandardMaterial | undefined)?.map;
        if (mesh.isMesh && map && view.intersectsObject(mesh)) found.add(map);
        for (const c of o.children) visit(c);
      };
      visit(scene); warmList = [...found];
      return true; // 這一格只釋放，不上傳
    }
    for (const t of warmList!.splice(0, 12)) renderer.initTexture(t);
    if (warmList!.length) return true;
    warmList = null;
    return false;
  }
  function releaseStoreTextures() {
    const release = (m: unknown) => (m as THREE.MeshStandardMaterial | undefined)?.map?.dispose();
    world.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh) return;
      for (const m of [mesh.material, mesh.userData.base, mesh.userData.lux]) if (Array.isArray(m)) m.forEach(release); else release(m);
    });
    if (!isTaipeiBranch) taipeiInterior.releaseTextures();
  }
  function showTaipeiLook() {
    applyLook(world, isTaipeiBranch);
    // 入口的大動線牌在台北店縮小並掛高，不擋住主景
    if (routeSign) { const k = isTaipeiBranch ? 0.42 : 1; routeSign.scale.set(k / MAP_SCALE, k, 1); routeSign.position.y = isTaipeiBranch ? 5.7 : 3.6; }
    // 歡迎牌原本的位置變成落地窗，移到兩扇窗中間的牆上
    welcomeSign?.position.set(isTaipeiBranch ? -30.12 : -29.95, isTaipeiBranch ? 5.4 : 3.4, isTaipeiBranch ? 12.55 : 14.5);
    taipeiInterior.solids.visible = taipeiInterior.glows.visible = isTaipeiBranch; interiorThemeGroup.visible = !isTaipeiBranch;
  }
  showTaipeiLook();
  const batchThemed = () => { for (const g of [landmarkGroup, interiorThemeGroup]) batchStatic(g, new Set(), new Set(), changing); };
  batchThemed();
  startWarmUp(); // 剛進遊戲也分批載入
  loadingCity = "台北"; cb.onBranchLoading?.(loadingCity);
  camera.position.set(PLAYER_START.x, 1.62, PLAYER_START.z);
  raf = requestAnimationFrame(frame);

  return {
    setMove(x, y) { joy.x = x; joy.y = y; },
    rotateCamera(dYaw) { lookYaw += dYaw; },
    setRun(on) { runBoost = on ? 1.6 : 1; },
    pitchCamera(dPitch) { lookPitch = THREE.MathUtils.clamp(lookPitch + dPitch, -1.05, 1.05); },
    setPaused(b, simulate = false) { paused = b; simulateHidden = simulate; },
    setCheckout(lanes, seconds, cashiers) {
      openLanes = Math.max(1, Math.min(6, Math.trunc(lanes))); serviceSeconds = seconds;
      cashierLanes = lanes < 1 ? 1 : Math.min(openLanes, Math.trunc(cashiers));
    },
    setDoorsOpen(open) { doorsOpen = open; },
    closeStore() {
      for (const c of customers) if (c.arrived && c.laneIdx >= 0 && laneStaffed(c.laneIdx)) { cb.requestSale(c.priceTier); c.arrived = false; c.laneIdx = -1; c.state = "leave"; c.path = []; }
      return customers.filter((c) => c.state !== "leave").length;
    },
    clearCustomers() { while (customers.length) removeCustomer(customers.length - 1); },
    getCrowd() {
      return { inStore: customers.length, queueing: customers.filter((c) => c.laneIdx >= 0 && c.arrived).length, openLanes,
        waitingSales: customers.filter((c) => c.state === "help" && !hostOf.get(c)?.settled).length,
        waitingDesk: customers.filter((c) => c.state === "desk" && c.arrived && !hostOf.get(c)?.settled).length };
    },
    setFootfall(perMinute) { footfallPerMinute = perMinute; },
    setStaff(list) {
      // 同一位員工一直用同一個模型：排名或班別變動時，不會在眼前換一張臉
      const shown = list.filter((i) => i.id < STAFF_POOL), byKey = new Map(staffNpcs.map((n) => [n.key, n]));
      const pairs = shown.map((item) => ({ item, npc: item.key ? byKey.get(item.key) : staffNpcs[item.id], fresh: false }));
      const taken = new Set(pairs.map((p) => p.npc)), free = staffNpcs.filter((n) => !taken.has(n));
      for (const p of pairs) if (!p.npc) {
        const look = staffAppearance(p.item.name ?? ""), at = Math.max(0, free.findIndex((n) => n.female === look.female));
        const npc = free.splice(at, 1)[0];
        if (!npc) continue;
        npc.key = p.item.key ?? ""; npc.female = look.female; npc.mode = "off"; resetWork(npc);
        npc.person.group.visible = false;
        npc.person.uniform?.setLook(staffLook(look), look.seed);
        p.npc = npc; p.fresh = true;
      }
      for (const npc of free) if (npc.mode !== "off") { npc.mode = "off"; resetWork(npc); }
      // 先把所有人的職位與班別設好，再分配收銀線與工作，換班時才不會排到同一個位置
      const ready: [StaffNpc, boolean][] = [];
      for (const { item, npc, fresh } of pairs) {
        if (!npc) continue;
        const roleChanged = npc.role !== (item.role ?? npc.role);
        const changed = npc.mode !== item.mode || npc.zone !== item.zone || roleChanged;
        npc.mode = item.mode; npc.zone = item.zone; npc.role = item.role ?? npc.role; npc.pace = item.pace ?? 1;
        if (roleChanged) setPersonRole(npc.person, npc.role);
        if (changed && item.mode !== "off") {
          // 新上場的人直接在崗位上；換班、去休息的人走過去
          resetWork(npc);
          ready.push([npc, fresh || !npc.person.group.visible]);
        }
      }
      for (const n of staffNpcs) if (n.role !== "cashier" || n.mode !== "work") n.lane = -1;
      assignLanes();
      for (const [npc, place] of ready) if (place) {
        nextStep(npc);
        npc.person.group.position.set(npc.target.x, 0, npc.target.y); npc.path = []; npc.settled = true;
      }
    },
    setTaskTarget(pos) {
      if (pos) { beacon.visible = true; beacon.position.set(pos.x, 0, pos.z); }
      else beacon.visible = false;
    },
    playPose(pose, spot) {
      // Snap the character onto the actual product: seat/bed surface height,
      // exact spot and facing, so they never sit on the floor or the aisle.
      if (spot) {
        returnPos = playerPos.clone();
        playerPos.set(spot.x, spot.z);
        playerAngle = spot.face;
        lookYaw = spot.face;
        lookPitch = pose === "lie" ? 0.55 : pose === "sit" ? -0.04 : -0.18;
        poseBaseY = spot.y;
      } else {
        poseBaseY = 0;
      }
      poseKind = pose;
      poseTimer = 6;
    },
    cancelPose() { if (poseTimer > 0) endPose(); },
    setPlayerRole(role) { setPersonRole(player, role); },
    setUtilityState(state) {
      utility.powerOut = state.powerOut;
      utility.waterOut = state.waterOut;
      utility.typhoon = state.typhoon;
      applyUtility();
    },
    boostGuard() { if (incident?.type === "thief") incident.guardBoost = true; },
    setPlayerMode(mode) {
      if (poseTimer > 0) endPose();
      playerMode = mode;
      player.group.visible = false; // first-person in both modes
      customerPerson.group.visible = false;
      const ap = activePerson();
      ap.group.position.set(playerPos.x, 0, playerPos.y);
      ap.group.rotation.y = playerAngle;
    },
    addTrash() {
      while (trashPiles.length >= 24) {
        const oldest = trashPiles.shift()!;
        removeAndDispose(oldest.group);
      }
      const g = new THREE.Group();
      const tx = playerPos.x + Math.sin(playerAngle) * 0.9;
      const tz = playerPos.y + Math.cos(playerAngle) * 0.9;
      g.position.set(tx, 0, tz);
      const crumple = part(g, sphGeo(0.16, 10, 8), mat("#e8e4da", 0.95, "speckle"), 0, 0.13, 0, 1, 0.8, 1);
      crumple.castShadow = true;
      const cup = part(g, cylGeo(0.09, 0.065, 0.24, 12), mat("#f2f2f2", 0.6, "stripe", "#c2410c"), 0.3, 0.1, 0.18);
      cup.rotation.z = 1.35;
      part(g, sphGeo(0.11, 10, 8), mat("#d8cfc0", 0.95, "speckle"), -0.28, 0.09, 0.22, 1, 0.75, 1);
      part(g, boxGeo(0.34, 0.05, 0.26), mat("#c96f4a", 0.9, "cardboard"), 0.05, 0.04, -0.3);
      scene.add(g);
      trashPiles.push({ group: g, x: tx, z: tz });
    },
    spawnIncident(type) {
      if (incident) { removeAndDispose(incident.group); incident = null; }
      world.position.set(0, 0, 0);
      const rawSpots: Record<IncidentKind, { x: number; z: number }> = {
        conflict: { x: -7.5, z: 14.5 }, couple: { x: -22.5, z: -14.5 }, kid: { x: 7.5, z: -11.5 },
        thief: { x: -7.5, z: 12.2 }, earthquake: { x: -7.5, z: 0 },
        typhoon: { x: -22.5, z: 19 }, power: { x: 7.5, z: 14.5 }, water: { x: -2.5, z: 18.6 },
      };
      const spot = { x: rawSpots[type].x * MAP_SCALE, z: rawSpots[type].z * MAP_SCALE };
      const group = new THREE.Group();
      scene.add(group);
      const mk = (shirt: string, seed: number, skirt = false) => {
        const p = makePerson({ shirt, pants: "#334155", skin: "#f2c49b", hair: "#2b211b", hairStyle: seed % 4, pattern: "stripe", accent: "#ffffff", seed, skirt });
        group.add(p.group);
        return p;
      };
      let a: Person; let b: Person;
      let thiefState: IncidentActors["thiefState"];
      if (type === "kid") {
        a = mk("#f59e0b", 31);
        a.group.scale.setScalar(0.62);
        b = mk("#db2777", 32, true);
        for (let i = 0; i < 5; i++) {
          const fallen = part(group, boxGeo(0.55, 0.4, 0.45),
            mat(["#c96f4a", "#7d9b76", "#7d9bb3", "#e3d5c3", "#f2b8c6"][i]!, 0.9, "weave", "#ffffff"),
            spot.x + Math.cos(i * 1.4) * 0.9, 0.2, spot.z + Math.sin(i * 1.4) * 0.9);
          fallen.rotation.set(0.5 + i * 0.3, i * 1.1, 0.4);
          fallen.castShadow = true;
        }
        floatText("小孩狂奔弄倒商品！", spot.x, spot.z, "#b91c1c");
      } else if (type === "couple") {
        a = mk("#2563eb", 33); b = mk("#ec4899", 34, true);
        floatText("情侶吵架中…", spot.x, spot.z, "#b91c1c");
      } else if (type === "thief") {
        // hooded pickpocket with a stolen bag, victim shouting beside him
        a = mk("#1f2937", 37);
        a.group.position.set(spot.x, 0, spot.z);
        const hood = part(a.body, sphGeo(0.25, 18, 14), mat("#111827", 0.9, "fabric"), 0, 1.9, -0.05, 1, 1.05, 1);
        hood.castShadow = true;
        part(a.body, boxGeo(0.3, 0.4, 0.16), mat("#7c2d12", 0.7, "leather"), 0.42, 0.95, 0.05);
        b = mk("#db2777", 38, true);
        thiefState = "fleeing";
        floatText("扒手偷了錢包，快跑了！", spot.x, spot.z, "#b91c1c");
      } else if (type === "earthquake") {
        a = mk("#2563eb", 39); b = mk("#0f766e", 40, true);
        for (let i = 0; i < 7; i++) {
          const fallen = part(group, boxGeo(0.6, 0.45, 0.5),
            mat(["#c96f4a", "#7d9b76", "#7d9bb3", "#e3d5c3", "#f2b8c6", "#d6b48c", "#a8c8e8"][i]!, 0.9, "cardboard"),
            spot.x + Math.cos(i * 1.15) * 2.2, 0.22, spot.z + Math.sin(i * 1.15) * 2.0);
          fallen.rotation.set(0.4 + i * 0.25, i * 0.9, 0.5);
          fallen.castShadow = true;
        }
        floatText("地震！貨架商品倒落！", spot.x, spot.z, "#b91c1c");
      } else if (type === "typhoon") {
        a = mk("#0369a1", 41); b = mk("#b45309", 42, true);
        utility.typhoon = true; applyUtility();
        floatText("颱風來襲，風雨交加！", spot.x, spot.z, "#0369a1");
      } else if (type === "power") {
        a = mk("#7c3aed", 43); b = mk("#0e7490", 44, true);
        utility.powerOut = true; applyUtility();
        floatText("電力故障，全場停電！", spot.x, spot.z, "#7c3aed");
      } else if (type === "water") {
        a = mk("#0891b2", 45); b = mk("#be123c", 46, true);
        utility.waterOut = true; applyUtility();
        floatText("停水！餐廳與廁所受影響", spot.x, spot.z, "#0891b2");
      } else {
        a = mk("#b91c1c", 35); b = mk("#0f766e", 36);
        floatText("客人起衝突！", spot.x, spot.z, "#b91c1c");
      }
      incident = { group, a, b, type, x: spot.x, z: spot.z, t: 0, thiefState };
      beacon.visible = true;
      beacon.position.set(spot.x, 0, spot.z);
      return spot;
    },
    clearIncident() {
      if (incident) { removeAndDispose(incident.group); incident = null; }
      world.position.set(0, 0, 0);
      beacon.visible = false;
    },
    requestPersuasion() {
      // nearest on-duty staff member walks over to gently persuade the guest
      let bestNpc: StaffNpc | null = null;
      let bestD = Infinity;
      for (const npc of staffNpcs) {
        if (npc.mode !== "work") continue;
        const d = Math.hypot(npc.person.group.position.x - playerPos.x, npc.person.group.position.z - playerPos.y);
        if (d < bestD) { bestD = d; bestNpc = npc; }
      }
      if (bestNpc) {
        resetWork(bestNpc);
        bestNpc.steps = [{ act: "talk", seconds: 5, at: { x: playerPos.x + 1.1, z: playerPos.y + 0.6 }, look: { x: playerPos.x, z: playerPos.y } }];
        persuadeTimer = 5;
      }
    },
    teleport(x, z) { playerPos.set(x, z); lookYaw = Math.PI; lookPitch = 0; },
    setCart(active, itemCount) {
      cartActive = active;
      setCartItemsVisual(itemCount);
      playerCart.group.visible = active;
    },
    setPromo(promo) {
      tvPromo.visible = promo.tv;
      internetPromo.visible = promo.internet;
      billboardAd.visible = promo.billboard;
    },
    setCelebrityAd(ad) { applyCelebrityAd(ad); },
    setBranchTheme(theme) {
      currentBranchId = theme.branchId;
      // 餐廳客人換上當地地區外觀（膚色/髮色/穿著）
      {
        const look = regionLook();
        for (const pt of patrons) {
          if (!pt.person.mats) continue;
          pt.person.mats.shirt.color.set(pickFrom(look.shirts));
          pt.person.mats.pants.color.set(pickFrom(look.pants));
          pt.person.mats.skin.color.set(pickFrom(look.skin));
          pt.person.mats.hair.color.set(pickFrom(look.hair));
        }
      }
      themeAccentMat.color.set(theme.accent);
      themeSecondaryMat.color.set(theme.secondary);
      const oldBranchSign = branchSignMat.map;
      branchSignMat.map = textTexture(
        [`${theme.city}店 ${theme.branchId.toUpperCase()}`, `${theme.style}・地標 ${theme.landmark}`],
        theme.accent, "#ffffff", 1400, 380);
      branchSignMat.needsUpdate = true;
      if (oldBranchSign && oldBranchSign !== branchSignMat.map) oldBranchSign.dispose();
      buildLandmark(theme);
      buildInteriorTheme(theme);
      batchThemed();
      // 展示館＋工廠獨立棟只在台北創始店
      const wasTaipeiBranch = isTaipeiBranch;
      isTaipeiBranch = theme.branchId === "taipei";
      if (wasTaipeiBranch !== isTaipeiBranch) {
        showTaipeiLook(); releaseStoreTextures(); startWarmUp();
        loadingCity = theme.city; cb.onBranchLoading?.(theme.city);
      }
      if (annexGroup) annexGroup.visible = isTaipeiBranch;
      if (corridorGroup) corridorGroup.visible = isTaipeiBranch;
      if (eastCorridorGroup) eastCorridorGroup.visible = false;
      if (closureGroup) closureGroup.visible = true;
      if (westClosureGroup) westClosureGroup.visible = !isTaipeiBranch;
      if (westClosureSign) westClosureSign.visible = !isTaipeiBranch;
      if (eastClosureGroup) eastClosureGroup.visible = true;
      if (hqGroup) hqGroup.visible = isTaipeiBranch;
      if (logisticsGroup) logisticsGroup.visible = isTaipeiBranch;
      if (factoryCampusGroup) factoryCampusGroup.visible = isTaipeiBranch;
      for (const c of colliders) {
        if (sealedColliders.has(c)) continue;
        if (c.annex || c.corridor || c.campus) c.off = !isTaipeiBranch;
        if (c.closure) c.off = isTaipeiBranch;
        if (c.lux) c.off = !isTaipeiBranch;
      }
      if (!isTaipeiBranch) {
        for (const cust of customers) {
          if (cust.person.group.position.z < -64) {
            cust.person.group.position.set(-22.5 * MAP_SCALE, 0, 26 * MAP_SCALE);
            cust.state = "leave";
            cust.laneIdx = -1;
            cust.arrived = false;
            cust.path = [new THREE.Vector2(-22.5 * MAP_SCALE, 34 * MAP_SCALE)];
            cust.browsesLeft = 0;
            if (cust.tryId) tryOccupied.delete(cust.tryId);
          }
        }
        if (playerPos.y < -64) playerPos.set(-22.5 * MAP_SCALE, 18 * MAP_SCALE);
      }
      // Only the Taipei annex/HQ/factory collider set changes the nav map;
      // switching between two non-Taipei branches (or re-entering Taipei)
      // keeps the built grid instead of rebuilding it on the next pathfind.
      if (wasTaipeiBranch !== isTaipeiBranch) navBlocked = null;
      gridBuilt = false; // landmark collider may have been added
    },
    setEnvironment(env) {
      if (Math.abs(envState.hour - env.hour) < 0.01 && envState.weather === env.weather) return;
      envState.hour = env.hour;
      envState.weather = env.weather;
      applyEnvironment();
    },
    spawnMysteryCustomer() { spawnCustomer(true); },
    setWorkstationHands(role) {
      handsGroup.visible = Boolean(role);
      if (!role) return;
      const tool = ROLE_TOOL[role] ?? "clipboard";
      for (const [kind, group] of toolGroups) group.visible = kind === tool;
      const sleeve = ROLE_SLEEVE[role] ?? "#17171c";
      // 黑白條紋袖＋職位色條紋（藝術家工作室風，雙手與工具都看得到）
      for (const m of sleeveMats) {
        m.map = makeTexture("stripe", "#ffffff", sleeve);
        m.color.set("#ffffff");
        m.needsUpdate = true;
      }
      handsPulseUntil = performance.now() + 300;
    },
    pulseHands() { handsPulseUntil = performance.now() + 300; },
    teleportFacing(x, z, yaw, pitch = -0.16) {
      playerPos.set(x, z);
      playerAngle = yaw;
      lookYaw = yaw;
      lookPitch = pitch;
    },
    getPerfStats() {
      return {
        fps: Math.round(fpsEma),
        frameMs: Math.round(frameMsEma * 10) / 10,
        people: perfPeople,
        movingPeople: perfMoving,
        stuckRecoveries,
        quality,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      keys.clear();
      activePointers.clear();
      // Scene-owned (non-shared) geometries/materials/textures; global
      // caches are marked shared and survive for a future scene instance.
      disposeObject3D(scene);
      scene.environment = null;
      environmentTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
