import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { Marker, Polyline, Popup, useMap } from 'react-leaflet';
import { MapAnnotation, MapPoint } from '../services/flows';
import { safeColor } from '../services/markerStyle';

function DirectedPath({ points, color, name }: { points: MapPoint[]; color: string; name: string }) {
  const map = useMap();
  const line = useRef<L.Polyline>(null);
  useEffect(() => {
    const layer = line.current;
    const path = layer?.getElement();
    if (!(path instanceof SVGPathElement)) return;
    const svg = path.ownerSVGElement;
    if (!svg) return;
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    const marker = document.createElementNS(ns, 'marker');
    const id = `flow-arrow-${L.Util.stamp(layer)}`;
    marker.id = id;
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '8'); marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '5'); marker.setAttribute('markerHeight', '5');
    marker.setAttribute('orient', 'auto');
    const arrow = document.createElementNS(ns, 'path');
    arrow.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z'); arrow.setAttribute('fill', safeColor(color));
    marker.appendChild(arrow); defs.appendChild(marker); svg.appendChild(defs);
    path.setAttribute('marker-end', `url(#${id})`);
    return () => { path.removeAttribute('marker-end'); defs.remove(); };
  }, [map, color, points]);
  const distances = points.slice(1).map((point, index) => L.latLng(points[index]).distanceTo(point));
  const halfway = distances.reduce((sum, distance) => sum + distance, 0) / 2;
  let accumulated = 0;
  let arrow: { point: MapPoint; angle: number } | undefined;
  for (let i = 0; i < distances.length; i++) {
    const distance = distances[i];
    if (distance > 0 && accumulated + distance >= halfway) {
      const ratio = (halfway - accumulated) / distance;
      const a = points[i], b = points[i + 1];
      arrow = { point: [a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio], angle: Math.atan2(-(b[0] - a[0]), (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180)) * 180 / Math.PI };
      break;
    }
    accumulated += distance;
  }
  return <>
    <Polyline ref={line} positions={points} pathOptions={{ color: safeColor(color), weight: 4, opacity: .95, lineCap: 'round' }}><Popup><strong>{name}</strong><p>Panah menunjukkan arah aliran.</p></Popup></Polyline>
    {arrow && <Marker position={arrow.point} interactive={false} zIndexOffset={-300} icon={L.divIcon({ className: 'flow-direction-arrow', iconSize: [22, 22], iconAnchor: [11, 11], html: `<svg width="22" height="22" viewBox="0 0 22 22" style="transform:rotate(${arrow.angle}deg)"><path d="M3 3 L20 11 L3 19 L7 11 Z" fill="${safeColor(color)}" stroke="white" stroke-width="1.4"/></svg>` })} />}
  </>;
}
export function FlowPaths({ annotations }: { annotations: MapAnnotation[] }) {
  return <>{annotations.filter(item => item.kind === 'flow').map(item => <DirectedPath key={item.id} points={item.geometry} color={item.color} name={item.name} />)}</>;
}
export function FlowPreview({ points, color }: { points: MapPoint[]; color: string }) {
  return points.length > 1 ? <DirectedPath points={points} color={color} name="Pratinjau alur" /> : null;
}
