'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { NearbyMatchRecord } from '@/lib/matching/rankMatches';

interface LeafletRadarMapProps {
  factoryLat: number;
  factoryLng: number;
  factoryName: string;
  radiusKm: number;
  matches: NearbyMatchRecord[];
}

function makePinIcon(color: string, size = 18, border = '#111111') {
  return L.divIcon({
    className: 'spindle-radar-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid ${border};box-shadow:0 2px 8px rgba(17,17,17,0.32);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function LeafletRadarMap({
  factoryLat,
  factoryLng,
  factoryName,
  radiusKm,
  matches,
}: LeafletRadarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [factoryLat, factoryLng],
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // Initialize map instance once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const circle = L.circle([factoryLat, factoryLng], {
      radius: radiusKm * 1000,
      color: '#111111',
      weight: 1.5,
      dashArray: '6 6',
      fillColor: '#16A34A',
      fillOpacity: 0.06,
    }).addTo(group);

    L.marker([factoryLat, factoryLng], {
      icon: makePinIcon('#111111', 20, '#FFFFFF'),
    })
      .bindPopup(`<strong>${factoryName}</strong><br/>Requesting Factory`)
      .addTo(group);

    for (const match of matches) {
      if (match.latitude === null || match.longitude === null) continue;
      const color = match.is_stale
        ? '#F59E0B'
        : match.full_quantity_available
          ? '#16A34A'
          : '#FF5A5F';

      L.marker([match.latitude, match.longitude], {
        icon: makePinIcon(color, 16, '#111111'),
      })
        .bindPopup(
          `<strong>${match.business_name}</strong><br/>${match.part_name}<br/>${match.distance_km} km • ~${match.estimated_eta_mins} min • ₹${Number(match.price).toLocaleString('en-IN')}`
        )
        .addTo(group);
    }

    const bounds = circle.getBounds();
    map.fitBounds(bounds, { padding: [20, 20], maxZoom: 15 });
  }, [factoryLat, factoryLng, factoryName, radiusKm, matches]);

  return (
    <div
      ref={containerRef}
      className="w-full h-72 sm:h-80 rounded-map border border-outline-subtle overflow-hidden bg-map-gray z-0"
      aria-label="Hingna MIDC nearby verified suppliers radar map"
    />
  );
}
