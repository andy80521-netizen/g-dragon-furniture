// 固定不動的賣場零件合併：外觀不變，只減少每格要畫的次數（手機流暢度的主要瓶頸）。
// 同一區塊、同一個開關群組裡，材質相同的零件合成一個；純色零件再把顏色與粗糙度寫進頂點，共用同一個材質。
import * as THREE from "three";

const CELL = 30, TEXTURED_CELL = 100; // 一塊的邊長（公尺），看不到的區塊整塊不畫；有花紋的零件少，用大塊才合得起來
interface Bucket { parent: THREE.Object3D; inverse: THREE.Matrix4; material: THREE.Material; solid: boolean; cast: boolean; receive: boolean; order: number; meshes: THREE.Mesh[]; vertices: number; indices: number }

let solidMaterial: THREE.MeshStandardMaterial | null = null;
/** 純色零件共用的材質；呼叫端要標成共用，換分店時才不會被一起清掉 */
export function staticSolidMaterial(): THREE.MeshStandardMaterial {
  if (solidMaterial) return solidMaterial;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 surface;\nattribute vec3 glow;\nvarying vec2 vSurface;\nvarying vec3 vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurface = surface;\nvGlow = glow;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vSurface;\nvarying vec3 vGlow;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurface.x;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vGlow;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurface.y;");
  };
  m.customProgramCacheKey = () => "static-solid";
  return (solidMaterial = m);
}
const isSolid = (m: THREE.Material, changing: Set<THREE.Material>): m is THREE.MeshStandardMaterial =>
  m instanceof THREE.MeshStandardMaterial && m.constructor === THREE.MeshStandardMaterial && !changing.has(m) && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.alphaMap && !m.emissiveMap
  && !m.vertexColors && !m.flatShading && m.side === THREE.FrontSide && m.envMapIntensity === 1 && m.emissiveIntensity <= 1 && m.opacity === 1 && m.alphaTest === 0;

/** 第二套外觀（台北黑金）：零件事先記在 userData.lux，合併時把兩套顏色都存好，切換時不必重蓋 */
const luxOf = (mesh: THREE.Mesh) => mesh.userData.lux as THREE.MeshStandardMaterial | undefined;
export function applyLook(root: THREE.Object3D, lux: boolean) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh, look = mesh.userData.look as Record<"base" | "lux", Record<string, THREE.InterleavedBufferAttribute>> | undefined;
    if (look) { for (const [name, attribute] of Object.entries(look[lux ? "lux" : "base"])) mesh.geometry.setAttribute(name, attribute); return; }
    const material = luxOf(mesh);
    if (material) { mesh.userData.base ??= mesh.material; mesh.material = lux ? material : mesh.userData.base; }
  });
}

/**
 * 合併 root 底下固定的零件。
 * toggles：會整組顯示或隱藏的群組，各自合併，不會混在一起；moving：會動或會換圖的物件，保持原樣。
 * changing：之後會換顏色或亮度的材質，不寫死進頂點。
 * 一開始就隱藏、又不在 toggles 裡的，一律當成會變動，不合併。
 */
export function batchStatic(root: THREE.Object3D, toggles: Set<THREE.Object3D>, moving: Set<THREE.Object3D>, changing: Set<THREE.Material>): { before: number; after: number } {
  root.updateWorldMatrix(true, true);
  const buckets = new Map<string, Bucket>(), at = new THREE.Vector3();
  let before = 0;
  const visit = (o: THREE.Object3D, parent: THREE.Object3D) => {
    if (moving.has(o)) return;
    if (o !== root && toggles.has(o)) parent = o;
    else if (o !== root && !o.visible) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !(o as THREE.InstancedMesh).isInstancedMesh && !mesh.children.length && o !== parent) {
      const m = mesh.material, g = mesh.geometry;
      if (!Array.isArray(m) && !m.transparent && !(m as THREE.MeshStandardMaterial).vertexColors && g.attributes.position && g.attributes.normal && !g.morphAttributes.position) {
        const solid = isSolid(m, changing), box = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!);
        box.getCenter(at).applyMatrix4(mesh.matrixWorld);
        const cell = solid ? CELL : TEXTURED_CELL;
        const lux = luxOf(mesh);
        const key = [parent.id, solid ? "solid" : m.uuid, solid ? !!lux : lux?.uuid, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, Math.floor(at.x / cell), Math.floor(at.z / cell)].join("|");
        let b = buckets.get(key);
        if (!b) buckets.set(key, b = { parent, inverse: parent.matrixWorld.clone().invert(), material: m, solid, cast: mesh.castShadow, receive: mesh.receiveShadow, order: mesh.renderOrder, meshes: [], vertices: 0, indices: 0 });
        b.meshes.push(mesh); b.vertices += g.attributes.position.count; b.indices += g.index ? g.index.count : g.attributes.position.count;
      }
    }
    for (const c of o.children) visit(c, parent);
  };
  visit(root, root);
  let after = 0;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), local = new THREE.Matrix4(), normal = new THREE.Matrix3();
  for (const b of buckets.values()) {
    if (b.meshes.length < 2 && !b.solid) continue;
    before += b.meshes.length; after += 1;
    const pos = new Float32Array(b.vertices * 3), nor = new Int8Array(b.vertices * 4), index = b.vertices > 65535 ? new Uint32Array(b.indices) : new Uint16Array(b.indices);
    const uv = b.solid ? null : new Float32Array(b.vertices * 2), color = b.solid ? new Uint16Array(b.vertices * 4) : null, surface = b.solid ? new Uint8Array(b.vertices * 4) : null, glow = b.solid ? new Uint16Array(b.vertices * 4) : null;
    const hasLux = b.solid && !!luxOf(b.meshes[0]!), color2 = hasLux ? new Uint16Array(b.vertices * 4) : null, surface2 = hasLux ? new Uint8Array(b.vertices * 4) : null;
    let v = 0, k = 0;
    for (const mesh of b.meshes) {
      const g = mesh.geometry, gp = g.attributes.position!, gn = g.attributes.normal!, gu = g.attributes.uv;
      local.multiplyMatrices(b.inverse, mesh.matrixWorld); normal.getNormalMatrix(local);
      const flip = local.determinant() < 0, m = mesh.material as THREE.MeshStandardMaterial, start = v;
      for (let i = 0; i < gp.count; i += 1, v += 1) {
        p.fromBufferAttribute(gp, i).applyMatrix4(local); pos[v * 3] = p.x; pos[v * 3 + 1] = p.y; pos[v * 3 + 2] = p.z;
        n.fromBufferAttribute(gn, i).applyMatrix3(normal).normalize(); nor[v * 4] = n.x * 127; nor[v * 4 + 1] = n.y * 127; nor[v * 4 + 2] = n.z * 127;
        if (uv && gu) { uv[v * 2] = gu.getX(i); uv[v * 2 + 1] = gu.getY(i); }
        if (color && surface && glow) {
          color[v * 4] = m.color.r * 65535; color[v * 4 + 1] = m.color.g * 65535; color[v * 4 + 2] = m.color.b * 65535;
          surface[v * 4] = m.roughness * 255 + 0.5; surface[v * 4 + 1] = m.metalness * 255 + 0.5;
          if (color2 && surface2) {
            const l = luxOf(mesh) ?? m;
            color2[v * 4] = l.color.r * 65535; color2[v * 4 + 1] = l.color.g * 65535; color2[v * 4 + 2] = l.color.b * 65535;
            surface2[v * 4] = l.roughness * 255 + 0.5; surface2[v * 4 + 1] = l.metalness * 255 + 0.5;
          }
          const e = Math.min(1, m.emissiveIntensity) * 65535;
          glow[v * 4] = m.emissive.r * e; glow[v * 4 + 1] = m.emissive.g * e; glow[v * 4 + 2] = m.emissive.b * e;
        }
      }
      const count = g.index ? g.index.count : gp.count, read = (i: number) => start + (g.index ? g.index.getX(i) : i);
      for (let i = 0; i < count; i += 3, k += 3) { index[k] = read(i); index[k + 1] = read(flip ? i + 2 : i + 1); index[k + 2] = read(flip ? i + 1 : i + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
    if (uv) geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (color && surface && glow) {
      geo.setAttribute("color", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(color, 4), 3, 0, true));
      geo.setAttribute("glow", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(glow, 4), 3, 0, true));
      geo.setAttribute("surface", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(surface, 4), 2, 0, true));
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    const out = new THREE.Mesh(geo, b.solid ? staticSolidMaterial() : b.material);
    if (color2 && surface2) out.userData.look = {
      base: { color: geo.getAttribute("color"), surface: geo.getAttribute("surface") },
      lux: { color: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(color2, 4), 3, 0, true), surface: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(surface2, 4), 2, 0, true) },
    };
    else if (!b.solid && luxOf(b.meshes[0]!)) out.userData.lux = luxOf(b.meshes[0]!);
    out.castShadow = b.cast; out.receiveShadow = b.receive; out.renderOrder = b.order; out.matrixAutoUpdate = false; out.name = "static-batch";
    for (const mesh of b.meshes) mesh.removeFromParent();
    b.parent.add(out);
  }
  // 合併後剩下的空群組拿掉，每格少走訪幾千個節點
  const prune = (o: THREE.Object3D) => {
    if (moving.has(o)) return;
    for (const c of [...o.children]) prune(c);
    if (o !== root && !toggles.has(o) && o.type === "Group" && !o.children.length) o.removeFromParent();
  };
  prune(root);
  return { before, after };
}
