// 貼圖的畫布等到真的要上傳顯示卡時才畫，上傳完立刻釋放。
// 沒看到的招牌與花紋不佔記憶體；顯示卡重置或貼圖被釋放後，下次用到會自動重畫。
import * as THREE from "three";

export function lazyCanvasTexture(paint: () => HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(null as unknown as HTMLCanvasElement);
  let canvas: HTMLCanvasElement | null = null;
  Object.defineProperty(texture.source, "data", { configurable: true, get() {
    if (!canvas) {
      canvas = paint();
      // 同一次上傳會讀好幾次，等這輪程式跑完再清空（iPhone 要把尺寸歸零才會馬上還記憶體）
      queueMicrotask(() => { if (canvas) canvas.width = canvas.height = 0; canvas = null; });
    }
    return canvas;
  } });
  return texture;
}
