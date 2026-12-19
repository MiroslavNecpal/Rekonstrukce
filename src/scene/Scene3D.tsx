import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Edges, Environment, Html, Lightformer, OrbitControls, Sky } from '@react-three/drei';
import { dimAt, dimText, fixtureDims, moverDimId, type DimLabel } from '../geometry/dims';
import { electroNormal } from '../geometry/electro';
import { jungById } from '../../data/catalog/jung';
import { create } from 'zustand';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Building, ElectroPoint, Room } from '../types/model';
import { isVisibleIn } from '../types/model';
import { doorFrame, doorReveal, doorLeaf, doorLintel, LEAF_T, openingTrim, openingsOf, panesOf, wallToBoxes, wallTone, type DoorLeaf } from '../geometry/walls';
import { DogMesh } from './DogMesh';
import { ArtMesh } from './ArtMesh';
import { OrganicPart } from './PlantMesh';
import { FRAME_COLOR, MATERIAL_NAMES, materials, parquetTexture, tileNormalMap, tileRoughness, tileTexture } from './materials';
import { currentFinishes } from '../../data/building/sucasny-stav';
import { decorById, paintById, tileById, type Tile } from '../../data/catalog/povrchy';
import { doorPaint, fixtureBaseMat, fixtureDecor, ONE_DECOR_FIXTURES, PAINT_ROOMS, partKey, roomPaint, type Variant } from '../../data/variants/varianty';
import { paintPieces } from '../geometry/paint';
import { CLAD, cladding, type CladPiece } from '../geometry/cladding';
import { repeatOnFace } from './materials';
import type { MaterialId } from '../types/model';
import type { Fixture } from '../types/model';
import { useComments } from '../store/comments';
import { CommentCatcher, CommentPins } from './CommentPins';
import { DecorCatcher } from './DecorCatcher';
import { MeterBox, PartMaterial, SoftBox } from './decorTextures';
import { useDecor } from '../store/decor';
import { useApp } from '../store/useApp';
import { isRounded, roundedOutline } from '../geometry/rounded';
import { frontAngle, frontKey, frontLeaf, liftPose, moverKey, pivotPose, slideOffset } from '../geometry/fronts';
import type { FixturePart } from '../types/model';
import { palette, wallColors } from '../theme';
import { scenes, sunDirection, sunPosition } from './sun';
import { WalkControls } from './WalkControls';
import { WindowViews } from './WindowViews';
import { handleById, HANDLE_FIXTURES, type Handle } from '../../data/catalog/uchytky';
import { handlesFor } from '../geometry/handles';
import { curtainOpacity } from '../../data/catalog/zaclony';
import { startMove } from './moveFixture';
import { KitchenTile3D } from './KitchenTile3D';
import type { FabricKind } from './fabricTextures';
import { doorThresholds } from '../geometry/thresholds';

type Props = { building: Building; /** variant povrchov; inak aktívny zo store */ variantId?: string };

const MM = 1 / 1000;
/** rýchlosť otvárania dverí (doznievanie za sekundu; bolo 9 – pomalšie, plynulejšie) */
const DOOR_EASE = 5;

/** Stred bytu v metroch (three.js súradnice). */
function useCenter(building: Building): [number, number, number] {
  // iba podľa stien – zmena nábytku (gauč) nesmie posunúť kameru
  const walls = building.walls;
  return useMemo(() => {
    const xs = walls.flatMap((w) => [w.start.x, w.end.x]);
    const ys = walls.flatMap((w) => [w.start.y, w.end.y]);
    return [
      ((Math.min(...xs) + Math.max(...xs)) / 2) * MM,
      0,
      (-(Math.min(...ys) + Math.max(...ys)) / 2) * MM,
    ];
  }, [walls]);
}

/** 3D pohľad: „domček" (byt bez stropu, otáčanie myšou) alebo prechádzka očami. */
export function Scene3D({ building, variantId }: Props) {
  const viewMode = useApp((s) => s.viewMode);
  const walk = viewMode === 'walk';
  const center = useCenter(building);
  // kým sa nenačítajú textúry a prostredie, plátno je prázdne – ukázať hlásenie
  const [ready, setReady] = useState(false);

  return (
    <>
    {!ready && (
      <div className="scene-loading" role="status">
        <span className="pi pi-spin pi-spinner" aria-hidden="true" /> Načítavam 3D model…
      </div>
    )}
    <Canvas shadows gl={{ preserveDrawingBuffer: true }} camera={{ position: [center[0] + 7, 11, center[2] + 10], fov: 40, near: 0.05 }} dpr={[1, 2]}>
      <Ready onReady={() => setReady(true)} />
      <Lighting building={building} center={center} walk={walk} />
      <CommentCatcher enabled={!variantId}>
        <DecorCatcher enabled={!variantId}>
          <BuildingMesh building={building} walk={walk} variantId={variantId} />
        </DecorCatcher>
      </CommentCatcher>
      {!variantId && <CommentPins />}
      {walk && <DimLabels building={building} />}
      {walk && <WindowViews />}
      <HoverDims variantId={variantId} />
      {walk ? (
        <WalkControls building={building} />
      ) : (
        <>
          <DollhouseCamera center={center} />
          <ContactShadows position={[center[0], 0.002, center[2]]} scale={20} opacity={0.3} blur={2.5} />
          {/* koliesko (a dva prsty) priblíži k miestu pod kurzorom; hranice, aby sa byt nestratil */}
          <OrbitControls
            target={center}
            makeDefault
            maxPolarAngle={Math.PI / 2.05}
            enableDamping
            zoomToCursor
            zoomSpeed={1.4}
            minDistance={2}
            maxDistance={40}
          />
        </>
      )}
    </Canvas>
    </>
  );
}

/** Spustí sa až po načítaní všetkého v scéne (Suspense) – vtedy skryť hlásenie o načítavaní. */
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}

/** Pri návrate z prechádzky vráti kameru nad byt. */
function DollhouseCamera({ center }: { center: [number, number, number] }) {
  const get = useThree((s) => s.get);
  // na výšku (mobil) treba kameru oddialiť, inak sa byt nezmestí do šírky
  const portrait = useThree((s) => s.size.width < s.size.height);
  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    const k = portrait ? 1.75 : 1;
    camera.position.set(center[0] + 7 * k, 11 * k, center[2] + 10 * k);
    camera.fov = 40;
    camera.updateProjectionMatrix();
    camera.lookAt(...center);
  }, [get, center, portrait]);
  return null;
}

function Lighting({ building, center, walk }: { building: Building; center: [number, number, number]; walk: boolean }) {
  const sceneId = useApp((s) => s.scene);
  const preset = scenes[sceneId];
  const dir = useMemo(() => {
    const sun = sunPosition(preset.dayOfYear, preset.hour, preset.utcOffset);
    return sunDirection(sun, building.northAngle);
  }, [preset, building.northAngle]);

  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(...center);
    return o;
  }, [center]);

  const D = 25;
  const sunPos: [number, number, number] = [center[0] + dir[0] * D, Math.max(dir[1], 0.02) * D, center[2] + dir[2] * D];
  const sunUp = dir[1] > 0;

  return (
    <>
      {walk ? (
        <Sky sunPosition={[dir[0], dir[1], dir[2]]} turbidity={preset.turbidity} rayleigh={1.2} distance={4000} />
      ) : (
        <color attach="background" args={[OUTSIDE.background]} />
      )}
      <ambientLight intensity={preset.ambient * (walk ? 1.3 : 1)} />
      <hemisphereLight args={[preset.skyColor, preset.groundColor, preset.ambient * (walk ? 1.4 : 1)]} />
      <primitive object={target} />
      {sunUp && (
        <directionalLight
          position={sunPos}
          target={target}
          color={preset.sunColor}
          intensity={preset.sunIntensity}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
          shadow-camera-near={1}
          shadow-camera-far={60}
        />
      )}
      {/* Lokálne generované okolie (bez sťahovania HDRI z internetu) */}
      <Suspense fallback={null}>
        <Environment resolution={256} environmentIntensity={walk ? 1.1 : 1}>
          <Lightformer intensity={1.2} position={[0, 5, -9]} scale={[10, 5, 1]} color={preset.skyColor} />
          <Lightformer intensity={0.6} position={[-9, 3, 0]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
          <Lightformer intensity={0.4} position={[9, 3, 0]} rotation-y={-Math.PI / 2} scale={[10, 3, 1]} />
        </Environment>
      </Suspense>
      {/* zem iba v domčeku – pri prechádzke (byt na 2NP) by zakryla spodok výhľadu z okien */}
      {!walk && (
        <mesh rotation-x={-Math.PI / 2} position={[center[0], -0.005, center[2]]} receiveShadow>
          <planeGeometry args={[60, 60]} />
          <meshStandardMaterial color={OUTSIDE.ground} />
        </mesh>
      )}
    </>
  );
}

function roomShape(room: Room): THREE.Shape {
  return new THREE.Shape(room.outline.map((p) => new THREE.Vector2(p.x * MM, p.y * MM)));
}

function BuildingMesh({ building, walk, variantId }: { building: Building; walk: boolean; variantId?: string }) {
  const viewState = useApp((s) => s.viewState);
  const activeId = useApp((s) => s.variantId);
  const variants = useApp((s) => s.variants);
  const variant = variants.find((v) => v.id === (variantId ?? activeId)) ?? variants[0];
  const walkTo = useApp((s) => s.walkTo);
  const labels = useMemo(() => fixtureDims(building, viewState), [building, viewState]);

  const { boxes, panes, trims, frames, lintels, leaves } = useMemo(() => {
    const visible = building.walls.filter((w) => isVisibleIn(w.status, viewState));
    const outlines = building.rooms.map((r) => r.outline);
    return {
      boxes: visible.flatMap((w) =>
        wallToBoxes(w, openingsOf(w, building.openings, viewState), building.ceilingHeight),
      ),
      panes: visible.flatMap((w) => panesOf(w, openingsOf(w, building.openings, viewState))),
      trims: visible.flatMap((w) => openingsOf(w, building.openings, viewState).flatMap((o) => openingTrim(w, o, outlines))),
      // zárubne; v novom stave aj ostenie bezzárubňových dverí – celé okolie dverí v jednej farbe
      // (okrem dverí v rovine skrine na chodbe, tie sú v dekore skrine)
      frames: visible.flatMap((w) =>
        openingsOf(w, building.openings, viewState).flatMap((o) =>
          o.frame === 'classic' ? doorFrame(w, o) : viewState === 'new' && doorLeaf(w, o) && doorLeaf(w, o)?.color !== 'hickory' ? doorReveal(w, o) : [],
        ),
      ),
      // nad dverami pás vo farbe krídla až po strop (iba nový stav)
      lintels:
        viewState === 'new'
          ? visible.flatMap((w) =>
              openingsOf(w, building.openings, viewState).flatMap((o) =>
                doorLintel(w, o, building.ceilingHeight).map((b) => ({ ...b, leafColor: doorLeaf(w, o)?.color ?? 'wall' })),
              ),
            )
          : [],
      leaves: visible.flatMap((w) =>
        openingsOf(w, building.openings, viewState).flatMap((o) => {
          const l = doorLeaf(w, o);
          return l ? [{ leaf: l, openingId: o.id }] : [];
        }),
      ),
    };
  }, [building, viewState]);
  const fixtures = (building.fixtures ?? []).filter((f) => f.states.includes(viewState));
  const parquet = useMemo(() => parquetTexture(), []);
  const hallTile = useMemo(() => tileTexture(currentFinishes.hallTile.color, currentFinishes.hallTile.size), []);
  const hallTileNew = useMemo(() => tileTexture(currentFinishes.hallTileNew.color, currentFinishes.hallTileNew.size), []);
  const bathFloorTile = tileById(variant.surfaces.bathFloor)!;
  const bathTile = useMemo(
    () => tileTexture(bathFloorTile.farba, bathFloorTile.format[0], bathFloorTile.format[1], bathFloorTile.povrch),
    [bathFloorTile],
  );
  const bathTileNormal = useMemo(() => tileNormalMap(bathFloorTile.format[0], bathFloorTile.format[1], bathFloorTile.povrch), [bathFloorTile]);
  const clad = useMemo(() => (viewState === 'new' ? cladding(building) : []), [building, viewState]);
  // maľba stien po miestnostiach (iba nový stav, farba z variantu)
  const paint = useMemo(() => (viewState === 'new' ? paintPieces(building, PAINT_ROOMS) : []), [building, viewState]);
  const roomName = (id: string) => building.rooms.find((r) => r.id === id)?.name ?? id;
  const floorMaps = { parquet, 'hall-tile': hallTile, 'hall-tile-new': hallTileNew, 'bath-tile': bathTile };

  const rooms = useMemo(
    () => building.rooms.filter((r) => r.states.includes(viewState)).map((r) => ({ room: r, shape: roomShape(r) })),
    [building, viewState],
  );
  // prahy: podlaha v otvoroch dverí (cez hrúbku steny) – v dlažbe, ak je na jednej strane dlažba
  const thresholds = useMemo(
    () => doorThresholds(building, viewState, currentFinishes.floorOf, 'parquet').map((t) => ({ ...t, shape: new THREE.Shape(t.outline.map((p) => new THREE.Vector2(p.x * MM, p.y * MM))) })),
    [building, viewState],
  );

  const ceiling = building.ceilingHeight * MM;
  // farba krídel a zárubní z variantu (iba nový stav; dvere v skrini na chodbe ostávajú v dekore skrine)
  const leafPaint = viewState === 'new' ? doorPaint(variant, 'doorLeaf') : null;
  const frameColor = (viewState === 'new' ? doorPaint(variant, 'doorFrame') : null) ?? '#F4F2EA';

  return (
    <group>
      {/* Podlahy: dvojklik v domčeku = vstup do miestnosti */}
      {rooms.map(({ room, shape }) => (
        <mesh
          key={room.id}
          rotation-x={-Math.PI / 2}
          position={[0, 0.001, 0]}
          receiveShadow
          onDoubleClick={(e) => {
            e.stopPropagation();
            walkTo(room.id);
          }}
        >
          <shapeGeometry args={[shape]} />
          {currentFinishes.floorOf[room.id] ? (
            <meshStandardMaterial
              key={currentFinishes.floorOf[room.id]}
              map={floorMaps[currentFinishes.floorOf[room.id]]}
              normalMap={currentFinishes.floorOf[room.id] === 'bath-tile' ? bathTileNormal : null}
              roughness={currentFinishes.floorOf[room.id] === 'parquet' ? 0.45 : currentFinishes.floorOf[room.id] === 'bath-tile' ? tileRoughness(bathFloorTile.povrch) : 0.3}
            />
          ) : (
            <meshStandardMaterial key="plain" color={palette.floor} roughness={0.85} />
          )}
        </mesh>
      ))}

      {thresholds.map((t) => (
        <mesh key={`prah-${t.id}`} rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} receiveShadow>
          <shapeGeometry args={[t.shape]} />
          <meshStandardMaterial
            map={floorMaps[t.floor]}
            normalMap={t.floor === 'bath-tile' ? bathTileNormal : null}
            roughness={t.floor === 'parquet' ? 0.45 : t.floor === 'bath-tile' ? tileRoughness(bathFloorTile.povrch) : 0.3}
          />
        </mesh>
      ))}

      {viewState === 'new' && <KitchenTile3D variant={variant} />}

      {/* Stropy iba pri prechádzke – v domčeku sa pozeráme zhora */}
      {walk &&
        rooms.filter(({ room }) => !room.outdoor).map(({ room, shape }) => (
          <mesh key={`c-${room.id}`} rotation-x={Math.PI / 2} position={[0, ceiling, 0]} scale={[1, -1, 1]} castShadow>
            <shapeGeometry args={[shape]} />
            <meshStandardMaterial
              color={viewState === 'new' ? paintById(roomPaint(variant, room.id).ceiling)?.farba ?? '#ffffff' : '#ffffff'}
              roughness={0.95}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}

      {boxes.map((b) => {
        // nový stav = realistický vzhľad (omietka); farebné kódovanie nových stien ostáva v pláne búrania
        const tone = viewState === 'new' ? 'neutral' : wallTone(b.status, viewState);
        return (
          <mesh key={b.id} position={b.position} rotation-y={b.rotationY} castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial
              color={wallColors[tone]}
              roughness={0.9}
              transparent={tone === 'demolished'}
              opacity={tone === 'demolished' ? 0.75 : 1}
            />
          </mesh>
        );
      })}

      {trims.map((t) => (
        <mesh key={t.id} position={t.position} rotation-y={t.rotationY} castShadow receiveShadow>
          <boxGeometry args={t.size} />
          <meshStandardMaterial color={FRAME_COLOR} roughness={0.45} />
        </mesh>
      ))}

      {frames.map((t) => (
        <mesh key={t.id} position={t.position} rotation-y={t.rotationY} castShadow receiveShadow>
          <boxGeometry args={t.size} />
          <meshStandardMaterial color={frameColor} roughness={0.5} />
        </mesh>
      ))}

      {lintels.map((t) => (
        <mesh key={t.id} position={t.position} rotation-y={t.rotationY} receiveShadow>
          <boxGeometry args={t.size} />
          {/* pás nad dverami v rovnakej farbe ako zárubňa a ostenie – celé okolie dverí jednou farbou */}
          <meshStandardMaterial color={t.leafColor === 'hickory' ? resolveMaterial('hickory', variant, 'n-skrina-predsien').color : frameColor} roughness={0.5} />
        </mesh>
      ))}

      {leaves.map(({ leaf, openingId }) => (
        // krídlo v dekore skrine na chodbe (dvere do kúpeľne sú v rovine jej čiel)
        <DoorMesh key={leaf.id} leaf={leaf} openingId={openingId} wood={resolveMaterial('hickory', variant, 'n-skrina-predsien').color} paint={leafPaint} />
      ))}

      {paint.map((pc) => (
        // klik na maľbu steny otvorí vľavo výber farby stien a stropu miestnosti
        <mesh
          key={pc.id}
          position={[(pc.x + pc.w / 2) * MM, (pc.z + pc.h / 2) * MM, -(pc.y + pc.d / 2) * MM]}
          receiveShadow
          userData={{ target: { kind: 'room', id: pc.roomId, label: `Steny – ${roomName(pc.roomId)}` } }}
          onClick={(ev) => {
            if (commenting()) return;
            if (ev.delta > 6) return;
            // iba keď je maľba pod kurzorom prvá – inak by prebila výber police či skrinky, ktorá na stene visí
            if (ev.intersections[0]?.object !== ev.object) return;
            ev.stopPropagation();
            useApp.getState().select({ kind: 'room', id: pc.roomId, label: `Steny – ${roomName(pc.roomId)}` });
          }}
        >
          <boxGeometry args={[pc.w * MM, pc.h * MM, pc.d * MM]} />
          <meshStandardMaterial color={paintById(roomPaint(variant, pc.roomId).wall)?.farba ?? wallColors.neutral} roughness={0.92} />
        </mesh>
      ))}

      {clad.map((c) => (
        <CladMesh key={c.id} piece={c} tile={tileById(variant.surfaces[c.surface])!} />
      ))}

      {viewState === 'new' && building.electro && <ElectroMeshes points={building.electro} variant={variant} />}
      {fixtures.map((f) =>
        f.yaw ? (
          // natočený kus (stolička k okrúhlemu stolu): otočenie okolo zvislej osi v bode yaw
          <group key={f.id} position={[f.yaw.x * MM, 0, -f.yaw.y * MM]} rotation-y={(f.yaw.deg * Math.PI) / 180}>
            <group position={[-f.yaw.x * MM, 0, f.yaw.y * MM]}>
              <FixtureMesh fixture={f} variant={variant} labels={labels} building={building} />
            </group>
          </group>
        ) : (
          <FixtureMesh key={f.id} fixture={f} variant={variant} labels={labels} building={building} />
        ),
      )}

      {panes.map((p) => (
        <mesh key={p.id} position={p.position} rotation-y={p.rotationY}>
          <boxGeometry args={p.size} />
          <meshPhysicalMaterial color="#dbe8ee" transparent opacity={0.18} roughness={0.02} metalness={0} />
        </mesh>
      ))}
    </group>
  );
}

/** Zariadenie: každý diel je kváder (súradnice v mm ako steny). */
/** Kus nábytku pod kurzorom: štítok s rozmermi a bod, kde sa ukáže (three súradnice). */
const useHover = create<{ label: DimLabel | null; at: [number, number, number] | null; set: (l: DimLabel | null, at: [number, number, number] | null) => void }>((set) => ({
  label: null,
  at: null,
  set: (label, at) => set({ label, at }),
}));

/** okolie bytu v domčeku: tmavá olivová (farba hlavičky), aby sa svetlé steny a podlahy od pozadia odlíšili */
const OUTSIDE = { background: '#3F4231', ground: '#4B4E3C' };

/**
 * Zásuvky, vypínače a vývody z výkresu Elektroinstalace: rámček 86 × 86 na líci steny vo farbe JUNG
 * (variant), zásuvka aj vypínač celé v jednej farbe; vývod = malá krabica (príprava pre spotrebič,
 * LED). Klik otvorí vľavo výber farby rámčekov.
 */
function ElectroMeshes({ points, variant }: { points: ElectroPoint[]; variant: Variant }) {
  // každý prvok môže mať vlastnú farbu rámčeka; inak spoločná farba variantu
  const colorOf = (id: string) => jungById(variant.electro?.[id] ?? variant.surfaces.switchFrame ?? '') ?? jungById('jung-32001');
  const hover = useHover((s) => s.set);
  return (
    <group name="Elektroinštalácia">
      {points
        .filter((e) => e.kind !== 'light')
        .map((e) => {
          const [nx, ny] = electroNormal(e.face);
          const t = e.kind === 'outlet' ? 30 : 10;
          const w = e.kind === 'outlet' ? 70 : 86;
          // doska leží pred obkladom (CLAD) s 1 mm odstupom – nikde nie je v jednej rovine
          // so stenou, maľbou ani obkladom, inak by plochy blikali (z-fighting)
          const base = CLAD + 1;
          const cx = e.x + nx * (base + t / 2);
          const cy = e.y + ny * (base + t / 2);
          const along = nx !== 0; // stena v smere x → doska leží v rovine y-z
          const size: [number, number, number] = along ? [t * MM, w * MM, w * MM] : [w * MM, w * MM, t * MM];
          const z = e.z ?? 300;
          const label: DimLabel = { id: e.id, name: e.label, fixtureId: e.id, roomId: null, w: along ? t : w, d: along ? w : t, h: w, z0: z - w / 2, at: { x: e.x, y: e.y, z: z + w / 2 }, box: { x0: e.x, y0: e.y, z0: z, x1: e.x, y1: e.y, z1: z }, model: e.kind === 'outlet' ? undefined : `JUNG LS 990 Les Couleurs® Le Corbusier – ${colorOf(e.id)?.nazov ?? 'blanc'} (${colorOf(e.id)?.kod ?? '32001'})`, mats: [] };
          const jc = colorOf(e.id);
          const frame = jc?.farba ?? '#FFFAE2';
          // zásuvka aj vypínač celé v jednej farbe (rámček = vnútro)
          const inner = frame;
          return (
            <group
              key={e.id}
              userData={{ target: { kind: 'electro', id: e.id, label: e.label } }}
              position={[cx * MM, z * MM, -cy * MM]}
              onPointerMove={(ev) => {
                ev.stopPropagation();
                hover({ ...label, name: `${e.label}${e.circuit ? ` (${e.circuit})` : ''}` }, [ev.point.x, ev.point.y, ev.point.z]);
              }}
              onPointerLeave={() => hover(null, null)}
              onClick={(ev) => {
                if (commenting()) return;
                if (ev.delta > 6) return;
                ev.stopPropagation();
                useApp.getState().select({ kind: 'electro', id: e.id, label: e.label });
              }}
            >
              <mesh castShadow={false}>
                <boxGeometry args={size} />
                <meshStandardMaterial color={e.kind === 'outlet' ? '#9a9a96' : frame} roughness={0.4} />
              </mesh>
              {e.kind !== 'outlet' && (
                // vnútro (kolíska / tlačidlo) 1,5 mm pred čelom rámčeka – nie v jeho rovine
                <mesh position={[nx * (t / 2 + 2.5) * MM, 0, -ny * (t / 2 + 2.5) * MM]}>
                  <boxGeometry args={along ? [2 * MM, 50 * MM, 50 * MM] : [50 * MM, 50 * MM, 2 * MM]} />
                  <meshStandardMaterial color={inner} roughness={0.5} />
                </mesh>
              )}
            </group>
          );
        })}
    </group>
  );
}

/** bod v pôdoryse otočený späť o natočenie kusu (diely sú v dátach nenatočené) */
function unyaw<T extends { x: number; y: number }>(q: T, yaw: { x: number; y: number; deg: number }): T {
  const t = (-yaw.deg * Math.PI) / 180;
  const dx = q.x - yaw.x;
  const dy = q.y - yaw.y;
  return { ...q, x: yaw.x + dx * Math.cos(t) - dy * Math.sin(t), y: yaw.y + dx * Math.sin(t) + dy * Math.cos(t) };
}

/** režim komentárov alebo pridávania doplnkov: klik na prvok ho nevyberie ani neotvorí, ale položí špendlík / doplnok */
const commenting = () => useComments.getState().mode || !!useDecor.getState().placing;

/** prázdny výber – stabilná referencia pre zustand selektor */
const NONE: string[] = [];

/** miesto stlačenia myši – klik vs. ťahanie pohľadu */
let pressAt: [number, number] | null = null;

/** názov dverí pre panel vybraného prvku */
const leafLabel = (openingId: string) => `Dvere – ${openingId.replace(/^o-/, '').replace(/-/g, ' ')}`;

/** Tooltip s rozmermi kusu (alebo pomenovanej časti – chladnička, rúra…) pri prejdení myšou. */
function HoverDims({ variantId }: { variantId?: string }) {
  const { label, at } = useHover();
  const variants = useApp((s) => s.variants);
  const activeId = useApp((s) => s.variantId);
  const variant = variants.find((v) => v.id === (variantId ?? activeId)) ?? variants[0];
  // Html renderuje mimo plátna (vlastný React strom) – plátno mu treba odovzdať
  const canvas = useThree((s) => s.gl.domElement);
  if (!label || !at) return null;
  return (
    <Html position={at} zIndexRange={[3, 2]} style={{ pointerEvents: 'none' }}>
      <HoverLabel label={label} canvas={canvas} variant={variant} />
    </Html>
  );
}

/** odstup štítka od kurzora a od okraja plátna (px) */
const TIP_GAP = 14;
const TIP_MARGIN = 8;

/**
 * Štítok sa štandardne ukáže vpravo od kurzora; ak by pretiekol za pravý okraj, preklopí sa doľava,
 * a vždy ostane celý vnútri plátna (aj zhora a zdola).
 */
function HoverLabel({ label, canvas, variant }: { label: DimLabel; canvas: HTMLCanvasElement; variant: Variant }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'none';
    const r = el.getBoundingClientRect(); // ľavý horný roh = bod pod kurzorom
    const c = canvas.getBoundingClientRect();
    let dx = TIP_GAP;
    if (r.left + dx + r.width > c.right - TIP_MARGIN) dx = -TIP_GAP - r.width;
    dx = Math.max(c.left + TIP_MARGIN - r.left, Math.min(dx, c.right - TIP_MARGIN - r.width - r.left));
    let dy = -r.height / 2;
    dy = Math.max(c.top + TIP_MARGIN - r.top, Math.min(dy, c.bottom - TIP_MARGIN - r.height - r.top));
    el.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
  });

  return (
    <div ref={ref} className="dim-label dim-label--hover">
      <b>{label.name}</b>
      <span>{dimText(label)}</span>
      {label.model && <span className="dim-label__meta">Model: {label.model}</span>}
      {!!label.mats?.length && (
        <span className="dim-label__meta">
          {label.model ? 'Povrch' : 'Dekor'}: {[...new Set(label.mats.slice(0, 3).map((m) => materialName(m, variant, label.fixtureId, label.idx)))].join(' · ')}
        </span>
      )}
    </div>
  );
}

function FixtureMesh({ fixture, variant, labels, building }: { fixture: Fixture; variant: Variant; labels: DimLabel[]; building: Building }) {
  const sceneId = useApp((s) => s.scene);
  const hover = useHover((s) => s.set);
  const hoverable = fixture.kind !== 'textile' && fixture.kind !== 'light' && fixture.kind !== 'step';
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!hoverable) return;
    e.stopPropagation();
    // iba predmet, ktorý je pod kurzorom prvý – nie nábytok za stenou
    if (e.intersections[0]?.object !== e.object) {
      if (e.intersections[0]) hover(null, null);
      return;
    }
    const q0 = { x: e.point.x / MM, y: -e.point.z / MM, z: e.point.y / MM };
    // natočený kus: bod späť do nenatočených súradníc dielov
    const q = fixture.yaw ? unyaw(q0, fixture.yaw) : q0;
    // pohyblivá časť (zásuvka, dvierka) – rozmery práve tej časti, aj keď je otvorená
    let o: THREE.Object3D | null = e.object;
    while (o && !o.userData.mover) o = o.parent;
    const own = o ? labels.find((l) => l.id === moverDimId(o!.userData.mover as string)) : undefined;
    hover(own ?? dimAt(labels, fixture.id, q), [e.point.x, e.point.y, e.point.z]);
  };
  // klik (bez ťahania pohľadu) vyberie kus – vľavo sa otvorí jeho panel s voľbami; dvierka sa pritom aj otvoria
  const getThree = useThree((s) => s.get);
  const viewMode = useApp((s) => s.viewMode);
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    pressAt = [e.nativeEvent.clientX, e.nativeEvent.clientY];
    // stôl, stolík a podsedák sa v domčeku dajú ťahať po podlahe (iba prvý predmet pod kurzorom)
    if (viewMode === 'dollhouse' && !commenting() && e.intersections[0]?.object === e.object && useApp.getState().viewState === 'new' && startMove(e, fixture.id, getThree, building))
      e.stopPropagation();
  };
  const onUp = (e: ThreeEvent<PointerEvent>) => {
    if (commenting()) return; // v režime komentárov klik položí špendlík
    if (e.intersections[0]?.object !== e.object || !pressAt) return;
    e.stopPropagation();
    const moved = Math.hypot(e.nativeEvent.clientX - pressAt[0], e.nativeEvent.clientY - pressAt[1]);
    pressAt = null;
    if (moved > 6 || useApp.getState().viewState !== 'new' || !fixture.states.includes('new')) return;
    const part = useHover.getState().label;
    const app = useApp.getState();
    // režim výberu častí: klik pridá / odoberie časť (pohyblivú alebo pomenovanú), kus ostáva vybraný
    if (app.picking && app.selected?.kind === 'fixture' && app.selected.id === fixture.id) {
      if (part?.fixtureId === fixture.id && part.id !== fixture.id) app.togglePicked(part.id);
      return;
    }
    app.select({ kind: 'fixture', id: fixture.id, part: part?.fixtureId === fixture.id ? part.id : undefined });
  };
  const picked = useApp((s) => (s.picking && s.selected?.kind === 'fixture' && s.selected.id === fixture.id ? s.picked : NONE));
  const pickedIdx = useMemo(() => new Set(labels.filter((l) => picked.includes(l.id)).flatMap((l) => l.idx ?? [])), [labels, picked]);
  // úchytky kuchyne podľa variantu (podľa výkresu žiadne – úchopové drážky a tip-on)
  const handle = (HANDLE_FIXTURES as readonly string[]).includes(fixture.id) ? handleById(variant.surfaces.kitHandles ?? '') : undefined;
  const handleParts = useMemo(() => (handle ? handlesFor(fixture, handle) : []), [fixture, handle]);
  // umelé svetlo: večer naplno, v zamračenej zime slabšie, cez deň len náznak
  const lampPower = sceneId === 'evening' ? 4 : sceneId === 'winter' ? 1.5 : 0.3;
  return (
    <group name={fixture.label} userData={{ target: { kind: 'fixture', id: fixture.id, label: fixture.label } }} onPointerMove={onMove} onPointerLeave={() => hover(null, null)} onPointerDown={onDown} onPointerUp={onUp}>
      {fixture.kind === 'light' &&
        fixture.parts
          .filter((part) => part.mat === 'bulb')
          .map((part, i) => (
            <pointLight
              key={`l${i}`}
              position={[(part.x + part.w / 2) * MM, (part.z - 60) * MM, -(part.y + part.d / 2) * MM]}
              color="#FFD9A0"
              intensity={lampPower}
              distance={7}
              decay={1.6}
            />
          ))}
      {fixture.model && <DogMesh pose={fixture.model} x={fixture.yaw?.x ?? dogCenter(fixture).x} y={fixture.yaw?.y ?? dogCenter(fixture).y} z={fixture.parts[0].z} />}
      {fixture.art?.map((p, i) => <ArtMesh key={`a${i}`} piece={p} />)}
      {fixture.parts.map((part, i) => {
        // organický model (pes) a obrazy: diely sú neviditeľné – iba na výber, rozmery a ťahanie
        if (fixture.model || fixture.art)
          return (
            <mesh key={i} position={[(part.x + part.w / 2) * MM, (part.z + part.h / 2) * MM, -(part.y + part.d / 2) * MM]}>
              <boxGeometry args={[part.w * MM, part.h * MM, part.d * MM]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          );
        const r = resolveMaterial(part.mat, variant, fixture.id, i);
        // vybrané časti (pred potvrdením zmeny dekoru) zvýraznené oranžovou
        const m: PartMat = pickedIdx.has(i) ? { ...r, color: '#F29A2E', tex: undefined } : r;
        if (part.organic) return <OrganicPart key={i} part={part} color={m.color} roughness={m.roughness} />;
        if (part.swing)
          return (
            <SwingFront
              key={i}
              fixtureId={fixture.id}
              part={part}
              color={m.color}
              tex={m.tex}
              roughness={m.roughness}
              opacity={m.opacity}
              metalness={m.metalness}
              handles={handleParts.filter((x) => x.host === i).map((x) => x.part)}
              handle={handle}
            />
          );
        if (part.arc) return <ArcDoor key={i} fixtureId={fixture.id} part={part} color={m.color} tex={m.tex} roughness={m.roughness} />;
        if (part.pivot) return <PivotPart key={i} fixtureId={fixture.id} part={part} color={m.color} tex={m.tex} roughness={m.roughness} metalness={m.metalness} />;
        if (part.slide || part.lift || part.tilt) return <MovingPart key={i} fixtureId={fixture.id} part={part} color={m.color} tex={m.tex} roughness={m.roughness} />;
        const glow = fixture.kind === 'light' && part.mat === 'bulb';
        const round = isRounded(part);
        return (
          <mesh
            key={i}
            position={
              round
                ? [0, part.z * MM, 0]
                : [(part.x + part.w / 2) * MM, (part.z + part.h / 2) * MM, -(part.y + part.d / 2) * MM]
            }
            rotation-x={round ? -Math.PI / 2 : 0}
            castShadow={part.mat !== 'curtain' && !glow}
            receiveShadow
          >
            {round ? (
              <RoundedGeometry part={part} />
            ) : m.fabric === 'latka' || m.fabric === 'mansester' ? (
              // čalúnenie: zaoblené hrany (do 40 mm, najviac štvrtina najmenšieho rozmeru)
              <SoftBox w={part.w * MM} h={part.h * MM} d={part.d * MM} radius={Math.min(40, part.w / 4, part.h / 4, part.d / 4) * MM} />
            ) : (
              <MeterBox w={part.w * MM} h={part.h * MM} d={part.d * MM} />
            )}
            {part.front && !round && <JointEdges />}
            <PartMaterial tex={m.tex} color={m.color} roughness={m.roughness} metalness={m.metalness} opacity={m.opacity} emissive={m.emissive} fabric={m.fabric} />
          </mesh>
        );
      })}
      {handle &&
        handleParts
          .filter((x) => !f(x.host).swing)
          .map((x, k) =>
            x.part.slide || x.part.tilt ? (
              <MovingPart key={`h${k}`} fixtureId={fixture.id} part={x.part} color={handle.farba} roughness={0.35} metalness={handle.kov ? 0.8 : 0} />
            ) : (
              <HandleMesh key={`h${k}`} part={x.part} handle={handle} />
            ),
          )}
    </group>
  );
  function f(i: number) {
    return fixture.parts[i];
  }
}

/** stred doplnku bez natočenia (pes): stred obrysu prvého dielu posunutý o jeho odsadenie od stredu psa */
function dogCenter(f: Fixture) {
  const p = f.parts[0];
  return { x: p.x + p.w / 2, y: p.y + p.d / 2 - (f.model === 'dog-sit' ? 80 : 120) };
}

/** Úchytka (statická) – kov alebo čierny mat. */
function HandleMesh({ part, handle }: { part: FixturePart; handle: Handle }) {
  return (
    <mesh position={[(part.x + part.w / 2) * MM, (part.z + part.h / 2) * MM, -(part.y + part.d / 2) * MM]} castShadow>
      <boxGeometry args={[part.w * MM, part.h * MM, part.d * MM]} />
      <meshStandardMaterial color={handle.farba} roughness={0.35} metalness={handle.kov ? 0.8 : 0} />
    </mesh>
  );
}

/** Materiál dielu podľa variantu: drevo, akcent a čalúnenie sú voliteľné. */
/** Názov dekoru / povrchu dielu vo variante (tooltip) – rovnaké poradie ako `resolveMaterial`. */
function materialName(mat: MaterialId, variant: Variant, fixtureId?: string, idx?: number[]): string {
  const custom = fixtureId && idx && !ONE_DECOR_FIXTURES.includes(fixtureId) ? idx.map((i) => variant.parts?.[partKey(fixtureId, i)]).find(Boolean) : undefined;
  const cd = custom ? decorById(custom) : undefined;
  if (cd && mat !== 'white-matte' && mat !== 'black' && !mat.startsWith('glass')) return `${cd.nazov} (vlastný)`;
  const own = fixtureId ? fixtureDecor(variant, fixtureId, mat) : null;
  const od = own ? decorById(own) : undefined;
  if (od) return od.nazov;
  if (fixtureId) mat = fixtureBaseMat(fixtureId, mat);
  const pick = mat === 'hickory' ? 'wood' : mat === 'ceramic-red' ? 'accent' : mat === 'upholstery' ? 'sofa' : null;
  const d = pick ? decorById(variant.surfaces[pick]) : undefined;
  return d?.nazov ?? MATERIAL_NAMES[mat];
}

/** Druh tkaniny podľa kusu a dekoru (koberec, záclona, manšestr, látka) – inak žiadna textúra tkaniny. */
function fabricOf(mat: MaterialId, fixtureId: string | undefined, decorId: string | undefined): FabricKind | undefined {
  if (fixtureId === 'n-koberec' || mat === 'rug-dark') return 'koberec';
  if (mat === 'curtain') return 'zaclona';
  const d = decorId ? decorById(decorId) : undefined;
  if (d && /manšestr/i.test(d.nazov)) return 'mansester';
  if (d?.kategoria === 'Látka' || /^(latka|bon|norma|krylbo)-/.test(decorId ?? '')) return 'latka';
  if (mat === 'upholstery' || mat === 'sofa-grey' || mat === 'fabric-beige' || mat === 'bedding' || mat === 'leather-green') return mat === 'leather-green' ? undefined : 'latka';
  return undefined;
}

function resolveMaterial(mat: MaterialId, variant: Variant, fixtureId?: string, index?: number): PartMat {
  const r = resolveMaterialBase(mat, variant, fixtureId, index);
  const fabric = fabricOf(mat, fixtureId, r.decor);
  return fabric ? { ...r, fabric } : r;
}

function resolveMaterialBase(mat: MaterialId, variant: Variant, fixtureId?: string, index?: number): PartMat {
  // dekor vybraných častí (klik → potvrdiť) má prednosť pred všetkým
  const pd = fixtureId !== undefined && index !== undefined && !ONE_DECOR_FIXTURES.includes(fixtureId) ? decorById(variant.parts?.[partKey(fixtureId, index)] ?? '') : undefined;
  if (pd) return { color: pd.farba, roughness: pd.drsnost, tex: pd.id, decor: pd.id } as PartMat;
  // vlastný dekor kusu nábytku (spálňa) má prednosť pred spoločným
  const own = fixtureId ? fixtureDecor(variant, fixtureId, mat) : null;
  const od = own ? decorById(own) : undefined;
  if (od) return { color: od.farba, roughness: od.drsnost, opacity: mat === 'curtain' ? (curtainOpacity(od.id) ?? materials.curtain.opacity) : undefined, tex: mat === 'curtain' ? undefined : od.id, decor: od.id } as PartMat;
  if (fixtureId) mat = fixtureBaseMat(fixtureId, mat);
  const pick = mat === 'hickory' ? 'wood' : mat === 'ceramic-red' ? 'accent' : mat === 'upholstery' ? 'sofa' : null;
  if (pick) {
    const d = decorById(variant.surfaces[pick]);
    if (d) return { color: d.farba, roughness: d.drsnost, tex: pick === 'sofa' ? undefined : d.id, decor: d.id } as PartMat;
  }
  // materiály z výkresu, ktoré sú dekormi výrobcov (hickory, cashmere, ceramic red)
  const base = materials[mat];
  return (decorById(mat) ? { ...base, tex: mat } : base) as PartMat;
}
type PartMat = (typeof materials)[MaterialId] & { tex?: string; decor?: string; fabric?: FabricKind };

/** Kus obkladu / dlažby s textúrou dlaždíc podľa formátu. */
function CladMesh({ piece, tile }: { piece: CladPiece; tile: Tile }) {
  const [tex, normal] = useMemo(() => {
    const len = piece.plane === 'x' ? piece.w : piece.plane === 'y' ? piece.d : piece.w;
    const hgt = piece.plane === 'floor' ? piece.d : piece.h;
    // veľký formát (od 600) sa na stenu kladie nastojato – výkres KOUPELNA, pohľady B–D (škáry 1000 / 2200)
    const [fw, fh] = piece.plane !== 'floor' && tile.format[0] > tile.format[1] && tile.format[0] >= 600 ? [tile.format[1], tile.format[0]] : tile.format;
    const fmt: [number, number] = [fw, fh];
    return [
      repeatOnFace(tileTexture(tile.farba, fw, fh, tile.povrch), fmt, len, hgt),
      repeatOnFace(tileNormalMap(fw, fh, tile.povrch), fmt, len, hgt),
    ];
  }, [tile, piece]);
  return (
    <mesh
      position={[(piece.x + piece.w / 2) * MM, (piece.z + piece.h / 2) * MM, -(piece.y + piece.d / 2) * MM]}
      receiveShadow
    >
      <boxGeometry args={[piece.w * MM, piece.h * MM, piece.d * MM]} />
      <meshStandardMaterial map={tex} normalMap={normal} roughness={tileRoughness(tile.povrch)} />
    </mesh>
  );
}

/**
 * Diel s oblými zvislými hranami: obrys z pôdorysu vytiahnutý do výšky.
 * Tvar leží v rovine XY (x = východ, y = sever), otočením o −90° okolo X
 * sa sever zobrazí na −Z a výška na +Y – rovnako ako kvádre.
 */
function RoundedGeometry({ part }: { part: FixturePart }) {
  const geometry = useMemo(() => {
    const pts = roundedOutline(part, 16).map((q) => new THREE.Vector2(q.x * MM, q.y * MM));
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: part.h * MM, bevelEnabled: false, curveSegments: 1 });
    g.computeVertexNormals();
    return g;
  }, [part]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <primitive object={geometry} attach="geometry" />;
}

const LEAF_COLORS: Record<DoorLeaf['color'], string> = {
  wall: wallColors.neutral,
  white: '#F4F2EA',
  anthracite: '#3A3B36',
  hickory: '#C9A46E',
};

/**
 * Dverné krídlo otáčané okolo pántov. Klik (bez ťahania) dvere otvorí alebo zatvorí,
 * pohyb je plynulý (~0,4 s).
 */
function DoorMesh({ leaf, openingId, wood, paint }: { leaf: DoorLeaf; openingId: string; wood: string; paint?: string | null }) {
  const closed = useApp((s) => !!s.doorsClosed[openingId]);
  const toggle = useApp((s) => s.toggleDoor);
  const ref = useRef<THREE.Group>(null);
  // najkratšia cesta medzi uhlami
  const delta = Math.atan2(Math.sin(leaf.open - leaf.closed), Math.cos(leaf.open - leaf.closed));
  const openAngle = leaf.closed + delta;
  // počiatočný uhol len pri vzniku – ďalej ho riadi animácia v useFrame
  const [initial] = useState(() => (closed ? leaf.closed : openAngle));
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const goal = closed ? leaf.closed : openAngle;
    const diff = goal - g.rotation.y;
    g.rotation.y = Math.abs(diff) < 0.002 ? goal : g.rotation.y + diff * Math.min(1, dt * DOOR_EASE);
  });
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (commenting()) return;
    if (e.delta > 6) return; // ťahanie pohľadu nie je klik
    e.stopPropagation();
    toggle(openingId);
    if (useApp.getState().viewState === 'new') useApp.getState().select({ kind: 'door', id: openingId, label: leafLabel(openingId) });
  };
  const color = leaf.color === 'hickory' ? wood : (paint ?? LEAF_COLORS[leaf.color]);
  return (
    <group ref={ref} userData={{ target: { kind: 'door', id: openingId, label: leafLabel(openingId) } }} position={[leaf.hinge.x * MM, 0, -leaf.hinge.y * MM]} rotation-y={initial}>
      <mesh
        position={[(leaf.width / 2) * MM, (leaf.bottom + leaf.height / 2) * MM, ((leaf.thicknessSide * LEAF_T) / 2) * MM]}
        castShadow
        receiveShadow
        onClick={onClick}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <boxGeometry args={[leaf.width * MM, leaf.height * MM, LEAF_T * MM]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* kľučka / úchytka: pri klasických dverách kľučka, pri skrytých a skriňových len tenká lišta */}
      <mesh position={[(leaf.width - 70) * MM, 1050 * MM, ((leaf.thicknessSide * LEAF_T) / 2) * MM]}>
        <boxGeometry args={[leaf.color === 'white' || leaf.color === 'anthracite' ? 0.12 : 0.012, 0.02, (LEAF_T + 50) * MM]} />
        <meshStandardMaterial color="#2A2A28" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * Otváracie dvierka skrine: otáčajú sa okolo pántov, klik ich otvorí / zatvorí.
 * Diely s rovnakou osou pántov (sklo + rám) sa pohybujú spolu.
 */
/** Rozmery nábytku v miestnosti, kde práve stojím (prechádzka, tlačidlo „Rozmery“). */
function DimLabels({ building }: { building: Building }) {
  const on = useApp((s) => s.showDims);
  const roomId = useApp((s) => s.currentRoomId);
  const viewState = useApp((s) => s.viewState);
  const all = useMemo(() => fixtureDims(building, viewState), [building, viewState]);
  if (!on) return null;
  return (
    <>
      {all
        .filter((l) => l.roomId === roomId && !l.mover)
        .map((l) => (
          <Html key={l.id} position={[l.at.x * MM, (l.at.z + 60) * MM, -l.at.y * MM]} center zIndexRange={[1, 0]}>
            <div className="dim-label">
              <b>{l.name}</b>
              <span>{dimText(l)}</span>
            </div>
          </Html>
        ))}
    </>
  );
}

/** Otočná polica (karusel v rohovej skrinke): klik prepína, otáča sa okolo zvislej osi. */
function PivotPart({ fixtureId, part, color, tex, roughness, metalness }: { fixtureId: string; part: FixturePart; color: string; tex?: string; roughness: number; metalness?: number }) {
  const key = moverKey(fixtureId, part)!;
  const open = useApp((s) => !!s.frontsOpen[key]);
  const toggle = useApp((s) => s.toggleFront);
  const ref = useRef<THREE.Group>(null);
  const phase = useRef(open ? 1 : 0);
  const v = part.pivot!;
  // kladný uhol = proti smeru hodinových ručičiek v pôdoryse = kladná rotácia okolo osi y v scéne;
  // pri `out` sa najprv celá polica vysunie (posun osi), potom sa otočí
  const apply = (g: THREE.Group, t: number) => {
    const ps = pivotPose(part, t);
    g.position.set((v.x + ps.dx) * MM, 0, -(v.y + ps.dy) * MM);
    g.rotation.y = ps.angle;
  };
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const goal = open ? 1 : 0;
    const diff = goal - phase.current;
    if (diff === 0) return;
    phase.current = Math.abs(diff) < 0.002 ? goal : phase.current + Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.6);
    apply(g, phase.current);
  });
  const round = isRounded(part);
  return (
    <group>
      <group ref={(g) => { ref.current = g; if (g) apply(g, phase.current); }} userData={{ mover: key }}>
        <group position={[-v.x * MM, 0, v.y * MM]}>
          <mesh
            position={round ? [0, part.z * MM, 0] : [(part.x + part.w / 2) * MM, (part.z + part.h / 2) * MM, -(part.y + part.d / 2) * MM]}
            rotation-x={round ? -Math.PI / 2 : 0}
            castShadow
            receiveShadow
            onClick={(e: ThreeEvent<MouseEvent>) => {
              if (commenting()) return;
              if (e.delta > 6) return;
              e.stopPropagation();
              toggle(key);
            }}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            {round ? <RoundedGeometry part={part} /> : <MeterBox w={part.w * MM} h={part.h * MM} d={part.d * MM} />}
            <PartMaterial tex={tex} color={color} roughness={roughness} metalness={metalness} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Priznaná škára okolo čela: tmavá tieňová linka po obvode (škáry 2–3 mm by inak v 3D zanikli). */
function JointEdges() {
  return <Edges threshold={20} color="#2b2720" lineWidth={1} />;
}

/** Čelo šuplíka / veko (nie telo šuplíka): diel z materiálu čiel, tenký v jednom smere. */
const isFrontPanel = (p: FixturePart) => p.mat !== 'white-matte' && p.mat !== 'black' && p.mat !== 'grey-gloss' && Math.min(p.w, p.d, p.h) <= 20;

/** Šuplík (vysúva sa) alebo veko (vyklápa sa nahor) – klik prepína, animácia 0 → 1. */
function MovingPart({ fixtureId, part, color, tex, roughness, metalness }: { fixtureId: string; part: FixturePart; color: string; tex?: string; roughness: number; metalness?: number }) {
  const key = moverKey(fixtureId, part)!;
  const open = useApp((s) => !!s.frontsOpen[key]);
  const toggle = useApp((s) => s.toggleFront);
  const ref = useRef<THREE.Group>(null);
  const phase = useRef(open ? 1 : 0);
  const apply = (g: THREE.Group, t: number) => {
    if (part.slide) {
      const o = slideOffset(part, t);
      g.position.set(o.x * MM, 0, -o.y * MM);
    } else if (part.tilt) {
      const a = (Math.PI / 2) * t;
      const dir = part.tilt.toward;
      if (dir[0] === 'y') g.rotation.x = (dir === 'y+' ? -1 : 1) * a;
      else g.rotation.z = (dir === 'x+' ? -1 : 1) * a;
    } else {
      const lp = liftPose(part, t);
      const n = part.lift!.hinge;
      if (lp.alongX) g.rotation.x = (n === 'y+' ? -1 : 1) * lp.angle;
      else g.rotation.z = (n === 'x+' ? -1 : 1) * lp.angle;
    }
  };
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const goal = open ? 1 : 0;
    const diff = goal - phase.current;
    if (diff === 0) return;
    phase.current = Math.abs(diff) < 0.002 ? goal : phase.current + Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.4);
    apply(g, phase.current);
  });
  const cx = part.x + part.w / 2;
  const cy = part.y + part.d / 2;
  const cz = part.z + part.h / 2;
  // pivot: šuplík = počiatok (posúva sa celý), veko = os pántov na hornej hrane
  // os otáčania: veko = horná hrana na strane pántov, sklápacie dvierka = spodná hrana na líci
  const lp = part.lift ? liftPose(part, 0) : part.tilt ? { alongX: part.tilt.toward[0] === 'y', axis: part.tilt.at, z: part.tilt.z } : null;
  const pivot: [number, number, number] = !lp ? [0, 0, 0] : lp.alongX ? [0, lp.z * MM, -lp.axis * MM] : [lp.axis * MM, lp.z * MM, 0];
  const local: [number, number, number] = !lp
    ? [cx * MM, cz * MM, -cy * MM]
    : lp.alongX
      ? [cx * MM, (cz - lp.z) * MM, -(cy - lp.axis) * MM]
      : [(cx - lp.axis) * MM, (cz - lp.z) * MM, -cy * MM];
  return (
    <group position={pivot}>
      <group ref={(g) => { ref.current = g; if (g) apply(g, phase.current); }} userData={{ mover: key }}>
        <mesh
          position={local}
          castShadow
          receiveShadow
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (commenting()) return;
            if (e.delta > 6) return;
            e.stopPropagation();
            toggle(key);
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <MeterBox w={part.w * MM} h={part.h * MM} d={part.d * MM} />
          <PartMaterial tex={tex} color={color} roughness={roughness} metalness={metalness} />
          {isFrontPanel(part) && <JointEdges />}
        </mesh>
      </group>
    </group>
  );
}

/** Oblé dvierka (štvrťkruhový plášť) otáčané okolo pántu na konci oblúka. */
function ArcDoor({ fixtureId, part, color, tex, roughness }: { fixtureId: string; part: FixturePart; color: string; tex?: string; roughness: number }) {
  const a = part.arc!;
  const key = moverKey(fixtureId, part)!;
  const open = useApp((s) => !!s.frontsOpen[key]);
  const toggle = useApp((s) => s.toggleFront);
  const ref = useRef<THREE.Group>(null);
  const phase = useRef(open ? 1 : 0);
  const geometry = useMemo(() => {
    // pôdorysné súradnice vzhľadom na pánt (mm → m)
    const pt = (r: number, ang: number) => new THREE.Vector2((a.cx + r * Math.cos(ang) - a.hx) * MM, (a.cy + r * Math.sin(ang) - a.hy) * MM);
    const n = 24;
    const outer = Array.from({ length: n + 1 }, (_, i) => pt(a.r, a.from + ((a.to - a.from) * i) / n));
    const inner = Array.from({ length: n + 1 }, (_, i) => pt(a.r - a.t, a.to - ((a.to - a.from) * i) / n));
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([...outer, ...inner]), { depth: part.h * MM, bevelEnabled: false, curveSegments: 1 });
    g.computeVertexNormals();
    return g;
  }, [a, part.h]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const apply = (g: THREE.Group, t: number) => {
    g.rotation.y = ((a.angle * Math.PI) / 180) * t;
  };
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const goal = open ? 1 : 0;
    const diff = goal - phase.current;
    if (diff === 0) return;
    phase.current = Math.abs(diff) < 0.002 ? goal : phase.current + Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.4);
    apply(g, phase.current);
  });
  return (
    <group position={[a.hx * MM, part.z * MM, -a.hy * MM]}>
      <group ref={(g) => { ref.current = g; if (g) apply(g, phase.current); }} userData={{ mover: key }}>
        <mesh
          rotation-x={-Math.PI / 2}
          castShadow
          receiveShadow
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (commenting()) return;
            if (e.delta > 6) return;
            e.stopPropagation();
            toggle(key);
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <primitive object={geometry} attach="geometry" />
          <PartMaterial tex={tex} color={color} roughness={roughness} />
        </mesh>
      </group>
    </group>
  );
}

function SwingFront({
  fixtureId,
  part,
  color,
  tex,
  roughness,
  opacity,
  metalness,
  handles,
  handle,
}: {
  fixtureId: string;
  part: FixturePart;
  color: string;
  tex?: string;
  roughness: number;
  opacity?: number;
  metalness?: number;
  /** úchytky na týchto dvierkach (súradnice bytu) – otáčajú sa spolu s nimi */
  handles?: FixturePart[];
  handle?: Handle;
}) {
  const leaf = frontLeaf(part)!;
  const key = frontKey(fixtureId, leaf);
  const open = useApp((s) => !!s.frontsOpen[key]);
  const toggle = useApp((s) => s.toggleFront);
  const ref = useRef<THREE.Group>(null);
  const [initial] = useState(() => frontAngle(leaf, open ? 1 : 0));
  const phase = useRef(open ? 1 : 0);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const goal = open ? 1 : 0;
    const diff = goal - phase.current;
    if (diff === 0) return;
    phase.current = Math.abs(diff) < 0.002 ? goal : phase.current + Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.4);
    g.rotation.y = frontAngle(leaf, phase.current);
  });
  // poloha dielu v lokálnych súradniciach dvierok (od osi pántov)
  const alongX = part.swing!.toward.startsWith('y');
  const a0 = alongX ? part.x : part.y;
  const a1 = alongX ? part.x + part.w : part.y + part.d;
  const atStart = part.swing!.hinge === 'start';
  const from = atStart ? a0 - (alongX ? leaf.hinge.x : leaf.hinge.y) : (alongX ? leaf.hinge.x : leaf.hinge.y) - a1;
  const len = a1 - a0;
  return (
    <group ref={ref} position={[leaf.hinge.x * MM, 0, -leaf.hinge.y * MM]} rotation-y={initial} userData={{ mover: key }}>
      <mesh
        position={[(from + len / 2) * MM, (part.z + part.h / 2) * MM, ((leaf.side * leaf.thickness) / 2) * MM]}
        castShadow
        receiveShadow
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (commenting()) return;
          if (e.delta > 6) return;
          e.stopPropagation();
          toggle(key);
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <MeterBox w={len * MM} h={part.h * MM} d={leaf.thickness * MM} />
        <PartMaterial tex={tex} color={color} roughness={roughness} metalness={metalness} opacity={opacity} />
        {part.mat !== 'glass-grey' && <JointEdges />}
      </mesh>
      {handle &&
        handles?.map((hp, k) => {
          // poloha úchytky v súradniciach dvierok: od osi pántov pozdĺž dvierok, smerom von od líca
          const b0 = alongX ? hp.x : hp.y;
          const b1 = alongX ? hp.x + hp.w : hp.y + hp.d;
          const hinge = alongX ? leaf.hinge.x : leaf.hinge.y;
          const s0 = atStart ? b0 - hinge : hinge - b1;
          const sl = b1 - b0;
          const depth = alongX ? hp.d : hp.w;
          return (
            <mesh key={k} position={[(s0 + sl / 2) * MM, (hp.z + hp.h / 2) * MM, (-leaf.side * depth / 2) * MM]} castShadow>
              <boxGeometry args={[sl * MM, hp.h * MM, depth * MM]} />
              <meshStandardMaterial color={handle.farba} roughness={0.35} metalness={handle.kov ? 0.8 : 0} />
            </mesh>
          );
        })}
    </group>
  );
}
