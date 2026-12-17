import { useEffect, useState } from 'react';
import {
  CAST_ART,
  ISO_PROP_ART,
  ISO_STATION_ART,
  ISO_TILE_ART,
  PIXEL_ICON_ART,
  PORTRAIT_ART,
  STATION_ART,
  TROPHY_ART,
  VENUE_ART,
  type IsoPropKey,
  type IsoTileKey,
} from '@/assets/artManifest';
import { assetUrl } from '@/assets/palettes';
import type { StationType, TrophyDef, VenueDef } from '@/types/game';
import type { PixelIconName } from '@/types/media';

export type { IsoPropKey, IsoTileKey };

// Optional illustrations may ship later than the manifest.
const shipped = new Set(
  Object.keys(
    import.meta.glob('/public/assets/art/{stations,venues,cast,trophies,icons,portraits}/*.{png,webp}'),
  ),
);
const shippedIso = new Set(
  Object.keys(import.meta.glob('/public/assets/art/iso/{stations,props,tiles}/*.png')),
);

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

export function isoStationArt(type: StationType): string | undefined {
  return shippedIso.has('/public/assets/art/iso/stations/' + type + '.png')
    ? ISO_STATION_ART[type]
    : undefined;
}

export function isoPropArt(key: IsoPropKey): string | undefined {
  return shippedIso.has('/public/assets/art/iso/props/' + key + '.png')
    ? ISO_PROP_ART[key]
    : undefined;
}

export function isoTileArt(key: IsoTileKey): string | undefined {
  return shippedIso.has('/public/assets/art/iso/tiles/' + key + '.png')
    ? ISO_TILE_ART[key]
    : undefined;
}

export function pixelIconArt(name: PixelIconName): string | undefined {
  return shipped.has('/public/assets/art/icons/' + name + '.png')
    ? PIXEL_ICON_ART[name]
    : undefined;
}

export function portraitArt(id?: string): string | undefined {
  if (!id) return undefined;
  const rel = 'assets/art/portraits/' + id + '.png';
  if (!shipped.has('/public/' + rel)) return undefined;
  return PORTRAIT_ART[id] ?? assetUrl(rel);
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
