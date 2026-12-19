import { useMemo } from 'react';
import type { ArtPiece } from '../types/model';
import { artTexture } from './artTextures';

const MM = 1 / 1000;
/** o koľko je plátno za rámom zapustené (mm) */
const INSET = 6;

/** líce: maľovaný motív (s paspartou) alebo zrkadlo */
function Face({ piece, w, h }: { piece: ArtPiece; w: number; h: number }) {
  const map = useMemo(() => artTexture(piece.motif, w, h, piece.passe ?? 0), [piece.motif, w, h, piece.passe]);
  // zrkadlo: namaľovaný svetlý odraz + lesk (čistý kov by bez skutočného zrkadlenia vyšiel čierny)
  if (piece.mirror) return <meshStandardMaterial map={map} metalness={0.25} roughness={0.08} />;
  return <meshStandardMaterial map={map} roughness={piece.passe ? 0.55 : 0.85} />;
}

/**
 * Obraz / zrkadlo / hodiny na stene v 3D: rám z líšt (alebo plátno na blindráme) a motív z `artTexture`.
 * Kruhové kusy sú hladké valce. Líce smeruje na −y pôdorysu (v 3D +z); natočenie dáva skupina kusu.
 */
export function ArtMesh({ piece: p }: { piece: ArtPiece }) {
  const cx = p.x * MM;
  const cy = (p.z + p.h / 2) * MM;
  const cz = -p.y * MM;
  const d = p.depth * MM;
  const front = d / 2;
  const f = p.frame;
  const fw = f ? f.width : 0;
  const frameMat = f && <meshStandardMaterial color={f.color} roughness={f.metal ? 0.35 : 0.6} metalness={f.metal ? 0.5 : 0} />;

  if (p.shape === 'circle') {
    const r = (p.w / 2) * MM;
    const ri = (p.w / 2 - fw) * MM;
    return (
      <group position={[cx, cy, cz]}>
        {/* telo: rám alebo boky plátna */}
        <mesh rotation-x={Math.PI / 2} castShadow receiveShadow>
          <cylinderGeometry args={[r, r, d, 72]} />
          {frameMat ?? <meshStandardMaterial color={p.edge ?? '#EEE'} roughness={0.85} />}
        </mesh>
        <mesh position-z={front + (f ? 0.0006 : 0.0004)}>
          <circleGeometry args={[ri, 72]} />
          <Face piece={p} w={p.w - 2 * fw} h={p.h - 2 * fw} />
        </mesh>
      </group>
    );
  }

  const W = p.w * MM;
  const H = p.h * MM;
  if (!f)
    // plátno napnuté na blindráme: motív na líci, boky vo farbe plátna
    return (
      <group position={[cx, cy, cz]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[W, H, d]} />
          <meshStandardMaterial color={p.edge ?? '#EEE'} roughness={0.9} />
        </mesh>
        <mesh position-z={front + 0.0004}>
          <planeGeometry args={[W, H]} />
          <Face piece={p} w={p.w} h={p.h} />
        </mesh>
      </group>
    );

  const F = fw * MM;
  const iw = p.w - 2 * fw;
  const ih = p.h - 2 * fw;
  return (
    <group position={[cx, cy, cz]}>
      {/* lišty rámu */}
      {[
        [0, (H - F) / 2, W, F],
        [0, -(H - F) / 2, W, F],
        [-(W - F) / 2, 0, F, H - 2 * F],
        [(W - F) / 2, 0, F, H - 2 * F],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          {frameMat}
        </mesh>
      ))}
      {/* zadná doska a zapustené líce */}
      <mesh position-z={-INSET * MM / 2} receiveShadow>
        <boxGeometry args={[iw * MM, ih * MM, d - INSET * MM]} />
        <meshStandardMaterial color="#E8E4DA" roughness={0.9} />
      </mesh>
      <mesh position-z={front - INSET * MM + 0.0004} receiveShadow>
        <planeGeometry args={[iw * MM, ih * MM]} />
        <Face piece={p} w={iw} h={ih} />
      </mesh>
    </group>
  );
}
