import type { SectionType } from '../types/database';

export interface SectionVisualStyle {
  image: string;
  /** Vibrant inner curved swoosh accent color matching the section thumbnail */
  accentHex: string;
  /** Soft tint fallback background while image loads */
  tintHex: string;
}

export const SOCOTRA_SECTIONS_BANNER = '/sections/socotra-banner.jpg';

export const SECTION_VISUALS: Record<SectionType, SectionVisualStyle> = {
  used: {
    image: '/sections/used.jpg',
    accentHex: '#6CC22E',
    tintHex: '#E5F9D3',
  },
  lands: {
    image: '/sections/lands.jpg',
    accentHex: '#43A047',
    tintHex: '#E3F5E4',
  },
  real_estate_sale: {
    image: '/sections/real_estate_sale.jpg',
    accentHex: '#1D9BF0',
    tintHex: '#E1F2FE',
  },
  real_estate_rent: {
    image: '/sections/real_estate_rent.jpg',
    accentHex: '#F97316',
    tintHex: '#FFF0E3',
  },
  fashion: {
    image: '/sections/fashion.jpg',
    accentHex: '#6366F1',
    tintHex: '#ECECFE',
  },
  electronics: {
    image: '/sections/electronics.jpg',
    accentHex: '#0EA5E9',
    tintHex: '#E0F5FE',
  },
  groceries: {
    image: '/sections/groceries.jpg',
    accentHex: '#22C55E',
    tintHex: '#E3FBE9',
  },
  spare_parts: {
    image: '/sections/spare_parts.jpg',
    accentHex: '#3B82F6',
    tintHex: '#E5EFFD',
  },
  services: {
    image: '/sections/services.jpg',
    accentHex: '#F59E0B',
    tintHex: '#FEF4DC',
  },
  jobs: {
    image: '/sections/jobs.jpg',
    accentHex: '#8B5CF6',
    tintHex: '#F0EAFF',
  },
  tourism: {
    image: '/sections/tourism.jpg',
    accentHex: '#14B8A6',
    tintHex: '#DFF9F5',
  },
  fishing: {
    image: '/sections/fishing.jpg',
    accentHex: '#0284C7',
    tintHex: '#DFF2FD',
  },
  agriculture: {
    image: '/sections/agriculture.jpg',
    accentHex: '#65A30D',
    tintHex: '#ECF9DA',
  },
  restaurants: {
    image: '/sections/restaurants.jpg',
    accentHex: '#EA580C',
    tintHex: '#FFECE0',
  },
  home_decor: {
    image: '/sections/home_decor.jpg',
    accentHex: '#D97706',
    tintHex: '#FDF2DF',
  },
  health_beauty: {
    image: '/sections/health_beauty.jpg',
    accentHex: '#EC4899',
    tintHex: '#FDE8F3',
  },
  education: {
    image: '/sections/education.jpg',
    accentHex: '#4F46E5',
    tintHex: '#E9E8FE',
  },
  events: {
    image: '/sections/events.jpg',
    accentHex: '#A855F7',
    tintHex: '#F4E8FF',
  },
  transport: {
    image: '/sections/transport.jpg',
    accentHex: '#0D9488',
    tintHex: '#DFF7F4',
  },
  community: {
    image: '/sections/community.jpg',
    accentHex: '#10B981',
    tintHex: '#E0F9F0',
  },
};
