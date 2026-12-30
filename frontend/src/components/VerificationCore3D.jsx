import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

function getThemeColors(caseItem) {
  if (!caseItem || !caseItem.analyzed) {
    return {
      primary: 0xf97316,
      secondary: 0xa1a1aa,
      accent: 0xf97316,
      cssHex: '#F97316',
      label: 'Awaiting Verification',
    };
  }
  if (caseItem.finding_count === 0) {
    return {
      primary: 0x10b981,
      secondary: 0x34d399,
      accent: 0x10b981,
      cssHex: '#10B981',
      label: 'Clean Lattice · 0 Conflicts',
    };
  }
  if (caseItem.highest_severity === 'HIGH') {
    return {
      primary: 0xf43f5e,
      secondary: 0xf97316,
      accent: 0xf43f5e,
      cssHex: '#F43F5E',
      label: 'High Conflict Signal',
    };
  }
  return {
    primary: 0xf59e0b,
    secondary: 0xf97316,
    accent: 0xf59e0b,
    cssHex: '#F59E0B',
    label: 'Medium Discrepancy Signal',
  };
}

function SvgFallback({ caseItem, expanded }) {
  const theme = getThemeColors(caseItem);
  const passages = caseItem?.passages || [];
  const findings = caseItem?.findings || [];
  const size = expanded ? 220 : 88;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.36;

  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={theme.cssHex}
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.55}
          fill={theme.cssHex}
          fillOpacity="0.08"
          stroke={theme.cssHex}
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        {passages.map((p, idx) => {
          const angle = (idx / Math.max(passages.length, 1)) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(angle) * r;
          const py = cy + Math.sin(angle) * r;
          const isCited = findings.some((f) => f.evidence.passage_id === p.passage_id);
          return (
            <g key={p.passage_id}>
              {isCited && (
                <line
                  x1={cx}
                  y1={cy}
                  x2={px}
                  y2={py}
                  stroke={theme.cssHex}
                  strokeWidth="1.5"
                  strokeOpacity="0.85"
                />
              )}
              <circle
                cx={px}
                cy={py}
                r={isCited ? (expanded ? 6 : 4) : (expanded ? 4 : 3)}
                fill={isCited ? theme.cssHex : '#A1A1AA'}
              />
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={expanded ? 7 : 4.5} fill={theme.cssHex} />
      </svg>
    </div>
  );
}

export default function VerificationCore3D({
  caseItem,
  activeFindingId,
  expanded = false,
  className = '',
}) {
  const containerRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Store latest drag/parallax state without triggering React re-renders
  const interactionRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetRotX: 0.25,
    targetRotY: 0,
    parallaxX: 0,
    parallaxY: 0,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || webglFailed) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || (expanded ? 420 : 124);
    const height = container.clientHeight || (expanded ? 240 : 112);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, expanded ? 4.4 : 3.9);

    const theme = getThemeColors(caseItem);
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const disposables = [];
    const track = (obj) => {
      disposables.push(obj);
      return obj;
    };

    // 1. Outer wireframe icosahedron lattice
    const icoGeo = track(new THREE.IcosahedronGeometry(1.18, 1));
    const icoWire = track(new THREE.WireframeGeometry(icoGeo));
    const icoMat = track(
      new THREE.LineBasicMaterial({
        color: theme.primary,
        transparent: true,
        opacity: caseItem?.analyzed ? 0.34 : 0.22,
      })
    );
    const icoMesh = new THREE.LineSegments(icoWire, icoMat);
    rootGroup.add(icoMesh);

    // 2. Inner equatorial orbit ring
    const ringGeo = track(new THREE.TorusGeometry(1.42, 0.008, 8, 96));
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: theme.secondary,
        transparent: true,
        opacity: 0.28,
      })
    );
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.42;
    rootGroup.add(ringMesh);

    // 3. Central verification core
    const coreGeo = track(new THREE.OctahedronGeometry(0.24, 1));
    const coreMat = track(
      new THREE.MeshBasicMaterial({
        color: theme.accent,
        transparent: true,
        opacity: 0.85,
      })
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    const haloGeo = track(new THREE.SphereGeometry(0.38, 16, 16));
    const haloMat = track(
      new THREE.MeshBasicMaterial({
        color: theme.accent,
        transparent: true,
        opacity: 0.16,
      })
    );
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    rootGroup.add(haloMesh);

    // 4. Nodes for each source passage & citation links
    const passages = caseItem?.passages || [];
    const findings = caseItem?.findings || [];
    const activeFinding = findings.find((f) => f.finding_id === activeFindingId) || findings[0];
    const citedPassageIds = new Set(findings.map((f) => f.evidence.passage_id));
    const activePassageId = activeFinding?.evidence?.passage_id;

    const pulsingNodes = [];
    const passageNodeGeo = track(new THREE.SphereGeometry(0.085, 16, 16));
    const activeNodeGeo = track(new THREE.SphereGeometry(0.125, 16, 16));
    const mutedNodeMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xa1a1aa,
        transparent: true,
        opacity: 0.72,
      })
    );
    const cleanNodeMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.9,
      })
    );
    const conflictNodeMat = track(
      new THREE.MeshBasicMaterial({
        color: theme.primary,
        transparent: true,
        opacity: 0.98,
      })
    );

    const orbitRadius = 1.42;
    passages.forEach((p, idx) => {
      const angle = (idx / Math.max(passages.length, 1)) * Math.PI * 2 + 0.4;
      const elevation = Math.sin(idx * 2.1 + 0.6) * 0.52;
      const px = Math.cos(angle) * orbitRadius;
      const pz = Math.sin(angle) * orbitRadius;
      const py = elevation;

      const isActiveCited = p.passage_id === activePassageId;
      const isCited = citedPassageIds.has(p.passage_id);
      const isClean = caseItem?.analyzed && caseItem.finding_count === 0;

      const nodeMesh = new THREE.Mesh(
        isActiveCited ? activeNodeGeo : passageNodeGeo,
        isCited ? conflictNodeMat : isClean ? cleanNodeMat : mutedNodeMat
      );
      nodeMesh.position.set(px, py, pz);
      rootGroup.add(nodeMesh);

      if (isActiveCited || isCited) {
        pulsingNodes.push(nodeMesh);

        // Glowing citation link line to central core
        const lineGeo = track(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(px, py, pz),
          ])
        );
        const lineMat = track(
          new THREE.LineBasicMaterial({
            color: isActiveCited ? theme.primary : theme.secondary,
            transparent: true,
            opacity: isActiveCited ? 0.95 : 0.45,
          })
        );
        const line = new THREE.Line(lineGeo, lineMat);
        rootGroup.add(line);

        // Node outer pulse ring
        const nodeHaloGeo = track(new THREE.SphereGeometry(0.18, 12, 12));
        const nodeHaloMat = track(
          new THREE.MeshBasicMaterial({
            color: theme.primary,
            transparent: true,
            opacity: isActiveCited ? 0.28 : 0.14,
          })
        );
        const nodeHalo = new THREE.Mesh(nodeHaloGeo, nodeHaloMat);
        nodeHalo.position.set(px, py, pz);
        rootGroup.add(nodeHalo);
        pulsingNodes.push(nodeHalo);
      } else if (isClean) {
        const lineGeo = track(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(px, py, pz),
          ])
        );
        const lineMat = track(
          new THREE.LineBasicMaterial({
            color: 0x10b981,
            transparent: true,
            opacity: 0.35,
          })
        );
        rootGroup.add(new THREE.Line(lineGeo, lineMat));
      }
    });

    // Pointer interaction for smooth drag rotation & mouse parallax
    const dom = renderer.domElement;
    dom.style.cursor = expanded ? 'grab' : 'pointer';

    const onPointerDown = (e) => {
      interactionRef.current.dragging = true;
      interactionRef.current.lastX = e.clientX;
      interactionRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        interactionRef.current.parallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.35;
        interactionRef.current.parallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.25;
      }
      if (!interactionRef.current.dragging) return;
      const dx = e.clientX - interactionRef.current.lastX;
      const dy = e.clientY - interactionRef.current.lastY;
      interactionRef.current.targetRotY += dx * 0.01;
      interactionRef.current.targetRotX += dy * 0.008;
      interactionRef.current.lastX = e.clientX;
      interactionRef.current.lastY = e.clientY;
    };

    const onPointerUp = () => {
      interactionRef.current.dragging = false;
      dom.style.cursor = expanded ? 'grab' : 'pointer';
    };

    const onPointerLeave = () => {
      interactionRef.current.dragging = false;
      interactionRef.current.parallaxX = 0;
      interactionRef.current.parallaxY = 0;
      dom.style.cursor = expanded ? 'grab' : 'pointer';
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for clean responsive sizing
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // Animation loop (60fps, calm motion)
    let rafId;
    const isHigh = caseItem?.analyzed && caseItem.highest_severity === 'HIGH';
    const isMedium = caseItem?.analyzed && caseItem.highest_severity === 'MEDIUM';
    const pulseSpeed = isHigh ? 3.8 : isMedium ? 2.4 : 1.3;
    const startTime = performance.now();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const t = (now - startTime) * 0.001;

      if (!interactionRef.current.dragging) {
        interactionRef.current.targetRotY += isHigh ? 0.005 : 0.0032;
      }

      rootGroup.rotation.y +=
        (interactionRef.current.targetRotY + interactionRef.current.parallaxX - rootGroup.rotation.y) *
        0.08;
      rootGroup.rotation.x +=
        (interactionRef.current.targetRotX + interactionRef.current.parallaxY - rootGroup.rotation.x) *
        0.08;

      ringMesh.rotation.z = t * 0.18;
      coreMesh.rotation.y = -t * 0.45;

      const pulse = 1 + Math.sin(t * pulseSpeed) * (isHigh ? 0.22 : 0.1);
      haloMesh.scale.setScalar(pulse);
      pulsingNodes.forEach((node, idx) => {
        const p = 1 + Math.sin(t * pulseSpeed + idx * 0.6) * (isHigh ? 0.18 : 0.1);
        node.scale.setScalar(p);
      });

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      disposables.forEach((d) => {
        if (typeof d.dispose === 'function') d.dispose();
      });
      renderer.dispose();
    };
  }, [caseItem?.case_id, caseItem?.analyzed, caseItem?.highest_severity, caseItem?.finding_count, activeFindingId, expanded, webglFailed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (webglFailed) {
    return (
      <div className={className}>
        <SvgFallback caseItem={caseItem} expanded={expanded} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`select-none touch-none ${className}`}
      aria-label="Interactive 3D Evidence Network"
    />
  );
}
