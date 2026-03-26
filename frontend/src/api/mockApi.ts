import { categories, clients, periods, recommendationReasons, clientSelectionsStore } from '@/mocks/data';
import type {
  Category, Client, Period, RecommendedCategory,
  PersonalizedCashbacksResponse, RecommendedCashbackItem,
  SelectCashbacksRequest, SelectionResponse, ClientCashbackSelection,
  ProgressResponse, CashbackProgressItem, ProgressTotals,
} from '@/api/types';

const delay = (ms?: number) => new Promise(r => setTimeout(r, ms ?? (300 + Math.random() * 200)));

// Auth mock data
interface MockUser {
  userId: string;
  email: string;
  password: string;
  name: string;
  role: 'client' | 'admin';
  clientId: number | null;
  createdAt: string;
}

const mockUsers: MockUser[] = [
  {
    userId: 'uuid-admin-001',
    email: 'admin@example.com',
    password: 'password123',
    name: 'Администратор',
    role: 'admin',
    clientId: null,
    createdAt: '2025-01-01T00:00:00Z',
  },
  {
    userId: 'uuid-client-001',
    email: 'user@example.com',
    password: 'password123',
    name: 'Иван Иванов',
    role: 'client',
    clientId: 1,
    createdAt: '2025-01-01T00:00:00Z',
  },
];

function toPublicUser(u: MockUser): User {
  return { userId: u.userId, email: u.email, name: u.name, createdAt: u.createdAt };
}

function makeTokens(userId: string): AuthTokens {
  return {
    accessToken: `mock-token.${userId}.${Date.now()}`,
    refreshToken: `mock-refresh.${userId}`,
    tokenType: 'Bearer',
    expiresIn: 3600,
  };
}

// Auth
export async function authLogin(email: string, password: string): Promise<{
  user: User; tokens: AuthTokens; role: 'client' | 'admin'; clientId: number | null;
}> {
  await delay();
  const u = mockUsers.find(m => m.email === email && m.password === password);
  if (!u) throw Object.assign(new Error('Неверный email или пароль'), { status: 401 });
  return { user: toPublicUser(u), tokens: makeTokens(u.userId), role: u.role, clientId: u.clientId };
}

export async function authRegister(email: string, password: string, name?: string): Promise<{
  user: User; tokens: AuthTokens; role: 'client'; clientId: number;
}> {
  await delay();
  if (mockUsers.find(m => m.email === email)) {
    throw Object.assign(new Error('Пользователь с таким email уже существует'), { status: 409 });
  }
  const clientId = mockUsers.filter(m => m.role === 'client').length + 1;
  const newUser: MockUser = {
    userId: `uuid-client-${String(clientId).padStart(3, '0')}`,
    email,
    password,
    name: name ?? email.split('@')[0],
    role: 'client',
    clientId,
    createdAt: new Date().toISOString(),
  };
  mockUsers.push(newUser);
  return { user: toPublicUser(newUser), tokens: makeTokens(newUser.userId), role: 'client', clientId };
}

export async function authGetMe(accessToken: string): Promise<{ user: User }> {
  await delay();
  const match = accessToken.match(/^mock-token\.([^.]+)\./);
  const u = match ? mockUsers.find(m => m.userId === match[1]) : undefined;
  if (!u) throw Object.assign(new Error('Unauthorized'), { status: 401 });
  return { user: toPublicUser(u) };
}

// Categories
export async function getCategories(): Promise<Category[]> {
  await delay();
  return [...categories];
}

export async function getCategoryById(id: string): Promise<Category | undefined> {
  await delay();
  return categories.find(c => c.id === id);
}

export async function createCategory(cat: Partial<Category>): Promise<Category> {
  await delay();
  const newCat: Category = {
    id: `cat-${Date.now()}`,
    name: cat.name ?? '',
    emoji: cat.emoji ?? '📋',
    description: cat.description ?? '',
    type: cat.type ?? 'category',
    rateMin: cat.rateMin ?? 1,
    rateMax: cat.rateMax ?? 5,
    budget: cat.budget ?? 100000,
    spent: 0,
    status: cat.status ?? 'draft',
    periodMonth: cat.periodMonth ?? '2027-07',
    clientsSelected: 0,
    clientsActive: 0,
    audienceFilter: cat.audienceFilter ?? null,
    createdAt: new Date().toISOString().split('T')[0],
    history: [{ date: new Date().toISOString().split('T')[0], action: 'Создана', author: 'admin' }],
  };
  categories.push(newCat);
  return newCat;
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
  await delay();
  const idx = categories.findIndex(c => c.id === id);
  if (idx === -1) throw new Error('Category not found');
  categories[idx] = { ...categories[idx], ...updates };
  return categories[idx];
}

export async function updateCategoryStatus(id: string, status: Category['status']): Promise<Category> {
  await delay();
  const idx = categories.findIndex(c => c.id === id);
  if (idx === -1) throw new Error('Category not found');
  const old = categories[idx].status;
  categories[idx].status = status;
  categories[idx].history.push({
    date: new Date().toISOString().split('T')[0],
    action: `Статус: ${old} → ${status}`,
    author: 'admin',
  });
  return categories[idx];
}

// Client
export async function getClientById(id: number): Promise<Client | undefined> {
  await delay();
  return clients.find(c => c.id === id);
}

export async function getClientOffer(clientId: number): Promise<{ categories: Category[]; recommended: RecommendedCategory[] }> {
  await delay();
  const available = categories.filter(c => c.status === 'active' && c.periodMonth === '2027-07' || c.status === 'active');
  const recs: RecommendedCategory[] = available.slice(0, 2).map((cat, i) => ({
    category: cat,
    reason: recommendationReasons[i]?.title ?? 'Рекомендовано для вас',
    factors: recommendationReasons[i]?.factors ?? [],
  }));
  return { categories: available, recommended: recs };
}

export async function submitSelection(clientId: number, categoryIds: string[]): Promise<{ success: boolean }> {
  await delay(500);
  return { success: true };
}

export async function getClientProgress(clientId: number, month: string): Promise<Client | undefined> {
  await delay();
  return clients.find(c => c.id === clientId);
}

// Periods
export async function getPeriods(): Promise<Period[]> {
  await delay();
  return [...periods];
}

export async function createPeriod(p: Partial<Period>): Promise<Period> {
  await delay();
  const np: Period = {
    id: `p-${Date.now()}`,
    month: p.month ?? '2027-08',
    label: p.label ?? 'Август 2027',
    status: 'upcoming',
    categoriesCount: 0,
    totalBudget: 0,
    totalSpent: 0,
  };
  periods.push(np);
  return np;
}

export async function closePeriod(id: string): Promise<Period> {
  await delay();
  const idx = periods.findIndex(p => p.id === id);
  if (idx === -1) throw new Error('Period not found');
  periods[idx].status = 'closed';
  return periods[idx];
}

// ── Client API (OpenAPI spec) ─────────────────────────────────────────────────

export async function getCashbacks(clientId: number, period: string): Promise<PersonalizedCashbacksResponse> {
  await delay();
  const available = categories
    .filter(c => c.status === 'active' || c.status === 'exhausted')
    .slice(0, 5);
  const sessionId = `session-${clientId}-${period}-${Date.now()}`;
  const items: RecommendedCashbackItem[] = available.map((c, i) => ({
    cashbackId: c.id,
    name: c.name,
    subtitle: c.description,
    iconUrl: c.emoji,
    predictedCashbackPercent: c.rateMin,
    rank: i + 1,
    budgetState: c.status === 'exhausted' ? 'exhausted' : c.spent / c.budget > 0.8 ? 'low' : 'available',
  }));
  return { clientId, period, recommendationSessionId: sessionId, modelVersion: '1.0.0', topK: 5, selectionLimit: 3, items };
}

export async function selectCashbacks(req: SelectCashbacksRequest, _idempotencyKey: string): Promise<SelectionResponse> {
  await delay(500);
  clientSelectionsStore.set(`${req.clientId}-${req.period}`, {
    recommendationSessionId: req.recommendationSessionId,
    cashbackIds: req.cashbackIds,
    selectedAt: new Date().toISOString(),
  });
  const items: ClientCashbackSelection[] = req.cashbackIds.map((id, i) => {
    const cat = categories.find(c => c.id === id);
    return {
      selectionId: `sel-${Date.now()}-${i}`,
      clientId: req.clientId,
      cashbackId: id,
      period: req.period,
      recommendationSessionId: req.recommendationSessionId,
      sourceRank: i + 1,
      selectedCashbackPercent: cat?.rateMin ?? 5,
      state: 'selected',
      selectedAt: new Date().toISOString(),
    };
  });
  return { clientId: req.clientId, period: req.period, recommendationSessionId: req.recommendationSessionId, selectionLimit: 3, items };
}

export async function getSelectedCashbacks(clientId: number, period: string): Promise<SelectionResponse> {
  await delay();
  const stored = clientSelectionsStore.get(`${clientId}-${period}`);
  if (!stored) {
    return { clientId, period, recommendationSessionId: '', selectionLimit: 3, items: [] };
  }
  const items: ClientCashbackSelection[] = stored.cashbackIds.map((id, i) => {
    const cat = categories.find(c => c.id === id);
    return {
      selectionId: `sel-${i}`,
      clientId,
      cashbackId: id,
      period,
      recommendationSessionId: stored.recommendationSessionId,
      sourceRank: i + 1,
      selectedCashbackPercent: cat?.rateMin ?? 5,
      state: 'selected',
      selectedAt: stored.selectedAt,
    };
  });
  return { clientId, period, recommendationSessionId: stored.recommendationSessionId, selectionLimit: 3, items };
}

export async function getProgress(clientId: number, period: string): Promise<ProgressResponse> {
  await delay();
  const client = clients.find(c => c.id === clientId);
  if (!client) {
    return { clientId, period, totals: { totalSpent: 0, totalSaved: 0, spendOperations: 0 }, items: [] };
  }
  const items: CashbackProgressItem[] = client.selectedCategories.map(cat => ({
    cashbackId: cat.categoryId,
    name: cat.categoryName,
    iconUrl: cat.emoji,
    totalSpent: cat.gmv,
    totalSaved: cat.cashback,
    spendOperations: Math.floor(Math.random() * 14) + 1,
  }));
  const totals: ProgressTotals = {
    totalSpent: client.totalGmv,
    totalSaved: client.totalCashback,
    spendOperations: items.reduce((s, i) => s + i.spendOperations, 0),
  };
  return { clientId, period, totals, items };
}

// Analytics
export async function getBudgetUsage(): Promise<{ name: string; emoji: string; budget: number; spent: number; pct: number }[]> {
  await delay();
  return categories
    .filter(c => c.status === 'active')
    .map(c => ({ name: c.name, emoji: c.emoji, budget: c.budget, spent: c.spent, pct: Math.round(c.spent / c.budget * 100) }))
    .sort((a, b) => b.pct - a.pct);
}

export async function getTopCategories(): Promise<{ name: string; emoji: string; totalCashback: number; conversionRate: number }[]> {
  await delay();
  return categories
    .filter(c => c.status === 'active')
    .map(c => ({
      name: c.name,
      emoji: c.emoji,
      totalCashback: c.spent,
      conversionRate: c.clientsSelected > 0 ? Math.round(c.clientsActive / c.clientsSelected * 100) : 0,
    }))
    .sort((a, b) => b.totalCashback - a.totalCashback)
    .slice(0, 5);
}
