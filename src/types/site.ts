export type WebsiteTrack = 'umkm' | 'corporate' | 'personal';

export type ThemeId =
  | 'stone-atelier'
  | 'botanical-craft'
  | 'espresso-warm'
  | 'midnight-boutique'
  | 'ocean-corporate'
  | 'terracotta-studio'
  | 'royal-navy-gold'
  | 'nordic-slate'
  | 'rose-editorial'
  | 'forest-obsidian';

export type OrderMode = 'cart-and-quick' | 'quick-only';

export type PaymentMethod = 'Transfer Bank' | 'QRIS' | 'COD (Bayar di Tempat)' | 'E-Wallet';

export interface HighlightItem {
  id: string;
  title: string;
  description: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  description: string;
  image?: string;
  featured?: boolean;
}

export interface BankAccountItem {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface UmkmPaymentInfo {
  qrisImage?: string;
  qrisLabel?: string;
  bankAccounts: BankAccountItem[];
  paymentNote?: string;
}

export interface WhatsAppConfig {
  phoneNumber: string;
  orderMode: OrderMode;
  greetingMessage: string;
  includeCustomerName: boolean;
  includeDeliveryAddress: boolean;
  includeNotes: boolean;
  paymentMethods: PaymentMethod[];
  floatingButtonText: string;
}

export type InspirationVisualMood =
  | 'executive-editorial'
  | 'minimal-modern'
  | 'bold-contemporary'
  | 'warm-luxury';

export type InspirationLayoutStyle =
  | 'split-hero'
  | 'editorial-centered'
  | 'asymmetric-showcase';

export type InspirationCornerStyle = 'sharp' | 'refined' | 'rounded';

export interface SiteInspirationStyle {
  sourceUrl: string;
  siteName: string;
  styleSummary: string;
  visualMood: InspirationVisualMood;
  layoutStyle: InspirationLayoutStyle;
  cornerStyle: InspirationCornerStyle;
  isDark: boolean;
  fontPairId: string;
  fontDisplay: string;
  fontBody: string;
  googleFontUrl: string;
  bg: string;
  surface: string;
  surfaceMuted: string;
  ink: string;
  inkMuted: string;
  border: string;
  accent: string;
  accentHover: string;
  accentContrast: string;
  headerBg: string;
  headerInk: string;
  headerInkMuted: string;
  headerBorder: string;
  headerAccent: string;
  headerCtaBg: string;
  headerCtaInk: string;
}

export interface UmkmSiteData {
  track: 'umkm';
  businessName: string;
  businessCategory: string;
  tagline: string;
  shortDescription: string;
  story: string;
  heroImage?: string;
  logoImage?: string;
  backgroundImage?: string;
  highlights: HighlightItem[];
  products: ProductItem[];
  address: string;
  operatingHours: string;
  instagramHandle: string;
  mapsUrl: string;
  theme: ThemeId;
  inspirationStyle?: SiteInspirationStyle;
  whatsapp: WhatsAppConfig;
  paymentInfo?: UmkmPaymentInfo;
}

export interface CorporateMetric {
  id: string;
  value: string;
  label: string;
  context: string;
}

export interface CorporateService {
  id: string;
  title: string;
  scope: string;
  deliverable: string;
  image?: string;
}

export interface CorporateCaseStudy {
  id: string;
  clientName: string;
  sector: string;
  outcomeMetric: string;
  summary: string;
  image?: string;
}

export interface CorporateSiteData {
  track: 'corporate';
  companyName: string;
  industry: string;
  foundedYear: string;
  headquarters: string;
  credentials: string;
  headline: string;
  subheadline: string;
  about: string;
  heroImage?: string;
  logoImage?: string;
  backgroundImage?: string;
  metrics: CorporateMetric[];
  services: CorporateService[];
  caseStudies: CorporateCaseStudy[];
  address: string;
  operatingHours: string;
  email: string;
  linkedinUrl: string;
  ctaLabel: string;
  theme: ThemeId;
  inspirationStyle?: SiteInspirationStyle;
  whatsapp: {
    phoneNumber: string;
    greetingMessage: string;
    floatingButtonText: string;
    inquiryTopics: string[];
  };
}

export interface PersonalWorkItem {
  id: string;
  title: string;
  category: string;
  year: string;
  role: string;
  summary: string;
  outcome: string;
  image?: string;
  linkUrl?: string;
}

export interface PersonalExperienceItem {
  id: string;
  period: string;
  role: string;
  organization: string;
  highlight: string;
}

export interface PersonalSiteData {
  track: 'personal';
  fullName: string;
  roleTitle: string;
  location: string;
  availability: string;
  headline: string;
  bio: string;
  portraitImage?: string;
  logoImage?: string;
  backgroundImage?: string;
  focusAreas: HighlightItem[];
  skills: string[];
  works: PersonalWorkItem[];
  experiences: PersonalExperienceItem[];
  email: string;
  linkedinUrl: string;
  instagramHandle: string;
  portfolioUrl: string;
  ctaLabel: string;
  theme: ThemeId;
  inspirationStyle?: SiteInspirationStyle;
  whatsapp: {
    phoneNumber: string;
    greetingMessage: string;
    floatingButtonText: string;
    collaborationTypes: string[];
  };
}

export type AnySiteData = UmkmSiteData | CorporateSiteData | PersonalSiteData;

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatches: [string, string, string, string];
  fontLabel: string;
  tone: 'light' | 'dark';
}

export interface GeneratedTextFile {
  path: string;
  content: string;
  language: 'html' | 'css' | 'javascript' | 'text';
  bytes: number;
}

export interface SitePreset<T extends AnySiteData = AnySiteData> {
  id: string;
  label: string;
  category: string;
  categoryEn?: string;
  data: T;
}

export interface TrackMetadata {
  id: WebsiteTrack;
  route: string;
  indexLabel: string;
  name: string;
  shortRole: string;
  description: string;
  coverImage: string;
  illustrationBg: string;
  questionnaireSummary: string[];
  pdfExamples: string;
  ctaLabel: string;
}

export type ActiveWorkspaceTab = 'pdf' | 'statements' | 'whatsapp' | 'zip';
