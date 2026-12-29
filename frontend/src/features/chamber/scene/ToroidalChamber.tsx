import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CHAMBER_GEOMETRY } from "../chamberTelemetry";

const { majorRadius, vesselTubeRadius, coilTubeRadius, tfCoilCount, portCount } =
  CHAMBER_GEOMETRY;

/**
 * Stylized toroidal plasma research chamber assembly.
 * Inspired by tokamak vacuum vessels with TF coils, PF rings, central solenoid,
 * diagnostic ports, and a recessed scientific pedestal.
 */
export function ToroidalChamber() {
  const geometries = useMemo(() => {
    const vesselOuter = new THREE.TorusGeometry(majorRadius, vesselTubeRadius, 32, 96);
    vesselOuter.rotateX(Math.PI / 2);

    const vesselInnerRib = new THREE.TorusGeometry(
      majorRadius,
      vesselTubeRadius * 1.015,
      16,
      96
    );
    vesselInnerRib.rotateX(Math.PI / 2);

    // D-inspired TF coil profile built from a torus ring rotated vertically
    const tfCoil = new THREE.TorusGeometry(coilTubeRadius, 0.085, 16, 48);
    const tfCoilTrim = new THREE.TorusGeometry(coilTubeRadius * 1.05, 0.025, 10, 48);

    // Poloidal field (PF) horizontal coils
    const pfOuterUpper = new THREE.TorusGeometry(majorRadius + 1.48, 0.075, 14, 96);
    pfOuterUpper.rotateX(Math.PI / 2);
    const pfInnerUpper = new THREE.TorusGeometry(majorRadius - 0.92, 0.06, 12, 72);
    pfInnerUpper.rotateX(Math.PI / 2);

    // Central solenoid assembly
    const solenoidCore = new THREE.CylinderGeometry(0.92, 0.92, 3.0, 40);
    const solenoidRing = new THREE.TorusGeometry(0.96, 0.055, 12, 48);
    solenoidRing.rotateX(Math.PI / 2);
    const solenoidCap = new THREE.CylinderGeometry(1.16, 1.08, 0.22, 40);

    // Diagnostic port collars
    const portCollar = new THREE.CylinderGeometry(0.32, 0.36, 0.56, 24);
    portCollar.rotateZ(Math.PI / 2);
    const portGlass = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 24);
    portGlass.rotateZ(Math.PI / 2);

    // Support pedestal and legs
    const pedestalBase = new THREE.CylinderGeometry(4.35, 4.65, 0.22, 64);
    const pedestalRing = new THREE.TorusGeometry(4.1, 0.04, 12, 96);
    pedestalRing.rotateX(Math.PI / 2);
    const supportStrut = new THREE.BoxGeometry(0.18, 1.5, 0.28);

    return {
      vesselOuter,
      vesselInnerRib,
      tfCoil,
      tfCoilTrim,
      pfOuterUpper,
      pfInnerUpper,
      solenoidCore,
      solenoidRing,
      solenoidCap,
      portCollar,
      portGlass,
      pedestalBase,
      pedestalRing,
      supportStrut,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  const tfAngles = useMemo(
    () => Array.from({ length: tfCoilCount }, (_, i) => (i / tfCoilCount) * Math.PI * 2),
    []
  );

  const portAngles = useMemo(
    () =>
      Array.from({ length: portCount }, (_, i) => (i / portCount) * Math.PI * 2 + Math.PI / 4),
    []
  );

  const solenoidRingHeights = [-1.15, -0.7, -0.23, 0.23, 0.7, 1.15];

  return (
    <group name="toroidal-chamber">
      {/* Translucent tinted vacuum vessel cutaway shell */}
      <mesh geometry={geometries.vesselOuter} renderOrder={2}>
        <meshPhysicalMaterial
          color="#162233"
          metalness={0.55}
          roughness={0.28}
          transparent
          opacity={0.18}
          depthWrite={false}
          side={THREE.DoubleSide}
          clearcoat={0.6}
          clearcoatRoughness={0.25}
        />
      </mesh>

      {/* Subtle structural wireframe ribs on vacuum vessel */}
      <mesh geometry={geometries.vesselInnerRib}>
        <meshBasicMaterial
          color="#26384f"
          wireframe
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>

      {/* Toroidal Field (TF) coils */}
      {tfAngles.map((angle, idx) => (
        <group key={`tf-${idx}`} rotation={[0, angle, 0]}>
          <group position={[majorRadius, 0, 0]}>
            <mesh geometry={geometries.tfCoil} castShadow receiveShadow>
              <meshStandardMaterial
                color="#1c2736"
                metalness={0.82}
                roughness={0.32}
              />
            </mesh>
            <mesh geometry={geometries.tfCoilTrim}>
              <meshStandardMaterial
                color="#334a66"
                metalness={0.75}
                roughness={0.25}
                emissive="#0ea5e9"
                emissiveIntensity={0.08}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Poloidal Field (PF) horizontal coil rings */}
      {[1.18, -1.18].map((y, idx) => (
        <mesh
          key={`pf-out-${idx}`}
          geometry={geometries.pfOuterUpper}
          position={[0, y, 0]}
        >
          <meshStandardMaterial color="#1f2d40" metalness={0.85} roughness={0.3} />
        </mesh>
      ))}
      {[1.42, -1.42].map((y, idx) => (
        <mesh
          key={`pf-in-${idx}`}
          geometry={geometries.pfInnerUpper}
          position={[0, y, 0]}
        >
          <meshStandardMaterial color="#25364d" metalness={0.8} roughness={0.28} />
        </mesh>
      ))}

      {/* Central solenoid column */}
      <group name="central-solenoid">
        <mesh geometry={geometries.solenoidCore} castShadow receiveShadow>
          <meshStandardMaterial color="#131c28" metalness={0.88} roughness={0.34} />
        </mesh>
        {solenoidRingHeights.map((y, idx) => (
          <mesh
            key={`sol-ring-${idx}`}
            geometry={geometries.solenoidRing}
            position={[0, y, 0]}
          >
            <meshStandardMaterial
              color="#2c3e54"
              metalness={0.86}
              roughness={0.26}
              emissive="#0284c7"
              emissiveIntensity={0.06}
            />
          </mesh>
        ))}
        <mesh geometry={geometries.solenoidCap} position={[0, 1.56, 0]}>
          <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh
          geometry={geometries.solenoidCap}
          position={[0, -1.56, 0]}
          rotation={[Math.PI, 0, 0]}
        >
          <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.3} />
        </mesh>
      </group>

      {/* Diagnostic viewport ports */}
      {portAngles.map((angle, idx) => (
        <group key={`port-${idx}`} rotation={[0, angle, 0]}>
          <group position={[majorRadius + vesselTubeRadius + 0.14, 0, 0]}>
            <mesh geometry={geometries.portCollar}>
              <meshStandardMaterial color="#243347" metalness={0.82} roughness={0.28} />
            </mesh>
            <mesh geometry={geometries.portGlass} position={[0.26, 0, 0]}>
              <meshPhysicalMaterial
                color="#0ea5e9"
                emissive="#0284c7"
                emissiveIntensity={0.22}
                metalness={0.1}
                roughness={0.08}
                transparent
                opacity={0.45}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Support struts anchoring outer ring to pedestal */}
      {portAngles.map((angle, idx) => (
        <group key={`strut-${idx}`} rotation={[0, angle, 0]}>
          <mesh
            geometry={geometries.supportStrut}
            position={[majorRadius + 1.02, -1.36, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#182230" metalness={0.78} roughness={0.42} />
          </mesh>
        </group>
      ))}

      {/* Pedestal base */}
      <group position={[0, -2.06, 0]}>
        <mesh geometry={geometries.pedestalBase} receiveShadow>
          <meshStandardMaterial color="#0b1119" metalness={0.62} roughness={0.55} />
        </mesh>
        <mesh geometry={geometries.pedestalRing} position={[0, 0.12, 0]}>
          <meshStandardMaterial
            color="#1e2f44"
            metalness={0.75}
            roughness={0.3}
            emissive="#0ea5e9"
            emissiveIntensity={0.12}
          />
        </mesh>
      </group>
    </group>
  );
}
