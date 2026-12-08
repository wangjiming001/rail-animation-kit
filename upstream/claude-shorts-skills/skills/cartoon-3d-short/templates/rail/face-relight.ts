import * as THREE from 'three';

/** Rail's packed actor card: face anchor in 600×1000 design units, plus the
 * painted head's radii. Used only by opt-in full face lighting. */
export type FaceAnchor = readonly [cx: number, cy: number, rx: number, ry: number];

export const faceRelightUniforms = (enabled: boolean) => ({
  uFaceRelight: {value: enabled ? 1 : 0},
  uFaceAnchor: {value: new THREE.Vector4(0, 0, 0, 0)},
});

// Transfer the reference kit's sphere-normal / soft-rim / chin response to Rail's existing colour,
// shadow and grade chain. With a packed card we cannot replace its entire material.
// The local position derivatives keep the light correct for mirrored and rolled cards.
export const FACE_RAIL_DECL = 'uniform float uFaceRelight; uniform vec4 uFaceAnchor; varying vec3 vRailCardPoint;';
export const FACE_RAIL_SHADER = /* glsl */`
#ifdef USE_MAP
vec3 px = dFdx(vRailCardPoint), py = dFdy(vRailCardPoint);
vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
if (uFaceRelight > 0.0 && uFaceAnchor.z > 0.0) {
  vec2 q = (vMapUv - uFaceAnchor.xy) / uFaceAnchor.zw;
  float r2 = dot(q, q);
  // Rail draws outfit and facial ink in the same texture. Guard dark/saturated paint.
  float faceInkMask = smoothstep(0.54, 0.72, min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b));
  if (faceInkMask > 0.0 && r2 < 1.24) {
    float uvDet = ux.x * uy.y - ux.y * uy.x;
    float flipUv = sign(uvDet);
    vec3 tx = normalize((px * uy.y - py * ux.y) * flipUv);
    vec3 ty = normalize((py * ux.x - px * uy.x) * flipUv);
    vec3 viewFront = normalize(cross(px, py));
    if (viewFront.z < 0.0) viewFront *= -1.0;
    vec3 l = normalize(vec3(dot(sunV, tx), dot(sunV, ty), max(dot(sunV, viewFront), 0.50)));
    vec3 n = normalize(vec3(q, sqrt(max(0.0, 1.0-r2))));
    float direction = 1.0 - 0.75 * (1.0 - smoothstep(-0.70, 0.50, dot(n, l)));
    float form = 1.0 - 0.70 * smoothstep(0.10, 0.90, length(q - l.xy * 0.22 - vec2(0.0, 0.12)));
    float chin = 1.0 - 0.75 * (1.0 - smoothstep(-1.0, -0.05, n.y));
    float lit = min(max(min(direction, form), 0.35), chin);
    // Only the face's light response changes. Preserve the scene's original incident-shadow value.
    vec3 localTone = mix(vec3(0.72, 0.68, 0.67), vec3(1.07, 1.06, 1.03), lit);
    vec3 relit = diffuseColor.rgb * tintK * mix(uCharShade, 1.0, sunVis) * localTone * uGain;
    outgoingLight = mix(outgoingLight, relit, faceInkMask * (1.0 - smoothstep(1.02, 1.24, r2)));
  }
}
#endif
`;
