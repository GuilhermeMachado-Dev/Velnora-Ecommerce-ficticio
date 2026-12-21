import { useMemo, useState } from 'preact/hooks';
import {
  FALLBACK_IMAGE,
  formatBRL,
  getPublicApiUrl,
  type InventoryRow,
  type Order,
} from '../../lib/api';

interface Props {
  initialOrders: Order[];
  initialInventory: InventoryRow[];
}

export default function AdminDashboard({ initialOrders, initialInventory }: Props) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [inventory, setInventory] = useState<InventoryRow[]>(initialInventory);
  const [tab, setTab] = useState<'orders' | 'inventory'>('orders');
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [onlyOutOfStock, setOnlyOutOfStock] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  }

  async function refreshAll() {
    setRefreshing(true);
    try {
      const [oRes, iRes] = await Promise.all([
        fetch(`${getPublicApiUrl()}/api/admin/orders`),
        fetch(`${getPublicApiUrl()}/api/admin/inventory`),
      ]);
      if (oRes.ok) setOrders(await oRes.json());
      if (iRes.ok) setInventory(await iRes.json());
      showToast('Dados atualizados em tempo real do banco SQL.');
    } finally {
      setRefreshing(false);
    }
  }

  async function updateStock(variantId: string, newQty: number) {
    const safeQty = Math.max(0, Math.floor(newQty));
    setSavingId(variantId);
    try {
      const res = await fetch(`${getPublicApiUrl()}/api/admin/variants/${variantId}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock_quantity: safeQty }),
      });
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
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Falha ao aprovar.');
      }
      await refreshAll();
      showToast('Pedido aprovado e estoque decrementado atomicamente!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao aprovar pedido.');
    } finally {
      setSavingId(null);
    }
  }

  const paidOrders = useMemo(() => orders.filter((o) => o.status === 'paid'), [orders]);
  const totalRevenue = useMemo(
    () => paidOrders.reduce((acc, o) => acc + Number(o.total), 0),
    [paidOrders]
  );
  const outOfStockCount = useMemo(
    () => inventory.filter((r) => r.stock_quantity === 0).length,
    [inventory]
  );

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((row) => {
      if (onlyOutOfStock && row.stock_quantity > 0) return false;
      if (q) {
        const hay = `${row.product_name} ${row.sku_code} ${row.color_name} ${row.size} ${row.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inventory, search, onlyOutOfStock]);

  return (
    <div class="space-y-6 sm:space-y-8">
      {/* Header */}
      <div class="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <p class="hanzo-eyebrow text-base sm:text-2xl text-[#ff2438]">Painel de Prova em Tempo Real</p>
          <h1 class="hanzo-h2 mt-1 text-[28px] sm:text-5xl text-white">
            Mini-Admin <span class="text-white/45">BACCHI</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={refreshing}
          class="hanzo-btn-secondary !py-2 !px-4 sm:!py-2.5 sm:!px-5 !text-[11px] sm:!text-xs"
        >
          <span>{refreshing ? 'Sincronizando...' : '↻ Atualizar do Banco SQL'}</span>
        </button>
      </div>

      {toast && (
        <div class="rounded-2xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-3 font-mono text-xs text-emerald-300">
          ✓ {toast}
        </div>
      )}

      {/* KPI Strip with Hanzo Light-300 Numerals */}
      <div class="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
        <div class="hanzo-surface rounded-[18px] sm:rounded-[22px] p-4 sm:p-6">
          <p class="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest text-white/45">Receita Paga</p>
          <p class="hanzo-numeral mt-1.5 sm:mt-2 text-2xl sm:text-4xl text-white">{formatBRL(totalRevenue)}</p>
        </div>
        <div class="hanzo-surface rounded-[18px] sm:rounded-[22px] p-4 sm:p-6">
          <p class="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest text-white/45">Pedidos</p>
          <p class="hanzo-numeral mt-1.5 sm:mt-2 text-2xl sm:text-4xl text-white">
            {paidOrders.length} <span class="text-sm sm:text-lg text-white/40">/ {orders.length}</span>
          </p>
        </div>
        <div class="hanzo-surface rounded-[18px] sm:rounded-[22px] p-4 sm:p-6">
          <p class="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest text-white/45">SKUs Cadastrados</p>
          <p class="hanzo-numeral mt-1.5 sm:mt-2 text-2xl sm:text-4xl text-white">{inventory.length}</p>
        </div>
        <div class="hanzo-surface rounded-[18px] sm:rounded-[22px] p-4 sm:p-6 border-[#ee0b1f]/35">
          <p class="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest text-[#ff3b4c]">SKUs Esgotados</p>
          <p class="hanzo-numeral mt-1.5 sm:mt-2 text-2xl sm:text-4xl text-[#ff2438]">{outOfStockCount}</p>
        </div>
      </div>

      {/* Tabs */}
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setTab('orders')}
          class={`shrink-0 rounded-full px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-medium transition cursor-pointer ${
            tab === 'orders'
              ? 'bg-[#ee0b1f] text-white border border-[#ff4757] shadow-[0_8px_20px_rgba(238,11,31,0.3)]'
              : 'border border-white/12 bg-[#111116] text-white/70 hover:text-white'
          }`}
        >
          Pedidos da Demo ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('inventory')}
          class={`shrink-0 rounded-full px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-medium transition cursor-pointer ${
            tab === 'inventory'
              ? 'bg-[#ee0b1f] text-white border border-[#ff4757] shadow-[0_8px_20px_rgba(238,11,31,0.3)]'
              : 'border border-white/12 bg-[#111116] text-white/70 hover:text-white'
          }`}
        >
          Estoque Live por SKU ({inventory.length})
        </button>
      </div>

      {/* Tab 1: Orders */}
      {tab === 'orders' ? (
        <div class="space-y-4">
          {orders.length === 0 ? (
            <div class="hanzo-surface rounded-[20px] sm:rounded-[24px] p-6 sm:p-12 text-center space-y-3">
              <p class="hanzo-eyebrow text-lg sm:text-xl text-[#ff2438]">Aguardando primeira compra</p>
              <p class="text-xs sm:text-sm text-white/60">
                Finalize um pedido no Checkout e clique em “[Demo] Simular Pagamento Aprovado” para ver ele aparecer aqui em tempo real.
              </p>
              <a href="/#colecao" class="hanzo-btn-secondary mt-3 !text-xs">
                Ir para a Vitrine ↗
              </a>
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} class="hanzo-surface rounded-[18px] sm:rounded-[24px] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-white/10 pb-3 sm:pb-4">
                  <div class="flex flex-wrap items-center gap-2 sm:gap-3">
                    <span class="font-mono text-sm sm:text-base font-semibold text-white">
                      {order.order_number}
                    </span>
                    <span
                      class={`rounded-full px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-widest ${
                        order.status === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      }`}
                    >
                      {order.status === 'paid' ? '✓ Pago' : 'Pendente'}
                    </span>
                    <span class="font-mono text-[10.5px] sm:text-xs uppercase text-white/45">
                      {order.payment_method} · {order.shipping_method}
                    </span>
                  </div>

                  <div class="flex items-center gap-3">
                    <span class="hanzo-numeral text-xl sm:text-2xl text-white">{formatBRL(order.total)}</span>
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        disabled={savingId === order.id}
                        onClick={() => approvePendingOrder(order.id)}
                        class="rounded-full bg-[#ee0b1f] px-3 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[10.5px] sm:text-[11px] text-white hover:bg-[#ff2438] transition cursor-pointer"
                      >
                        {savingId === order.id ? '...' : 'Simular Aprovação'}
                      </button>
                    )}
                  </div>
                </div>

                <div class="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div class="md:col-span-5 text-xs text-white/65 space-y-1">
                    <p class="text-sm font-medium text-white">{order.customer_name}</p>
                    <p class="break-all">{order.customer_email} · {order.customer_phone}</p>
                    <p class="font-mono text-[11px] text-white/45">
                      {order.shipping_address_json?.street}, {order.shipping_address_json?.number} —{' '}
                      {order.shipping_address_json?.city}/{order.shipping_address_json?.state} (CEP{' '}
                      {order.shipping_address_json?.cep})
                    </p>
                  </div>

                  <div class="md:col-span-7 space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        class="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-2.5 py-2 sm:px-3.5 text-[11px] sm:text-xs"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <img
                            src={item.image_url || FALLBACK_IMAGE}
                            alt=""
                            class="h-8 w-7 sm:h-9 sm:w-8 shrink-0 rounded-md sm:rounded-lg object-cover"
                          />
                          <div class="min-w-0">
                            <p class="truncate text-white font-medium">{item.product_name}</p>
                            <p class="font-mono text-[10px] text-white/50">
                              {item.sku_code} · {item.color_name} · Tam. {item.size}
                            </p>
                          </div>
                        </div>
                        <span class="font-mono text-white/85 shrink-0 ml-3">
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
      ) : (
        /* Tab 2: Live Inventory Control */
        <div class="hanzo-surface rounded-[18px] sm:rounded-[24px] p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={search}
              onInput={(e) => setSearch((e.currentTarget as HTMLInputElement).value)}
              placeholder="Filtrar por SKU, peça, cor ou tamanho..."
              class="w-full sm:w-80 rounded-full border border-white/15 bg-black/45 px-4 py-2.5 text-xs text-white placeholder-white/40 outline-none focus:border-[#ee0b1f]"
            />

            <label class="inline-flex items-center gap-2 text-xs text-white/75 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOutOfStock}
                onChange={(e) => setOnlyOutOfStock((e.currentTarget as HTMLInputElement).checked)}
                class="accent-[#ee0b1f]"
              />
              <span>Mostrar apenas SKUs esgotados (0)</span>
            </label>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="border-b border-white/15 font-mono text-[10px] uppercase tracking-widest text-white/45">
                  <th class="py-3 pr-4">Peça / SKU</th>
                  <th class="py-3 pr-4">Cor &amp; Tam</th>
                  <th class="py-3 pr-4">Preço</th>
                  <th class="py-3 text-right">Estoque Real</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/[0.07]">
                {filteredInventory.map((row) => {
                  const isZero = row.stock_quantity === 0;
                  return (
                    <tr key={row.variant_id} class="hover:bg-white/[0.02]">
                      <td class="py-3 pr-4">
                        <div class="flex items-center gap-3">
                          <img
                            src={row.image_url || FALLBACK_IMAGE}
                            alt=""
                            class="h-8 w-7 sm:h-10 sm:w-9 shrink-0 rounded-md sm:rounded-lg object-cover border border-white/10"
                          />
                          <div>
                            <a
                              href={`/produtos/${row.product_slug}`}
                              class="font-medium text-white hover:text-[#ff2438]"
                            >
                              {row.product_name}
                            </a>
                            <p class="font-mono text-[10px] text-white/45">{row.sku_code}</p>
                          </div>
                        </div>
                      </td>
                      <td class="py-3 pr-4">
                        <div class="flex items-center gap-2 text-white/75">
                          <span
                            class="h-3 w-3 rounded-full border border-white/30"
                            style={{ backgroundColor: row.color_hex }}
                          />
                          <span>{row.color_name}</span>
                          <span class="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white">
                            {row.size}
                          </span>
                        </div>
                      </td>
                      <td class="py-3 pr-4 font-mono text-white/85">{formatBRL(row.price)}</td>
                      <td class="py-3 text-right">
                        <div class="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingId === row.variant_id || row.stock_quantity <= 0}
                            onClick={() => updateStock(row.variant_id, row.stock_quantity - 1)}
                            class="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white hover:border-[#ee0b1f] disabled:opacity-30 cursor-pointer"
                          >
                            −
                          </button>
                          <span
                            class={`min-w-[44px] text-center font-mono text-sm font-semibold ${
                              isZero ? 'text-[#ff3b4c]' : 'text-emerald-400'
                            }`}
                          >
                            {row.stock_quantity}
                          </span>
                          <button
                            type="button"
                            disabled={savingId === row.variant_id}
                            onClick={() => updateStock(row.variant_id, row.stock_quantity + 1)}
                            class="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white hover:border-[#ee0b1f] disabled:opacity-30 cursor-pointer"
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
