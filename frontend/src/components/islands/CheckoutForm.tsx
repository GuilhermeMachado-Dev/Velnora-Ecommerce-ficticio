import { useEffect, useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  $cartItems,
  $cartSubtotal,
  $cartWeightGrams,
  PIX_DISCOUNT_PERCENT,
  clearCart,
  hydrateCart,
} from '../../stores/cartStore';
import {
  FALLBACK_IMAGE,
  formatBRL,
  getPublicApiUrl,
  type Order,
  type ShippingQuote,
} from '../../lib/api';

/**
 * Deterministic crisp SVG QR-like visual matrix derived from the Pix payload string
 * (works 100% offline during demos with authentic finder patterns).
 */
function DemoPixQrSvg({ payload }: { payload: string }) {
  const size = 21;
  const cells: boolean[][] = [];
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r: number, c: number) => {
    const inBox = (br: number, bc: number) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
    return inBox(0, 0) || inBox(0, size - 7) || inBox(size - 7, 0);
  };

  const finderOn = (r: number, c: number) => {
    const lr = r >= size - 7 ? r - (size - 7) : r;
    const lc = c >= size - 7 ? c - (size - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) {
        row.push(finderOn(r, c));
      } else {
        hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
        row.push(((hash >>> 24) & 1) === 1);
      }
    }
    cells.push(row);
  }

  return (
    <svg
      viewBox={`-2 -2 ${size + 4} ${size + 4}`}
      class="h-40 w-40 sm:h-48 sm:w-48 rounded-2xl bg-white p-2 shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
      aria-label="QR Code Pix Demo"
    >
      <rect x="-2" y="-2" width={size + 4} height={size + 4} fill="#ffffff" />
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#070709" /> : null
        )
      )}
      <rect x="8.5" y="8.5" width="4" height="4" rx="0.8" fill="#ee0b1f" />
    </svg>
  );
}

export default function CheckoutForm() {
  const items = useStore($cartItems);
  const subtotal = useStore($cartSubtotal);
  const totalWeight = useStore($cartWeightGrams);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('');

  const [cepLoading, setCepLoading] = useState(false);
  const [cepStatus, setCepStatus] = useState('');
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(null);
  const [shippingMethod, setShippingMethod] = useState<'PAC' | 'SEDEX'>('PAC');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'credit_card'>('pix');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Created order & demo simulation state
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [stockUpdates, setStockUpdates] = useState<
    { sku_code: string; previous_stock: number; decremented: number; new_stock: number }[]
  >([]);
  const [copiedPix, setCopiedPix] = useState(false);

  useEffect(() => {
    hydrateCart();
  }, []);

  async function lookupCepAndShipping(rawCep: string) {
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) return;

    setCepLoading(true);
    setCepStatus('Consultando ViaCEP e calculando frete...');
    try {
      const [viaRes, quoteRes] = await Promise.all([
        fetch(`https://viacep.com.br/ws/${digits}/json/`).catch(() => null),
        fetch(`${getPublicApiUrl()}/api/checkout/shipping-quote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cep: digits,
            total_weight_grams: Math.max(300, totalWeight),
            subtotal,
          }),
        }).catch(() => null),
      ]);

      if (viaRes && viaRes.ok) {
        const via = await viaRes.json();
        if (!via.erro) {
          setStreet(via.logradouro || '');
          setNeighborhood(via.bairro || '');
          setCity(via.localidade || '');
          setStateUf(via.uf || '');
          setCepStatus(`✓ Endereço preenchido via ViaCEP (${via.localidade}/${via.uf})`);
        } else {
          setCepStatus('CEP não encontrado no ViaCEP — preencha manualmente.');
        }
      } else {
        setCepStatus('ViaCEP indisponível no momento — frete calculado pela faixa do CEP.');
      }

      if (quoteRes && quoteRes.ok) {
        const q: ShippingQuote = await quoteRes.json();
        setShippingQuote(q);
      }
    } finally {
      setCepLoading(false);
    }
  }

  function handleCepInput(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 8);
    const formatted = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setCep(formatted);
    if (digits.length === 8) {
      void lookupCepAndShipping(digits);
    }
  }

  function fillDemoData() {
    setCustomerName('Guilherme Bacchi');
    setCustomerEmail('contato@bacchi.studio');
    setCustomerPhone('(11) 99888-7766');
    setNumber('1000');
    setComplement('Studio 42');
    handleCepInput('01310100');
  }

  const selectedShippingOption = useMemo(() => {
    if (!shippingQuote) return null;
    return shippingQuote.options.find((o) => o.code === shippingMethod) || shippingQuote.options[0];
  }, [shippingQuote, shippingMethod]);

  const shippingCost = Number(selectedShippingOption?.price || 0);
  const pixDiscount =
    paymentMethod === 'pix'
      ? Math.round(subtotal * (PIX_DISCOUNT_PERCENT / 100) * 100) / 100
      : 0;
  const grandTotal = Math.max(0, Math.round((subtotal - pixDiscount + shippingCost) * 100) / 100);

  async function handleSubmitOrder(e: Event) {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch(`${getPublicApiUrl()}/api/checkout/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim(),
          customer_phone: customerPhone.trim(),
          shipping_address: {
            cep: cep.trim(),
            street: street.trim(),
            number: number.trim(),
            complement: complement.trim(),
            neighborhood: neighborhood.trim(),
            city: city.trim(),
            state: stateUf.trim().toUpperCase(),
          },
          shipping_method: shippingMethod,
          payment_method: paymentMethod,
          items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Não foi possível criar o pedido.');
      }

      setCreatedOrder(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateApproval() {
    if (!createdOrder) return;
    setSimulating(true);
    setErrorMsg('');
    try {
      const res = await fetch(
        `${getPublicApiUrl()}/api/checkout/${createdOrder.id}/simulate-payment`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Erro na aprovação simulada.');
      }
      setCreatedOrder(data.order);
      setStockUpdates(data.stock_updates || []);
      clearCart();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao simular aprovação.');
    } finally {
      setSimulating(false);
    }
  }

  function handleCopyPix() {
    const code = createdOrder?.payment_payload_json?.copy_paste_code;
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  }

  // =========================================================================
  // POST-ORDER STATE: Pix Generated (Pending) -> Order Confirmed (Paid)
  // =========================================================================
  if (createdOrder) {
    const isPaid = createdOrder.status === 'paid';
    const pixCode = createdOrder.payment_payload_json?.copy_paste_code || '';

    return (
      <div class="mx-auto max-w-3xl space-y-6 sm:space-y-8">
        <div
          class={`hanzo-surface rounded-[22px] sm:rounded-[28px] p-5 sm:p-10 text-center space-y-5 sm:space-y-6 ${
            isPaid ? 'border-emerald-400/40' : 'border-[#ee0b1f]/40'
          }`}
        >
          <div class="flex justify-center">
            <span
              class={`inline-flex items-center gap-1.5 sm:gap-2 rounded-full border px-3 py-1 sm:px-4 sm:py-1.5 font-mono text-[9.5px] sm:text-xs uppercase tracking-widest ${
                isPaid
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-[#ee0b1f]/45 bg-[#ee0b1f]/15 text-[#ff4d5e]'
              }`}
            >
              <span
                class={`h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full ${
                  isPaid ? 'bg-emerald-400' : 'bg-[#ee0b1f] animate-ping'
                }`}
              />
              {isPaid ? 'Pedido Confirmado · Estoque Baixado' : 'Aguardando Pagamento'}
            </span>
          </div>

          <div>
            <p class="hanzo-eyebrow text-lg sm:text-2xl text-white/60">Pedido {createdOrder.order_number}</p>
            <h1 class="hanzo-h2 mt-1 text-2xl sm:text-5xl text-white">
              {isPaid ? 'Pagamento Aprovado!' : 'Finalize seu Pagamento'}
            </h1>
            <p class="mt-2 text-xs sm:text-sm text-white/60">
              {isPaid
                ? 'Sua compra foi confirmada e a baixa atômica no banco de dados de SKUs foi concluída.'
                : 'Escaneie o QR Code Pix abaixo ou use o botão de demonstração para simular o webhook de aprovação.'}
            </p>
          </div>

          <div class="hanzo-numeral text-4xl sm:text-5xl text-white">{formatBRL(createdOrder.total)}</div>

          {!isPaid && createdOrder.payment_method === 'pix' && (
            <div class="mx-auto max-w-md space-y-4 sm:space-y-5 rounded-[18px] sm:rounded-[24px] border border-white/10 bg-black/45 p-4 sm:p-6">
              <div class="flex justify-center">
                <DemoPixQrSvg payload={pixCode || createdOrder.order_number} />
              </div>

              <div class="text-left space-y-2">
                <p class="font-mono text-[10px] uppercase tracking-widest text-white/45">
                  Pix Copia e Cola (MockPixProvider)
                </p>
                <div class="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0c0c10] p-2.5">
                  <code class="flex-1 truncate font-mono text-[11px] text-white/75">{pixCode}</code>
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    class="shrink-0 rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] text-white hover:bg-[#ee0b1f] transition cursor-pointer"
                  >
                    {copiedPix ? '✓ Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!isPaid && (
            <div class="pt-2 space-y-3">
              {errorMsg && <p class="text-xs text-[#ff4d5e]">{errorMsg}</p>}
              <button
                type="button"
                onClick={handleSimulateApproval}
                disabled={simulating}
                class="hanzo-btn-primary mx-auto w-full sm:w-auto justify-between sm:justify-center"
              >
                <span>
                  {simulating
                    ? 'Processando baixa atômica...'
                    : '[Demo] Simular Pagamento Aprovado'}
                </span>
                <span class="hanzo-btn-arrow text-xs sm:text-sm">✓</span>
              </button>
              <p class="font-mono text-[9.5px] sm:text-[10.5px] break-words text-white/40">
                Dispara POST /api/checkout/{'{order_id}'}/simulate-payment em transação SQL real
              </p>
            </div>
          )}

          {isPaid && (
            <div class="space-y-5 pt-2">
              {stockUpdates.length > 0 && (
                <div class="mx-auto max-w-lg rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4 sm:p-5 text-left">
                  <p class="font-mono text-[11px] uppercase tracking-widest text-emerald-300 mb-3">
                    Baixa Atômica de Estoque Executada
                  </p>
                  <div class="space-y-2 font-mono text-[10.5px] sm:text-xs text-white/85">
                    {stockUpdates.map((u) => (
                      <div key={u.sku_code} class="flex items-center justify-between">
                        <span>{u.sku_code}</span>
                        <span>
                          {u.previous_stock} → <strong class="text-emerald-400">{u.new_stock} un.</strong> (-{u.decremented})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
                <a href="/admin" class="hanzo-btn-primary">
                  <span>Ver Pedido &amp; Estoque no Mini-Admin</span>
                  <span class="hanzo-btn-arrow text-xs sm:text-sm">↗</span>
                </a>
                <a href="/" class="hanzo-btn-secondary">
                  <span>Voltar à Vitrine</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // EMPTY CART GUARD
  // =========================================================================
  if (items.length === 0) {
    return (
      <div class="mx-auto max-w-xl hanzo-surface rounded-[22px] sm:rounded-[28px] p-8 sm:p-12 text-center space-y-3.5 sm:space-y-4">
        <img src="/images/bacchi-scorpion.png" alt="BACCHI" class="mx-auto h-10 w-10 sm:h-14 sm:w-14 opacity-50" />
        <h1 class="hanzo-h2 text-2xl sm:text-3xl text-white">Sua sacola está vazia</h1>
        <p class="text-xs sm:text-sm text-white/55">
          Adicione peças da coleção Drop 04 para testar o Checkout Express com ViaCEP e Pix Simulado.
        </p>
        <a href="/#colecao" class="hanzo-btn-primary mt-2">
          <span>Ir para a Vitrine</span>
          <span class="hanzo-btn-arrow text-xs sm:text-sm">↗</span>
        </a>
      </div>
    );
  }

  // =========================================================================
  // MAIN CHECKOUT FORM
  // =========================================================================
  return (
    <form onSubmit={handleSubmitOrder} class="grid grid-cols-1 gap-6 sm:gap-10 lg:grid-cols-12 lg:items-start">
      {/* Left: Customer, ViaCEP Address, Shipping & Payment */}
      <div class="lg:col-span-7 space-y-4 sm:space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="hanzo-eyebrow text-base sm:text-xl text-[#ff2438]">Zero-Fricção</p>
            <h1 class="hanzo-h2 text-2xl sm:text-4xl text-white">Checkout BACCHI</h1>
          </div>
          <button
            type="button"
            onClick={fillDemoData}
            class="rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 sm:px-4 sm:py-2 font-mono text-[10px] sm:text-[11px] text-white/80 hover:border-[#ee0b1f] hover:text-white transition cursor-pointer"
          >
            ⚡ Preencher dados demo
          </button>
        </div>

        {/* Step 1: Customer */}
        <div class="hanzo-surface rounded-[20px] sm:rounded-[24px] p-4 sm:p-7 space-y-3.5 sm:space-y-4">
          <div class="flex items-center gap-2.5 sm:gap-3 border-b border-white/10 pb-2.5 sm:pb-3">
            <span class="hanzo-numeral text-xl sm:text-2xl text-[#ee0b1f]">01</span>
            <h2 class="text-base sm:text-lg font-medium text-white">Dados do Cliente</h2>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2">
            <label class="block sm:col-span-2">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                Nome completo
              </span>
              <input
                type="text"
                required
                value={customerName}
                onInput={(e) => setCustomerName((e.currentTarget as HTMLInputElement).value)}
                placeholder="Ex: Rafael Mendes"
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white placeholder-white/30 outline-none focus:border-[#ee0b1f]"
              />
            </label>
            <label class="block">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                E-mail
              </span>
              <input
                type="email"
                required
                value={customerEmail}
                onInput={(e) => setCustomerEmail((e.currentTarget as HTMLInputElement).value)}
                placeholder="voce@email.com"
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white placeholder-white/30 outline-none focus:border-[#ee0b1f]"
              />
            </label>
            <label class="block">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                WhatsApp / Telefone
              </span>
              <input
                type="tel"
                required
                value={customerPhone}
                onInput={(e) => setCustomerPhone((e.currentTarget as HTMLInputElement).value)}
                placeholder="(11) 99999-9999"
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white placeholder-white/30 outline-none focus:border-[#ee0b1f]"
              />
            </label>
          </div>
        </div>

        {/* Step 2: ViaCEP Address & Shipping */}
        <div class="hanzo-surface rounded-[20px] sm:rounded-[24px] p-4 sm:p-7 space-y-3.5 sm:space-y-4">
          <div class="flex items-center justify-between border-b border-white/10 pb-2.5 sm:pb-3">
            <div class="flex items-center gap-3">
              <span class="hanzo-numeral text-xl sm:text-2xl text-[#ee0b1f]">02</span>
              <h2 class="text-base sm:text-lg font-medium text-white">Entrega &amp; ViaCEP</h2>
            </div>
            <span class="font-mono text-[10px] uppercase tracking-widest text-white/45">
              API Real ViaCEP
            </span>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-6">
            <label class="block sm:col-span-3">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                CEP
              </span>
              <input
                type="text"
                required
                maxLength={9}
                value={cep}
                onInput={(e) => handleCepInput((e.currentTarget as HTMLInputElement).value)}
                placeholder="01310-100"
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 font-mono text-sm text-white placeholder-white/30 outline-none focus:border-[#ee0b1f]"
              />
            </label>
            <div class="sm:col-span-3 flex items-end pb-2">
              <p class="font-mono text-[11px] text-white/55">
                {cepLoading ? 'Buscando CEP...' : cepStatus || 'Digite 8 dígitos para autopreencher'}
              </p>
            </div>

            <label class="block sm:col-span-4">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                Rua / Avenida
              </span>
              <input
                type="text"
                required
                value={street}
                onInput={(e) => setStreet((e.currentTarget as HTMLInputElement).value)}
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white outline-none focus:border-[#ee0b1f]"
              />
            </label>
            <label class="block sm:col-span-2">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                Número
              </span>
              <input
                type="text"
                required
                value={number}
                onInput={(e) => setNumber((e.currentTarget as HTMLInputElement).value)}
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white outline-none focus:border-[#ee0b1f]"
              />
            </label>

            <label class="block sm:col-span-2">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                Bairro
              </span>
              <input
                type="text"
                required
                value={neighborhood}
                onInput={(e) => setNeighborhood((e.currentTarget as HTMLInputElement).value)}
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white outline-none focus:border-[#ee0b1f]"
              />
            </label>
            <label class="block sm:col-span-3">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                Cidade
              </span>
              <input
                type="text"
                required
                value={city}
                onInput={(e) => setCity((e.currentTarget as HTMLInputElement).value)}
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white outline-none focus:border-[#ee0b1f]"
              />
            </label>
            <label class="block sm:col-span-1">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                UF
              </span>
              <input
                type="text"
                required
                maxLength={2}
                value={stateUf}
                onInput={(e) => setStateUf((e.currentTarget as HTMLInputElement).value.toUpperCase())}
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3 py-2.5 sm:py-3 text-center font-mono text-sm uppercase text-white outline-none focus:border-[#ee0b1f]"
              />
            </label>

            <label class="block sm:col-span-6">
              <span class="mb-1.5 block font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white/50">
                Complemento (opcional)
              </span>
              <input
                type="text"
                value={complement}
                onInput={(e) => setComplement((e.currentTarget as HTMLInputElement).value)}
                placeholder="Apto, bloco, referência..."
                class="w-full rounded-xl sm:rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm text-white placeholder-white/30 outline-none focus:border-[#ee0b1f]"
              />
            </label>
          </div>

          {/* Shipping Options */}
          {shippingQuote && (
            <div class="pt-3 space-y-2.5">
              <p class="font-mono text-[11px] uppercase tracking-widest text-white/50">
                Modalidade de envio · {shippingQuote.region}
              </p>
              <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {shippingQuote.options.map((opt) => {
                  const active = shippingMethod === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setShippingMethod(opt.code as 'PAC' | 'SEDEX')}
                      class={`flex items-center justify-between rounded-xl sm:rounded-2xl border p-3.5 sm:p-4 text-left transition cursor-pointer ${
                        active
                          ? 'border-[#ee0b1f] bg-[#ee0b1f]/14'
                          : 'border-white/12 bg-black/35 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <p class="text-sm font-medium text-white">{opt.code}</p>
                        <p class="text-xs text-white/50">
                          {opt.estimated_days_min} a {opt.estimated_days_max} dias úteis
                        </p>
                      </div>
                      <span
                        class={`font-mono text-sm font-semibold ${
                          opt.is_free ? 'text-emerald-400' : 'text-white'
                        }`}
                      >
                        {opt.is_free ? 'GRÁTIS' : formatBRL(opt.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Step 3: Payment */}
        <div class="hanzo-surface rounded-[20px] sm:rounded-[24px] p-4 sm:p-7 space-y-3.5 sm:space-y-4">
          <div class="flex items-center gap-2.5 sm:gap-3 border-b border-white/10 pb-2.5 sm:pb-3">
            <span class="hanzo-numeral text-xl sm:text-2xl text-[#ee0b1f]">03</span>
            <h2 class="text-base sm:text-lg font-medium text-white">Pagamento</h2>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('pix')}
              class={`rounded-xl sm:rounded-2xl border p-3.5 sm:p-4 text-left transition cursor-pointer ${
                paymentMethod === 'pix'
                  ? 'border-[#ee0b1f] bg-[#ee0b1f]/14'
                  : 'border-white/12 bg-black/35 hover:border-white/25'
              }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-semibold text-white">Pix Instantâneo</span>
                <span class="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  -5% OFF
                </span>
              </div>
              <p class="mt-1.5 text-xs text-white/55">
                Aprovação imediata + QR Code demo com baixa real de estoque.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('credit_card')}
              class={`rounded-xl sm:rounded-2xl border p-3.5 sm:p-4 text-left transition cursor-pointer ${
                paymentMethod === 'credit_card'
                  ? 'border-[#ee0b1f] bg-[#ee0b1f]/14'
                  : 'border-white/12 bg-black/35 hover:border-white/25'
              }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-semibold text-white">Cartão de Crédito</span>
                <span class="font-mono text-[10px] text-white/55">6x s/ juros</span>
              </div>
              <p class="mt-1.5 text-xs text-white/55">
                Simulação plug-and-play pronta para Asaas / Pagar.me.
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Right: Sticky Summary Card */}
      <aside class="lg:col-span-5 lg:sticky lg:top-28">
        <div class="hanzo-surface rounded-[20px] sm:rounded-[28px] p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div class="flex items-center justify-between border-b border-white/10 pb-3 sm:pb-4">
            <span class="hanzo-eyebrow text-base sm:text-xl text-white/75">Resumo do Pedido</span>
            <span class="font-mono text-[11px] sm:text-xs text-white/45">{items.length} SKU(s)</span>
          </div>

          <div class="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.variant_id} class="flex items-center gap-3 sm:gap-3.5">
                <img
                  src={item.image_url || FALLBACK_IMAGE}
                  alt={item.name}
                  class="h-12 w-10 sm:h-16 sm:w-14 shrink-0 rounded-lg sm:rounded-xl border border-white/10 object-cover"
                />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-xs sm:text-sm font-medium text-white">{item.name}</p>
                  <p class="font-mono text-[10px] sm:text-[11px] text-white/50">
                    {item.color_name} · Tam. {item.size} · Qtd {item.quantity}
                  </p>
                </div>
                <span class="shrink-0 font-mono text-[11px] sm:text-xs text-white/90">
                  {formatBRL(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div class="space-y-2 sm:space-y-2.5 border-y border-white/10 py-3.5 sm:py-4 text-xs sm:text-sm">
            <div class="flex justify-between text-white/65">
              <span>Subtotal</span>
              <span class="font-mono text-white">{formatBRL(subtotal)}</span>
            </div>
            {pixDiscount > 0 && (
              <div class="flex justify-between text-emerald-400">
                <span>Desconto Pix (5%)</span>
                <span class="font-mono">− {formatBRL(pixDiscount)}</span>
              </div>
            )}
            <div class="flex justify-between text-white/65">
              <span>Frete ({shippingMethod})</span>
              <span class="font-mono text-white">
                {shippingQuote
                  ? selectedShippingOption?.is_free
                    ? 'GRÁTIS'
                    : formatBRL(shippingCost)
                  : 'Informe o CEP'}
              </span>
            </div>
          </div>

          <div class="flex items-baseline justify-between">
            <span class="font-mono text-xs uppercase tracking-widest text-white/50">Total</span>
            <span class="hanzo-numeral text-3xl sm:text-4xl text-white">{formatBRL(grandTotal)}</span>
          </div>

          {errorMsg && (
            <div class="rounded-2xl border border-[#ee0b1f]/50 bg-[#ee0b1f]/15 px-4 py-3 text-xs text-[#ff6b79]">
              {errorMsg}
            </div>
          )}

          <button type="submit" disabled={submitting} class="hanzo-btn-primary w-full justify-between">
            <span>
              {submitting
                ? 'Gerando pedido...'
                : paymentMethod === 'pix'
                ? 'Gerar QR Code Pix'
                : 'Finalizar Pedido'}
            </span>
            <span class="hanzo-btn-arrow text-xs sm:text-sm">↗</span>
          </button>
        </div>
      </aside>
    </form>
  );
}
