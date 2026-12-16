import * as THREE from 'three';

export interface CastlingArcVisualsHandle {
  group: THREE.Group;
  update: (u: number, kU: number, rU: number, dt: number) => void;
  dispose: () => void;
}

function createSoftGlowMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(255, 240, 195, 0.92)');
  grad.addColorStop(0.68, 'rgba(130, 225, 255, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();

  return new THREE.CanvasTexture(canvas);
}

export function createCastlingArcVisuals(options: {
  sampleKingPos: (kU: number, out: THREE.Vector3) => THREE.Vector3;
  sampleRookPos: (rU: number, out: THREE.Vector3) => THREE.Vector3;
  kingEndPos: THREE.Vector3;
  rookEndPos: THREE.Vector3;
  boardSurfaceY: number;
  color: 'w' | 'b';
}): CastlingArcVisualsHandle {
  const {
    sampleKingPos,
    sampleRookPos,
    kingEndPos,
    rookEndPos,
    boardSurfaceY,
    color,
  } = options;

  const group = new THREE.Group();
  group.name = 'castling-arc-visuals';

  const kingColor = color === 'w' ? 0xf5d76e : 0xffb35c;
  const rookColor = color === 'w' ? 0x6ce5ff : 0xa5b4fc;

  const tmpVec = new THREE.Vector3();

  // 1. King low outward arc trail
  const kingSegs = 48;
  const kingPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= kingSegs; i++) {
    const t = i / kingSegs;
    const pt = sampleKingPos(t, new THREE.Vector3());
    pt.y += 0.025;
    kingPoints.push(pt);
  }
  const kingLineGeo = new THREE.BufferGeometry().setFromPoints(kingPoints);
  kingLineGeo.setDrawRange(0, 0);
  const kingLineMat = new THREE.LineBasicMaterial({
    color: kingColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const kingLine = new THREE.Line(kingLineGeo, kingLineMat);
  group.add(kingLine);

  // 2. Rook soaring vault arc trail
  const rookSegs = 64;
  const rookPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= rookSegs; i++) {
    const t = i / rookSegs;
    const pt = sampleRookPos(t, new THREE.Vector3());
    pt.y += 0.03;
    rookPoints.push(pt);
  }
  const rookLineGeo = new THREE.BufferGeometry().setFromPoints(rookPoints);
  rookLineGeo.setDrawRange(0, 0);
  const rookLineMat = new THREE.LineBasicMaterial({
    color: rookColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rookLine = new THREE.Line(rookLineGeo, rookLineMat);
  group.add(rookLine);

  // 3. Flowing trail motes (billboarded sprites for clean 3D visibility from any camera angle)
  const moteTex = createSoftGlowMoteTexture();

  const rookMotes: Array<{ sprite: THREE.Sprite; lag: number; mat: THREE.SpriteMaterial }> = [];
  const kingMotes: Array<{ sprite: THREE.Sprite; lag: number; mat: THREE.SpriteMaterial }> = [];

  for (let i = 0; i < 10; i++) {
    const mat = new THREE.SpriteMaterial({
      map: moteTex,
      color: rookColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(0.055 - i * 0.003);
    group.add(sprite);
    rookMotes.push({ sprite, lag: i * 0.042, mat });
  }

  for (let i = 0; i < 6; i++) {
    const mat = new THREE.SpriteMaterial({
      map: moteTex,
      color: kingColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(0.044 - i * 0.004);
    group.add(sprite);
    kingMotes.push({ sprite, lag: i * 0.045, mat });
  }

  // 4. Destination sanctum rings (pulse on touchdown)
  const kingRingGeo = new THREE.RingGeometry(0.115, 0.152, 40);
  kingRingGeo.rotateX(-Math.PI / 2);
  const kingRingMat = new THREE.MeshBasicMaterial({
    color: kingColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const kingRing = new THREE.Mesh(kingRingGeo, kingRingMat);
  kingRing.position.set(kingEndPos.x, boardSurfaceY + 0.011, kingEndPos.z);
  group.add(kingRing);

  const rookRingGeo = new THREE.RingGeometry(0.115, 0.155, 40);
  rookRingGeo.rotateX(-Math.PI / 2);
  const rookRingMat = new THREE.MeshBasicMaterial({
    color: rookColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rookRing = new THREE.Mesh(rookRingGeo, rookRingMat);
  rookRing.position.set(rookEndPos.x, boardSurfaceY + 0.012, rookEndPos.z);
  group.add(rookRing);

  // 5. Subtle ethereal PointLight tracking the soaring Rook
  const soarLight = new THREE.PointLight(rookColor, 0, 1.85);
  sampleRookPos(0, tmpVec);
  soarLight.position.copy(tmpVec);
  soarLight.position.y += 0.15;
  group.add(soarLight);

  let elapsed = 0;
  let disposed = false;

  return {
    group,
    update: (u: number, kU: number, rU: number, dt: number) => {
      if (disposed) return;
      elapsed += dt;

      // Smooth master fade-in and fade-out tail near u = 1
      const fadeIn = Math.min(1, u / 0.12);
      const fadeOut = u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.16) : 1;
      const masterAlpha = fadeIn * fadeOut;

      // Progressive reveal of path ribbons
      const kingCount = Math.min(kingSegs + 1, Math.max(2, Math.floor(kU * kingSegs) + 1));
      kingLineGeo.setDrawRange(0, kingCount);
      kingLineMat.opacity = 0.56 * masterAlpha;

      const rookCount = Math.min(rookSegs + 1, Math.max(2, Math.floor(rU * rookSegs) + 1));
      rookLineGeo.setDrawRange(0, rookCount);
      rookLineMat.opacity = (rU > 0 ? 0.72 : 0) * masterAlpha;

      // Trailing spark motes along King arc
      for (let i = 0; i < kingMotes.length; i++) {
        const m = kingMotes[i];
        const t = kU - m.lag;
        if (t > 0.01 && t < 0.99 && kU < 1) {
          sampleKingPos(t, tmpVec);
          tmpVec.y += 0.04 + Math.sin(elapsed * 7 + i) * 0.008;
          m.sprite.position.copy(tmpVec);
          const falloff = 1 - i / kingMotes.length;
          m.mat.opacity = 0.78 * falloff * fadeIn * (1 - Math.max(0, kU - 0.88) / 0.12);
        } else {
          m.mat.opacity = 0;
        }
      }

      // Trailing spark motes along Rook vault arc
      for (let i = 0; i < rookMotes.length; i++) {
        const m = rookMotes[i];
        const t = rU - m.lag;
        if (t > 0.01 && t < 0.99 && rU > 0 && rU < 1) {
          sampleRookPos(t, tmpVec);
          tmpVec.y += 0.05 + Math.cos(elapsed * 8 + i) * 0.01;
          m.sprite.position.copy(tmpVec);
          const falloff = 1 - i / rookMotes.length;
          m.mat.opacity = 0.85 * falloff * Math.sin(Math.min(1, rU) * Math.PI * 0.95);
        } else {
          m.mat.opacity = 0;
        }
      }

      // Destination landing rings pulse softly on approach and flare briefly upon touchdown
      const kingApproach = Math.sin(Math.min(1, kU) * Math.PI);
      const kingTouchPulse = kU >= 0.95 ? Math.max(0, 1 - (u - 0.82) / 0.18) : 0;
      kingRing.scale.setScalar(0.88 + kingApproach * 0.18 + (1 - kingTouchPulse) * 0.16);
      kingRingMat.opacity = Math.max(0, (kingApproach * 0.48 + kingTouchPulse * 0.65) * fadeOut);

      const rookApproach = rU > 0 ? Math.sin(Math.min(1, rU) * Math.PI) : 0;
      const rookTouchPulse = rU >= 0.92 ? Math.max(0, 1 - (rU - 0.92) / 0.08) : 0;
      rookRing.scale.setScalar(0.85 + rookApproach * 0.22 + (1 - rookTouchPulse) * 0.18);
      rookRingMat.opacity = Math.max(0, (rookApproach * 0.55 + rookTouchPulse * 0.75) * fadeOut);

      // Dynamic soaring light follows Rook altitude
      if (rU > 0 && rU < 1) {
        sampleRookPos(rU, tmpVec);
        soarLight.position.set(tmpVec.x, tmpVec.y + 0.14, tmpVec.z);
        soarLight.intensity = Math.sin(rU * Math.PI) * 2.1 * masterAlpha;
      } else {
        soarLight.intensity = 0;
      }
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      kingLineGeo.dispose();
      kingLineMat.dispose();
      rookLineGeo.dispose();
      rookLineMat.dispose();
      kingRingGeo.dispose();
      kingRingMat.dispose();
      rookRingGeo.dispose();
      rookRingMat.dispose();
      moteTex.dispose();
      for (const m of kingMotes) m.mat.dispose();
      for (const m of rookMotes) m.mat.dispose();
    },
  };
}
