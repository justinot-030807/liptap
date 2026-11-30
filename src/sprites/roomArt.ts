import { useEffect, useState } from 'react';
import { CAST_ART, TROPHY_ART, STATION_ART, VENUE_ART } from '@/assets/artManifest';
import type { StationType, TrophyDef, VenueDef } from '@/types/game';

// Optional illustrations may ship later than the manifest.
const shipped = new Set(Object.keys(import.meta.glob('/public/assets/art/{stations,venues,cast,trophies}/*.{png,webp}')));
export function stationArt(type: StationType) {
  return shipped.has('/public/assets/art/stations/' + type + '.png') ? STATION_ART[type] : undefined;
}
export function venueArt(type: VenueDef['backdrop']) {
  return shipped.has('/public/assets/art/venues/' + type + '.webp') ? VENUE_ART[type] : undefined;
}

export function trophyArt(sprite: TrophyDef['sprite']) {
  return shipped.has('/public/assets/art/trophies/' + sprite + '.png') ? TROPHY_ART[sprite] : undefined;
}
export function hostArt() {
  return shipped.has('/public/assets/art/cast/host.png') ? CAST_ART.host : undefined;
}

export function useRoomImage(url?: string, fallback?: string) {
  const [image, setImage] = useState<HTMLImageElement>();
  useEffect(() => {
    setImage(undefined);
    if (!url && !fallback) return;
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => {
      img.onerror = null;
      if (url && fallback) img.src = fallback;
    };
    img.src = url ?? fallback!;
    return () => { img.onload = null; img.onerror = null; };
  }, [url, fallback]);
  return image;
}
