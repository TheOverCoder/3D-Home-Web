import { AdditiveBlending, Color, DoubleSide, ShaderMaterial } from 'three'
import type { WorldId } from './worlds'

// The light in an old gate's opening: a slow shimmer in the colour of what lies behind it, brighter at its edges, added
// to what is behind (it lights nothing). One small unlit program, the same for every gate.

const LIGHT: Record<WorldId, [string, string]> = { desert: ['#ffb04a', '#ffe3a0'], nature: ['#4fd08a', '#d6ffd0'], village: ['#ff8a6a', '#ffe0c8'] }

export function veilMaterial(world: WorldId) {
  const [deep, pale] = LIGHT[world].map((c) => new Color(c))
  const uniforms = { veilTime: { value: 0 }, deep: { value: deep }, pale: { value: pale } }
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `varying vec2 at;
void main() {
	vec4 p = vec4( position, 1.0 );
	#ifdef USE_INSTANCING
	p = instanceMatrix * p;
	#endif
	at = position.xy;
	gl_Position = projectionMatrix * modelViewMatrix * p;
}`,
    fragmentShader: `varying vec2 at;
uniform float veilTime;
uniform vec3 deep;
uniform vec3 pale;
void main() {
	float t = veilTime;
	float w = sin( at.x * 3.1 + sin( at.y * 2.3 + t * 0.7 ) * 1.4 + t * 0.5 ) * sin( at.y * 2.7 - t * 0.6 + sin( at.x * 4.0 - t * 0.4 ) );
	float edge = smoothstep( 0.55, 1.0, max( abs( at.x ) / 0.95, at.y / 2.7 ) );
	float k = 0.24 + 0.16 * w + 0.4 * edge;
	gl_FragColor = vec4( mix( deep, pale, 0.5 + 0.5 * w ) * k, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
  })
  return { material, uniforms }
}
