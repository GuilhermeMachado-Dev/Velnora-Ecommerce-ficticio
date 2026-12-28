import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  CATEGORY_LABELS,
  FALLBACK_IMAGE,
  formatBRL,
  getPublicApiUrl,
  type InventoryRow,
  type Order,
} from '../../lib/api';

const ADMIN_TOKEN_KEY = 'bacchi_admin_token_v1';

interface Props {
  initialOrders: Order[];
  initialInventory: InventoryRow[];
}

const UF_NAMES: Record<string, string> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AP: 'Amapá',
  AM: 'Amazonas',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais',
  PA: 'Pará',
  PB: 'Paraíba',
  PR: 'Paraná',
  PE: 'Pernambuco',
  PI: 'Piauí',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul',
  RO: 'Rondônia',
  RR: 'Roraima',
  SC: 'Santa Catarina',
  SP: 'São Paulo',
  SE: 'Sergipe',
  TO: 'Tocantins',
};

/**
 * Sample orders built from the real inventory catalog so the user can preview
 * and interact with the analytics dashboard even before placing live demo orders.
 */
function buildPreviewOrders(inventory: InventoryRow[]): Order[] {
  const uniqueBySlug = new Map<string, InventoryRow>();
  for (const row of inventory) {
    if (!uniqueBySlug.has(row.product_slug)) {
      uniqueBySlug.set(row.product_slug, row);
    }
  }
  const sampleItems = Array.from(uniqueBySlug.values()).slice(0, 6);
  if (sampleItems.length === 0) return [];

  const pick = (idx: number) => sampleItems[idx % sampleItems.length];

  const specs = [
    {
      id: 'preview-1',
      num: 'BAC-PRV-001',
      name: 'Lucas Andrade',
      email: 'lucas.andrade@exemplo.com',
      state: 'SP',
      city: 'São Paulo',
      pay: 'pix',
      ship: 'SEDEX',
      picks: [
        { row: pick(0), qty: 2 },
        { row: pick(1), qty: 1 },
      ],
    },
    {
      id: 'preview-2',
      num: 'BAC-PRV-002',
      name: 'Marina Duarte',
      email: 'marina.duarte@exemplo.com',
      state: 'SP',
      city: 'Campinas',
      pay: 'pix',
      ship: 'PAC',
      picks: [{ row: pick(0), qty: 2 }],
    },
    {
      id: 'preview-3',
      num: 'BAC-PRV-003',
      name: 'Rafael Costa',
      email: 'rafael.costa@exemplo.com',
      state: 'RJ',
      city: 'Rio de Janeiro',
      pay: 'credit_card',
      ship: 'SEDEX',
      picks: [
        { row: pick(2), qty: 1 },
        { row: pick(0), qty: 1 },
      ],
    },
    {
      id: 'preview-4',
      num: 'BAC-PRV-004',
      name: 'Camila Rocha',
      email: 'camila.rocha@exemplo.com',
      state: 'MG',
      city: 'Belo Horizonte',
      pay: 'pix',
      ship: 'PAC',
      picks: [
        { row: pick(1), qty: 2 },
        { row: pick(3), qty: 1 },
      ],
    },
    {
      id: 'preview-5',
      num: 'BAC-PRV-005',
      name: 'Thiago Nogueira',
      email: 'thiago.n@exemplo.com',
      state: 'PR',
      city: 'Curitiba',
      pay: 'credit_card',
      ship: 'PAC',
      picks: [{ row: pick(4), qty: 2 }],
    },
    {
      id: 'preview-6',
      num: 'BAC-PRV-006',
      name: 'Lucas Andrade',
      email: 'lucas.andrade@exemplo.com',
      state: 'SP',
      city: 'São Paulo',
      pay: 'pix',
      ship: 'PAC',
      picks: [
        { row: pick(5), qty: 1 },
        { row: pick(2), qty: 1 },
      ],
    },
    {
      id: 'preview-7',
      num: 'BAC-PRV-007',
      name: 'Fernanda Lins',
      email: 'fernanda.lins@exemplo.com',
      state: 'SC',
      city: 'Florianópolis',
      pay: 'pix',
      ship: 'SEDEX',
      picks: [{ row: pick(0), qty: 1 }],
    },
  ];

  return specs.map((s, idx) => {
    const subtotal = s.picks.reduce((acc, p) => acc + Number(p.row.price) * p.qty, 0);
    const discount = s.pay === 'pix' ? Math.round(subtotal * 0.05 * 100) / 100 : 0;
    const total = Math.round((subtotal - discount) * 100) / 100;

    return {
      id: s.id,
      order_number: s.num,
      customer_name: s.name,
      customer_email: s.email,
      customer_phone: '(11) 99999-0000',
      shipping_address_json: {
        cep: '01310-100',
        street: 'Av. Paulista',
        number: '1000',
        neighborhood: 'Bela Vista',
        city: s.city,
        state: s.state,
      },
      shipping_method: s.ship,
      shipping_cost: 0,
      subtotal,
      discount,
      total,
      payment_method: s.pay,
      payment_payload_json: {},
      status: 'paid',
      created_at: new Date(Date.now() - idx * 86400000).toISOString(),
      items: s.picks.map((p, i) => ({
        id: `${s.id}-item-${i}`,
        variant_id: p.row.variant_id,
        sku_code: p.row.sku_code,
        product_name: p.row.product_name,
        product_slug: p.row.product_slug,
        color_name: p.row.color_name,
        size: p.row.size,
        image_url: p.row.image_url,
        quantity: p.qty,
        unit_price: p.row.price,
      })),
    };
  });
}

export default function AdminDashboard({ initialOrders, initialInventory }: Props) {
  // Authentication state
  const [authStatus, setAuthStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>(
    'checking'
  );
  const [adminUser, setAdminUser] = useState<string>('');
  const [loginUsername, setLoginUsername] = useState<string>('admin');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');

  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [inventory, setInventory] = useState<InventoryRow[]>(initialInventory);
  const [tab, setTab] = useState<'dashboard' | 'orders' | 'inventory'>('dashboard');
  const [refreshing, setRefreshing] = useState(false);

  // Dashboard interactive states
  const [statusScope, setStatusScope] = useState<'paid' | 'all'>('paid');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [profitMargin, setProfitMargin] = useState<number>(42);
  const [rankingMetric, setRankingMetric] = useState<'units' | 'revenue'>('units');
  const [previewMode, setPreviewMode] = useState<boolean>(initialOrders.length === 0);

  // Inventory filters
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  function getStoredToken(): string {
    try {
      return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function setStoredToken(token: string) {
    try {
      if (token) window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
      else window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  }

  function buildAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
    const token = getStoredToken();
    return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
  }

  function handleUnauthorized() {
    setStoredToken('');
    setAdminUser('');
    setOrders([]);
    setInventory([]);
    setAuthStatus('unauthenticated');
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  }

  async function loadProtectedData(silent = false) {
    setRefreshing(true);
    try {
      const [oRes, iRes] = await Promise.all([
        fetch(`${getPublicApiUrl()}/api/admin/orders`, {
          credentials: 'include',
          headers: buildAuthHeaders(),
        }),
        fetch(`${getPublicApiUrl()}/api/admin/inventory`, {
          credentials: 'include',
          headers: buildAuthHeaders(),
        }),
      ]);
      if (oRes.status === 401 || iRes.status === 401) {
        handleUnauthorized();
        return;
      }
      if (oRes.ok) {
        const freshOrders: Order[] = await oRes.json();
        setOrders(freshOrders);
        setPreviewMode(freshOrders.length === 0);
      }
      if (iRes.ok) setInventory(await iRes.json());
      if (!silent) showToast('Dados atualizados em tempo real do banco SQL.');
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${getPublicApiUrl()}/api/admin/me`, {
          credentials: 'include',
          headers: buildAuthHeaders(),
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setAdminUser(data.username || 'admin');
          setAuthStatus('authenticated');
          await loadProtectedData(true);
        } else {
          setAuthStatus('unauthenticated');
        }
      } catch {
        if (active) setAuthStatus('unauthenticated');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleLoginSubmit(e: Event) {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await fetch(`${getPublicApiUrl()}/api/admin/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || 'Credenciais inválidas.');
      }
      if (data.access_token) setStoredToken(data.access_token);
      setAdminUser(data.username || loginUsername.trim());
      setLoginPassword('');
      setAuthStatus('authenticated');
      await loadProtectedData(true);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch(`${getPublicApiUrl()}/api/admin/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
      });
    } catch {
      // ignore network error on logout
    }
    handleUnauthorized();
  }

  async function refreshAll() {
    await loadProtectedData(false);
  }

  async function updateStock(variantId: string, newQty: number) {
    const safeQty = Math.max(0, Math.floor(newQty));
    setSavingId(variantId);
    try {
      const res = await fetch(`${getPublicApiUrl()}/api/admin/variants/${variantId}/stock`, {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ stock_quantity: safeQty }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) throw new Error('Falha ao atualizar estoque.');
      setInventory((prev) =>
        prev.map((row) =>
          row.variant_id === variantId ? { ...row, stock_quantity: safeQty } : row
        )
      );
      showToast(`Estoque atualizado para ${safeQty} un.`);
    } catch {
      showToast('Erro ao atualizar SKU.');
    } finally {
      setSavingId(null);
    }
  }

  async function approvePendingOrder(orderId: string) {
    setSavingId(orderId);
    try {
      const res = await fetch(`${getPublicApiUrl()}/api/checkout/${orderId}/simulate-payment`, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Falha ao aprovar.');
      }
      await loadProtectedData(true);
      showToast('Pedido aprovado e estoque decrementado atomicamente!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao aprovar pedido.');
    } finally {
      setSavingId(null);
    }
  }

  // Category lookup from inventory
  const slugToCategory = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of inventory) {
      map.set(row.product_slug, row.category);
    }
    return map;
  }, [inventory]);

  // Active dataset (real SQL orders OR interactive preview when toggled)
  const previewOrders = useMemo(() => buildPreviewOrders(inventory), [inventory]);
  const activeOrdersSource = previewMode ? previewOrders : orders;

  const scopedOrders = useMemo(() => {
    return activeOrdersSource.filter((o) => {
      if (statusScope === 'paid' && o.status !== 'paid') return false;
      return true;
    });
  }, [activeOrdersSource, statusScope]);

  // State breakdown (always computed on scopedOrders so all states remain clickable)
  const stateStats = useMemo(() => {
    const map = new Map<
      string,
      { uf: string; orders: number; units: number; revenue: number; customers: Set<string> }
    >();
    for (const o of scopedOrders) {
      const uf = (o.shipping_address_json?.state || 'N/D').toUpperCase();
      const entry = map.get(uf) || {
        uf,
        orders: 0,
        units: 0,
        revenue: 0,
        customers: new Set<string>(),
      };
      entry.orders += 1;
      entry.revenue += Number(o.total || 0);
      entry.units += o.items.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
      if (o.customer_email) entry.customers.add(o.customer_email.toLowerCase());
      map.set(uf, entry);
    }
    return Array.from(map.values())
      .map((s) => ({ ...s, customerCount: s.customers.size }))
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units);
  }, [scopedOrders]);

  // Cross-filtered orders by selected UF
  const filteredOrders = useMemo(() => {
    if (selectedState === 'ALL') return scopedOrders;
    return scopedOrders.filter(
      (o) => (o.shipping_address_json?.state || 'N/D').toUpperCase() === selectedState
    );
  }, [scopedOrders, selectedState]);

  // Core KPIs
  const analytics = useMemo(() => {
    let totalUnits = 0;
    let totalRevenue = 0;
    let pixOrders = 0;
    let cardOrders = 0;

    const customerEmails = new Set<string>();
    const customerOrderCounts = new Map<string, number>();

    const productMap = new Map<
      string,
      {
        slug: string;
        name: string;
        image: string;
        category: string;
        units: number;
        revenue: number;
      }
    >();

    const categoryMap = new Map<string, { category: string; units: number; revenue: number }>();

    for (const o of filteredOrders) {
      const orderTotal = Number(o.total || 0);
      totalRevenue += orderTotal;

      if (o.payment_method === 'pix') pixOrders += 1;
      else cardOrders += 1;

      const emailKey = (o.customer_email || o.customer_name || o.id).toLowerCase();
      customerEmails.add(emailKey);
      customerOrderCounts.set(emailKey, (customerOrderCounts.get(emailKey) || 0) + 1);

      for (const item of o.items) {
        const qty = Number(item.quantity || 0);
        const itemRev = Number(item.unit_price || 0) * qty;
        totalUnits += qty;

        const cat = slugToCategory.get(item.product_slug) || 'outros';
        const prod = productMap.get(item.product_slug) || {
          slug: item.product_slug,
          name: item.product_name,
          image: item.image_url || FALLBACK_IMAGE,
          category: cat,
          units: 0,
          revenue: 0,
        };
        prod.units += qty;
        prod.revenue += itemRev;
        productMap.set(item.product_slug, prod);

        const catEntry = categoryMap.get(cat) || { category: cat, units: 0, revenue: 0 };
        catEntry.units += qty;
        catEntry.revenue += itemRev;
        categoryMap.set(cat, catEntry);
      }
    }

    const uniqueCustomers = customerEmails.size;
    const recurringCustomers = Array.from(customerOrderCounts.values()).filter((c) => c > 1).length;
    const avgTicket = filteredOrders.length > 0 ? totalRevenue / filteredOrders.length : 0;
    const avgUnitsPerOrder = filteredOrders.length > 0 ? totalUnits / filteredOrders.length : 0;
    const estimatedProfit = totalRevenue * (profitMargin / 100);
    const estimatedCost = totalRevenue - estimatedProfit;

    const topProducts = Array.from(productMap.values()).sort((a, b) =>
      rankingMetric === 'units' ? b.units - a.units || b.revenue - a.revenue : b.revenue - a.revenue
    );

    const bestSeller =
      Array.from(productMap.values()).sort((a, b) => b.units - a.units || b.revenue - a.revenue)[0] ||
      null;

    const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => b.units - a.units);

    return {
      totalUnits,
      totalRevenue,
      estimatedProfit,
      estimatedCost,
      uniqueCustomers,
      recurringCustomers,
      avgTicket,
      avgUnitsPerOrder,
      pixOrders,
      cardOrders,
      topProducts,
      bestSeller,
      categoryBreakdown,
    };
  }, [filteredOrders, profitMargin, rankingMetric, slugToCategory]);

  const topState = stateStats[0] || null;
  const outOfStockCount = useMemo(
    () => inventory.filter((r) => r.stock_quantity === 0).length,
    [inventory]
  );

  const inventoryCounts = useMemo(() => {
    let low = 0;
    let out = 0;
    for (const row of inventory) {
      if (row.stock_quantity === 0) out += 1;
      else if (row.stock_quantity <= 3) low += 1;
    }
    return { all: inventory.length, low, out };
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((row) => {
      if (stockFilter === 'out' && row.stock_quantity > 0) return false;
      if (stockFilter === 'low' && (row.stock_quantity === 0 || row.stock_quantity > 3)) return false;
      if (q) {
        const hay = `${row.product_name} ${row.sku_code} ${row.color_name} ${row.size} ${row.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inventory, search, stockFilter]);

  const maxProductVal =
    analytics.topProducts.length > 0
      ? Math.max(
          ...analytics.topProducts.map((p) => (rankingMetric === 'units' ? p.units : p.revenue))
        )
      : 1;

  const maxStateRev =
    stateStats.length > 0 ? Math.max(...stateStats.map((s) => s.revenue)) : 1;

  if (authStatus === 'checking') {
    return (
      <div class="mx-auto max-w-md auralis-panel p-10 text-center space-y-3">
        <span class="auralis-dot mx-auto" aria-hidden="true" />
        <p class="auralis-counter text-[0.75rem] text-overlay-strong">
          VERIFICANDO SESSÃO ADMINISTRATIVA...
        </p>
      </div>
    );
  }

  if (authStatus !== 'authenticated') {
    return (
      <div class="mx-auto max-w-md overflow-hidden border border-velnora-plum/15 bg-white">
        {/* Midnight Editorial Header */}
        <div class="relative overflow-hidden bg-velnora-midnight px-7 py-8 text-white">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-velnora-royal/35 blur-3xl"
          />
          <div class="relative z-10 space-y-3">
            <div class="flex items-center justify-between">
              <span class="inline-flex items-center gap-2 auralis-counter text-[0.625rem] text-velnora-lavender">
                <span class="h-1.5 w-1.5 rounded-full bg-velnora-lavender animate-pulse" aria-hidden="true" />
                ACESSO RESTRITO · VELNORA
              </span>
              <svg class="h-5 w-5 shrink-0" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M10 18H21.5L30.5 39.5L26 48.5L10 18Z" fill="#F4F2F6" />
                <path d="M26 48.5L32.5 36.2C36 29.8 41.2 25.4 48.2 24.4L34.2 52L26 48.5Z" fill="#F4F2F6" />
                <path d="M29.8 34.8C32.2 25.5 40.5 18.2 54 14.5C50.6 20.8 48.2 24.2 46.8 26.2C40.2 26.5 34.4 29.4 29.8 34.8Z" fill="#A995DC" />
              </svg>
            </div>
            <h1 class="auralis-h2 text-[1.85rem] text-white">
              Acesso{' '}
              <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-lavender">
                administrativo
              </span>
            </h1>
            <p class="auralis-body text-xs text-velnora-light-lavender/80">
              Faça login para gerenciar pedidos reais, dashboard financeira e estoque ao vivo por SKU.
            </p>
          </div>
        </div>

        <div class="p-7 sm:p-8 space-y-5">
          <form onSubmit={handleLoginSubmit} class="space-y-4">
            <label class="block">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
                USUÁRIO
              </span>
              <input
                type="text"
                required
                autoComplete="username"
                value={loginUsername}
                onInput={(e) => setLoginUsername((e.currentTarget as HTMLInputElement).value)}
                class="auralis-input"
              />
            </label>

            <label class="block">
              <div class="mb-1.5 flex items-center justify-between">
                <span class="auralis-counter text-[0.6875rem] text-velnora-muted">
                  SENHA
                </span>
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  class="text-[0.625rem] uppercase tracking-[0.12em] text-velnora-royal hover:text-velnora-plum cursor-pointer"
                >
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={loginPassword}
                onInput={(e) => setLoginPassword((e.currentTarget as HTMLInputElement).value)}
                placeholder="Digite a senha administrativa"
                class="auralis-input"
              />
            </label>

            {loginError && (
              <div class="border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              class="flex w-full items-center justify-between bg-velnora-royal px-5 py-3.5 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-velnora-soft-violet disabled:opacity-45 cursor-pointer"
            >
              <span>{loginLoading ? 'Autenticando...' : 'Entrar no Painel Admin'}</span>
              <span aria-hidden="true">↗</span>
            </button>
          </form>

          <p class="auralis-counter text-[0.625rem] text-velnora-muted/75 text-center border-t border-velnora-plum/10 pt-4">
            SESSÃO ASSINADA HMAC-SHA256 · PROTEÇÃO BRUTE-FORCE ATIVA
          </p>
        </div>
      </div>
    );
  }

  return (
    <div class="space-y-8">
      {/* Header */}
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-velnora-plum/15 pb-6">
        <div>
          <span class="auralis-counter block text-[0.6875rem] text-velnora-royal">
            PAINEL EXECUTIVO &amp; ESTOQUE LIVE · SESSÃO: {adminUser.toUpperCase()}
          </span>
          <h1 class="auralis-h2 mt-1.5 text-[2rem] sm:text-[3rem] text-velnora-plum">
            Admin{' '}
            <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-royal">
              VELNORA
            </span>
          </h1>
        </div>
        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setPreviewMode((p) => !p);
              setSelectedState('ALL');
            }}
            class={`px-4 py-2.5 text-[0.75rem] uppercase tracking-[0.08em] border transition-colors cursor-pointer ${
              previewMode
                ? 'border-velnora-royal bg-velnora-royal text-white'
                : 'border-velnora-plum/20 bg-white text-velnora-plum hover:border-velnora-royal'
            }`}
          >
            {previewMode ? '● Prévia Simulada Ativa' : 'Simular Dados no Dashboard'}
          </button>
          <button
            type="button"
            onClick={refreshAll}
            disabled={refreshing}
            class="auralis-btn-glass !py-2.5 !text-xs uppercase tracking-[0.08em]"
          >
            <span>{refreshing ? 'Sincronizando...' : '↻ Atualizar SQL'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            class="border border-velnora-plum/20 bg-white px-4 py-2.5 text-[0.75rem] uppercase tracking-[0.08em] text-velnora-muted hover:border-velnora-plum hover:text-velnora-plum transition-colors cursor-pointer"
          >
            Sair
          </button>
        </div>
      </div>

      {toast && (
        <div class="border border-velnora-lavender/40 bg-velnora-midnight px-4 py-3 font-mono text-xs text-velnora-light-lavender">
          <span class="text-velnora-lavender">✓</span> {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            class={`px-5 py-2.5 text-[0.8125rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              tab === 'dashboard'
                ? 'bg-velnora-forest text-velnora-cream border border-velnora-forest font-normal'
                : 'bg-white text-velnora-forest border border-velnora-forest/20 font-light hover:border-velnora-forest'
            }`}
          >
            Dashboard Interativa
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            class={`px-5 py-2.5 text-[0.8125rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              tab === 'orders'
                ? 'bg-velnora-forest text-velnora-cream border border-velnora-forest font-normal'
                : 'bg-white text-velnora-forest border border-velnora-forest/20 font-light hover:border-velnora-forest'
            }`}
          >
            Pedidos Reais ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('inventory')}
            class={`px-5 py-2.5 text-[0.8125rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              tab === 'inventory'
                ? 'bg-velnora-forest text-velnora-cream border border-velnora-forest font-normal'
                : 'bg-white text-velnora-forest border border-velnora-forest/20 font-light hover:border-velnora-forest'
            }`}
          >
            Estoque SKU ({inventory.length})
          </button>
        </div>

        {tab === 'dashboard' && (
          <div class="flex items-center gap-2">
            <span class="auralis-dot" aria-hidden="true" />
            <span class="auralis-counter text-[0.6875rem] text-overlay-strong">
              {previewMode
                ? 'MODO PRÉVIA (SEM ALTERAR O BANCO)'
                : `DADOS REAIS DO BANCO SQL (${orders.length} PEDIDOS)`}
            </span>
          </div>
        )}
      </div>

      {/* =====================================================================
          TAB 1: INTERACTIVE ANALYTICS DASHBOARD
         ===================================================================== */}
      {tab === 'dashboard' && (
        <div class="space-y-6">
          {/* Interactive Controls Bar: Scope + Margin Simulator + Active State Filter */}
          <div class="auralis-panel p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div class="flex flex-wrap items-center gap-2">
              <span class="auralis-counter text-[0.6875rem] text-overlay-strong mr-1">PEDIDOS:</span>
              <button
                type="button"
                onClick={() => setStatusScope('paid')}
                class={`px-3 py-1.5 text-[0.75rem] uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                  statusScope === 'paid'
                    ? 'bg-velnora-forest text-velnora-cream font-normal'
                    : 'border border-velnora-forest/20 bg-white text-velnora-forest font-light hover:border-velnora-forest'
                }`}
              >
                Apenas Pagos
              </button>
              <button
                type="button"
                onClick={() => setStatusScope('all')}
                class={`px-3 py-1.5 text-[0.75rem] uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                  statusScope === 'all'
                    ? 'bg-velnora-forest text-velnora-cream font-normal'
                    : 'border border-velnora-forest/20 bg-white text-velnora-forest font-light hover:border-velnora-forest'
                }`}
              >
                Pagos + Pendentes
              </button>

              {selectedState !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedState('ALL')}
                  class="ml-2 inline-flex items-center gap-1.5 border border-velnora-terracotta bg-velnora-terracotta px-3 py-1.5 text-[0.75rem] text-velnora-cream cursor-pointer"
                >
                  <span>Estado: {selectedState}</span>
                  <span>✕</span>
                </button>
              )}
            </div>

            {/* Interactive Profit Margin Slider */}
            <div class="flex flex-wrap items-center gap-3">
              <span class="auralis-counter text-[0.6875rem] text-velnora-forest/70">
                MARGEM DE LUCRO:
              </span>
              <input
                type="range"
                min="15"
                max="70"
                step="1"
                value={profitMargin}
                onInput={(e) => setProfitMargin(Number((e.currentTarget as HTMLInputElement).value))}
                class="w-32 sm:w-40 accent-[#6245A3] cursor-pointer"
                aria-label="Margem de lucro estimada"
              />
              <span class="border border-velnora-forest bg-velnora-forest px-2.5 py-1 font-mono text-xs text-velnora-cream">
                {profitMargin}%
              </span>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div class="auralis-panel p-10 sm:p-14 text-center space-y-4">
              <p class="auralis-counter text-[0.75rem] text-overlay-strong">
                NENHUM PEDIDO NESTE FILTRO
              </p>
              <p class="auralis-body text-sm text-overlay-strong max-w-[46ch] mx-auto">
                Finalize uma compra no Checkout ou ative o modo de prévia simulada para explorar os gráficos interativos de vendas, lucro e estados.
              </p>
              <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode(true)}
                  class="auralis-btn-ink"
                >
                  Ver Dashboard com Dados Simulados
                </button>
                <a href="/#colecao" class="auralis-btn-glass">
                  Fazer Pedido Real na Loja ↗
                </a>
              </div>
            </div>
          ) : (
            <>
              {/* 5 Core Executive KPI Cards */}
              <div class="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <div class="auralis-panel p-5">
                  <div class="auralis-stat">
                    <p class="auralis-counter text-[0.625rem] text-overlay-strong">PEÇAS SAINDO</p>
                    <p class="mt-2 text-[2rem] sm:text-[2.5rem] font-extralight leading-none tabular-nums text-overlay-ink">
                      {analytics.totalUnits}
                    </p>
                    <p class="mt-2 text-[0.75rem] font-light text-overlay-strong">
                      {analytics.avgUnitsPerOrder.toFixed(1)} peças / pedido
                    </p>
                  </div>
                </div>

                <div class="auralis-panel p-5">
                  <div class="auralis-stat">
                    <p class="auralis-counter text-[0.625rem] text-overlay-strong">CLIENTES</p>
                    <p class="mt-2 text-[2rem] sm:text-[2.5rem] font-extralight leading-none tabular-nums text-overlay-ink">
                      {analytics.uniqueCustomers}
                    </p>
                    <p class="mt-2 text-[0.75rem] font-light text-overlay-strong">
                      {analytics.recurringCustomers > 0
                        ? `${analytics.recurringCustomers} recorrente(s)`
                        : `${filteredOrders.length} pedido(s)`}
                    </p>
                  </div>
                </div>

                <div class="auralis-panel-strong p-5 col-span-2 lg:col-span-1">
                  <div class="auralis-stat">
                    <p class="auralis-counter text-[0.625rem] text-overlay-accent">
                      LUCRO ({profitMargin}%)
                    </p>
                    <p class="mt-2 text-[1.75rem] sm:text-[2rem] font-extralight leading-none tabular-nums text-overlay-accent">
                      {formatBRL(analytics.estimatedProfit)}
                    </p>
                    <p class="mt-2 text-[0.75rem] font-light text-overlay-strong">
                      Receita: {formatBRL(analytics.totalRevenue)}
                    </p>
                  </div>
                </div>

                <div class="auralis-panel p-5">
                  <div class="auralis-stat">
                    <p class="auralis-counter text-[0.625rem] text-overlay-strong">MAIS VENDIDA</p>
                    <p class="mt-2 truncate text-[1rem] sm:text-[1.125rem] font-normal uppercase leading-snug text-overlay-ink">
                      {analytics.bestSeller ? analytics.bestSeller.name : '—'}
                    </p>
                    <p class="mt-2 text-[0.75rem] font-light text-overlay-strong">
                      {analytics.bestSeller
                        ? `${analytics.bestSeller.units} un. · ${Math.round((analytics.bestSeller.units / Math.max(1, analytics.totalUnits)) * 100)}%`
                        : 'Sem vendas'}
                    </p>
                  </div>
                </div>

                <div class="auralis-panel p-5">
                  <div class="auralis-stat">
                    <p class="auralis-counter text-[0.625rem] text-overlay-strong">ESTADO LÍDER</p>
                    <p class="mt-2 text-[2rem] sm:text-[2.5rem] font-extralight leading-none text-overlay-ink">
                      {topState ? topState.uf : '—'}
                    </p>
                    <p class="mt-2 truncate text-[0.75rem] font-light text-overlay-strong">
                      {topState
                        ? `${UF_NAMES[topState.uf] || topState.uf} · ${topState.units} un.`
                        : 'Sem dados'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Row 2: Top Seller Spotlight + Top Products Interactive Bar Chart */}
              <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Best Seller Spotlight (Midnight + Lavender High-Contrast) */}
                <div class="lg:col-span-5 flex flex-col border border-velnora-light-lavender/15 bg-velnora-midnight text-white">
                  <div class="flex items-center justify-between border-b border-velnora-light-lavender/15 px-5 py-3.5">
                    <span class="auralis-counter text-[0.6875rem] text-velnora-lavender">
                      PEÇA CAMPEÃ DE VENDAS
                    </span>
                    <span class="inline-flex items-center gap-1.5 bg-velnora-lavender px-2.5 py-0.5 text-[0.625rem] font-medium uppercase tracking-[0.12em] text-velnora-midnight">
                      #01
                    </span>
                  </div>

                  {analytics.bestSeller && (
                    <div class="flex flex-1 flex-col justify-between p-5 gap-5">
                      <div class="flex gap-4 items-start">
                        <a
                          href={`/produtos/${analytics.bestSeller.slug}`}
                          class="h-28 w-24 shrink-0 overflow-hidden bg-velnora-dark-plum border border-velnora-light-lavender/20"
                        >
                          <img
                            src={analytics.bestSeller.image}
                            alt={analytics.bestSeller.name}
                            class="h-full w-full object-cover"
                          />
                        </a>
                        <div class="min-w-0 flex-1">
                          <span class="text-[0.6875rem] uppercase tracking-[0.12em] text-velnora-lavender">
                            {CATEGORY_LABELS[analytics.bestSeller.category] ||
                              analytics.bestSeller.category}
                          </span>
                          <a
                            href={`/produtos/${analytics.bestSeller.slug}`}
                            class="mt-1 block text-[1.125rem] font-normal uppercase leading-tight text-white hover:text-velnora-lavender transition-colors"
                          >
                            {analytics.bestSeller.name}
                          </a>
                          <p class="mt-2 font-sans text-xs text-velnora-light-lavender/80">
                            Representa{' '}
                            <strong class="text-white">
                              {Math.round(
                                (analytics.bestSeller.units / Math.max(1, analytics.totalUnits)) * 100
                              )}
                              %
                            </strong>{' '}
                            de todas as peças que saíram{' '}
                            {selectedState === 'ALL' ? 'na loja' : `para ${selectedState}`}.
                          </p>
                        </div>
                      </div>

                      <div class="grid grid-cols-3 gap-2 sm:gap-3 border-t border-velnora-light-lavender/15 pt-4">
                        <div class="min-w-0">
                          <p class="text-[0.5625rem] sm:text-[0.625rem] uppercase tracking-[0.08em] sm:tracking-[0.1em] text-velnora-light-lavender/65">
                            Saíram
                          </p>
                          <p class="mt-1 text-[0.9375rem] sm:text-[1.25rem] font-light tabular-nums whitespace-nowrap text-white">
                            {analytics.bestSeller.units} un.
                          </p>
                        </div>
                        <div class="min-w-0">
                          <p class="text-[0.5625rem] sm:text-[0.625rem] uppercase tracking-[0.08em] sm:tracking-[0.1em] text-velnora-light-lavender/65">
                            Receita
                          </p>
                          <p class="mt-1 text-[0.9375rem] sm:text-[1.125rem] font-light tabular-nums whitespace-nowrap text-white">
                            {formatBRL(analytics.bestSeller.revenue)}
                          </p>
                        </div>
                        <div class="min-w-0">
                          <p class="truncate text-[0.5625rem] sm:text-[0.625rem] uppercase tracking-[0.08em] sm:tracking-[0.1em] text-velnora-lavender">
                            Lucro ({profitMargin}%)
                          </p>
                          <p class="mt-1 text-[0.9375rem] sm:text-[1.125rem] font-medium tabular-nums whitespace-nowrap text-velnora-lavender">
                            {formatBRL(analytics.bestSeller.revenue * (profitMargin / 100))}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Ranking de Peças Mais Vendidas (Interactive Bar Chart) */}
                <div class="lg:col-span-7 auralis-panel p-5 sm:p-6 space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-3 border-b border-overlay-line pb-4">
                    <div>
                      <span class="auralis-counter text-[0.625rem] text-overlay-strong">
                        SAÍDA POR PRODUTO
                      </span>
                      <h2 class="auralis-caps mt-1 text-[1rem] text-overlay-ink">
                        Ranking de Peças Mais Vendidas
                      </h2>
                    </div>

                    <div class="flex items-center border border-velnora-forest/20">
                      <button
                        type="button"
                        onClick={() => setRankingMetric('units')}
                        class={`px-3 py-1 text-[0.6875rem] uppercase tracking-[0.08em] cursor-pointer ${
                          rankingMetric === 'units'
                            ? 'bg-velnora-forest text-velnora-cream font-normal'
                            : 'text-velnora-forest/70 hover:text-velnora-forest'
                        }`}
                      >
                        Unidades
                      </button>
                      <button
                        type="button"
                        onClick={() => setRankingMetric('revenue')}
                        class={`px-3 py-1 text-[0.6875rem] uppercase tracking-[0.08em] cursor-pointer ${
                          rankingMetric === 'revenue'
                            ? 'bg-velnora-forest text-velnora-cream font-normal'
                            : 'text-velnora-forest/70 hover:text-velnora-forest'
                        }`}
                      >
                        Receita
                      </button>
                    </div>
                  </div>

                  <div class="space-y-4">
                    {analytics.topProducts.slice(0, 5).map((prod, idx) => {
                      const val = rankingMetric === 'units' ? prod.units : prod.revenue;
                      const pct = Math.max(8, Math.round((val / maxProductVal) * 100));
                      return (
                        <div key={prod.slug} class="space-y-1.5">
                          <div class="flex items-center justify-between gap-3 text-xs">
                            <div class="flex items-center gap-2.5 min-w-0">
                              <span class="auralis-counter text-[0.6875rem] text-overlay-strong">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <img
                                src={prod.image}
                                alt=""
                                class="h-7 w-6 shrink-0 border border-overlay-line object-cover"
                              />
                              <a
                                href={`/produtos/${prod.slug}`}
                                class="truncate font-normal uppercase text-overlay-ink hover:opacity-70"
                              >
                                {prod.name}
                              </a>
                            </div>
                            <span class="shrink-0 font-mono text-overlay-ink">
                              {rankingMetric === 'units'
                                ? `${prod.units} un.`
                                : formatBRL(prod.revenue)}
                            </span>
                          </div>
                          <div class="h-2 w-full bg-overlay-line/50">
                            <div
                              class={`h-full transition-all duration-500 ${
                                idx === 0 ? 'bg-overlay-accent' : 'bg-overlay-ink'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 3: Interactive States Ranking + Category & Financial Summary */}
              <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Estados que Mais Compram (Click any state to cross-filter!) */}
                <div class="lg:col-span-7 auralis-panel p-5 sm:p-6 space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-overlay-line pb-4">
                    <div>
                      <span class="auralis-counter text-[0.625rem] text-overlay-strong">
                        DEMANDA GEOGRÁFICA · CLIQUE PARA FILTRAR
                      </span>
                      <h2 class="auralis-caps mt-1 text-[1rem] text-overlay-ink">
                        Estados que Mais Compram
                      </h2>
                    </div>
                    {selectedState !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setSelectedState('ALL')}
                        class="text-[0.75rem] uppercase tracking-[0.08em] text-overlay-accent underline underline-offset-4 cursor-pointer"
                      >
                        Mostrar Brasil inteiro
                      </button>
                    )}
                  </div>

                  <div class="space-y-2.5">
                    {stateStats.map((st, idx) => {
                      const pct = Math.max(10, Math.round((st.revenue / maxStateRev) * 100));
                      const isSelected = selectedState === st.uf;
                      return (
                        <button
                          key={st.uf}
                          type="button"
                          onClick={() =>
                            setSelectedState((cur) => (cur === st.uf ? 'ALL' : st.uf))
                          }
                          class={`w-full text-left border p-3 transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-velnora-forest bg-velnora-sand'
                              : 'border-velnora-forest/15 bg-white hover:border-velnora-terracotta'
                          }`}
                        >
                          <div class="flex items-center justify-between gap-3 text-xs">
                            <div class="flex items-center gap-3 min-w-0">
                              <span
                                class={`inline-flex w-9 items-center justify-center py-0.5 font-mono text-xs ${
                                  idx === 0 || isSelected
                                    ? 'bg-velnora-forest text-velnora-cream font-medium'
                                    : 'border border-velnora-forest/20 text-velnora-forest'
                                }`}
                              >
                                {st.uf}
                              </span>
                              <span class="truncate font-normal text-velnora-forest">
                                {UF_NAMES[st.uf] || st.uf}
                              </span>
                            </div>
                            <div class="flex items-center gap-4 shrink-0 font-mono text-[0.75rem]">
                              <span class="text-velnora-forest/70">{st.units} peças</span>
                              <span class="text-velnora-forest/70 hidden sm:inline">
                                {st.orders} ped.
                              </span>
                              <span class="text-velnora-forest">{formatBRL(st.revenue)}</span>
                            </div>
                          </div>
                          <div class="mt-2 h-1.5 w-full bg-velnora-forest/15">
                            <div
                              class={`h-full transition-all duration-500 ${
                                isSelected || idx === 0 ? 'bg-velnora-terracotta' : 'bg-velnora-forest'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Category Mix + Profit/Cost Breakdown */}
                <div class="lg:col-span-5 space-y-6">
                  {/* Saída por Categoria */}
                  <div class="auralis-panel p-5 sm:p-6 space-y-4">
                    <div class="border-b border-overlay-line pb-3">
                      <span class="auralis-counter text-[0.625rem] text-overlay-strong">
                        DEPARTAMENTOS
                      </span>
                      <h2 class="auralis-caps mt-1 text-[0.9375rem] text-overlay-ink">
                        Peças Vendidas por Categoria
                      </h2>
                    </div>

                    <div class="space-y-3">
                      {analytics.categoryBreakdown.map((c) => {
                        const share = Math.round(
                          (c.units / Math.max(1, analytics.totalUnits)) * 100
                        );
                        return (
                          <div key={c.category} class="space-y-1">
                            <div class="flex items-center justify-between text-xs">
                              <span class="uppercase tracking-[0.06em] text-overlay-ink">
                                {CATEGORY_LABELS[c.category] || c.category}
                              </span>
                              <span class="font-mono text-overlay-strong">
                                {c.units} un. ({share}%)
                              </span>
                            </div>
                            <div class="h-1.5 w-full bg-overlay-line/50">
                              <div
                                class="h-full bg-overlay-ink transition-all duration-500"
                                style={{ width: `${Math.max(6, share)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Resumo Financeiro & Operacional */}
                  <div class="auralis-panel-strong p-5 sm:p-6 space-y-4">
                    <div class="border-b border-overlay-line pb-3">
                      <span class="auralis-counter text-[0.625rem] text-overlay-strong">
                        RAIO-X FINANCEIRO
                      </span>
                      <h2 class="auralis-caps mt-1 text-[0.9375rem] text-overlay-ink">
                        Receita, Custo &amp; Margem
                      </h2>
                    </div>

                    <div class="space-y-2.5 text-xs">
                      <div class="flex justify-between text-overlay-strong">
                        <span>Faturamento Bruto</span>
                        <span class="font-mono text-overlay-ink">
                          {formatBRL(analytics.totalRevenue)}
                        </span>
                      </div>
                      <div class="flex justify-between text-overlay-strong">
                        <span>CMV + Operação ({100 - profitMargin}%)</span>
                        <span class="font-mono text-overlay-strong">
                          − {formatBRL(analytics.estimatedCost)}
                        </span>
                      </div>
                      <div class="flex justify-between border-t border-overlay-line pt-2.5 text-sm">
                        <span class="text-overlay-accent font-normal">Lucro Líquido Estimado</span>
                        <span class="font-mono text-overlay-accent">
                          {formatBRL(analytics.estimatedProfit)}
                        </span>
                      </div>
                      <div class="flex justify-between pt-1 text-overlay-strong">
                        <span>Ticket Médio</span>
                        <span class="font-mono text-overlay-ink">
                          {formatBRL(analytics.avgTicket)}
                        </span>
                      </div>
                      <div class="flex justify-between text-overlay-strong">
                        <span>Pagamentos (Pix / Cartão)</span>
                        <span class="font-mono text-overlay-ink">
                          {analytics.pixOrders} Pix · {analytics.cardOrders} Cartão
                        </span>
                      </div>
                    </div>

                    {outOfStockCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setStockFilter('out');
                          setTab('inventory');
                        }}
                        class="w-full border border-red-300 bg-red-50 px-3.5 py-2.5 text-left text-xs text-red-800 hover:bg-red-100 transition-colors cursor-pointer flex items-center justify-between"
                      >
                        <span>{outOfStockCount} SKU(s) esgotados no estoque</span>
                        <span>Repor ↗</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: REAL SQL ORDERS
         ===================================================================== */}
      {tab === 'orders' && (
        <div class="space-y-4">
          {orders.length === 0 ? (
            <div class="auralis-panel p-10 sm:p-14 text-center space-y-4">
              <p class="auralis-counter text-[0.75rem] text-overlay-strong">
                AGUARDANDO PRIMEIRA COMPRA REAL
              </p>
              <p class="auralis-body text-sm text-overlay-strong max-w-[44ch] mx-auto">
                Finalize um pedido no Checkout e clique em “[Demo] Simular Pagamento Aprovado” para ver ele aparecer aqui e alimentar a Dashboard automaticamente.
              </p>
              <div class="pt-2">
                <a href="/#colecao" class="auralis-btn-glass">
                  Ir para a Vitrine ↗
                </a>
              </div>
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} class="auralis-panel p-5 sm:p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-4 border-b border-overlay-line pb-4">
                  <div class="flex flex-wrap items-center gap-3">
                    <span class="font-mono text-sm sm:text-base font-medium text-overlay-ink">
                      {order.order_number}
                    </span>
                    <span
                      class={`inline-flex items-center gap-1.5 border px-2.5 py-0.5 auralis-counter text-[0.625rem] ${
                        order.status === 'paid'
                          ? 'border-velnora-forest bg-velnora-forest text-velnora-cream'
                          : 'border-velnora-terracotta bg-velnora-terracotta/15 text-velnora-terracotta'
                      }`}
                    >
                      {order.status === 'paid' ? '✓ PAGO' : 'PENDENTE'}
                    </span>
                    <span class="auralis-counter text-[0.6875rem] text-overlay-strong">
                      {order.payment_method} · {order.shipping_method}
                    </span>
                  </div>

                  <div class="flex items-center gap-3">
                    <span class="text-[1.25rem] sm:text-[1.5rem] font-extralight tabular-nums text-overlay-ink">
                      {formatBRL(order.total)}
                    </span>
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        disabled={savingId === order.id}
                        onClick={() => approvePendingOrder(order.id)}
                        class="auralis-btn-ink !py-1.5 !px-3.5 !text-xs"
                      >
                        {savingId === order.id ? '...' : 'Simular Aprovação'}
                      </button>
                    )}
                  </div>
                </div>

                <div class="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div class="md:col-span-5 text-xs font-light text-overlay-strong space-y-1">
                    <p class="text-sm font-normal text-overlay-ink">{order.customer_name}</p>
                    <p class="break-all">
                      {order.customer_email} · {order.customer_phone}
                    </p>
                    <p class="font-mono text-[0.6875rem] text-overlay-strong/70">
                      {order.shipping_address_json?.street}, {order.shipping_address_json?.number} —{' '}
                      {order.shipping_address_json?.city}/{order.shipping_address_json?.state} (CEP{' '}
                      {order.shipping_address_json?.cep})
                    </p>
                  </div>

                  <div class="md:col-span-7 space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        class="flex items-center justify-between border border-velnora-forest/15 bg-white px-3 py-2 text-xs"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <img
                            src={item.image_url || FALLBACK_IMAGE}
                            alt=""
                            class="h-9 w-8 shrink-0 border border-overlay-line object-cover"
                          />
                          <div class="min-w-0">
                            <p class="truncate text-overlay-ink font-normal uppercase">
                              {item.product_name}
                            </p>
                            <p class="font-mono text-[0.625rem] text-overlay-strong">
                              {item.sku_code} · {item.color_name} · Tam. {item.size}
                            </p>
                          </div>
                        </div>
                        <span class="font-mono text-overlay-ink shrink-0 ml-3">
                          {item.quantity}x {formatBRL(item.unit_price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: LIVE INVENTORY CONTROL
         ===================================================================== */}
      {tab === 'inventory' && (
        <div class="auralis-panel p-5 sm:p-6 space-y-5">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <input
              type="text"
              value={search}
              onInput={(e) => setSearch((e.currentTarget as HTMLInputElement).value)}
              placeholder="Filtrar por SKU, peça, cor ou tamanho..."
              class="auralis-input lg:w-80"
            />

            <div class="flex flex-wrap items-center gap-2">
              {[
                { key: 'all', label: 'Todos', count: inventoryCounts.all },
                { key: 'low', label: 'Estoque baixo (≤ 3)', count: inventoryCounts.low },
                { key: 'out', label: 'Esgotados (0)', count: inventoryCounts.out },
              ].map((pill) => {
                const active = stockFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStockFilter(pill.key as 'all' | 'low' | 'out')}
                    class={`inline-flex items-center gap-2 border px-3 py-1.5 text-[0.75rem] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                      active
                        ? 'border-velnora-royal bg-velnora-royal text-white font-normal'
                        : 'border-velnora-plum/20 bg-white text-velnora-plum font-light hover:border-velnora-royal'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      class={`font-mono text-[0.625rem] ${
                        active ? 'text-velnora-light-lavender' : 'text-velnora-muted'
                      }`}
                    >
                      {String(pill.count).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="border-b border-overlay-line auralis-counter text-[0.625rem] text-overlay-strong">
                  <th class="py-3 pr-4 font-normal">PEÇA / SKU</th>
                  <th class="py-3 pr-4 font-normal">COR &amp; TAM</th>
                  <th class="py-3 pr-4 font-normal">PREÇO</th>
                  <th class="py-3 text-right font-normal">ESTOQUE REAL</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-overlay-line/50">
                {filteredInventory.map((row) => {
                  const isZero = row.stock_quantity === 0;
                  return (
                    <tr key={row.variant_id} class="hover:bg-overlay-glass/40 transition-colors">
                      <td class="py-3.5 pr-4">
                        <div class="flex items-center gap-3">
                          <img
                            src={row.image_url || FALLBACK_IMAGE}
                            alt=""
                            class="h-10 w-9 shrink-0 border border-overlay-line object-cover"
                          />
                          <div>
                            <a
                              href={`/produtos/${row.product_slug}`}
                              class="font-normal uppercase text-overlay-ink transition-opacity hover:opacity-70"
                            >
                              {row.product_name}
                            </a>
                            <p class="font-mono text-[0.625rem] text-overlay-strong/70">
                              {row.sku_code}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td class="py-3.5 pr-4">
                        <div class="flex items-center gap-2 text-overlay-strong font-light">
                          <span
                            class="h-3 w-3 border border-overlay-edge"
                            style={{ backgroundColor: row.color_hex }}
                          />
                          <span>{row.color_name}</span>
                          <span class="border border-overlay-line px-1.5 py-0.5 font-mono text-[0.625rem] text-overlay-ink">
                            {row.size}
                          </span>
                        </div>
                      </td>
                      <td class="py-3.5 pr-4 font-mono text-overlay-ink">{formatBRL(row.price)}</td>
                      <td class="py-3.5 text-right">
                        <div class="inline-flex items-center border border-velnora-forest/20 bg-white">
                          <button
                            type="button"
                            disabled={savingId === row.variant_id || row.stock_quantity <= 0}
                            onClick={() => updateStock(row.variant_id, row.stock_quantity - 1)}
                            class="flex h-7 w-7 items-center justify-center text-velnora-forest hover:bg-velnora-sand disabled:opacity-30 cursor-pointer"
                          >
                            −
                          </button>
                          <span
                            class={`min-w-[42px] text-center font-mono text-sm font-medium ${
                              isZero ? 'text-red-700' : 'text-velnora-forest'
                            }`}
                          >
                            {row.stock_quantity}
                          </span>
                          <button
                            type="button"
                            disabled={savingId === row.variant_id}
                            onClick={() => updateStock(row.variant_id, row.stock_quantity + 1)}
                            class="flex h-7 w-7 items-center justify-center text-velnora-forest hover:bg-velnora-sand disabled:opacity-30 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
