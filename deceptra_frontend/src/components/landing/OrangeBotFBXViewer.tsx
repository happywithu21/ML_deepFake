import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, Move3d, Sparkles } from 'lucide-react';
import type { BotEmoteId } from '../../services/geminiGuide';

interface OrangeBotFBXViewerProps {
  emote?: BotEmoteId;
  onBotTap?: () => void;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeartShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.45);
  ctx.bezierCurveTo(
    cx - size * 1.15,
    cy - size * 0.15,
    cx - size * 0.65,
    cy - size * 0.95,
    cx,
    cy - size * 0.35
  );
  ctx.bezierCurveTo(
    cx + size * 0.65,
    cy - size * 0.95,
    cx + size * 1.15,
    cy - size * 0.15,
    cx,
    cy + size * 0.45
  );
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws glowing crisp OLED expressions inside exact Blender FaceScreen UVs:
 *   UV u in [0.776 .. 0.976] -> canvas X [795 .. 1000] (midpoint ~898)
 *   UV v in [0.801 .. 0.952] -> canvas Y [49 .. 204] (midpoint ~126)
 */
function createVisorTexture(emote: BotEmoteId): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#050607';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 44; y < 214; y += 4) {
      ctx.fillRect(784, y, 224, 1.5);
    }

    const cx = 898;
    const eyeY = 108;
    const mouthY = 148;

    const drawCheekBlush = (color = 'rgba(255, 118, 128, 0.38)') => {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx - 56, eyeY + 26, 12, 6.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 56, eyeY + 26, 12, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowBlur = 11;

    switch (emote) {
      case 'wave': {
        drawCheekBlush();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(cx - 34, eyeY + 8, 13, Math.PI * 1.12, Math.PI * 1.88, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 34, eyeY + 8, 13, Math.PI * 1.12, Math.PI * 1.88, false);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, mouthY - 6, 22, 0.08 * Math.PI, 0.92 * Math.PI, false);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FF7D85';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(cx, mouthY + 9, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'love': {
        drawCheekBlush('rgba(255, 105, 140, 0.55)');
        ctx.fillStyle = '#FF758F';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FF758F';
        drawHeartShape(ctx, cx - 34, eyeY + 4, 19);
        drawHeartShape(ctx, cx + 34, eyeY + 4, 19);

        ctx.fillStyle = '#FFFFFF';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(cx - 40, eyeY - 3, 3.2, 0, Math.PI * 2);
        ctx.arc(cx + 28, eyeY - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.arc(cx - 10, mouthY, 10, 0.1 * Math.PI, 0.95 * Math.PI, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 10, mouthY, 10, 0.05 * Math.PI, 0.9 * Math.PI, false);
        ctx.stroke();
        break;
      }

      case 'excited': {
        drawCheekBlush('rgba(212, 250, 55, 0.25)');
        ctx.fillStyle = '#D4FA37';
        ctx.shadowColor = '#D4FA37';
        drawFourPointStar(ctx, cx - 35, eyeY + 1, 20, 7.5);
        drawFourPointStar(ctx, cx + 35, eyeY + 1, 20, 7.5);

        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';
        drawFourPointStar(ctx, cx - 35, eyeY + 1, 10, 4);
        drawFourPointStar(ctx, cx + 35, eyeY + 1, 10, 4);

        ctx.beginPath();
        ctx.arc(cx, mouthY - 8, 25, 0.06 * Math.PI, 0.94 * Math.PI, false);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FF7286';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(cx, mouthY + 9, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'wink': {
        drawCheekBlush();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';

        ctx.beginPath();
        ctx.arc(cx - 34, eyeY, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#050607';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(cx - 31, eyeY + 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx - 37, eyeY - 4, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 10;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(cx + 46, eyeY - 10);
        ctx.lineTo(cx + 22, eyeY);
        ctx.lineTo(cx + 46, eyeY + 10);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, mouthY - 5, 20, 0.1 * Math.PI, 0.9 * Math.PI, false);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'cool': {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';

        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - 49, eyeY - 5);
        ctx.lineTo(cx - 19, eyeY - 5);
        ctx.moveTo(cx + 19, eyeY - 5);
        ctx.lineTo(cx + 49, eyeY - 5);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx - 34, eyeY - 2, 12, 0, Math.PI, false);
        ctx.arc(cx + 34, eyeY - 2, 12, 0, Math.PI, false);
        ctx.fill();

        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(cx - 18, mouthY + 4);
        ctx.quadraticCurveTo(cx + 6, mouthY + 12, cx + 22, mouthY - 5);
        ctx.stroke();
        break;
      }

      case 'think': {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';

        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - 48, eyeY - 10);
        ctx.lineTo(cx - 20, eyeY - 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx - 34, eyeY + 5, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx + 34, eyeY - 4, 13, Math.PI * 1.1, Math.PI * 1.9, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 34, eyeY + 5, 11.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(cx - 12, mouthY + 4);
        ctx.quadraticCurveTo(cx + 4, mouthY - 2, cx + 16, mouthY + 3);
        ctx.stroke();
        break;
      }

      case 'shocked': {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';

        ctx.beginPath();
        ctx.arc(cx - 35, eyeY, 17, 0, Math.PI * 2);
        ctx.arc(cx + 35, eyeY, 17, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#050607';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(cx - 35, eyeY, 6, 0, Math.PI * 2);
        ctx.arc(cx + 35, eyeY, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(cx, mouthY + 4, 11, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'cry': {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';

        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(cx - 46, eyeY - 8);
        ctx.lineTo(cx - 22, eyeY - 15);
        ctx.moveTo(cx + 46, eyeY - 8);
        ctx.lineTo(cx + 22, eyeY - 15);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx - 34, eyeY + 3, 12, 0, Math.PI * 2);
        ctx.arc(cx + 34, eyeY + 3, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7CE0FF';
        ctx.shadowColor = '#7CE0FF';
        ctx.beginPath();
        ctx.ellipse(cx - 46, eyeY + 18, 6, 9.5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(cx + 46, eyeY + 18, 6, 9.5, 0.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(cx - 16, mouthY + 8);
        ctx.quadraticCurveTo(cx, mouthY - 5, cx + 16, mouthY + 8);
        ctx.stroke();
        break;
      }

      case 'happy':
      default: {
        drawCheekBlush();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';

        ctx.beginPath();
        ctx.arc(cx - 34, eyeY + 6, 14.5, Math.PI, Math.PI * 2, false);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx + 34, eyeY + 6, 14.5, Math.PI, Math.PI * 2, false);
        ctx.closePath();
        ctx.fill();

        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cx - 22, mouthY - 4);
        ctx.lineTo(cx, mouthY + 13);
        ctx.lineTo(cx + 22, mouthY - 4);
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(14, 18, 12, 0.42)');
    grad.addColorStop(0.55, 'rgba(14, 18, 12, 0.16)');
    grad.addColorStop(1, 'rgba(14, 18, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

type BoneMap = Record<string, { bone: THREE.Bone; rest: THREE.Quaternion }>;

/**
 * Fast WASM Draco-decoded interactive 3D OrangeBOT viewer:
 * - Loads 822 KB OrangeBot.draco.glb (~10x smaller & faster than 7.56 MB FBX) via DRACOLoader + GLTFLoader.
 * - Proportional studio hover-dock seat + centered DRAG 360° • RESET pill directly underneath the robot.
 * - All articulated bones animated smoothly in sitting posture across all 9 emotes triggered on click/tap.
 */
export const OrangeBotFBXViewer: React.FC<OrangeBotFBXViewerProps> = ({
  emote = 'happy',
  onBotTap
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const bonesRef = useRef<BoneMap>({});
  const visorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const visorTexCacheRef = useRef<Map<BotEmoteId, THREE.CanvasTexture>>(new Map());
  const ringRef = useRef<THREE.Mesh | null>(null);
  const onBotTapRef = useRef(onBotTap);
  const emoteRef = useRef<BotEmoteId>(emote);
  const emoteStartRef = useRef<number>(0);
  const pointerTargetRef = useRef({ x: 0, y: 0 });

  const [loadProgress, setLoadProgress] = useState(14);
  const [ready, setReady] = useState(false);
  const [hoveringBot, setHoveringBot] = useState(false);
  const [loadError] = useState<string | null>(() => {
    if (typeof document === 'undefined') return null;
    try {
      const c = document.createElement('canvas');
      return c.getContext('webgl') || c.getContext('experimental-webgl')
        ? null
        : 'WebGL unavailable in this browser context.';
    } catch {
      return 'WebGL unavailable in this browser context.';
    }
  });

  useEffect(() => {
    onBotTapRef.current = onBotTap;
  }, [onBotTap]);

  useEffect(() => {
    emoteRef.current = emote;
    emoteStartRef.current = performance.now() / 1000;

    const mat = visorMatRef.current;
    if (!mat) return;

    let tex = visorTexCacheRef.current.get(emote);
    if (!tex) {
      tex = createVisorTexture(emote);
      visorTexCacheRef.current.set(emote, tex);
    }

    mat.map = tex;
    mat.emissiveMap = tex;
    mat.emissive = new THREE.Color(0xffffff);
    mat.emissiveIntensity = emote === 'excited' || emote === 'love' ? 1.85 : 1.7;
    mat.needsUpdate = true;
  }, [emote]);

  const handleResetView = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0.20, 0.20, 3.08);
      controlsRef.current.target.set(0, -0.14, 0);
      controlsRef.current.update();
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container || loadError) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 480;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0.20, 0.20, 3.08);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.65;
    controls.target.set(0, -0.14, 0);
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 1.15));

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.3);
    keyLight.position.set(2.4, 3.8, 3.4);
    scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight(0x7ac4ff, 1.5);
    rimCyan.position.set(-2.8, 2.2, -1.6);
    scene.add(rimCyan);

    const limeFill = new THREE.PointLight(0xd4fa37, 1.05, 9);
    limeFill.position.set(1.6, -0.45, 2.1);
    scene.add(limeFill);

    // Sculpted Studio Hover-Dock scaled smoothly to match OrangeBot
    const dockGroup = new THREE.Group();
    dockGroup.position.set(0, 0, -0.02);
    dockGroup.scale.setScalar(1.03);

    const dockProfile = [
      new THREE.Vector2(0.001, -0.53),
      new THREE.Vector2(0.145, -0.53),
      new THREE.Vector2(0.215, -0.51),
      new THREE.Vector2(0.268, -0.475),
      new THREE.Vector2(0.282, -0.425),
      new THREE.Vector2(0.275, -0.388),
      new THREE.Vector2(0.245, -0.372),
      new THREE.Vector2(0.001, -0.372)
    ];
    const dockGeo = new THREE.LatheGeometry(dockProfile, 64);
    const dockMat = new THREE.MeshStandardMaterial({
      color: 0x1c2126,
      metalness: 0.72,
      roughness: 0.24
    });
    dockGroup.add(new THREE.Mesh(dockGeo, dockMat));

    const collarGeo = new THREE.TorusGeometry(0.258, 0.011, 14, 64);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xd0d4cc,
      metalness: 0.85,
      roughness: 0.18
    });
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = -0.382;
    dockGroup.add(collarMesh);

    const cushionGeo = new THREE.CylinderGeometry(0.228, 0.242, 0.024, 48);
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0x262a2e,
      metalness: 0.15,
      roughness: 0.65
    });
    const cushionMesh = new THREE.Mesh(cushionGeo, cushionMat);
    cushionMesh.position.y = -0.365;
    dockGroup.add(cushionMesh);

    const ledRingGeo = new THREE.TorusGeometry(0.285, 0.006, 12, 72);
    const ledRingMat = new THREE.MeshBasicMaterial({
      color: 0xd4fa37,
      transparent: true,
      opacity: 0.88
    });
    const ledRing = new THREE.Mesh(ledRingGeo, ledRingMat);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = -0.432;
    dockGroup.add(ledRing);
    ringRef.current = ledRing;

    const footGeo = new THREE.CylinderGeometry(0.148, 0.125, 0.016, 48);
    const footMesh = new THREE.Mesh(footGeo, collarMat);
    footMesh.position.y = -0.538;
    dockGroup.add(footMesh);

    const shadowTex = createSoftShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.62;
    dockGroup.add(shadowPlane);

    scene.add(dockGroup);

    const texLoader = new THREE.TextureLoader();
    const loadTex = (filename: string, srgb = true) => {
      const t = texLoader.load(`/models/orangebot/Textures/${filename}`);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };

    const orangeMaps = {
      map: loadTex('Orange_Base_Color.jpg', true),
      roughnessMap: loadTex('Orange_Roughness.jpg', false),
      metalnessMap: loadTex('Orange_Metallic.jpg', false),
      normalMap: loadTex('Orange_Normal_OpenGL.jpg', false)
    };
    const blackMaps = {
      map: loadTex('Black_Base_Color.jpg', true),
      roughnessMap: loadTex('Black_Roughness.jpg', false),
      metalnessMap: loadTex('Black_Metallic.jpg', false),
      normalMap: loadTex('Black_Normal_OpenGL.jpg', false)
    };
    const whiteMaps = {
      map: loadTex('White_Base_Color.jpg', true),
      roughnessMap: loadTex('White_Roughness.jpg', false),
      metalnessMap: loadTex('White_Metallic.jpg', false),
      normalMap: loadTex('White_Normal_OpenGL.jpg', false)
    };

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    let disposed = false;
    let botRoot: THREE.Object3D | null = null;
    const botMeshes: THREE.Mesh[] = [];

    const trackedBoneNames = [
      'Pelvis',
      'Torso',
      'Head',
      'Bag',
      'L_Ear',
      'R_Ear',
      'L_Thigh',
      'L_Shin',
      'R_Thigh',
      'R_Shin',
      'L_Shoulder',
      'L_Bicep',
      'L_Forearm',
      'L_Hand',
      'L_Thumb_1',
      'L_Index_1',
      'L_Middle_1',
      'L_Pinky_1',
      'R_Shoulder',
      'R_Bicep',
      'R_Forearm',
      'R_Hand',
      'R_Thumb_1',
      'R_Index_1',
      'R_Middle_1',
      'R_Pinky_1'
    ];

    // Pre-build shared upgraded materials once so all 118 GLB mesh primitives share them seamlessly
    const sharedBlackMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...blackMaps,
      roughness: 0.42,
      metalness: 0.65
    });
    const sharedWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...whiteMaps,
      roughness: 0.3,
      metalness: 0.15
    });
    const sharedOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...orangeMaps,
      roughness: 0.32,
      metalness: 0.22
    });
    const startEmote = emoteRef.current;
    const initialVisorTex = createVisorTexture(startEmote);
    visorTexCacheRef.current.set(startEmote, initialVisorTex);
    const sharedFaceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: initialVisorTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: initialVisorTex,
      emissiveIntensity: 1.7,
      roughness: 0.1,
      metalness: 0.08
    });
    visorMatRef.current = sharedFaceMat;

    gltfLoader.load(
      '/models/orangebot/OrangeBot.draco.glb',
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            botMeshes.push(mesh);
            const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const upgraded = srcMats.map((m) => {
              const name = (m?.name || '').toLowerCase();
              if (name.includes('face')) return sharedFaceMat;
              if (name.includes('black')) return sharedBlackMat;
              if (name.includes('white')) return sharedWhiteMat;
              return sharedOrangeMat;
            });
            mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
          }
        });

        // Normalize model slightly larger (~1.72 studio scale) with clean crown headroom
        const preBox = new THREE.Box3().setFromObject(model);
        const preSize = new THREE.Vector3();
        preBox.getSize(preSize);
        const maxDim = Math.max(preSize.x, preSize.y, preSize.z) || 1;
        model.scale.setScalar(1.72 / maxDim);
        model.rotation.y = 0.21;

        const rotWorldAxis = (bone: THREE.Bone | undefined, axis: THREE.Vector3, angle: number) => {
          if (!bone || !bone.parent) return;
          const pwq = new THREE.Quaternion();
          bone.parent.getWorldQuaternion(pwq);
          const localAxis = axis.clone().applyQuaternion(pwq.invert()).normalize();
          const dq = new THREE.Quaternion().setFromAxisAngle(localAxis, angle);
          bone.quaternion.premultiply(dq);
          bone.updateMatrixWorld(true);
        };

        const getBone = (n: string) => model.getObjectByName(n) as THREE.Bone | undefined;
        model.updateMatrixWorld(true);

        const rThigh = getBone('R_Thigh');
        const rShin = getBone('R_Shin');
        const lThigh = getBone('L_Thigh');
        const lShin = getBone('L_Shin');
        const lShoulder = getBone('L_Shoulder');
        const lBicep = getBone('L_Bicep');
        const rShoulder = getBone('R_Shoulder');
        const rBicep = getBone('R_Bicep');

        rotWorldAxis(rThigh, new THREE.Vector3(1, 0, 0), -1.52);
        rotWorldAxis(rThigh, new THREE.Vector3(0, 1, 0), -0.18);
        rotWorldAxis(rShin, new THREE.Vector3(1, 0, 0), 1.48);

        rotWorldAxis(lThigh, new THREE.Vector3(1, 0, 0), -1.56);
        rotWorldAxis(lThigh, new THREE.Vector3(0, 1, 0), 0.22);
        rotWorldAxis(lShin, new THREE.Vector3(1, 0, 0), 1.38);

        rotWorldAxis(lShoulder, new THREE.Vector3(0, 0, 1), -0.45);
        rotWorldAxis(lBicep, new THREE.Vector3(1, 0, 0), -0.25);

        rotWorldAxis(rShoulder, new THREE.Vector3(0, 0, 1), 0.45);
        rotWorldAxis(rBicep, new THREE.Vector3(1, 0, 0), -0.25);

        const map: BoneMap = {};
        for (const name of trackedBoneNames) {
          const b = getBone(name);
          if (b) {
            map[name] = { bone: b, rest: b.quaternion.clone() };
          }
        }
        bonesRef.current = map;

        model.updateMatrixWorld(true);
        const postBox = new THREE.Box3().setFromObject(model);
        const postCenter = new THREE.Vector3();
        postBox.getCenter(postCenter);
        const pelvis = getBone('Pelvis');
        const pelvisWorld = new THREE.Vector3();
        if (pelvis) {
          pelvis.getWorldPosition(pelvisWorld);
          model.position.set(-postCenter.x, -0.35 - pelvisWorld.y, -pelvisWorld.z + 0.088);
        } else {
          model.position.set(-postCenter.x, -0.35, 0.088);
        }

        botRoot = model;
        scene.add(model);
        setLoadProgress(100);
        setReady(true);
        emoteStartRef.current = performance.now() / 1000;
      },
      (evt) => {
        if (evt.total > 0) {
          setLoadProgress(Math.min(96, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => {
        console.warn('OrangeBot GLB load warning:', err);
      }
    );

    // Real 3D Raycaster Tap Detection across all primitives
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 7 || botMeshes.length === 0) return;

      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(botMeshes, false);
      if (hits.length > 0) {
        onBotTapRef.current?.();
      }
    };

    const handleCanvasMove = (e: PointerEvent) => {
      if (botMeshes.length === 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(botMeshes, false);
      setHoveringBot(hits.length > 0);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handleCanvasMove, { passive: true });

    const handleWindowMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      pointerTargetRef.current = { x: nx, y: ny };
    };
    window.addEventListener('pointermove', handleWindowMove, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const worldX = new THREE.Vector3(1, 0, 0);
    const worldY = new THREE.Vector3(0, 1, 0);
    const worldZ = new THREE.Vector3(0, 0, 1);

    const applyWorldOffsets = (
      entry: { bone: THREE.Bone; rest: THREE.Quaternion } | undefined,
      rx: number,
      ry: number,
      rz: number
    ) => {
      if (!entry) return;
      const { bone, rest } = entry;
      const parent = bone.parent;
      if (!parent) return;
      bone.quaternion.copy(rest);
      if (Math.abs(rx) > 1e-4 || Math.abs(ry) > 1e-4 || Math.abs(rz) > 1e-4) {
        bone.updateMatrixWorld(true);
        const pwq = new THREE.Quaternion();
        parent.getWorldQuaternion(pwq);
        const invPwq = pwq.clone().invert();

        const combine = (axis: THREE.Vector3, angle: number) => {
          if (Math.abs(angle) <= 1e-4) return;
          const localAxis = axis.clone().applyQuaternion(invPwq).normalize();
          const dq = new THREE.Quaternion().setFromAxisAngle(localAxis, angle);
          bone.quaternion.premultiply(dq);
        };

        combine(worldX, rx);
        combine(worldY, ry);
        combine(worldZ, rz);
      }
      bone.updateMatrixWorld(true);
    };

    const ch: Record<string, number> = {
      torsoX: 0,
      torsoY: 0,
      torsoZ: 0,
      headX: 0,
      headY: 0,
      headZ: 0,
      lEarZ: 0,
      rEarZ: 0,
      lEarX: 0,
      rEarX: 0,
      rShoulderZ: 0,
      rBicepX: 0,
      rBicepZ: 0,
      rForearmX: 0,
      rForearmZ: 0,
      rHandZ: 0,
      rIndexCurl: 0,
      rMidCurl: 0,
      rPinkyCurl: 0,
      rThumbSpread: 0,
      lShoulderZ: 0,
      lBicepX: 0,
      lBicepZ: 0,
      lForearmX: 0,
      lForearmZ: 0,
      lHandZ: 0,
      lIndexCurl: 0,
      lMidCurl: 0,
      lPinkyCurl: 0,
      lThumbSpread: 0,
      lThighX: 0,
      rThighX: 0,
      lShinX: 0,
      rShinX: 0,
      bagX: 0,
      hopY: 0
    };

    const tgt: Record<string, number> = { ...ch };
    const clock = new THREE.Clock();
    let rafId = 0;
    let lastClock = 0;
    let baseBotY: number | null = null;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const dt = Math.min(0.05, Math.max(0.001, t - lastClock));
      lastClock = t;
      const nowSec = performance.now() / 1000;
      const sinceEmote = Math.max(0, nowSec - emoteStartRef.current);

      if (botRoot && baseBotY === null) {
        baseBotY = botRoot.position.y;
      }

      for (const k of Object.keys(tgt)) tgt[k] = 0;

      const idleShin = Math.sin(t * 2.2) * 0.14 - 0.1;
      const idleShinOpp = Math.sin(t * 2.2 + Math.PI) * 0.14 - 0.1;
      tgt.torsoX = Math.sin(t * 1.9) * 0.025;
      tgt.bagX = Math.sin(t * 1.9 + 0.4) * 0.035;
      tgt.headY = pointerTargetRef.current.x * 0.24;
      tgt.headX = pointerTargetRef.current.y * 0.12;
      tgt.lEarZ = Math.sin(t * 2.4) * 0.04;
      tgt.rEarZ = -Math.sin(t * 2.4) * 0.04;
      tgt.lShinX = idleShin;
      tgt.rShinX = idleShinOpp;
      tgt.rShoulderZ = Math.sin(t * 1.8) * 0.03;
      tgt.lShoulderZ = -Math.sin(t * 1.8) * 0.03;

      const curEmote = emoteRef.current;

      if (curEmote === 'wave') {
        const wSwing = Math.sin(t * 10.5) * 0.34;
        tgt.rShoulderZ = -0.78;
        tgt.rBicepZ = -1.02 + wSwing * 0.35;
        tgt.rForearmZ = -0.38 + wSwing;
        tgt.rForearmX = -0.25;
        tgt.rHandZ = wSwing * 0.25;
        tgt.rThumbSpread = -0.25;
        tgt.lBicepX = -0.15;
        tgt.lForearmX = -0.35;
        tgt.torsoZ = -0.05;
        tgt.headZ = -0.08 + Math.sin(t * 5.2) * 0.05;
        tgt.lEarZ = -0.14;
        tgt.rEarZ = 0.14;
        tgt.hopY = sinceEmote < 0.5 ? Math.sin((sinceEmote / 0.5) * Math.PI) * 0.03 : 0;
      } else if (curEmote === 'love') {
        const pulse = Math.sin(t * 5.5) * 0.08;
        tgt.rBicepX = -1.15;
        tgt.rBicepZ = -0.22;
        tgt.rForearmX = -1.15;
        tgt.rShoulderZ = -0.12;
        tgt.lBicepX = -1.15;
        tgt.lBicepZ = 0.22;
        tgt.lForearmX = -1.15;
        tgt.lShoulderZ = 0.12;
        tgt.rIndexCurl = 0.45;
        tgt.rMidCurl = 0.45;
        tgt.rPinkyCurl = 0.45;
        tgt.lIndexCurl = 0.45;
        tgt.lMidCurl = 0.45;
        tgt.lPinkyCurl = 0.45;
        tgt.headZ = 0.12 + pulse;
        tgt.torsoX = -0.05;
        tgt.lEarZ = -0.18 + pulse;
        tgt.rEarZ = 0.18 - pulse;
        tgt.lShinX = -0.24 + Math.sin(t * 6.5) * 0.16;
        tgt.rShinX = -0.24 - Math.sin(t * 6.5) * 0.16;
        tgt.hopY = Math.abs(Math.sin(t * 3.5)) * 0.014;
      } else if (curEmote === 'excited') {
        const pump = Math.sin(t * 11) * 0.25;
        tgt.rShoulderZ = -0.82;
        tgt.rBicepZ = -1.18 + pump;
        tgt.rForearmZ = -0.25;
        tgt.lShoulderZ = 0.82;
        tgt.lBicepZ = 1.18 - pump;
        tgt.lForearmZ = 0.25;
        tgt.rThumbSpread = -0.35;
        tgt.lThumbSpread = 0.35;
        tgt.torsoX = -0.08 + Math.sin(t * 11) * 0.06;
        tgt.headX -= 0.08 + Math.sin(t * 11) * 0.07;
        tgt.lEarZ = -0.24 - Math.abs(pump) * 0.5;
        tgt.rEarZ = 0.24 + Math.abs(pump) * 0.5;
        tgt.lShinX = -0.3 + Math.sin(t * 11) * 0.22;
        tgt.rShinX = -0.3 - Math.sin(t * 11) * 0.22;
        tgt.hopY = Math.abs(Math.sin(t * 5.5)) * 0.028;
      } else if (curEmote === 'wink') {
        tgt.rShoulderZ = -0.45;
        tgt.rBicepX = -0.85;
        tgt.rBicepZ = -0.4;
        tgt.rForearmX = -0.75;
        tgt.rIndexCurl = -0.05;
        tgt.rMidCurl = 1.15;
        tgt.rPinkyCurl = 1.25;
        tgt.rThumbSpread = 0.2;
        tgt.lBicepX = -0.2;
        tgt.lForearmX = -0.3;
        tgt.headZ = -0.14;
        tgt.torsoZ = -0.06;
        tgt.rEarZ = 0.16;
        tgt.rShinX = -0.32 + Math.sin(t * 4) * 0.12;
      } else if (curEmote === 'cool') {
        tgt.torsoX = 0.12;
        tgt.headX -= 0.06;
        tgt.headZ = 0.08;
        tgt.lBicepX = -0.9;
        tgt.lForearmX = -0.75;
        tgt.lIndexCurl = 1.25;
        tgt.lMidCurl = 1.25;
        tgt.lPinkyCurl = 1.25;
        tgt.lThumbSpread = 0.45;
        tgt.rShoulderZ = 0.12;
        tgt.rForearmX = -0.2;
        tgt.lEarX = 0.18;
        tgt.rEarX = 0.18;
        tgt.lShinX = -0.28 + Math.sin(t * 1.4) * 0.08;
        tgt.rShinX = -0.04;
      } else if (curEmote === 'think') {
        tgt.rShoulderZ = -0.15;
        tgt.rBicepX = -1.05;
        tgt.rBicepZ = -0.18;
        tgt.rForearmX = -1.28;
        tgt.rIndexCurl = 0.15;
        tgt.rMidCurl = 0.95;
        tgt.rPinkyCurl = 1.05;
        tgt.lForearmX = -0.35;
        tgt.headZ = 0.16;
        tgt.headY += 0.12;
        tgt.torsoX = -0.06;
        tgt.rEarZ = 0.22;
        tgt.lEarZ = -0.05;
        tgt.lEarX = -0.15;
      } else if (curEmote === 'shocked') {
        tgt.torsoX = 0.16;
        tgt.headX -= 0.14;
        tgt.rShoulderZ = -0.58;
        tgt.rBicepZ = -0.55;
        tgt.rBicepX = -0.35;
        tgt.rForearmX = -0.9;
        tgt.lShoulderZ = 0.58;
        tgt.lBicepZ = 0.55;
        tgt.lBicepX = -0.35;
        tgt.lForearmX = -0.9;
        tgt.lEarZ = 0.1;
        tgt.rEarZ = -0.1;
        tgt.lThighX = 0.14;
        tgt.rThighX = 0.14;
        tgt.lShinX = -0.25;
        tgt.rShinX = -0.25;
        tgt.hopY = sinceEmote < 0.35 ? Math.sin((sinceEmote / 0.35) * Math.PI) * 0.045 : 0;
      } else if (curEmote === 'cry') {
        const sob = Math.sin(t * 7.5) * 0.03;
        tgt.torsoX = -0.16 + Math.abs(sob);
        tgt.headX = 0.24 + sob;
        tgt.headZ = 0.06;
        tgt.lEarZ = 0.38;
        tgt.rEarZ = -0.38;
        tgt.lEarX = 0.16;
        tgt.rEarX = 0.16;
        tgt.lBicepX = -0.75;
        tgt.lForearmX = -0.7;
        tgt.lBicepZ = 0.32;
        tgt.rBicepX = -0.75;
        tgt.rForearmX = -0.7;
        tgt.rBicepZ = -0.32;
        tgt.lShinX = 0.02;
        tgt.rShinX = 0.02;
      }

      const alpha = 1 - Math.exp(-8.5 * dt);
      for (const k of Object.keys(ch)) {
        ch[k] += (tgt[k] - ch[k]) * alpha;
      }

      const b = bonesRef.current;
      applyWorldOffsets(b.Torso, ch.torsoX, ch.torsoY, ch.torsoZ);
      applyWorldOffsets(b.Bag, ch.bagX, 0, 0);
      applyWorldOffsets(b.Head, ch.headX, ch.headY, ch.headZ);
      applyWorldOffsets(b.L_Ear, ch.lEarX, 0, ch.lEarZ);
      applyWorldOffsets(b.R_Ear, ch.rEarX, 0, ch.rEarZ);

      applyWorldOffsets(b.R_Shoulder, 0, 0, ch.rShoulderZ);
      applyWorldOffsets(b.R_Bicep, ch.rBicepX, 0, ch.rBicepZ);
      applyWorldOffsets(b.R_Forearm, ch.rForearmX, 0, ch.rForearmZ);
      applyWorldOffsets(b.R_Hand, 0, 0, ch.rHandZ);
      applyWorldOffsets(b.R_Index_1, 0, 0, -ch.rIndexCurl);
      applyWorldOffsets(b.R_Middle_1, 0, 0, -ch.rMidCurl);
      applyWorldOffsets(b.R_Pinky_1, 0, 0, -ch.rPinkyCurl);
      applyWorldOffsets(b.R_Thumb_1, 0, 0, ch.rThumbSpread);

      applyWorldOffsets(b.L_Shoulder, 0, 0, ch.lShoulderZ);
      applyWorldOffsets(b.L_Bicep, ch.lBicepX, 0, ch.lBicepZ);
      applyWorldOffsets(b.L_Forearm, ch.lForearmX, 0, ch.lForearmZ);
      applyWorldOffsets(b.L_Hand, 0, 0, ch.lHandZ);
      applyWorldOffsets(b.L_Index_1, 0, 0, ch.lIndexCurl);
      applyWorldOffsets(b.L_Middle_1, 0, 0, ch.lMidCurl);
      applyWorldOffsets(b.L_Pinky_1, 0, 0, ch.lPinkyCurl);
      applyWorldOffsets(b.L_Thumb_1, 0, 0, ch.lThumbSpread);

      applyWorldOffsets(b.L_Thigh, ch.lThighX, 0, 0);
      applyWorldOffsets(b.R_Thigh, ch.rThighX, 0, 0);
      applyWorldOffsets(b.L_Shin, ch.lShinX, 0, 0);
      applyWorldOffsets(b.R_Shin, ch.rShinX, 0, 0);

      if (botRoot && baseBotY !== null) {
        botRoot.position.y = baseBotY + Math.sin(t * 2.1) * 0.01 + ch.hopY;
      }

      if (ringRef.current) {
        ringRef.current.rotation.z = t * 0.48;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const cachedVisors = visorTexCacheRef.current;

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      dracoLoader.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handleCanvasMove);
      window.removeEventListener('pointermove', handleWindowMove);
      resizeObserver.disconnect();
      controls.dispose();
      dockGeo.dispose();
      dockMat.dispose();
      collarGeo.dispose();
      collarMat.dispose();
      cushionGeo.dispose();
      cushionMat.dispose();
      ledRingGeo.dispose();
      ledRingMat.dispose();
      footGeo.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      sharedBlackMat.dispose();
      sharedWhiteMat.dispose();
      sharedOrangeMat.dispose();
      sharedFaceMat.dispose();
      cachedVisors.forEach((tex) => tex.dispose());
      cachedVisors.clear();
      Object.values(orangeMaps).forEach((t) => t.dispose());
      Object.values(blackMaps).forEach((t) => t.dispose());
      Object.values(whiteMaps).forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [loadError]);

  if (loadError) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 text-center text-xs font-mono text-[#5C5F58]">
        {loadError}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <div
        ref={containerRef}
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 94%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 94%, transparent 100%)'
        }}
        className={`w-full h-full touch-pan-y ${
          hoveringBot ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Interactive 3D OrangeBot mascot — click to react with emotes, drag to orbit 360 degrees"
      />

      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="glass-panel border border-[#141513]/20 px-4 py-2 rounded-full flex items-center gap-2 text-xs font-mono text-[#141513]">
            <Sparkles className="w-3.5 h-3.5 text-[#F08A24] animate-spin" />
            <span>WAKING ORANGEBOT... {loadProgress}%</span>
          </div>
        </div>
      )}

      {/* Centered Directly Underneath OrangeBot */}
      {ready && (
        <div className="absolute bottom-1 sm:bottom-1.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 glass-pill border border-[#141513]/20 rounded-full px-3 py-1 text-[10px] font-mono text-[#141513] whitespace-nowrap shadow-xs">
          <Move3d className="w-3 h-3 text-[#F08A24]" />
          <span className="font-semibold">DRAG 360°</span>
          <span className="text-[#9DA097]">•</span>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 font-bold hover:text-[#5C5F58] cursor-pointer"
            title="Reset 3D camera"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default OrangeBotFBXViewer;
