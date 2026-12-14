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

// Brillos a 1/4 de resolución. Con una sola muestra por píxel, un reflejo de 1 px (el baño de chocolate, muy brillante)
// entraba o no según dónde cayera y se veía como un cuadradito titilando. 4 muestras bilineales = el promedio de los
// 4×4 píxeles de abajo; cada una pesa 1/(1+luz) para que un punto muy fuerte no domine, y el resultado tiene techo.
const BRIGHT = `uniform sampler2D tDiffuse; uniform float threshold; uniform vec2 texel; varying vec2 vUv;
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
void main() {
  vec3 sum = vec3(0.); float w = 0.;
  for (int i = 0; i < 4; i++) {
    vec3 c = texture2D(tDiffuse, vUv + vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.) * texel).rgb;
    float k = 1. / (1. + luma(c));
    sum += c * k; w += k;
  }
  vec3 c = sum / w;
  gl_FragColor = vec4(min(c * smoothstep(threshold, threshold + .6, luma(c)), vec3(1.5)), 1.);
}`;

const GLOW = `uniform sampler2D tDiffuse; uniform float strength; varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb * strength, 1.);
  #include <colorspace_fragment>
  gl_FragColor.a = 0.;
}`;

// blur: radio de cada pasada a 1/4 de resolución. Empieza chico y crece: con radio grande de entrada las 9 muestras
// quedan separadas y cada brillo se copia en una grilla de cuadraditos; las pasadas chicas antes lo dejan liso.
const BLOOM = { threshold: 0.95, strength: 0.55, blur: [1, 1.8, 3] };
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
  const bright = quad(BRIGHT, { threshold: { value: BLOOM.threshold }, texel: { value: new THREE.Vector2() } });
  const glow = quad(GLOW, { strength: { value: BLOOM.strength } }, ADDITIVE);

  const pass = (q, input, output) => {
    q.material.uniforms.tDiffuse.value = input.texture;
    renderer.setRenderTarget(output);
    q.render(renderer);
  };
  const blurPasses = (a, b, radii) => {
    for (const r of radii) {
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
      bright.material.uniforms.texel.value.set(1 / w, 1 / h);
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
      blurPasses(bgA, bgB, [DOF_RADIUS, DOF_RADIUS * 2]);

      cam.layers.set(0);
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.shadowMap.needsUpdate = shadow;
      renderer.render(scene, cam);

      pass(bright, main, blA);
      blurPasses(blA, blB, BLOOM.blur);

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
