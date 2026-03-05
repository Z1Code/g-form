"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function DimensionLines({ opacity, visible }: { opacity: number; visible: boolean }) {
  const groupRef = useRef<THREE.Group>(null);

  const lines = useMemo(() => {
    const leftGeo = new THREE.BufferGeometry();
    leftGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-2.5, -2.5, 0, -2.5, 2.5, 0], 3)
    );

    const bottomGeo = new THREE.BufferGeometry();
    bottomGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-2, -2.5, -2, 4, -2.5, -2], 3)
    );

    return { leftGeo, bottomGeo };
  }, []);

  return (
    <group ref={groupRef} visible={visible}>
      <lineSegments geometry={lines.leftGeo}>
        <lineBasicMaterial color="#C4A265" transparent opacity={opacity} />
      </lineSegments>
      <lineSegments geometry={lines.bottomGeo}>
        <lineBasicMaterial color="#C4A265" transparent opacity={opacity} />
      </lineSegments>
    </group>
  );
}

interface BuildingProps {
  progress: number;
}

export default function Building({ progress }: BuildingProps) {
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  // Geometries
  const mainGeo = useMemo(() => new THREE.BoxGeometry(4, 5, 3), []);
  const mainEdges = useMemo(() => new THREE.EdgesGeometry(mainGeo), [mainGeo]);

  const wingGeo = useMemo(() => new THREE.BoxGeometry(2, 3.5, 3), []);
  const wingEdges = useMemo(() => new THREE.EdgesGeometry(wingGeo), [wingGeo]);

  const topGeo = useMemo(() => new THREE.BoxGeometry(3.2, 2, 2.4), []);
  const topEdges = useMemo(() => new THREE.EdgesGeometry(topGeo), [topGeo]);

  const terraceGeo = useMemo(
    () => new THREE.BoxGeometry(4.4, 0.15, 3.4),
    []
  );
  const terraceEdges = useMemo(
    () => new THREE.EdgesGeometry(terraceGeo),
    [terraceGeo]
  );

  const balconyGeo = useMemo(
    () => new THREE.BoxGeometry(1.2, 0.1, 0.8),
    []
  );

  const windowGeo = useMemo(() => new THREE.BoxGeometry(0.7, 1.0, 0.05), []);

  const columnGeo = useMemo(
    () => new THREE.CylinderGeometry(0.06, 0.06, 3.5, 8),
    []
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    timeRef.current += delta;

    // Gentle rotation in 3D mode
    const targetRotY = progress * Math.PI * 0.18;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotY + Math.sin(timeRef.current * 0.3) * 0.02 * progress,
      0.05
    );
  });

  const p = progress;
  const scaleY = THREE.MathUtils.lerp(0.005, 1, Math.pow(p, 0.6));
  const wireOpacity = THREE.MathUtils.lerp(0.8, 0.15, p);
  const solidOpacity = THREE.MathUtils.lerp(0, 0.92, Math.pow(p, 0.8));
  const wireColor = "#C4A265";
  const wireColorLight = "#D4CFC8";

  // Window positions on front face
  const frontWindows: [number, number, number][] = [
    [-1.2, 0.8, 1.53],
    [-0.2, 0.8, 1.53],
    [0.8, 0.8, 1.53],
    [-1.2, -0.6, 1.53],
    [-0.2, -0.6, 1.53],
    [0.8, -0.6, 1.53],
  ];

  // Window positions on side face
  const sideWindows: [number, number, number][] = [
    [2.03, 0.8, 0.6],
    [2.03, 0.8, -0.6],
    [2.03, -0.6, 0.6],
    [2.03, -0.6, -0.6],
  ];

  return (
    <group
      ref={groupRef}
      scale={[1, scaleY, 1]}
      position={[0, -2.5 + p * 2.5, 0]}
    >
      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.51, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial
          color="#F0EDE8"
          transparent
          opacity={0.6}
        />
      </mesh>

      {/* Grid */}
      <gridHelper
        args={[30, 60, "#E0DDD8", "#EEEBE6"]}
        position={[0, -2.5, 0]}
      />

      {/* Main body */}
      <mesh geometry={mainGeo}>
        <meshPhysicalMaterial
          color="#F5F0EB"
          roughness={0.85}
          metalness={0.02}
          transparent
          opacity={solidOpacity}
        />
      </mesh>
      <lineSegments geometry={mainEdges}>
        <lineBasicMaterial
          color={wireColor}
          transparent
          opacity={wireOpacity}
        />
      </lineSegments>

      {/* Wing */}
      <group position={[3, -0.75, 0]}>
        <mesh geometry={wingGeo}>
          <meshPhysicalMaterial
            color="#EDE8E0"
            roughness={0.85}
            metalness={0.02}
            transparent
            opacity={solidOpacity}
          />
        </mesh>
        <lineSegments geometry={wingEdges}>
          <lineBasicMaterial
            color={wireColor}
            transparent
            opacity={wireOpacity}
          />
        </lineSegments>
      </group>

      {/* Top floor (recessed) */}
      <group position={[0, 3.5, 0]}>
        <mesh geometry={topGeo}>
          <meshPhysicalMaterial
            color="#F8F5F0"
            roughness={0.8}
            metalness={0.03}
            transparent
            opacity={solidOpacity}
          />
        </mesh>
        <lineSegments geometry={topEdges}>
          <lineBasicMaterial
            color={wireColorLight}
            transparent
            opacity={wireOpacity}
          />
        </lineSegments>
      </group>

      {/* Terrace slab */}
      <group position={[0, 2.5, 0]}>
        <mesh geometry={terraceGeo}>
          <meshPhysicalMaterial
            color="#E8E3DB"
            roughness={0.75}
            metalness={0.05}
            transparent
            opacity={solidOpacity}
          />
        </mesh>
        <lineSegments geometry={terraceEdges}>
          <lineBasicMaterial
            color={wireColor}
            transparent
            opacity={wireOpacity}
          />
        </lineSegments>
      </group>

      {/* Balconies */}
      {[
        [1.5, 2.5, 1.9],
        [-0.5, 2.5, 1.9],
      ].map((pos, i) => (
        <mesh
          key={`balcony-${i}`}
          geometry={balconyGeo}
          position={pos as [number, number, number]}
        >
          <meshPhysicalMaterial
            color="#D8D3CB"
            roughness={0.7}
            metalness={0.08}
            transparent
            opacity={solidOpacity * 0.9}
          />
        </mesh>
      ))}

      {/* Front windows */}
      {frontWindows.map((pos, i) => (
        <mesh key={`fw-${i}`} geometry={windowGeo} position={pos}>
          <meshPhysicalMaterial
            color="#B8C4D0"
            roughness={0.1}
            metalness={0.3}
            transparent
            opacity={solidOpacity * 0.7}
          />
        </mesh>
      ))}

      {/* Side windows */}
      {sideWindows.map((pos, i) => (
        <mesh
          key={`sw-${i}`}
          geometry={windowGeo}
          position={pos}
          rotation={[0, Math.PI / 2, 0]}
        >
          <meshPhysicalMaterial
            color="#B8C4D0"
            roughness={0.1}
            metalness={0.3}
            transparent
            opacity={solidOpacity * 0.7}
          />
        </mesh>
      ))}

      {/* Entrance columns */}
      {[-0.6, 0.6].map((x, i) => (
        <mesh
          key={`col-${i}`}
          geometry={columnGeo}
          position={[x, -0.75, 1.7]}
        >
          <meshPhysicalMaterial
            color="#D4CFC8"
            roughness={0.6}
            metalness={0.1}
            transparent
            opacity={solidOpacity * 0.8}
          />
        </mesh>
      ))}

      {/* Entrance canopy */}
      <mesh position={[0, 0.95, 1.9]}>
        <boxGeometry args={[1.8, 0.08, 0.6]} />
        <meshPhysicalMaterial
          color="#C4A265"
          roughness={0.5}
          metalness={0.15}
          transparent
          opacity={solidOpacity * 0.85}
        />
      </mesh>

      {/* Dimension lines (visible in 2D mode) */}
      <DimensionLines opacity={(1 - p * 2) * 0.3} visible={p < 0.5} />
    </group>
  );
}
