import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import LaptopModel from './LaptopModel';
import LaptopInteraction from './LaptopInteraction';
import DashboardScreen from './DashboardScreen';
import DashboardTransition from './DashboardTransition';
import { useLidAnimation, screenPowerForAngle } from './LaptopAnimation';

/**
 * LaptopScene — the 3D stage for the dashboard entrance.
 *
 * Composes the pieces, each in its own file:
 *   LaptopModel         the aluminium laptop (base, keys, trackpad, hinge, lid)
 *   LaptopAnimation     spring physics for the lid around the hinge
 *   LaptopInteraction   float, hover glow/scale/tooltip, click/tap
 *   DashboardScreen     the live React dashboard on the display
 *   DashboardTransition the camera: product shot → fly into the screen
 *
 * Lighting is a "product render" set-up: soft studio light-formers for the
 * aluminium reflections, a warm-white key light with shadows, and a
 * contact shadow on the (invisible) floor. The canvas is transparent; the
 * bright ice-blue backdrop is CSS, so it matches the rest of the app.
 *
 * @param {object}   props
 * @param {'idle'|'opening'|'zooming'|'revealing'} props.phase
 * @param {object}   props.dashboardData   from useDashboardData()
 * @param {boolean}  props.reducedMotion
 * @param {React.RefObject<HTMLElement>} props.portalRef  stable container for the DOM layers
 * @param {Function} props.onActivate      laptop clicked / tapped
 * @param {Function} props.onOpened        lid has settled open
 * @param {Function} props.onZoomed        camera has reached the screen
 */
export default function LaptopScene({ phase, dashboardData, reducedMotion, portalRef, onActivate, onOpened, onZoomed }) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 32, near: 0.05, far: 60, position: [3.3, 2.55, 6.1] }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (event) => event.preventDefault());
      }}
      aria-label="3D laptop. Activate it to open your dashboard."
    >
      <StudioLights />
      <Laptop
        phase={phase}
        dashboardData={dashboardData}
        reducedMotion={reducedMotion}
        portalRef={portalRef}
        onActivate={onActivate}
        onOpened={onOpened}
        onZoomed={onZoomed}
      />
      <ContactShadows position={[0, -0.002, 0]} opacity={0.38} scale={9} blur={2.6} far={2.2} color="#20506b" />
    </Canvas>
  );
}

function StudioLights() {
  return (
    <>
      <ambientLight intensity={0.55} color="#eaf6fb" />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.6}
        color="#ffffff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-5, 3, -2]} intensity={0.5} color="#bfe9f2" />
      {/* Studio light-formers give the brushed aluminium its reflections */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#d8f4fa" position={[-6, 2, 1]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#e6f0ff" position={[6, 2, -1]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#9eeef0" position={[0, 2, -6]} scale={3} />
      </Environment>
    </>
  );
}

function Laptop({ phase, dashboardData, reducedMotion, portalRef, onActivate, onOpened, onZoomed }) {
  const anchorRef = useRef(null);
  const displayMaterialRef = useRef(null);
  const scrollProgressRef = useRef(0);

  const { angle, rotation } = useLidAnimation({
    isOpen: phase !== 'idle',
    reducedMotion,
    onOpened,
  });

  // The display "powers on" as the lid passes ~55°–95°.
  useFrame(() => {
    if (displayMaterialRef.current) {
      displayMaterialRef.current.emissiveIntensity = screenPowerForAngle(angle.get()) * 0.9;
    }
  });

  return (
    <>
      <LaptopInteraction isInteractive={phase === 'idle'} reducedMotion={reducedMotion} onActivate={onActivate} portalRef={portalRef}>
        <LaptopModel lidRotation={rotation} displayMaterialRef={displayMaterialRef}>
          <object3D ref={anchorRef} />
          <DashboardScreen data={dashboardData} angle={angle} scrollProgressRef={scrollProgressRef} portalRef={portalRef} />
        </LaptopModel>
      </LaptopInteraction>
      <DashboardTransition
        phase={phase}
        anchorRef={anchorRef}
        reducedMotion={reducedMotion}
        scrollProgressRef={scrollProgressRef}
        onZoomed={onZoomed}
      />
    </>
  );
}
