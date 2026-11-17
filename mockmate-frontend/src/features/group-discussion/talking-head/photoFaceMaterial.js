import * as THREE from 'three';

/**
 * Photo talking-head material (WebGL).
 *
 * Animates the original photograph of a participant by re-mapping its
 * pixels — the photo itself is never replaced by a drawn face:
 *
 *   • jaw / lips  the lower lip, chin and jaw move down and the upper lip
 *                 up, following the lip outline measured on each photo
 *                 (68-point facial landmarks). The mouth opening between
 *                 the lips shows the photo's own teeth where the photo has
 *                 them, and a shaded mouth cavity (with upper teeth where
 *                 the photo has none) where it does not.
 *   • lip shape   corners narrow for O / U / W and widen for E / I / S.
 *   • blinking    the upper eyelid is drawn down from the skin just above it.
 *   • brows       raised slightly on emphasis.
 *   • head        small tilts, nods and turns around the neck, with the
 *                 movement fading out across the neck and shoulders.
 *   • breathing   a very small rise of the torso.
 *
 * All rig values are in pixels of the source image (x right, y down).
 */

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uMap;
  uniform vec2 uSize;
  uniform vec4 uMouth;      // x, cornerY (corner line), halfWidth, jawHalfWidth
  uniform vec4 uLips;       // upperOuter, upperInner, lowerInner, lowerOuter
  uniform vec4 uFace;       // noseY, chinY, faceX, faceHalfWidth
  uniform vec4 uMouthPose;  // up (px), down (px), wide (-1..1), round (0..1)
  uniform vec4 uEyeL;       // x, y, rx, ry
  uniform vec4 uEyeR;
  uniform vec2 uBlink;      // left, right 0..1
  uniform vec4 uBrow;       // x, y, halfWidth, raise (px)
  uniform vec4 uHeadRegion; // cx, cy, rx, ry
  uniform vec4 uHead;       // pivotX, pivotY, angle (rad), unused
  uniform vec2 uHeadOffset; // px
  uniform float uBreath;
  uniform float uOpacity;
  uniform vec3 uCavity;
  uniform float uDrawTeeth;
  uniform float uExposure;

  vec2 rotateAround(vec2 p, vec2 c, float a) {
    float s = sin(a), co = cos(a);
    vec2 d = p - c;
    return c + vec2(d.x * co - d.y * s, d.x * s + d.y * co);
  }

  vec4 sampleImage(vec2 p) {
    vec2 uv = vec2(p.x / uSize.x, 1.0 - p.y / uSize.y);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
    return texture2D(uMap, uv);
  }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;

    // ---- breathing: the torso rises a little, anchored at the table line
    float torso = smoothstep(uSize.y * 0.25, uSize.y * 0.55, p.y);
    p.y = uSize.y - (uSize.y - p.y) / (1.0 + uBreath * torso);

    // ---- head movement (undo head transform; weight fades across the neck)
    vec2 hd = (p - uHeadRegion.xy) / uHeadRegion.zw;
    float headW = 1.0 - smoothstep(0.85, 1.35, length(hd));
    float neckX = 1.0 - smoothstep(uHeadRegion.z * 0.3, uHeadRegion.z * 0.6, abs(p.x - uHead.x));
    float neckY = (1.0 - smoothstep(0.0, uHeadRegion.w * 0.5, p.y - uHead.y)) * step(uHeadRegion.y, p.y);
    headW = max(headW, neckX * neckY);
    p -= uHeadOffset * headW;
    p = rotateAround(p, uHead.xy, -uHead.z * headW);

    // ---- brows
    float browG = exp(-pow((p.x - uBrow.x) / (uBrow.z * 0.9), 2.0) - pow((p.y - uBrow.y) / 14.0, 2.0));
    p.y += uBrow.w * browG;

    // ---- lip corners: narrow (round) or widen
    float mouthCy = (uLips.y + uLips.z) * 0.5;
    float faceSpan = uFace.y - uFace.x;
    float dxm = p.x - uMouth.x;
    float dym = p.y - mouthCy;
    float widthG = exp(-pow(dxm / (uMouth.z * 1.45), 2.0) - pow(dym / (max(faceSpan, 20.0) * 0.55), 2.0));
    float scaleX = 1.0 + uMouthPose.z * 0.10 - uMouthPose.w * 0.16;
    p.x = uMouth.x + dxm / mix(1.0, scaleX, widthG);
    dxm = p.x - uMouth.x;

    // ---- jaw and lips (vertical). The inner lip lines curve from the
    // mouth corners to the centre, so the opening is lens-shaped.
    float t = clamp(abs(dxm) / (uMouth.z * 1.04), 0.0, 1.0);
    float prof = 1.0 - t * t;
    float lipProfile = pow(prof, 0.65);
    float jawProfile = exp(-pow(dxm / (uMouth.w * 0.8), 2.0));
    float up = uMouthPose.x * lipProfile;
    float downLip = uMouthPose.y * lipProfile;
    float yu = uMouth.y + (uLips.y - uMouth.y) * prof;          // upper inner lip at this column
    float yl = uMouth.y + (uLips.z - uMouth.y) * pow(prof, 0.8); // lower inner lip at this column
    float G = max(yl - yu, 0.0);
    float yuD = yu - up;      // displayed upper inner lip edge
    float ylD = yl + downLip; // displayed lower inner lip edge
    float gap = max(ylD - yuD, 0.0);
    bool cavity = false;
    float cavityK = 0.0;
    float yIn = p.y;

    if (p.y < yuD) {
      // upper lip and the skin up to the nose move up (or down when closing)
      float k = smoothstep(uFace.x - 4.0, yuD, p.y);
      p.y += up * k;
    } else if (p.y > ylD) {
      // lower lip → chin → jaw; fades out below the chin into the neck
      float lipBand = max(uLips.w - uLips.z, 4.0) * 2.4;
      float d = mix(downLip, uMouthPose.y * jawProfile, smoothstep(ylD, ylD + lipBand, p.y));
      float neck = 1.0 - smoothstep(uFace.y + uMouthPose.y, uFace.y + uMouthPose.y + faceSpan * 0.55, p.y);
      p.y -= d * neck;
    } else {
      // between the lips: the photo's own mouth interior where it has one
      if (G <= 0.5 && gap < 0.9) {
        p.y = yu; // closed: just the lip line
      } else if (gap <= G && G > 0.5) {
        p.y = yu + (p.y - yuD) / max(gap, 0.001) * G;
      } else {
        float half_ = G * 0.5;
        if (G > 0.5 && p.y - yuD < half_) {
          p.y = yu + (p.y - yuD);
        } else if (G > 0.5 && ylD - p.y < half_) {
          p.y = yl - (ylD - p.y);
        } else {
          cavity = true;
          cavityK = (p.y - yuD) / max(gap, 0.001);
        }
      }
    }

    vec4 col;
    if (cavity) {
      // a soft, dark mouth interior: darkest in the middle, warmer at the edges
      float depth = sin(clamp(cavityK, 0.0, 1.0) * 3.14159);
      vec3 c = uCavity * mix(1.6, 0.55, depth) * (0.75 + 0.25 * prof);
      float teethH = min(gap * 0.28, uMouth.z * 0.12);
      float py = cavityK * gap;
      if (uDrawTeeth > 0.5 && G <= 0.5 && gap > 3.0 && py < teethH) {
        float ty = py / max(teethH, 0.001);
        vec3 teeth = mix(vec3(0.36, 0.33, 0.3), vec3(0.12, 0.1, 0.09), smoothstep(0.4, 1.0, ty)) * mix(0.55, 1.0, smoothstep(0.0, 0.3, ty));
        c = mix(c, teeth * (0.55 + 0.45 * pow(prof, 0.6)), smoothstep(3.0, 7.0, gap));
      }
      if (cavityK > 0.7) c = mix(c, vec3(0.16, 0.035, 0.04), smoothstep(0.7, 1.0, cavityK) * smoothstep(8.0, 20.0, gap) * 0.7);
      col = vec4(c, 1.0);
    } else {
      col = sampleImage(p);
      // soft shadow along the inner edge of the lips when the mouth is open
      float edge = min(abs(yIn - yuD), abs(yIn - ylD));
      if (gap > 1.0 && abs(dxm) < uMouth.z) col.rgb *= mix(0.78, 1.0, smoothstep(0.0, 2.2, edge));
    }

    // ---- blinking: draw the upper eyelid down from the skin above the eye
    for (int i = 0; i < 2; i++) {
      vec4 e = i == 0 ? uEyeL : uEyeR;
      float b = i == 0 ? uBlink.x : uBlink.y;
      if (b > 0.01) {
        vec2 q = (p - e.xy) / vec2(e.z * 1.25, e.w * 2.4);
        float inside = 1.0 - smoothstep(0.75, 1.0, length(q));
        float top = e.y - e.w * 1.5;
        float lid = top + b * e.w * 3.0;
        if (inside > 0.0 && p.y < lid) {
          vec4 skin = sampleImage(vec2(p.x, top - 1.5 - (lid - p.y) * 0.3));
          float lash = 1.0 - 0.38 * (1.0 - smoothstep(0.0, 1.6, lid - p.y)) * b;
          col.rgb = mix(col.rgb, skin.rgb * lash, inside * smoothstep(0.0, 0.25, b));
        }
      }
    }

    col.rgb *= uExposure;
    col.a *= uOpacity;
    if (col.a < 0.01) discard;
    gl_FragColor = col;
    #include <colorspace_fragment>
  }
`;

/** Turns an agentProfiles rig into shader uniforms. */
export function createPhotoFaceMaterial(texture, rig) {
  const { size, mouth, face, eyes, brows } = rig;
  const faceSpan = face.bottom - face.top;
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: texture },
      uSize: { value: new THREE.Vector2(size[0], size[1]) },
      uMouth: { value: new THREE.Vector4(mouth.x, mouth.cornerY, mouth.halfWidth, rig.jawHalfWidth) }, // y = corner line
      uLips: { value: new THREE.Vector4(mouth.upperOuter, mouth.upperInner, mouth.lowerInner, mouth.lowerOuter) },
      uFace: { value: new THREE.Vector4(rig.nose.y, rig.chin.y, face.x, face.halfWidth) },
      uMouthPose: { value: new THREE.Vector4(0, 0, 0, 0) },
      uEyeL: { value: new THREE.Vector4(eyes[0].x, eyes[0].y, eyes[0].rx, eyes[0].ry) },
      uEyeR: { value: new THREE.Vector4(eyes[1].x, eyes[1].y, eyes[1].rx, eyes[1].ry) },
      uBlink: { value: new THREE.Vector2(0, 0) },
      uBrow: { value: new THREE.Vector4(brows.x, brows.y, brows.halfWidth, 0) },
      uHeadRegion: {
        value: new THREE.Vector4(face.x, face.top + faceSpan * 0.5, face.halfWidth * 1.5, faceSpan * 0.62),
      },
      uHead: { value: new THREE.Vector4(face.x, rig.chin.y + faceSpan * 0.22, 0, 0) },
      uHeadOffset: { value: new THREE.Vector2(0, 0) },
      uBreath: { value: 0 },
      uOpacity: { value: 0 },
      uCavity: { value: new THREE.Color(...(rig.cavityColor ?? [0.045, 0.011, 0.012])) }, // linear colour
      uDrawTeeth: { value: rig.drawTeeth ? 1 : 0 },
      uExposure: { value: rig.exposure ?? 1 },
    },
  });
}
