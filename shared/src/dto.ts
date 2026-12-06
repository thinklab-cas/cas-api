import type { FeedbackStatus, Role } from './enums';

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export interface SettingPublic {
  unitName: string;
  unitType: 'XA' | 'PHUONG' | 'THI_TRAN';
  placeName: string;
  address: string;
  hotline: string;
  slogan: string;
  primaryColor: string;
  logoUrl: string;
  workingHours: string;
  addressIntro: string;
  directionsUrl: string;
  facebookUrl: string;
  zaloOaUrl: string;
  mapCenterLat: number;
  mapCenterLng: number;
  mapZoom: number;
  hamletLabel: string;
  dvcUrl: string;
  dvcLookupUrl: string;
  facts: { population: string; area: string; areaCount: string; policePoints: string; intro: string };
  privacy: { anonymousAllowed: boolean };
}
export interface NewsItemDto {
  id: number;
  title: string;
  summary: string;
  coverUrl: string;
  category: string;
  categoryId: number;
  isPinned: boolean;
  isMock: boolean;
  publishedAt: string;
  contentHtml?: string;
}
export interface HomeDto {
  setting: SettingPublic;
  banners: { id: number; title: string; imageUrl: string; linkUrl: string }[];
  menu: { id: number; key: string; label: string; description: string; icon: string; color: string; isComingSoon: boolean; section: string }[];
  utilities: { id: number; label: string; icon: string }[];
  news: NewsItemDto[];
}
export interface OfficerDto {
  id: number;
  fullName: string;
  rank: string;
  position: string;
  phone: string;
  address: string;
  areaNote: string;
  avatarUrl: string;
  lat: number | null;
  lng: number | null;
  hamlets: { id: number; name: string }[];
  isMock: boolean;
}
export interface CitizenMe {
  id: number;
  zaloName: string;
  fullName: string;
  phone: string;
  nationalIdMasked: string;
  address: string;
  /** YYYY-MM-DD */
  birthDate: string | null;
  hamletId: number | null;
  hamletName: string | null;
  profileComplete: boolean;
  unseenReplies: number;
  unreadNotices: number;
}
export interface FeedbackDto {
  id: number;
  code: string;
  title: string;
  category: string | null;
  content: string;
  location: string;
  status: FeedbackStatus;
  step: number;
  field: { name: string; color: string } | null;
  priority: string;
  rating: number | null;
  replyContent: string;
  repliedAt: string | null;
  createdAt: string;
  attachments: string[];
}
export interface AdminMe {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  mustChangePassword: boolean;
}
