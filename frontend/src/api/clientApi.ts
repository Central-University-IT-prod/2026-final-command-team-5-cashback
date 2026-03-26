import { z } from "zod";
import { fetchJson } from "@/api/http";
import type {
  PersonalizedCashbacksResponse,
  SelectionResponse,
  ProgressResponse,
} from './types';

// ── Internal backend types ────────────────────────────────────────────────────

interface BackendRecommendedItem {
  cashbackId: string;
  name: string;
  engName?: string;
  subtitle?: string;
  iconUrl?: string;
  predictedCashbackPercent: number;
  rank: number;
  budgetState: string;
}

interface BackendFeatureContribution {
  feature: string;
  contribution: number;
}

interface BackendCategoryFeatureImportance {
  category: string;
  featureContributions: BackendFeatureContribution[];
}

interface BackendScoredCategoryItem {
  category: string;
  score: number;
}

interface BackendPersonalizedResponse {
  clientId: string;
  period: string;
  recommendationSessionId: string;
  modelVersion?: string;
  topK: 5;
  selectionLimit: 3;
  items: BackendRecommendedItem[];
  allCandidates?: BackendScoredCategoryItem[];
  perCategoryFeatureImportance?: BackendCategoryFeatureImportance[];
}

interface BackendClientSelection {
  selectionId: string;
  clientId: string;
  cashbackId: string;
  period: string;
  recommendationSessionId: string;
  sourceRank?: number;
  selectedCashbackPercent: number;
  state: string;
  selectedAt: string;
}

interface BackendSelectionResponse {
  clientId: string;
  period: string;
  recommendationSessionId: string | null;
  selectionLimit: 3;
  items: BackendClientSelection[];
}

interface BackendProgressItem {
  cashbackId: string;
  name: string;
  engName?: string;
  totalSpent: number;
  totalSaved: number;
  spendOperations: number;
}

interface BackendProgressResponse {
  clientId: string;
  period: string;
  totals: { totalSpent: number; totalSaved: number; spendOperations: number };
  items: BackendProgressItem[];
}

const backendRecommendedItemSchema = z.object({
  cashbackId: z.string(),
  name: z.string(),
  engName: z.string().optional(),
  subtitle: z.string().optional(),
  iconUrl: z.string().optional(),
  predictedCashbackPercent: z.number(),
  rank: z.number(),
  budgetState: z.string(),
});

const backendFeatureContributionSchema = z.object({
  feature: z.string(),
  contribution: z.number(),
});

const backendCategoryFeatureImportanceSchema = z.object({
  category: z.string(),
  featureContributions: z.array(backendFeatureContributionSchema),
});

const backendScoredCategoryItemSchema = z.object({
  category: z.string(),
  score: z.number(),
});

const backendPersonalizedResponseSchema = z.object({
  clientId: z.string(),
  period: z.string(),
  recommendationSessionId: z.string(),
  modelVersion: z.string().optional(),
  topK: z.literal(5),
  selectionLimit: z.literal(3),
  items: z.array(backendRecommendedItemSchema),
  allCandidates: z.array(backendScoredCategoryItemSchema).optional(),
  perCategoryFeatureImportance: z.array(backendCategoryFeatureImportanceSchema).optional(),
});

const backendSelectionItemSchema = z.object({
  selectionId: z.string(),
  clientId: z.string(),
  cashbackId: z.string(),
  period: z.string(),
  recommendationSessionId: z.string(),
  sourceRank: z.number().optional(),
  selectedCashbackPercent: z.number(),
  state: z.string(),
  selectedAt: z.string(),
});

const backendSelectionResponseSchema = z.object({
  clientId: z.string(),
  period: z.string(),
  recommendationSessionId: z.string().nullable(),
  selectionLimit: z.literal(3),
  items: z.array(backendSelectionItemSchema),
});

const backendProgressItemSchema = z.object({
  cashbackId: z.string(),
  name: z.string(),
  engName: z.string().optional(),
  totalSpent: z.number(),
  totalSaved: z.number(),
  spendOperations: z.number(),
});

const backendProgressResponseSchema = z.object({
  clientId: z.string(),
  period: z.string(),
  totals: z.object({
    totalSpent: z.number(),
    totalSaved: z.number(),
    spendOperations: z.number(),
  }),
  items: z.array(backendProgressItemSchema),
});

// ── Mappers ───────────────────────────────────────────────────────────────────

function mapBudgetState(s: string): 'available' | 'low' | 'exhausted' {
  const map: Record<string, 'available' | 'low' | 'exhausted'> = {
    AVAILABLE: 'available', LOW: 'low', EXHAUSTED: 'exhausted',
    available: 'available', low: 'low', exhausted: 'exhausted',
  };
  return map[s] ?? 'available';
}

function mapSelectionState(s: string): 'selected' | 'removed' {
  return s === 'REMOVED' || s === 'removed' ? 'removed' : 'selected';
}

function mapSelectionResponse(res: BackendSelectionResponse): SelectionResponse {
  return {
    ...res,
    recommendationSessionId: res.recommendationSessionId ?? "",
    items: res.items.map(item => ({ ...item, state: mapSelectionState(item.state) })),
  };
}

// ── Cashbacks (client) ────────────────────────────────────────────────────────

export async function getCashbacks(
  period: string,
  lang?: string,
): Promise<PersonalizedCashbacksResponse> {
  const res = await fetchJson<BackendPersonalizedResponse>(
    `/api/v1/cashbacks?period=${encodeURIComponent(period)}`,
    { method: "GET", headers: lang ? { "Accept-Language": lang } : undefined },
    backendPersonalizedResponseSchema,
  );
  return {
    ...res,
    items: res.items.map(item => ({ ...item, budgetState: mapBudgetState(item.budgetState) })),
  };
}

export async function selectCashbacks(
  req: { period: string; recommendationSessionId: string; cashbackIds: string[] },
  idempotencyKey: string,
): Promise<SelectionResponse> {
  const res = await fetchJson<BackendSelectionResponse>(
    "/api/v1/cashbacks/selection",
    {
      method: "POST",
      body: { period: req.period, recommendationSessionId: req.recommendationSessionId, cashbackIds: req.cashbackIds },
      headers: { "Idempotency-Key": idempotencyKey },
    },
    backendSelectionResponseSchema,
  );
  return mapSelectionResponse(res);
}

export async function getSelectedCashbacks(
  period: string,
  lang?: string,
): Promise<SelectionResponse> {
  const res = await fetchJson<BackendSelectionResponse>(
    `/api/v1/cashbacks/selection?period=${encodeURIComponent(period)}`,
    { method: "GET", headers: lang ? { "Accept-Language": lang } : undefined },
    backendSelectionResponseSchema,
  );
  return mapSelectionResponse(res);
}

// ── Progress ──────────────────────────────────────────────────────────────────

export async function getProgress(period: string, lang?: string): Promise<ProgressResponse> {
  const res = await fetchJson<BackendProgressResponse>(
    `/api/v1/progress?period=${encodeURIComponent(period)}`,
    { method: "GET", headers: lang ? { "Accept-Language": lang } : undefined },
    backendProgressResponseSchema,
  );
  return res;
}

// ── Dev tools ─────────────────────────────────────────────────────────────────

export async function spendInCashback(
  cashbackId: string,
  period: string,
  amount: number,
): Promise<void> {
  const key = `devtool-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await fetchJson(
    `/api/v1/cashbacks/${cashbackId}/spend`,
    { method: 'POST', body: { period, amountSpent: amount }, headers: { 'Idempotency-Key': key } },
  );
}
