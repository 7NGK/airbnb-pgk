import hostJessicaAvatar from '../assets/images/host_jessica_avatar_1794204978093.jpg';
import desertOasisPoolJacuzzi from '../assets/images/desert_oasis_pool_jacuzzi_1794204978214.jpg';
import desertOasisLivingRoom from '../assets/images/desert_oasis_living_room_1794204979222.jpg';
import reviewerEricAvatar from '../assets/images/reviewer_eric_avatar_1794205776781.jpg';
import reviewerTheoAvatar from '../assets/images/reviewer_theo_avatar_1794205778626.jpg';

export const DEFAULT_HOUSE_COVER = desertOasisPoolJacuzzi;

export const ASSETS = {
  DEFAULT_HOUSE_COVER,
  HOST_JESSICA: hostJessicaAvatar,
  POOL_JACUZZI: desertOasisPoolJacuzzi,
  LIVING_ROOM: desertOasisLivingRoom,
  REVIEWER_ERIC: reviewerEricAvatar,
  REVIEWER_THEO: reviewerTheoAvatar,
} as const;

const LEGACY_ASSET_MAP: Record<string, string> = {
  '/assets/aistudio/image_4e2c10aa.png': desertOasisPoolJacuzzi,
  '/public/assets/aistudio/image_4e2c10aa.png': desertOasisPoolJacuzzi,
  '/src/assets/images/host_jessica_avatar_1794204978093.jpg': hostJessicaAvatar,
  '/src/assets/images/desert_oasis_pool_jacuzzi_1794204978214.jpg': desertOasisPoolJacuzzi,
  '/src/assets/images/desert_oasis_living_room_1794204979222.jpg': desertOasisLivingRoom,
  '/src/assets/images/reviewer_eric_avatar_1794205776781.jpg': reviewerEricAvatar,
  '/src/assets/images/reviewer_theo_avatar_1794205778626.jpg': reviewerTheoAvatar,
};

/**
 * Normalizes legacy `/public/...` or `/src/assets/...` paths (e.g. from older localStorage seeds)
 * to Vite-bundled or public-root URLs so images work in both dev and production builds.
 */
export function normalizeAssetUrl(url?: string): string {
  if (!url) return DEFAULT_HOUSE_COVER;
  if (LEGACY_ASSET_MAP[url]) return LEGACY_ASSET_MAP[url];
  if (url.startsWith('/public/assets/')) {
    return url.replace('/public/assets/', '/assets/');
  }
  return url;
}
