import * as THREE from 'three';

export interface GothicHintData {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  fromSquare: string; // e.g. "e2"
  toSquare: string;   // e.g. "e4"
  san: string;        // e.g. "e4", "Nf3", "Bxf7+"
  pieceType: string;
  color: 'w' | 'b';
  isCapture: boolean;
  capturedType?: string | null;
  isCheck: boolean;
  isCastle: boolean;
  score: number;
  title: string;       // e.g. "Sanctum Center Dominance"
  description: string; // e.g. "Advance the central pawn to establish commanding dominion..."
  runicGlyph: string;  // e.g. "ᚱ", "ᛖ", "ᛟ"
}

const RUNIC_ALPHABET = [
  'ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ',
  'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ', 'ᛈ', 'ᛉ', 'ᛋ', 'ᛏ',
  'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ', 'ᛜ', 'ᛞ', 'ᛟ'
];

function createSourceRuneTexture(glyph: string, isCapture: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);

  // Soft atmospheric radial gradient
  const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 240);
  if (isCapture) {
    grad.addColorStop(0, 'rgba(255, 68, 85, 0.45)');
    grad.addColorStop(0.5, 'rgba(230, 57, 70, 0.22)');
    grad.addColorStop(1, 'rgba(230, 57, 70, 0)');
  } else {
    grad.addColorStop(0, 'rgba(68, 238, 255, 0.48)');
    grad.addColorStop(0.5, 'rgba(85, 170, 255, 0.22)');
    grad.addColorStop(1, 'rgba(0, 100, 255, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  const primaryColor = isCapture ? '#ff4d6d' : '#48cae4';
  const goldColor = '#f5d76e';

  // Outer segmented rune ring with tick marks
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 4;
  ctx.shadowColor = primaryColor;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 218, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = goldColor;
  ctx.lineWidth = 2;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 204, 0, Math.PI * 2);
  ctx.stroke();

  // 24 Radial tick marks
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 194 : 202;
    const r2 = 218;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
    ctx.stroke();
  }

  // 12 Elder Futhark runes inscribed around the perimeter ring
  ctx.fillStyle = goldColor;
  ctx.font = '600 24px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = cx + Math.cos(angle) * 174;
    const ry = cy + Math.sin(angle) * 174;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(RUNIC_ALPHABET[i % RUNIC_ALPHABET.length], 0, 0);
    ctx.restore();
  }

  // Sacred Octagram / Eight-pointed Arcane Star
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let square = 0; square < 2; square++) {
    const offset = (square * Math.PI) / 4;
    for (let pt = 0; pt < 5; pt++) {
      const angle = offset + (pt * Math.PI) / 2;
      const x = cx + Math.cos(angle) * 144;
      const y = cy + Math.sin(angle) * 144;
      if (pt === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  // Inner central sanctum ring
  ctx.strokeStyle = goldColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.stroke();

  // Center primary rune character
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = primaryColor;
  ctx.shadowBlur = 24;
  ctx.font = 'bold 84px serif';
  ctx.fillText(glyph || 'ᚱ', cx, cy + 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

function createTargetRuneTexture(isCapture: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);

  const grad = ctx.createRadialGradient(cx, cy, 25, cx, cy, 240);
  if (isCapture) {
    grad.addColorStop(0, 'rgba(255, 40, 70, 0.55)');
    grad.addColorStop(0.55, 'rgba(220, 30, 60, 0.28)');
    grad.addColorStop(1, 'rgba(180, 20, 40, 0)');
  } else {
    grad.addColorStop(0, 'rgba(245, 215, 110, 0.55)');
    grad.addColorStop(0.55, 'rgba(72, 202, 228, 0.28)');
    grad.addColorStop(1, 'rgba(0, 150, 255, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  const mainColor = isCapture ? '#ff3366' : '#f5d76e';
  const subColor = isCapture ? '#ffd166' : '#48cae4';

  // 4 Arcane Corner Brackets
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 4;
  ctx.shadowColor = mainColor;
  ctx.shadowBlur = 14;
  const bracketInset = 42;
  const bracketArm = 52;
  const corners = [
    { x: bracketInset, y: bracketInset, dx: 1, dy: 1 },
    { x: 512 - bracketInset, y: bracketInset, dx: -1, dy: 1 },
    { x: bracketInset, y: 512 - bracketInset, dx: 1, dy: -1 },
    { x: 512 - bracketInset, y: 512 - bracketInset, dx: -1, dy: -1 },
  ];
  corners.forEach((c) => {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + c.dy * bracketArm);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(c.x + c.dx * bracketArm, c.y);
    ctx.stroke();
  });

  // Concentric target rings
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 208, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = subColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 140, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 72, 0, Math.PI * 2);
  ctx.stroke();

  // Spikes or Chevron chevrons pointing inwards
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = subColor;
    ctx.beginPath();
    ctx.moveTo(0, -204);
    ctx.lineTo(-18, -156);
    ctx.lineTo(0, -170);
    ctx.lineTo(18, -156);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center crosshair / dagger crest
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(cx - 36, cy);
  ctx.lineTo(cx + 36, cy);
  ctx.moveTo(cx, cy - 36);
  ctx.lineTo(cx, cy + 36);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

function createRuneMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = 32;
  const cy = 32;
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, 'rgba(85, 238, 255, 0.95)');
  grad.addColorStop(0.7, 'rgba(72, 202, 228, 0.35)');
  grad.addColorStop(1, 'rgba(0, 150, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

export interface Hint3DGroupUserData {
  update: (dt: number, elapsedTotal: number) => void;
  dispose: () => void;
}

export function createGothicHint3DGroup(
  hint: GothicHintData,
  boardToWorld: (r: number, c: number) => THREE.Vector3,
  boardSurfaceY: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gothic-hint-group';

  const fromPos = boardToWorld(hint.fromR, hint.fromC);
  const toPos = boardToWorld(hint.toR, hint.toC);
  const isCapture = hint.isCapture;

  // 1. Source Square Runic Sigil
  const srcTex = createSourceRuneTexture(hint.runicGlyph, isCapture);
  const srcMat = new THREE.MeshBasicMaterial({
    map: srcTex,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const srcGeo = new THREE.PlaneGeometry(0.33, 0.33);
  srcGeo.rotateX(-Math.PI / 2);
  const srcMesh = new THREE.Mesh(srcGeo, srcMat);
  srcMesh.position.set(fromPos.x, boardSurfaceY + 0.012, fromPos.z);
  group.add(srcMesh);

  // Counter-rotating outer ring for source
  const srcRingGeo = new THREE.RingGeometry(0.125, 0.165, 36);
  srcRingGeo.rotateX(-Math.PI / 2);
  const srcRingMat = new THREE.MeshBasicMaterial({
    color: isCapture ? 0xff4d6d : 0x48cae4,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const srcRingMesh = new THREE.Mesh(srcRingGeo, srcRingMat);
  srcRingMesh.position.set(fromPos.x, boardSurfaceY + 0.013, fromPos.z);
  group.add(srcRingMesh);

  // 2. Destination Square Runic Target Sigil
  const targetTex = createTargetRuneTexture(isCapture);
  const targetMat = new THREE.MeshBasicMaterial({
    map: targetTex,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const targetGeo = new THREE.PlaneGeometry(0.33, 0.33);
  targetGeo.rotateX(-Math.PI / 2);
  const targetMesh = new THREE.Mesh(targetGeo, targetMat);
  targetMesh.position.set(toPos.x, boardSurfaceY + 0.012, toPos.z);
  group.add(targetMesh);

  // Counter-rotating outer ring for target
  const targetRingGeo = new THREE.RingGeometry(0.125, 0.165, 36);
  targetRingGeo.rotateX(-Math.PI / 2);
  const targetRingMat = new THREE.MeshBasicMaterial({
    color: isCapture ? 0xff3366 : 0xf5d76e,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const targetRingMesh = new THREE.Mesh(targetRingGeo, targetRingMat);
  targetRingMesh.position.set(toPos.x, boardSurfaceY + 0.013, toPos.z);
  group.add(targetRingMesh);

  // 3. Arcane Connecting Rune Path (Gentle parabolic bridge with floating motes)
  const dist = fromPos.distanceTo(toPos);
  const midX = (fromPos.x + toPos.x) * 0.5;
  const midZ = (fromPos.z + toPos.z) * 0.5;
  const archHeight = Math.min(0.24, 0.05 + dist * 0.12);
  const midY = boardSurfaceY + archHeight;

  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(fromPos.x, boardSurfaceY + 0.02, fromPos.z),
    new THREE.Vector3(midX, midY, midZ),
    new THREE.Vector3(toPos.x, boardSurfaceY + 0.02, toPos.z)
  );

  // Tube / path line glow
  const pathPoints = curve.getPoints(32);
  const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPoints);
  const pathMat = new THREE.LineBasicMaterial({
    color: isCapture ? 0xff5577 : 0x55eeff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
  });
  const pathLine = new THREE.Line(pathGeo, pathMat);
  group.add(pathLine);

  // 12 Floating Rune Motes along the curve
  const moteCount = 12;
  const moteTex = createRuneMoteTexture();
  const motes: Array<{ mesh: THREE.Mesh; progress: number }> = [];
  const moteMat = new THREE.MeshBasicMaterial({
    map: moteTex,
    color: isCapture ? 0xff6688 : 0x66ffff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const moteGeo = new THREE.PlaneGeometry(0.045, 0.045);

  for (let i = 0; i < moteCount; i++) {
    const pMesh = new THREE.Mesh(moteGeo, moteMat);
    pMesh.rotation.x = -Math.PI / 2;
    const progress = i / moteCount;
    const pos = curve.getPoint(progress);
    pMesh.position.copy(pos);
    group.add(pMesh);
    motes.push({ mesh: pMesh, progress });
  }

  // 4. Ethereal Dynamic Point Light illuminating the active tiles
  const lightColor = isCapture ? 0xff3355 : 0x48cae4;
  const pointLight = new THREE.PointLight(lightColor, 2.8, 1.6);
  pointLight.position.set(midX, boardSurfaceY + 0.32, midZ);
  group.add(pointLight);

  const userData: Hint3DGroupUserData = {
    update: (dt: number, elapsedTotal: number) => {
      // Counter-rotation of source glyphs & rings
      srcMesh.rotation.y = elapsedTotal * 0.42;
      srcRingMesh.rotation.y = -elapsedTotal * 0.32;

      // Rotation of target sigil & ring
      targetMesh.rotation.y = -elapsedTotal * 0.48;
      targetRingMesh.rotation.y = elapsedTotal * 0.38;

      // Breathing luminous opacity
      const pulse = 0.78 + Math.sin(elapsedTotal * 3.4) * 0.22;
      srcMat.opacity = 0.88 * pulse;
      targetMat.opacity = 0.92 * pulse;
      pathMat.opacity = 0.65 * pulse;
      pointLight.intensity = 2.4 + Math.sin(elapsedTotal * 3.4) * 0.9;

      // Animate flowing motes along the arcane curve
      for (const m of motes) {
        m.progress = (m.progress + dt * 0.48) % 1.0;
        const curPos = curve.getPoint(m.progress);
        m.mesh.position.copy(curPos);
        // Fade in near start, fade out near target
        const moteAlpha = Math.sin(m.progress * Math.PI);
        m.mesh.scale.setScalar(0.7 + moteAlpha * 0.55);
      }
    },
    dispose: () => {
      srcTex.dispose();
      targetTex.dispose();
      moteTex.dispose();
      srcGeo.dispose();
      srcMat.dispose();
      srcRingGeo.dispose();
      srcRingMat.dispose();
      targetGeo.dispose();
      targetMat.dispose();
      targetRingGeo.dispose();
      targetRingMat.dispose();
      pathGeo.dispose();
      pathMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    },
  };

  group.userData = userData;
  return group;
}
