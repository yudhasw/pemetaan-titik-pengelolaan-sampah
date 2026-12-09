import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { StudiesController } from '../hooks/useStudies';
import { Actor, ACTOR_ROLES, POWER_RANKINGS } from '../services/studies';

export function diagramPosition(actor: Actor, index: number) {
  return { x: actor.diagram_x ?? 770 + (index % 2) * 180, y: actor.diagram_y ?? 95 + (Math.floor(index / 2) % 5) * 125 };
}
export function isCommunityPosition(x: number, y: number) { return Math.hypot(x - 350, y - 380) < 280; }
export function ChapatiDiagram({ store }: { store: StudiesController }) {
  const drag = useRef<{ id: string; dx: number; dy: number; startX: number; startY: number } | null>(null);
  const disabled = store.busy || store.loading;
  function point(event: PointerEvent<SVGGElement>) {
    const svg = event.currentTarget.ownerSVGElement!;
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const p = svg.createSVGPoint(); p.x = event.clientX; p.y = event.clientY;
    return p.matrixTransform(matrix.inverse());
  }
  function move(actor: Actor, x: number, y: number) {
    store.updateActor(actor, { diagram_x: Math.max(80, Math.min(1020, x)), diagram_y: Math.max(60, Math.min(700, y)), diagram_pinned: false });
  }
  function pin(actor: Actor, index: number) {
    const { x, y } = diagramPosition(actor, index);
    store.updateActor(actor, { diagram_x: x, diagram_y: y, diagram_pinned: !actor.diagram_pinned });
  }
  return <section className="study-card chapati-layout">
    <div className="chapati-canvas">
      <p className="study-footnote">Geser aktor untuk mengatur hubungan antaraktor dan perannya, lalu pin untuk mengunci posisi. Di dalam lingkaran: masyarakat sekitar. Di luar: bukan masyarakat sekitar. Posisi awal belum merupakan penilaian.</p>
      <svg viewBox="0 0 1100 760" className="chapati-interactive" aria-label="Diagram chapati yang dapat diatur posisinya">
        <title>Posisi aktor dan peran. Kedekatan antaraktor diatur manual.</title>
        <circle cx="350" cy="380" r="280" fill="#ecfdf5" stroke="#047857" strokeWidth="2" />
        <text x="350" y="76" textAnchor="middle" className="chapati-center">Masyarakat sekitar</text>
        <text x="875" y="35" textAnchor="middle" className="chapati-label">Di luar masyarakat sekitar</text>
        {store.actors.map((actor, index) => {
          const { x, y } = diagramPosition(actor, index);
          return <g key={actor.id} transform={`translate(${x} ${y})`} role="button" tabIndex={disabled ? -1 : 0} aria-label={`${actor.name}: ${actor.diagram_pinned ? 'dipin, buka pin untuk memindahkan' : 'geser atau gunakan tombol panah, Enter untuk pin'}`} aria-pressed={actor.diagram_pinned} aria-disabled={disabled} className={`chapati-node ${actor.diagram_pinned ? 'is-pinned' : ''}`}
            onPointerDown={event => {
              if (disabled || actor.diagram_pinned) return;
              const p = point(event); if (!p) return;
              event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { id: actor.id, dx: p.x - x, dy: p.y - y, startX: x, startY: y };
            }}
            onPointerMove={event => { if (drag.current?.id !== actor.id) return; const p = point(event); if (p) move(actor, p.x - drag.current.dx, p.y - drag.current.dy); }}
            onPointerUp={event => { if (drag.current?.id !== actor.id) return; drag.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
            onPointerCancel={() => { if (drag.current?.id === actor.id) { move(actor, drag.current.startX, drag.current.startY); drag.current = null; } }}
            onKeyDown={event => {
              if (disabled) return;
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pin(actor, index); return; }
              if (actor.diagram_pinned) return;
              const delta = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[event.key];
              if (delta) { event.preventDefault(); move(actor, x + delta[0], y + delta[1]); }
            }}>
            <title>{actor.name}{actor.diagram_pinned ? ' (dipin)' : ''}</title>
            <rect x="-72" y="-40" width="144" height="80" rx="12" fill="white" stroke={actor.diagram_pinned ? '#047857' : '#64748b'} strokeWidth={actor.diagram_pinned ? 3 : 1.5} />
            <text textAnchor="middle" y="-14" className="chapati-node-name">{actor.name.length > 21 ? `${actor.name.slice(0, 20)}…` : actor.name}</text>
            {ACTOR_ROLES.map((role, roleIndex) => {
              const rank = POWER_RANKINGS.find(item => item.value === actor.role_rankings[role.key]);
              return <g key={role.key} transform={`translate(${-48 + roleIndex * 32} 12)`}><title>{role.label}: {rank?.value ?? 'belum diisi'}</title><circle r="12" fill={rank?.color ?? '#e5e7eb'} stroke="#64748b" /><text textAnchor="middle" y="4" style={{ fontSize: 12, fill: rank?.value === 1 ? 'white' : '#18181b' }}>{rank?.value ?? '·'}</text></g>;
            })}
          </g>;
        })}
      </svg>
      <p className="study-footnote">Urutan bulatan: pengambil keputusan, koordinator, pelaksana harian, pendukung. Jarak antaraktor dapat menggambarkan hubungan antarperan sesuai hasil diskusi. Tekan Simpan perubahan untuk menyimpan posisi dan pin.</p>
      <div className="power-ranking-legend" aria-label="Legenda power ranking">{POWER_RANKINGS.map(rank => <span key={rank.value}><i className="power-ranking-dot" style={{ backgroundColor: rank.color }} aria-hidden="true" />{rank.value} · {rank.label}</span>)}</div>
    </div>
    <div className="chapati-settings"><h3>Posisi & pin</h3>{store.actors.map((actor, index) => {
      const position = diagramPosition(actor, index);
      return <div key={actor.id} className="actor-diagram-controls"><strong>{actor.name}</strong><p className="study-footnote">{actor.diagram_x === null ? 'Belum diposisikan' : isCommunityPosition(position.x, position.y) ? 'Masyarakat sekitar' : 'Bukan masyarakat sekitar'}</p><button className="btn btn-outline" disabled={disabled} onClick={() => pin(actor, index)} aria-label={`${actor.diagram_pinned ? 'Buka pin' : 'Pin posisi'} ${actor.name}`}>{actor.diagram_pinned ? 'Buka pin' : 'Pin posisi'}</button></div>;
    })}</div>
  </section>;
}
