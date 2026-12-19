'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

interface LeafletDeliveryMapProps {
  pickupLat: number;
  pickupLng: number;
  pickupName: string;
  dropLat: number;
  dropLng: number;
  dropName: string;
  deliveryStatus: string;
}

function makeRoutePin(bg: string, label: string, border = '#111111') {
  return L.divIcon({
    className: 'spindle-delivery-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};border:2.5px solid ${border};color:#FFFFFF;font-weight:700;font-size:11px;box-shadow:0 3px 10px rgba(17,17,17,0.28);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function LeafletDeliveryMap({
  pickupLat,
  pickupLng,
  pickupName,
  dropLat,
  dropLng,
  dropName,
  deliveryStatus,
}: LeafletDeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [(pickupLat + dropLat) / 2, (pickupLng + dropLng) / 2],
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    groupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
    // Initialize map instance once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = groupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const lineColor = deliveryStatus === 'delivered' ? '#16A34A' : '#FF5A5F';
    const routeLine = L.polyline(
      [
        [pickupLat, pickupLng],
        [dropLat, dropLng],
      ],
      {
        color: lineColor,
        weight: 4,
        dashArray: deliveryStatus === 'delivered' ? undefined : '8 6',
        opacity: 0.9,
      }
    ).addTo(group);

    L.marker([pickupLat, pickupLng], {
      icon: makeRoutePin('#FF5A5F', 'P', '#111111'),
    })
      .bindPopup(`<strong>Pickup</strong><br/>${pickupName}`)
      .addTo(group);

    L.marker([dropLat, dropLng], {
      icon: makeRoutePin('#111111', 'D', '#FFFFFF'),
    })
      .bindPopup(`<strong>Drop (Factory Gate)</strong><br/>${dropName}`)
      .addTo(group);

    const bounds = routeLine.getBounds();
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
  }, [pickupLat, pickupLng, pickupName, dropLat, dropLng, dropName, deliveryStatus]);

  return (
    <div
      ref={containerRef}
      className="w-full h-60 sm:h-64 rounded-map border border-outline-subtle overflow-hidden bg-map-gray z-0"
      aria-label="OpenStreetMap pickup to factory gate route map"
    />
  );
}
