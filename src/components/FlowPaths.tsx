import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { Marker, Polyline, Popup, useMap } from 'react-leaflet';
import { MapAnnotation, MapPoint } from '../services/flows';
import { safeColor } from '../services/markerStyle';
import { annotationWidth, DEFAULT_FLOW_WIDTH } from '../../api/_lib/mapTypes';

function DirectedPath({ points, color, name, width }: { points: MapPoint[]; color: string; name: string; width: number }) {
  const map = useMap();
  const line = useRef<L.Polyline>(null);
  const arrowSize = 10 + width * 3;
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
    marker.setAttribute('markerUnits', 'userSpaceOnUse');
    marker.setAttribute('markerWidth', String(arrowSize)); marker.setAttribute('markerHeight', String(arrowSize));
    marker.setAttribute('orient', 'auto');
    const arrow = document.createElementNS(ns, 'path');
    arrow.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z'); arrow.setAttribute('fill', safeColor(color));
    marker.appendChild(arrow); defs.appendChild(marker); svg.appendChild(defs);
    path.setAttribute('marker-end', `url(#${id})`);
    return () => { path.removeAttribute('marker-end'); defs.remove(); };
  }, [map, color, points, arrowSize]);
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
    <Polyline ref={line} positions={points} pathOptions={{ color: safeColor(color), weight: width, opacity: .95, lineCap: 'round' }}><Popup><strong>{name}</strong><p>Panah menunjukkan arah aliran.</p></Popup></Polyline>
    {arrow && <Marker position={arrow.point} interactive={false} zIndexOffset={-300} icon={L.divIcon({ className: 'flow-direction-arrow', iconSize: [arrowSize, arrowSize], iconAnchor: [arrowSize / 2, arrowSize / 2], html: `<svg width="${arrowSize}" height="${arrowSize}" viewBox="0 0 22 22" style="transform:rotate(${arrow.angle}deg)"><path d="M3 3 L20 11 L3 19 L7 11 Z" fill="${safeColor(color)}" stroke="white" stroke-width="1.4"/></svg>` })} />}
  </>;
}
export function FlowPaths({ annotations }: { annotations: MapAnnotation[] }) {
  return <>{annotations.filter(item => item.kind === 'flow').map(item => <DirectedPath key={item.id} points={item.geometry} color={item.color} name={item.name} width={annotationWidth(item)} />)}</>;
}
export function FlowPreview({ points, color, width = DEFAULT_FLOW_WIDTH }: { points: MapPoint[]; color: string; width?: number }) {
  return points.length > 1 ? <DirectedPath points={points} color={color} name="Pratinjau alur" width={width} /> : null;
}
