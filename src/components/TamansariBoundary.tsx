import { latLngBounds, LatLngTuple } from 'leaflet';
import { useEffect } from 'react';
import { Pane, Polygon, useMap } from 'react-leaflet';
import boundary from '../data/tamansari-boundary.json';

// GeoJSON stores longitude first; Leaflet expects latitude first.
const rings: LatLngTuple[][] = boundary.geometry.coordinates.map((ring) =>
  ring.map(([lng, lat]) => [lat, lng] as LatLngTuple)
);
export const TAMANSARI_BOUNDS = latLngBounds(rings[0]);
const world: LatLngTuple[] = [[-85, -180], [-85, 180], [85, 180], [85, -180]];

/** Shared by the interactive map and its printable export. */
export function TamansariBoundary({ focusGeometry, fitPadding = 24 }: { focusGeometry?: LatLngTuple[]; fitPadding?: number }) {
  const map = useMap();

  useEffect(() => {
    map.invalidateSize({ pan: false });
    map.fitBounds(focusGeometry?.length ? latLngBounds(focusGeometry) : TAMANSARI_BOUNDS, { padding: [fitPadding, fitPadding], animate: false });
  }, [map, focusGeometry, fitPadding]);

  return (
    <Pane name="tamansari-boundary" style={{ zIndex: 350, pointerEvents: 'none' }}>
      <Polygon
        positions={[world, ...rings]}
        interactive={false}
        pathOptions={{ stroke: false, fillColor: '#0f172a', fillOpacity: 0.5, fillRule: 'evenodd' }}
      />
      <Polygon
        positions={rings}
        interactive={false}
        pathOptions={{ color: '#334155', weight: 2, fill: false }}
      />
    </Pane>
  );
}
