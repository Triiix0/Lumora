import { useEffect, useRef, useState } from 'react';

export function HeroPointCloud({ fixed = false }: { fixed?: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cleanup = () => {};
    let pointerX = 0;
    let pointerY = 0;
    let scrollRatio = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRatio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    import('three')
      .then((THREE) => {
        if (!containerRef.current) return;
        const width = Math.max(320, container.clientWidth || window.innerWidth);
        const height = Math.max(320, container.clientHeight || window.innerHeight);

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        } catch {
          setFallback(true);
          return;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.setClearColor(0x000000, 0);
        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
        camera.position.set(0, 2.2, 34);

        const worldGroup = new THREE.Group();
        scene.add(worldGroup);

        // 1. Multi-depth 3D dot lattice
        const cols = 48;
        const rows = 26;
        const count = cols * rows;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const baseZ = new Float32Array(count);

        const colMuted = new THREE.Color('#52525B');
        const colBright = new THREE.Color('#D4D4D8');
        const colYellow = new THREE.Color('#FACC15');

        let idx = 0;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const nx = c / (cols - 1) - 0.5;
            const ny = r / (rows - 1) - 0.5;
            const x = nx * 46;
            const y = ny * 25;
            const ridge =
              Math.sin(nx * 6.2 + ny * 3.1) * 1.6 +
              Math.cos(nx * 10.5 - ny * 5.2) * 0.85;
            const z = ridge - 5.5;

            positions[idx * 3] = x;
            positions[idx * 3 + 1] = y;
            positions[idx * 3 + 2] = z;
            baseZ[idx] = z;

            const isAccent = (c * 13 + r * 7) % 29 === 0;
            const edgeFade = Math.max(0.15, 1 - Math.hypot(nx * 1.15, ny * 1.2));
            const chosen = isAccent ? colYellow : ridge > 1.0 ? colBright : colMuted;
            colors[idx * 3] = chosen.r * edgeFade;
            colors[idx * 3 + 1] = chosen.g * edgeFade;
            colors[idx * 3 + 2] = chosen.b * edgeFade;
            idx++;
          }
        }

        const dotGeo = new THREE.BufferGeometry();
        dotGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        dotGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const dotMat = new THREE.PointsMaterial({
          size: 0.14,
          vertexColors: true,
          transparent: true,
          opacity: 0.44,
          sizeAttenuation: true,
        });
        const points = new THREE.Points(dotGeo, dotMat);
        worldGroup.add(points);

        // 2. Centered architectural 3D wireframe polyhedron & orbital calibration ring
        const icoGeo = new THREE.IcosahedronGeometry(7.2, 1);
        const icoEdges = new THREE.EdgesGeometry(icoGeo);
        const icoWire = new THREE.LineSegments(
          icoEdges,
          new THREE.LineBasicMaterial({ color: '#3F3F46', transparent: true, opacity: 0.28 })
        );
        icoWire.position.set(0, 0.2, -3);
        worldGroup.add(icoWire);

        // Precision outer yellow ring
        const ringGeo = new THREE.TorusGeometry(10.8, 0.035, 8, 96);
        const ringWire = new THREE.LineSegments(
          new THREE.EdgesGeometry(ringGeo),
          new THREE.LineBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.2 })
        );
        ringWire.rotation.x = Math.PI * 0.38;
        ringWire.position.set(0, 0, -4);
        worldGroup.add(ringWire);

        // 3. Flanking architectural 3D wireframe prisms for cursor parallax depth
        const frameA = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(7.5, 5.2, 1.4)),
          new THREE.LineBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.16 })
        );
        frameA.position.set(-14.5, 3.8, -6);
        worldGroup.add(frameA);

        const frameB = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(6.4, 8.2, 1.4)),
          new THREE.LineBasicMaterial({ color: '#71717A', transparent: true, opacity: 0.22 })
        );
        frameB.position.set(14.8, -3.2, -5);
        worldGroup.add(frameB);

        const onResize = () => {
          if (!containerRef.current) return;
          const w = Math.max(320, containerRef.current.clientWidth || window.innerWidth);
          const h = Math.max(320, containerRef.current.clientHeight || window.innerHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        const reduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let raf = 0;
        let t = 0;
        let smoothPX = 0;
        let smoothPY = 0;
        let smoothScroll = 0;

        const tick = () => {
          raf = requestAnimationFrame(tick);
          if (!reduced) t += 0.008;

          smoothPX += (pointerX - smoothPX) * 0.06;
          smoothPY += (pointerY - smoothPY) * 0.06;
          smoothScroll += (scrollRatio - smoothScroll) * 0.08;

          // Cursor-reactive camera & 3D world parallax
          camera.position.x = smoothPX * 3.2;
          camera.position.y = 2.2 - smoothPY * 2.1 - smoothScroll * 6.5;
          camera.lookAt(0, -smoothScroll * 5.2, -3);

          worldGroup.rotation.y = smoothPX * 0.14 + t * 0.04;
          worldGroup.rotation.x = smoothPY * 0.08 + smoothScroll * 0.22;

          icoWire.rotation.y = t * 0.18 + smoothPX * 0.35;
          icoWire.rotation.x = t * 0.11 + smoothPY * 0.25;

          ringWire.rotation.z = t * 0.14 - smoothPX * 0.25;
          ringWire.rotation.y = smoothPX * 0.2;

          frameA.rotation.y = 0.28 + smoothPX * 0.32 + Math.sin(t) * 0.08;
          frameA.rotation.x = -0.18 + smoothPY * 0.22;
          frameB.rotation.y = -0.32 + smoothPX * 0.35 - Math.cos(t * 0.8) * 0.08;
          frameB.rotation.x = 0.15 + smoothPY * 0.22;

          const posAttr = dotGeo.getAttribute('position');
          for (let i = 0; i < count; i++) {
            const x = positions[i * 3];
            const y = positions[i * 3 + 1];
            const wave = Math.sin(x * 0.24 + t * 1.4) * Math.cos(y * 0.28 + t) * 0.45;
            posAttr.setZ(i, baseZ[i] + wave);
          }
          posAttr.needsUpdate = true;

          renderer.render(scene, camera);
        };

        tick();

        cleanup = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener('resize', onResize);
          dotGeo.dispose();
          dotMat.dispose();
          icoGeo.dispose();
          icoEdges.dispose();
          ringGeo.dispose();
          renderer.dispose();
        };
      })
      .catch(() => setFallback(true));

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      cleanup();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${
        fixed ? 'fixed inset-0 z-0' : 'absolute inset-0'
      } overflow-hidden flex items-center justify-center`}
    >
      {fallback ? (
        <svg
          className="h-[520px] w-[900px] opacity-20"
          viewBox="0 0 900 520"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <pattern id="lumora-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.1" fill="#E4E4E7" />
            </pattern>
          </defs>
          <rect width="900" height="520" fill="url(#lumora-dot-grid)" />
        </svg>
      ) : (
        <div ref={containerRef} className="h-full w-full opacity-90" />
      )}
    </div>
  );
}
