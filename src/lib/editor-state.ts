import type { EditorState } from '@/components/admin/app-editor';

interface EditableLike {
  name: string;
  slug: string;
  resourceType: EditorState['resourceType'];
  tagline: string;
  shortDescription: string;
  whatItDoes: string;
  problemSolved: string;
  howItHelps: string;
  targetAudience: string[];
  advantages: string[];
  limitations: string[];
  realLifeExamples: string[];
  logoUrl: string | null;
  websiteUrl: string | null;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
  pricingModel: EditorState['pricingModel'];
  pricingDetails: {
    hasFreePlan: boolean | null;
    hasPaidPlan: boolean | null;
    summary: string;
    subscriptionInfo: string;
    limitations: string;
    pricingUrl: string;
  };
  isFeatured: boolean;
  isHiddenGem: boolean;
  lastVerifiedAt: Date | null;
  categoryIds: string[];
  primaryCategoryId: string | null;
  platforms: EditorState['platforms'];
  features: EditorState['features'];
  useCases: { title: string; description: string; keywords: string[] }[];
  sources: {
    sourceName: string;
    sourceUrl: string;
    sourceType: EditorState['sources'][number]['sourceType'];
    notes: string;
    verified: boolean;
  }[];
  sourceMeta: Record<string, { retrievedAt: Date | null; verifiedAt: Date | null }>;
  relations: EditorState['relations'];
}

/** Server data (AppEditable) -> serialisable editor state. */
export function toEditorState(app: EditableLike): EditorState {
  return {
    name: app.name,
    slug: app.slug,
    resourceType: app.resourceType,
    tagline: app.tagline,
    shortDescription: app.shortDescription,
    whatItDoes: app.whatItDoes,
    problemSolved: app.problemSolved,
    howItHelps: app.howItHelps,
    targetAudience: app.targetAudience,
    advantages: app.advantages,
    limitations: app.limitations,
    realLifeExamples: app.realLifeExamples,
    logoUrl: app.logoUrl ?? '',
    websiteUrl: app.websiteUrl ?? '',
    appStoreUrl: app.appStoreUrl ?? '',
    playStoreUrl: app.playStoreUrl ?? '',
    pricingModel: app.pricingModel,
    pricingDetails: { ...app.pricingDetails, pricingUrl: app.pricingDetails.pricingUrl ?? '' },
    isFeatured: app.isFeatured,
    isHiddenGem: app.isHiddenGem,
    lastVerifiedAt: app.lastVerifiedAt ? app.lastVerifiedAt.toISOString().slice(0, 10) : '',
    categoryIds: app.categoryIds,
    primaryCategoryId: app.primaryCategoryId,
    platforms: app.platforms,
    features: app.features.map((f) => ({
      name: f.name,
      description: f.description,
      userBenefit: f.userBenefit,
      example: f.example,
    })),
    useCases: app.useCases.map((u) => ({
      title: u.title,
      description: u.description,
      keywords: u.keywords.join(', '),
    })),
    sources: app.sources.map((s) => ({
      ...s,
      retrievedAt: app.sourceMeta[s.sourceUrl]?.retrievedAt?.toISOString() ?? null,
      verifiedAt: app.sourceMeta[s.sourceUrl]?.verifiedAt?.toISOString() ?? null,
    })),
    relations: app.relations,
  };
}
