// Auth types (OpenAPI spec)
export interface User {
  userId: string;
  email: string;
  name?: string;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export type CategoryStatus = 'draft' | 'active' | 'paused' | 'exhausted' | 'archived';
export type CategoryType = 'category' | 'partner';

export interface AuditEntry {
  date: string;
  action: string;
  author: string;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  description: string;
  type: CategoryType;
  rateMin: number;
  rateMax: number;
  budget: number;
  spent: number;
  status: CategoryStatus;
  periodMonth: string;
  clientsSelected: number;
  clientsActive: number;
  audienceFilter: { age?: string[]; income?: string[] } | null;
  createdAt: string;
  history: AuditEntry[];
}

export interface ClientCategory {
  categoryId: string;
  categoryName: string;
  emoji: string;
  rate: number;
  active: boolean;
  gmv: number;
  cashback: number;
}

export interface Client {
  id: number;
  ageBucket: string;
  incomeBucket: string;
  selectedCategories: ClientCategory[];
  totalCashback: number;
  totalGmv: number;
}

export interface Period {
  id: string;
  month: string;
  label: string;
  status: 'upcoming' | 'active' | 'closed';
  categoriesCount: number;
  totalBudget: number;
  totalSpent: number;
}

export interface RecommendedCategory {
  category: Category;
  reason: string;
  factors: { label: string; value: number }[];
}

// ── Client API types (OpenAPI spec) ──────────────────────────────────────────

export type BudgetState = 'available' | 'low' | 'exhausted';

export interface RecommendedCashbackItem {
  cashbackId: string;
  name: string;
  engName?: string;
  subtitle?: string;
  iconUrl?: string;
  predictedCashbackPercent: number;
  rank: number;
  budgetState: BudgetState;
}

export interface FeatureContribution {
  feature: string;
  contribution: number;
}

export interface CategoryFeatureImportance {
  category: string;
  featureContributions: FeatureContribution[];
}

export interface ScoredCategoryItem {
  category: string;
  score: number;
}

export interface PersonalizedCashbacksResponse {
  clientId: string;
  period: string;
  recommendationSessionId: string;
  modelVersion?: string;
  topK: 5;
  selectionLimit: 3;
  items: RecommendedCashbackItem[];
  allCandidates?: ScoredCategoryItem[];
  perCategoryFeatureImportance?: CategoryFeatureImportance[];
}

export interface SelectCashbacksRequest {
  period: string;
  recommendationSessionId: string;
  cashbackIds: string[];
}

export interface ClientCashbackSelection {
  selectionId: string;
  clientId: string;
  cashbackId: string;
  period: string;
  recommendationSessionId: string;
  sourceRank?: number;
  selectedCashbackPercent: number;
  state: 'selected' | 'removed';
  selectedAt: string;
}

export interface SelectionResponse {
  clientId: string;
  period: string;
  recommendationSessionId: string;
  selectionLimit: 3;
  items: ClientCashbackSelection[];
}

export interface CashbackProgressItem {
  cashbackId: string;
  name: string;
  engName?: string;
  totalSpent: number;
  totalSaved: number;
  spendOperations: number;
}

export interface ProgressTotals {
  totalSpent: number;
  totalSaved: number;
  spendOperations: number;
}

export interface ProgressResponse {
  clientId: string;
  period: string;
  totals: ProgressTotals;
  items: CashbackProgressItem[];
}
