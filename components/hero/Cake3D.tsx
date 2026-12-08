'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

type Flavour = 'pistachio' | 'vanilla' | 'hazelnut' | 'mango';
type Palette = { cake: string; cream: string; filling: string; accent: string };

const PALETTES: Record<Flavour, Palette> = {
  pistachio: { cake: '#c9b787', cream: '#f1edda', filling: '#81965a', accent: '#728744' },
  vanilla: { cake: '#e8d0aa', cream: '#fff4e3', filling: '#f2dfc5', accent: '#ce8e9b' },
  hazelnut: { cake: '#583629', cream: '#b7794d', filling: '#39221c', accent: '#d0a16d' },
  mango: { cake: '#efc16e', cream: '#ffebbc', filling: '#f4a635', accent: '#e68b26' },
};

function makeDripGeometry() {
  const segments = 128;
  const rows = 12;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2;
      const drip = Math.pow(Math.max(0, Math.cos(angle * 11 + 0.4)), 8) * 0.27
        + Math.pow(Math.max(0, Math.cos(angle * 7 - 1.1)), 12) * 0.14;
      const y = 0.37 - v * (0.15 + drip);
      const radius = 0.93 + Math.sin(v * Math.PI) * 0.035;
      positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = row * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeRosette(colour: string, angle: number) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const a = t * Math.PI * 4;
    const r = 0.11 * (1 - t) + 0.008;
    points.push(new THREE.Vector3(Math.cos(a) * r, t * 0.14, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 40, 0.034, 7, false),
    new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.24, clearcoat: 0.65 })
  );
  mesh.position.set(Math.cos(angle) * 0.61, 0.77, Math.sin(angle) * 0.61);
  mesh.castShadow = true;
  return mesh;
}

function addCake(scene: THREE.Scene) {
  const cake = new THREE.Group();
  scene.add(cake);
  const palette = PALETTES.pistachio;
  const animatedMaterials: Array<{ material: THREE.MeshStandardMaterial; key: keyof Palette }> = [];
  const addCylinder = (
    radiusTop: number,
    radiusBottom: number,
    height: number,
    y: number,
    colour: string,
    key?: keyof Palette,
    metalness = 0
  ) => {
    const material = new THREE.MeshPhysicalMaterial({
      color: colour,
      roughness: key === 'cream' ? 0.24 : 0.58,
      metalness,
      clearcoat: key === 'cream' ? 0.6 : 0.12,
    });
    if (key) animatedMaterials.push({ material, key });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 96), material);
    mesh.position.y = y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cake.add(mesh);
    return mesh;
  };

  addCylinder(0.91, 0.94, 0.78, 0, palette.cake, 'cake');
  addCylinder(0.925, 0.925, 0.12, 0.12, palette.filling, 'filling');
  addCylinder(0.95, 0.95, 0.08, -0.31, palette.cream, 'cream');
  addCylinder(0.95, 0.95, 0.2, 0.37, palette.cream, 'cream');

  const icing = new THREE.Mesh(
    makeDripGeometry(),
    new THREE.MeshPhysicalMaterial({ color: palette.cream, roughness: 0.22, clearcoat: 0.75, side: THREE.DoubleSide })
  );
  icing.castShadow = true;
  cake.add(icing);
  animatedMaterials.push({ material: icing.material as THREE.MeshStandardMaterial, key: 'cream' });
  addCylinder(0.92, 0.94, 0.035, 0.47, palette.cream, 'cream');

  for (let i = 0; i < 7; i += 1) {
    const rosette = makeRosette(palette.cream, (i / 7) * Math.PI * 2);
    animatedMaterials.push({ material: rosette.material as THREE.MeshStandardMaterial, key: 'cream' });
    cake.add(rosette);
  }
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    const material = new THREE.MeshPhysicalMaterial({ color: i % 3 === 0 ? palette.accent : i % 3 === 1 ? '#c79a65' : palette.filling, roughness: 0.36, clearcoat: 0.3 });
    animatedMaterials.push({ material, key: i % 3 === 0 ? 'accent' : 'filling' });
    const topping = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), material);
    topping.position.set(Math.cos(angle) * 0.43, 0.8 + (i % 2) * 0.035, Math.sin(angle) * 0.43);
    topping.scale.set(0.12, 0.065, 0.075);
    topping.rotation.set(0.2, i, 0.5);
    topping.castShadow = true;
    cake.add(topping);
  }

  const gold = new THREE.MeshStandardMaterial({ color: '#c8a768', metalness: 0.58, roughness: 0.28 });
  for (const [rTop, rBottom, h, y] of [[1.08, 1.08, 0.07, -0.48], [0.62, 0.76, 0.12, -0.57]] as const) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 96), gold);
    stand.position.y = y;
    stand.castShadow = true;
    stand.receiveShadow = true;
    cake.add(stand);
  }

  return { cake, animatedMaterials };
}

export default function Cake3D({
  sceneIndex,
  progressRef,
  desktopImage,
  mobileImage,
}: {
  sceneIndex: number;
  progressRef: { current: number };
  desktopImage: string;
  mobileImage: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 1.55, 5.4);
    camera.lookAt(0, 0.1, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene.add(new THREE.AmbientLight('#fff1df', 1.35));
    const key = new THREE.DirectionalLight('#fff0d7', 2.7);
    key.position.set(3.5, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    scene.add(key);
    const fill = new THREE.PointLight('#ffe4c1', 12, 10);
    fill.position.set(-3, 1.8, -2);
    scene.add(fill);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.25, 48),
      new THREE.MeshBasicMaterial({ color: '#4e291b', transparent: true, opacity: 0.13, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.525;
    shadow.scale.set(1, 0.72, 1);
    scene.add(shadow);

    const { cake, animatedMaterials } = addCake(scene);
    cake.scale.setScalar(1.08);
    cake.position.y = -0.12;
    const resize = () => {
      const width = Math.max(canvas.clientWidth, 1);
      const height = Math.max(canvas.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    setFailed(false);
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const clock = new THREE.Clock();
    let frame = 0;
    let disposed = false;
    const targetPalette = new THREE.Color();
    const materialTargets = animatedMaterials.map(({ material, key: paletteKey }) => ({
      material,
      paletteKey,
      color: new THREE.Color(),
    }));
    let hasRendered = false;
    const draw = () => {
      if (disposed) return;
      try {
        const elapsed = clock.getElapsedTime();
        const progress = Math.min(Math.max(progressRef.current, 0), 1);
        const activeIndex = Math.min(3, Math.max(0, Math.round(progress * 3)));
        const flavour: Flavour = activeIndex === 3 && mobileQuery.matches
          ? 'mango'
          : (['pistachio', 'vanilla', 'hazelnut', 'vanilla'][activeIndex] as Flavour);
        const palette = PALETTES[flavour];

        for (const entry of materialTargets) {
          targetPalette.set(palette[entry.paletteKey]);
          entry.color.lerp(targetPalette, media.matches ? 1 : 0.045);
          entry.material.color.copy(entry.color);
        }
        const rotationTarget = media.matches ? 0 : progress * Math.PI * 1.2 + elapsed * 0.16;
        cake.rotation.y += (rotationTarget - cake.rotation.y) * (media.matches ? 0.16 : 0.055);
        cake.rotation.z += ((media.matches ? 0 : Math.sin(progress * Math.PI * 2) * 0.035) - cake.rotation.z) * 0.06;
        cake.position.y = -0.12 + (media.matches ? 0 : Math.sin(elapsed * 0.85) * 0.018);
        renderer.render(scene, camera);
        if (!hasRendered) {
          hasRendered = true;
          setReady(true);
        }
      } catch (error) {
        console.error('Unable to render the 3D hero cake:', error);
        setFailed(true);
        setReady(false);
        return;
      }
      frame = window.requestAnimationFrame(draw);
    };
    draw();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [progressRef]);

  return (
    <div className="hz-cake-renderer" data-ready={ready && !failed} data-scene={sceneIndex}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <picture className="hz-cake-fallback" aria-hidden="true">
        <source media="(max-width: 767px)" srcSet={mobileImage} />
        <img src={desktopImage} alt="" draggable={false} />
      </picture>
    </div>
  );
}
