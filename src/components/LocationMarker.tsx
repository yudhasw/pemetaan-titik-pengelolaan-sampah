import L from 'leaflet';
import React from 'react';
import { Marker, Popup, Tooltip } from 'react-leaflet';
import { TrashLocation } from '../types/location';
import { LocationPopup } from './LocationPopup';
import { markerStyle, safeColor } from '../services/markerStyle';

export function createTrashPinIcon(color = '#16a34a', temporary = false): L.DivIcon {
  const markerColor = safeColor(color);
  return L.divIcon({
    className: 'custom-pin-container',
    html: `<div class="custom-trash-pin ${temporary ? 'pin-temporary' : ''}" style="--pin-color: ${markerColor}; --pin-border: ${markerColor};">${temporary ? '<div class="pin-radar"></div>' : ''}<div class="pin-head"><span class="pin-dot-core"></span></div><div class="pin-point"></div></div>`,
    iconSize: [32, 42], iconAnchor: [16, 42], popupAnchor: [0, -38],
  });
}
interface LocationMarkerProps {
  showLabel?: boolean;
  location: TrashLocation;
  onViewDetails: (location: TrashLocation) => void;
  onEdit: (location: TrashLocation) => void;
  onDelete: (location: TrashLocation) => void;
}

export const LocationMarker: React.FC<LocationMarkerProps> = ({
  showLabel = false,
  location,
  onViewDetails,
  onEdit,
  onDelete,
}) => {
  const icon = React.useMemo(() => {
    return createTrashPinIcon(markerStyle(location).color);
  }, [location.marker_color]);

  return (
    <Marker position={[location.latitude, location.longitude]} icon={icon}>
      {showLabel && location.label?.trim() && (
        <Tooltip permanent direction="right" offset={[14, -22]} className="initiative-point-label" opacity={1}>
          {location.label}
        </Tooltip>
      )}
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
