// 遠處客人的輕量顯示：每位客人都是真的在走動、排隊、結帳的個體，
// 只有外觀依距離切換。近處用完整模型，遠處全部合併成十多次繪製，
// 店裡同時 100 人手機也畫得動。
import * as THREE from "three";

export interface CrowdLook {
  shirt: string; pants: string; skin: string; hair: string; longHair: boolean; skirt: boolean;
}
export interface CrowdBody {
  body: THREE.Object3D; legL: THREE.Object3D; legR: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D;
}
type Slot = keyof CrowdBody;

const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));

export class Crowd {
  private readonly parts: { mesh: THREE.InstancedMesh; slots: Slot[]; local: THREE.Matrix4; color: (l: CrowdLook) => string; show?: (l: CrowdLook, bag: boolean) => boolean }[] = [];
  private readonly cart: THREE.InstancedMesh;
  private readonly cartLocal = at(0, 0.62, 0.95);
  private readonly m = new THREE.Matrix4();
  private readonly colors = new Map<string, THREE.Color>();
  private counts: number[] = [];
  private cartCount = 0;

  constructor(scene: THREE.Scene, max: number) {
    const add = (geo: THREE.BufferGeometry, slots: Slot[], local: THREE.Matrix4,
      color: (l: CrowdLook) => string, show?: (l: CrowdLook, bag: boolean) => boolean) => {
      const mesh = this.instanced(geo, max * slots.length);
      scene.add(mesh);
      this.parts.push({ mesh, slots, local, color, show });
      this.counts.push(0);
    };
    add(new THREE.CylinderGeometry(0.088, 0.066, 0.84, 7), ["legL", "legR"], at(0, -0.42, 0), (l) => l.pants);
    add(new THREE.BoxGeometry(0.135, 0.085, 0.31), ["legL", "legR"], at(0, -0.885, 0.05), () => "#2b2f36");
    add(new THREE.CapsuleGeometry(0.27, 0.4, 3, 10), ["body"], at(0, 1.26, 0, 1.12, 1, 0.68), (l) => l.shirt);
    add(new THREE.CylinderGeometry(0.095, 0.08, 0.34, 7), ["armL", "armR"], at(0, -0.15, 0), (l) => l.shirt);
    add(new THREE.CylinderGeometry(0.064, 0.055, 0.44, 7), ["armL", "armR"], at(0, -0.51, 0), (l) => l.skin);
    add(new THREE.SphereGeometry(0.215, 12, 10), ["body"], at(0, 1.81, 0, 0.92, 1.12, 0.96), (l) => l.skin);
    add(new THREE.SphereGeometry(0.232, 12, 8), ["body"], at(0, 1.91, -0.035, 0.98, 0.92, 1), (l) => l.hair);
    add(new THREE.BoxGeometry(0.35, 0.6, 0.13), ["body"], at(0, 1.64, -0.185), (l) => l.hair, (l) => l.longHair);
    add(new THREE.CylinderGeometry(0.24, 0.4, 0.44, 10), ["body"], at(0, 0.84, 0, 1, 1, 0.78), (l) => l.pants, (l) => l.skirt);
    add(new THREE.BoxGeometry(0.44, 0.56, 0.3), ["body"], at(0.5, 0.52, 0.08), () => "#f5c542", (_l, bag) => bag);
    this.cart = this.instanced(new THREE.BoxGeometry(0.72, 0.5, 0.95), max);
    scene.add(this.cart);
  }

  private instanced(geo: THREE.BufferGeometry, count: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color("#ffffff"));
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }
  private color(hex: string): THREE.Color {
    let c = this.colors.get(hex);
    if (!c) { c = new THREE.Color(hex); this.colors.set(hex, c); }
    return c;
  }
  begin(): void { this.counts.fill(0); this.cartCount = 0; }
  /** group 的世界矩陣必須先更新 */
  add(person: CrowdBody, group: THREE.Object3D, look: CrowdLook, bag: boolean, cart: boolean): void {
    this.parts.forEach((p, i) => {
      if (p.show && !p.show(look, bag)) return;
      const color = this.color(p.color(look));
      for (const slot of p.slots) {
        const node = slot === "body" ? person.body : person[slot].parent!;
        const k = this.counts[i]!;
        p.mesh.setMatrixAt(k, this.m.multiplyMatrices(node.matrixWorld, p.local));
        p.mesh.setColorAt(k, color);
        this.counts[i] = k + 1;
      }
    });
    if (cart) {
      this.cart.setMatrixAt(this.cartCount, this.m.multiplyMatrices(group.matrixWorld, this.cartLocal));
      this.cart.setColorAt(this.cartCount, this.color("#b9c0c9"));
      this.cartCount += 1;
    }
  }
  end(): void {
    const flush = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    this.parts.forEach((p, i) => flush(p.mesh, this.counts[i]!));
    flush(this.cart, this.cartCount);
  }
}
