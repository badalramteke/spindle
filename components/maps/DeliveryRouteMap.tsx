'use client';

import dynamic from 'next/dynamic';

const LeafletDeliveryMap = dynamic(
  () => import('@/components/maps/LeafletDeliveryMap').then((mod) => mod.LeafletDeliveryMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-60 sm:h-64 rounded-map border border-outline-subtle bg-map-gray flex items-center justify-center text-body-sm text-slate-ink">
        Loading Hingna MIDC route map...
      </div>
    ),
  }
);

export interface DeliveryRouteMapProps {
  pickupLat: number;
  pickupLng: number;
  pickupName: string;
  dropLat: number;
  dropLng: number;
  dropName: string;
  deliveryStatus: string;
}

export function DeliveryRouteMap(props: DeliveryRouteMapProps) {
  return <LeafletDeliveryMap {...props} />;
}
