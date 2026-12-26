import {
  BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, ShaderMaterial,
} from 'three';

/**
 * Himmel vor den Fenstern und sein Glanz, für Musterzimmer und eigenes Zimmer.
 * @typedef {ReturnType<typeof import('../core/daylight.js').resolveLight>} ResolvedLight
 * @typedef {import('three').WebGLRenderer} WebGLRenderer
 */

/** Neutrale Umgebung für Glanz: dunkler Raum mit hellem Fenster. @param {WebGLRenderer} renderer */
export function windowEnvironment(renderer) {
  const scene = new Scene();
  const room = new Mesh(new BoxGeometry(4, 2.5, 3.5), new MeshBasicMaterial({ color: new Color(0.16, 0.15, 0.14), side: BackSide }));
  const pane = new Mesh(new PlaneGeometry(1.7, 1.4), new MeshBasicMaterial({ color: new Color(1, 1, 1) }));
  pane.position.set(0, 0.3, -1.74);
  scene.add(room, pane);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  for (const mesh of [room, pane]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return target;
}

/** Himmel und Horizont, nur durch ein Fenster zu sehen. */
export function outsideMaterial() {
  return new ShaderMaterial({
    uniforms: { sky: { value: new Color() }, low: { value: new Color() }, dimming: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sky;
      uniform vec3 low;
      uniform float dimming;
      varying vec3 vWorld;
      void main() {
        vec3 ray = normalize(vWorld - cameraPosition);
        float along = atan(ray.x, -ray.z);
        float hills = 0.03 + 0.012 * sin(along * 5.0 + 1.0) + 0.007 * sin(along * 13.0) + 0.003 * sin(along * 61.0);
        float trees = -0.03 + 0.018 * sin(along * 9.0 + 2.0) + 0.012 * abs(sin(along * 37.0)) + 0.006 * abs(sin(along * 83.0));
        vec3 color = mix(low, sky, smoothstep(0.0, 0.55, ray.y));
        float edge = fwidth(ray.y) + 0.0015;
        vec3 light = mix(vec3(dot(sky, vec3(0.3, 0.5, 0.2))), sky, 0.4);
        color = mix(light * vec3(0.3, 0.34, 0.36), color, smoothstep(hills - edge, hills + edge, ray.y));
        vec3 meadow = light * mix(vec3(0.34, 0.36, 0.3), vec3(0.25, 0.27, 0.21), smoothstep(-0.05, -0.7, ray.y));
        vec3 ground = mix(meadow, light * vec3(0.12, 0.15, 0.11), smoothstep(-0.06, -0.045, ray.y));
        color = mix(ground, color, smoothstep(trees - edge, trees + edge, ray.y));
        gl_FragColor = vec4(color * 0.6 * dimming, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Färbt alles, was nicht in der Lichtrechnung steckt: Himmel, Hintergrund und Schnittkanten.
 * @param {ResolvedLight} light
 * @param {{ outside: ShaderMaterial, background: Color, cut: MeshBasicMaterial }} target
 */
export function tintSurroundings({ view, sky, sun }, { outside, background, cut }) {
  outside.uniforms.sky.value.setRGB(view[0] * 0.75, view[1] * 0.92, view[2] * 1.15);
  outside.uniforms.low.value.setRGB(view[0] + sun[0] * 0.05, view[1] + sun[1] * 0.05, view[2] + sun[2] * 0.05);
  const day = Math.min(1, sky[1]);
  background.setRGB(0.012 + 0.5 * day, 0.014 + 0.47 * day, 0.019 + 0.43 * day);
  cut.color.setRGB(0.05 + 0.8 * day, 0.05 + 0.78 * day, 0.055 + 0.74 * day);
}
