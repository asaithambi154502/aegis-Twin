/**
 * Custom Three.js Holographic Blue Fresnel Shader
 *
 * Smooth biomedical blue rim-glow (#1d4ed8 base -> #38bdf8 rim) with configurable
 * opacity and depthWrite for Normal (solid-translucent) vs Semi-Transparent X-Ray modes.
 */

import * as THREE from "three";

const FRESNEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDirection;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDirection = normalize(cameraPosition - worldPosition.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRESNEL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uRimColor;
  uniform float uOpacity;
  uniform float uFresnelPower;

  varying vec3 vNormalWorld;
  varying vec3 vViewDirection;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalWorld), normalize(vViewDirection)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, uFresnelPower);
    vec3 color = mix(uBaseColor, uRimColor, fresnel * 0.85);
    float alpha = clamp(uOpacity * (0.35 + 0.65 * fresnel), 0.04, 0.96);
    gl_FragColor = vec4(color, alpha);
  }
`;

export function createFresnelSkinMaterial(options?: {
  baseColor?: string;
  rimColor?: string;
  opacity?: number;
  fresnelPower?: number;
  depthWrite?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(options?.baseColor ?? "#1d4ed8") },
      uRimColor: { value: new THREE.Color(options?.rimColor ?? "#38bdf8") },
      uOpacity: { value: options?.opacity ?? 0.32 },
      uFresnelPower: { value: options?.fresnelPower ?? 2.4 },
    },
    vertexShader: FRESNEL_VERTEX_SHADER,
    fragmentShader: FRESNEL_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: options?.depthWrite ?? false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
  });
}
