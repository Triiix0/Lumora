import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

type LayerId = 'dom' | 'contrast' | 'viewports';

const LAYERS: Array<{
  id: LayerId;
  label: string;
  summary: string;
  readout: string;
}> = [
  {
    id: 'dom',
    label: 'DOM Tree',
    summary: 'Evaluates live rendered nodes, headings, landmarks, and ARIA states.',
    readout: '418 nodes · 1 H1 · lang="en"',
  },
  {
    id: 'contrast',
    label: 'Contrast & Focus',
    summary: 'Measures sRGB luminance pairs and traces keyboard tab-order stops.',
    readout: '16 pairs · 24 tab stops · 0 traps',
  },
  {
    id: 'viewports',
    label: 'Viewport Bounds',
    summary: 'Checks horizontal scroll overflow across 1440px, 768px, and 390px widths.',
    readout: '1440 / 768 / 390 · 0 overflow',
  },
];

export function Hero3DCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeLayer, setActiveLayer] = useState<LayerId>('contrast');
  const [exploded, setExploded] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    activeLayer: 'contrast' as LayerId,
    exploded: true,
    targetRx: 0.42,
    targetRy: -0.48,
    pulseAt: 0,
  });

  useEffect(() => {
    stateRef.current.activeLayer = activeLayer;
    stateRef.current.exploded = exploded;
    stateRef.current.pulseAt = performance.now();
  }, [activeLayer, exploded]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let frameId = 0;
    let cleanup = () => {};

    import('three')
      .then((THREE) => {
        if (!mountRef.current) return;

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch {
          setWebglFailed(true);
          return;
        }

        const width = container.clientWidth || 520;
        const height = container.clientHeight || 360;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
        camera.position.set(0, 0.25, 6.2);

        const rig = new THREE.Group();
        scene.add(rig);

        const makeFrame = (w: number, h: number, color: number, opacity: number) => {
          const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 0.04));
          const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
          return new THREE.LineSegments(geo, mat);
        };

        // Layer 0: DOM Wireframe Grid Plate
        const domGroup = new THREE.Group();
        const domPlate = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 2.1),
          new THREE.MeshBasicMaterial({
            color: 0x18181b,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
          })
        );
        domGroup.add(domPlate);
        domGroup.add(makeFrame(3.2, 2.1, 0x71717a, 0.75));
        const grid = new THREE.GridHelper(3.0, 8, 0x3f3f46, 0x27272a);
        grid.rotation.x = Math.PI / 2;
        grid.scale.set(1, 1, 0.66);
        domGroup.add(grid);
        rig.add(domGroup);

        // Layer 1: Contrast & Focus Path (Signal Yellow)
        const contrastGroup = new THREE.Group();
        const contrastPlate = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 2.1),
          new THREE.MeshBasicMaterial({
            color: 0x111114,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
          })
        );
        contrastGroup.add(contrastPlate);
        const contrastFrame = makeFrame(3.2, 2.1, 0xfacc15, 0.95);
        contrastGroup.add(contrastFrame);

        const nodePositions = [
          [-1.1, 0.65, 0.04],
          [-0.25, 0.65, 0.04],
          [0.95, 0.35, 0.04],
          [-0.8, -0.15, 0.04],
          [0.45, -0.55, 0.04],
        ] as const;

        const pathPoints = nodePositions.map(([x, y, z]) => new THREE.Vector3(x, y, z));
        const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPoints);
        const pathLine = new THREE.Line(
          pathGeo,
          new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 })
        );
        contrastGroup.add(pathLine);

        const cubeGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
        const cubeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        for (const [x, y, z] of nodePositions) {
          const marker = new THREE.Mesh(cubeGeo, cubeMat);
          marker.position.set(x, y, z);
          contrastGroup.add(marker);
        }

        const scanBeam = new THREE.Mesh(
          new THREE.PlaneGeometry(3.16, 0.035),
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
          })
        );
        scanBeam.position.z = 0.06;
        contrastGroup.add(scanBeam);
        rig.add(contrastGroup);

        // Layer 2: Multi-Viewport Nested Frames
        const viewportGroup = new THREE.Group();
        viewportGroup.add(makeFrame(3.2, 2.1, 0xfafafa, 0.9));
        viewportGroup.add(makeFrame(1.9, 1.85, 0xa1a1aa, 0.75));
        viewportGroup.add(makeFrame(0.95, 1.65, 0xfacc15, 0.9));
        rig.add(viewportGroup);

        const layerMap: Record<LayerId, InstanceType<typeof THREE.Group>> = {
          dom: domGroup,
          contrast: contrastGroup,
          viewports: viewportGroup,
        };

        const handleResize = () => {
          if (!container) return;
          const w = container.clientWidth || 520;
          const h = container.clientHeight || 360;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };

        const resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);

        const startTime = performance.now();
        const animate = (now: number) => {
          frameId = requestAnimationFrame(animate);
          const t = (now - startTime) * 0.001;
          const st = stateRef.current;

          const baseRy = st.targetRy + Math.sin(t * 0.45) * 0.08;
          const baseRx = st.targetRx + Math.cos(t * 0.35) * 0.04;

          rig.rotation.y += (baseRy - rig.rotation.y) * 0.08;
          rig.rotation.x += (baseRx - rig.rotation.x) * 0.08;

          const spread = st.exploded ? 1.1 : 0.28;
          domGroup.position.z += (-spread - domGroup.position.z) * 0.1;
          contrastGroup.position.z += (0 - contrastGroup.position.z) * 0.1;
          viewportGroup.position.z += (spread - viewportGroup.position.z) * 0.1;

          for (const key of ['dom', 'contrast', 'viewports'] as const) {
            const g = layerMap[key];
            const isActive = key === st.activeLayer;
            const targetScale = isActive ? 1.05 : 0.96;
            g.scale.x += (targetScale - g.scale.x) * 0.1;
            g.scale.y += (targetScale - g.scale.y) * 0.1;
          }

          scanBeam.position.y = Math.sin(t * 1.4) * 0.92;
          renderer.render(scene, camera);
        };

        frameId = requestAnimationFrame(animate);

        cleanup = () => {
          cancelAnimationFrame(frameId);
          resizeObserver.disconnect();
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        };
      })
      .catch(() => {
        setWebglFailed(true);
      });

    return () => cleanup();
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    stateRef.current.targetRy = -0.48 + nx * 0.72;
    stateRef.current.targetRx = 0.42 + ny * 0.48;
  };

  const handlePointerLeave = () => {
    stateRef.current.targetRy = -0.48;
    stateRef.current.targetRx = 0.42;
  };

  const currentInfo = LAYERS.find((l) => l.id === activeLayer) ?? LAYERS[1];

  return (
    <div data-ui="true" className="ui-panel overflow-hidden">
      <div className="px-4 py-3 bg-[#09090B] ui-bottom-divider flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#FAFAFA]">
          Interactive 3D Inspection Stack
        </span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => setExploded((prev) => !prev)}
          className="px-2.5 py-1 rounded bg-[#18181B] text-[13px] font-medium text-[#E4E4E7] hover:bg-[#27272A] transition-colors"
        >
          {exploded ? 'Compact stack' : 'Expand layers'}
        </motion.button>
      </div>

      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={() => setExploded((prev) => !prev)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExploded((prev) => !prev);
          }
        }}
        aria-label="Interactive 3D accessibility layer viewer. Move pointer to orbit and click to toggle layer spacing."
        className="relative h-[280px] sm:h-[320px] w-full bg-[#09090B] cursor-grab active:cursor-grabbing select-none overflow-hidden"
      >
        {webglFailed ? (
          <div className="h-full flex items-center justify-center p-6">
            <div className="space-y-2 w-full max-w-[300px]">
              {LAYERS.map((layer) => (
                <div
                  key={layer.id}
                  className={`p-3 rounded border ${
                    layer.id === activeLayer
                      ? 'border-[#FACC15] bg-[#18181B] text-[#FAFAFA]'
                      : 'border-[#27272A] bg-[#111114] text-[#A1A1AA]'
                  }`}
                >
                  <div className="text-[13px] font-semibold">{layer.label}</div>
                  <div className="text-[13px]">{layer.readout}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div ref={mountRef} className="h-full w-full" />
        )}

        <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[13px] text-[#A1A1AA]">
          <span>Move pointer to rotate</span>
          <span>Click stage to {exploded ? 'compact' : 'expand'}</span>
        </div>
      </div>

      <div className="p-4 bg-[#111114] space-y-4 border-t border-[#27272A]">
        <div className="grid grid-cols-3 gap-2">
          {LAYERS.map((layer) => {
            const active = layer.id === activeLayer;
            return (
              <motion.button
                key={layer.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setActiveLayer(layer.id)}
                className={`relative px-3 py-2 rounded text-[13px] font-medium text-left transition-colors ${
                  active ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hero-3d-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded bg-[#18181B] border border-[#27272A]"
                  />
                )}
                <span className="relative z-10 block truncate">{layer.label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
          <span className="text-[#E4E4E7]">{currentInfo.summary}</span>
          <code className="font-mono text-[#FACC15] shrink-0">{currentInfo.readout}</code>
        </div>
      </div>
    </div>
  );
}
