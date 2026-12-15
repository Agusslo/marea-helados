import * as THREE from 'three';

// Material del helado escaneado: proyecta tex.webp de frente, tiñe la parte de arriba del sabor
// y suma dos capas que se vuelcan desde la punta: baño de chocolate y salsa de dulce de leche.

const UV = [0.123, 0.869, 0.033, 0.964]; // caja del helado dentro de tex.webp (u0,u1,v0,v1)
const CUT = 0.52; // altura (0-1) donde termina el barquillo en el escaneo

/** Proyecta la textura de frente sobre todo el escaneo (antes de cortarlo: las piezas comparten atributos). */
export function projectUV(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = UV[0] + (p.getX(i) - b.min.x) / w * (UV[1] - UV[0]);
    uv[i * 2 + 1] = UV[2] + (p.getY(i) - b.min.y) / h * (UV[3] - UV[2]);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (!geo.attributes.normal) geo.computeVertexNormals();
}

/**
 * Cantidades compartidas por todos los materiales: un solo tween vuelca el baño en todos los formatos.
 * coat y sauce van de 0 (sin capa) a 1 (capa completa).
 */
export const createLayerState = () => ({
  uCoat: { value: 0 },
  uSauce: { value: 0 },
  uChoco: { value: new THREE.Color('#2b140b') },
  uDulce: { value: new THREE.Color('#b8692a') },
});

// Máscaras de las capas, iguales en vértice y fragmento: h es 0 en la punta y 1 al pie de la bocha
const MASKS = `
uniform float uCoat, uSauce, uY0, uY1, uCoatD, uSauceD;
float lHash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
// Chorreaduras: el contorno se divide en n franjas; cada una baja un largo distinto y termina en punta
float lDrip(vec2 xz, float n, float seed, float width) {
  float k = (atan(xz.y, xz.x) / 6.2831853 + 0.5) * n;
  float i = floor(k), f = abs(fract(k) - 0.5);
  float shape = smoothstep(width, 0.0, f);
  return mix(0.25, 1.0, lHash(i + seed)) * sqrt(shape);
}
float lH(float y) { return (uY1 - y) / (uY1 - uY0); }
float coatMask(float y, vec2 xz) {
  float d = uCoat * (uCoatD + 0.1 * lDrip(xz, 11.0, 3.0, 0.5));
  return smoothstep(d, d - 0.02, lH(y)) * step(0.001, uCoat);
}
float sauceMask(float y, vec2 xz) {
  float pool = 0.18 + 0.05 * sin(atan(xz.y, xz.x) * 5.0);
  float d = uSauce * max(pool, uSauceD * lDrip(xz, 7.0, 11.0, 0.26));
  return smoothstep(d, d - 0.015, lH(y)) * step(0.001, uSauce);
}
`;

/**
 * @param {THREE.Texture} tex
 * @param {{value: THREE.Color}} tint color del sabor (compartido)
 * @param {ReturnType<typeof createLayerState>} layers
 * @param {{y0: number, y1: number, cut: number, coatDepth: number, sauceDepth: number}} zone alturas en coordenadas del escaneo
 */
export function iceCreamMaterial(tex, tint, layers, zone) {
  const mat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.7, sheenRoughness: 0.5, sheenColor: 0xffffff });
  const uniforms = {
    ...layers, uTint: tint,
    uCut: { value: zone.cut }, uBand: { value: zone.band },
    uY0: { value: zone.y0 }, uY1: { value: zone.y1 }, uCoatD: { value: zone.coatDepth }, uSauceD: { value: zone.sauceDepth },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'varying vec3 vObj;\n' + MASKS + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vObj = position;
      // el baño y la salsa tienen espesor: inflan un poco la superficie
      transformed += normalize(objectNormal) * (coatMask(position.y, position.xz) * 0.006 + sauceMask(position.y, position.xz) * 0.008);`);
    sh.fragmentShader = 'uniform vec3 uTint, uChoco, uDulce;\nuniform float uCut, uBand;\nvarying vec3 vObj;\n' + MASKS + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float wTop = smoothstep(uCut - uBand, uCut + uBand, vObj.y);
        float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.95, .72, .45), uTint * clamp(lum * 1.25, 0., 1.1), wTop); // barquillo más tostado
        float mCoat = coatMask(vObj.y, vObj.xz) * wTop, mSauce = sauceMask(vObj.y, vObj.xz) * wTop;
        diffuseColor.rgb = mix(diffuseColor.rgb, uChoco * (0.85 + 0.3 * lum), mCoat);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDulce * (0.8 + 0.35 * lum), mSauce);
        float mLayer = max(mCoat, mSauce);`)
      // barquillo mate; helado cremoso; baño y salsa brillantes
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.82, roughnessFactor, wTop), mix(.2, .12, mCoat), mLayer);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat = mix(material.clearcoat * wTop, 1., mLayer);
          material.clearcoatRoughness = mix(material.clearcoatRoughness, .06, mLayer);
        #endif
        #ifdef USE_SHEEN
          material.sheenColor *= wTop * (1. - mLayer);
        #endif`);
  };
  return mat;
}

export const SCAN_CUT = CUT;
