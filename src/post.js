import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { BG_LAYER } from './floaters.js';

// Post-procesado propio en vez de EffectComposer: los pases de three (Bokeh, UnrealBloom)
// dejan el alfa en 1 y taparían el fondo de color del hero, que está detrás del canvas.
// 1. Ingredientes del fondo (capa BG_LAYER) a media resolución, desenfocados: profundidad de campo leve.
// 2. Helado + ingredientes del frente nítidos encima.
// 3. Bloom: brillos fuertes desenfocados, sumados con alfa 0 (luz aditiva sobre el fondo CSS).

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

// Gaussiano separable de 9 muestras; trabaja en alfa premultiplicado
const BLUR = `uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;
void main() {
  vec4 s = texture2D(tDiffuse, vUv) * .2270270270;
  s += (texture2D(tDiffuse, vUv + dir * 1.3846153846) + texture2D(tDiffuse, vUv - dir * 1.3846153846)) * .3162162162;
  s += (texture2D(tDiffuse, vUv + dir * 3.2307692308) + texture2D(tDiffuse, vUv - dir * 3.2307692308)) * .0702702703;
  gl_FragColor = s;
}`;

// Del render (lineal, premultiplicado) a pantalla con el mismo tone mapping y espacio de color
const COMPOSITE = `uniform sampler2D tDiffuse; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  gl_FragColor = vec4(c.a > .0001 ? c.rgb / c.a : vec3(0.), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
}`;

const BRIGHT = `uniform sampler2D tDiffuse; uniform float threshold; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  float l = dot(c.rgb, vec3(.2126, .7152, .0722));
  gl_FragColor = vec4(c.rgb * smoothstep(threshold, threshold + .5, l), 1.);
}`;

const GLOW = `uniform sampler2D tDiffuse; uniform float strength; varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb * strength, 1.);
  #include <colorspace_fragment>
  gl_FragColor.a = 0.;
}`;

const BLOOM = { threshold: 0.85, strength: 0.55 };
const DOF_RADIUS = 1.6; // px a media resolución, por pasada (son dos)

const rt = (w, h, opts) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...opts });
const quad = (fragmentShader, uniforms, blend) => new FullScreenQuad(new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, uniforms: { tDiffuse: { value: null }, ...uniforms },
  depthTest: false, depthWrite: false, ...blend,
}));
const PREMULT = { transparent: true, premultipliedAlpha: true };
const ADDITIVE = {
  transparent: true, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
};

export function createPost(renderer, scene, cam) {
  const main = rt(1, 1, { samples: 4 }), bgA = rt(1, 1), bgB = rt(1, 1), blA = rt(1, 1), blB = rt(1, 1);
  const blur = quad(BLUR, { dir: { value: new THREE.Vector2() } });
  const composite = quad(COMPOSITE, {}, PREMULT);
  const bright = quad(BRIGHT, { threshold: { value: BLOOM.threshold } });
  const glow = quad(GLOW, { strength: { value: BLOOM.strength } }, ADDITIVE);

  const pass = (q, input, output) => {
    q.material.uniforms.tDiffuse.value = input.texture;
    renderer.setRenderTarget(output);
    q.render(renderer);
  };
  const blurTwice = (a, b, radius) => {
    for (const r of [radius, radius * 2]) {
      blur.material.uniforms.dir.value.set(r / a.width, 0);
      pass(blur, a, b);
      blur.material.uniforms.dir.value.set(0, r / a.height);
      pass(blur, b, a);
    }
  };
  const draw = (q, input) => {
    q.material.uniforms.tDiffuse.value = input.texture;
    q.render(renderer);
  };

  return {
    setSize(w, h) { // en píxeles del buffer
      main.setSize(w, h);
      bgA.setSize(w >> 1, h >> 1); bgB.setSize(w >> 1, h >> 1);
      blA.setSize(w >> 2, h >> 2); blB.setSize(w >> 2, h >> 2);
    },
    render() {
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      // la sombra se recalcula a lo sumo una vez por cuadro (si scene.js la pidió), en la pasada principal
      const shadow = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;
      renderer.setClearColor(0x000000, 0);

      cam.layers.set(BG_LAYER);
      renderer.setRenderTarget(bgA);
      renderer.clear();
      renderer.render(scene, cam);
      blurTwice(bgA, bgB, DOF_RADIUS);

      cam.layers.set(0);
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.shadowMap.needsUpdate = shadow;
      renderer.render(scene, cam);

      pass(bright, main, blA);
      blurTwice(blA, blB, 1.5);

      renderer.setRenderTarget(null);
      renderer.clear();
      draw(composite, bgA);
      draw(composite, main);
      draw(glow, blA);

      cam.layers.enableAll(); // el render directo (posters) ve todas las capas
      renderer.autoClear = autoClear;
    },
  };
}
