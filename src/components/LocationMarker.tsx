import L from 'leaflet';
import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import { TrashLocation } from '../types/location';
import { LocationPopup } from './LocationPopup';
import { markerStyle, safeColor, markerTextColor } from '../services/markerStyle';

export function createTrashPinIcon(color = '#16a34a', temporary = false, pointNumber?: number): L.DivIcon {
  const markerColor = safeColor(color);
  return L.divIcon({
    className: 'custom-pin-container',
    html: `<div class="custom-trash-pin ${temporary ? 'pin-temporary' : ''}" style="--pin-color: ${markerColor}; --pin-border: ${markerColor};">${temporary ? '<div class="pin-radar"></div>' : ''}<div class="pin-head">${Number.isInteger(pointNumber) && pointNumber! > 0 ? `<span class="pin-number" style="color:${markerTextColor(markerColor)}">${pointNumber}</span>` : '<span class="pin-dot-core"></span>'}</div><div class="pin-point"></div></div>`,
    iconSize: [32, 42], iconAnchor: [16, 42], popupAnchor: [0, -38],
  });
}
interface LocationMarkerProps {
  pointNumber?: number;
  location: TrashLocation;
  onViewDetails: (location: TrashLocation) => void;
  onEdit: (location: TrashLocation) => void;
  onDelete: (location: TrashLocation) => void;
}

export const LocationMarker: React.FC<LocationMarkerProps> = ({
  pointNumber,
  location,
  onViewDetails,
  onEdit,
  onDelete,
}) => {
  const icon = React.useMemo(() => {
    return createTrashPinIcon(markerStyle(location).color, false, pointNumber);
  }, [location.marker_color, pointNumber]);

  return (
    <Marker position={[location.latitude, location.longitude]} icon={icon}>
      <Popup className="trash-popup-container" maxWidth={320}>
        <LocationPopup
          location={location}
          onViewDetails={() => onViewDetails(location)}
          onEdit={() => onEdit(location)}
          onDelete={() => onDelete(location)}
        />
      </Popup>
    </Marker>
  );
};
