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
      class="h-44 w-44 sm:h-48 sm:w-48 border border-overlay-line bg-white p-2"
      aria-label="QR Code Pix Demo"
    >
      <rect x="-2" y="-2" width={size + 4} height={size + 4} fill="#ffffff" />
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#30243D" /> : null
        )
      )}
      <rect x="8.5" y="8.5" width="4" height="4" fill="#A995DC" />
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
    setCustomerName('Guilherme Velnora');
    setCustomerEmail('contato@velnora.store');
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

  if (createdOrder) {
    const isPaid = createdOrder.status === 'paid';
    const pixCode = createdOrder.payment_payload_json?.copy_paste_code || '';

    return (
      <div class="mx-auto max-w-3xl space-y-6">
        <div class="auralis-panel-strong p-6 sm:p-10 text-center space-y-6">
          <div class="flex justify-center">
            <span class="inline-flex items-center gap-2 border border-overlay-edge bg-overlay-glass px-4 py-1.5 auralis-counter text-[0.6875rem] text-overlay-ink">
              <span class="auralis-dot" aria-hidden="true" />
              {isPaid ? 'PEDIDO CONFIRMADO · ESTOQUE BAIXADO' : 'AGUARDANDO PAGAMENTO'}
            </span>
          </div>

          <div>
            <p class="auralis-counter text-[0.75rem] text-overlay-strong">
              PEDIDO {createdOrder.order_number}
            </p>
            <h1 class="auralis-h2 mt-2 text-[2rem] sm:text-[3rem] text-overlay-ink">
              {isPaid ? 'Pagamento Aprovado' : 'Finalize seu Pagamento'}
            </h1>
            <p class="auralis-body mt-2 text-sm text-overlay-strong">
              {isPaid
                ? 'Sua compra foi confirmada e a baixa atômica no banco de dados de SKUs foi concluída.'
                : 'Escaneie o QR Code Pix abaixo ou use o botão de demonstração para simular o webhook de aprovação.'}
            </p>
          </div>

          <div class="text-[2.5rem] sm:text-[3.5rem] font-extralight tabular-nums text-overlay-ink">
            {formatBRL(createdOrder.total)}
          </div>

          {!isPaid && createdOrder.payment_method === 'pix' && (
            <div class="mx-auto max-w-md space-y-5 border border-velnora-forest/15 bg-white p-6">
              <div class="flex justify-center">
                <DemoPixQrSvg payload={pixCode || createdOrder.order_number} />
              </div>

              <div class="text-left space-y-2">
                <p class="auralis-counter text-[0.625rem] text-velnora-terracotta">
                  PIX COPIA E COLA (MOCKPIXPROVIDER)
                </p>
                <div class="flex items-center gap-2 border border-velnora-forest/20 bg-velnora-cream p-2.5">
                  <code class="flex-1 truncate font-mono text-[11px] text-velnora-forest">{pixCode}</code>
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    class="shrink-0 bg-velnora-forest px-3 py-1 text-[0.6875rem] uppercase tracking-[0.08em] text-velnora-cream transition-colors hover:bg-velnora-terracotta cursor-pointer"
                  >
                    {copiedPix ? '✓ Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!isPaid && (
            <div class="pt-2 space-y-3">
              {errorMsg && <p class="text-xs text-red-700">{errorMsg}</p>}
              <button
                type="button"
                onClick={handleSimulateApproval}
                disabled={simulating}
                class="auralis-btn-solid mx-auto w-full sm:w-auto justify-between sm:justify-center"
              >
                <span>
                  {simulating
                    ? 'Processando baixa atômica...'
                    : '[Demo] Simular Pagamento Aprovado'}
                </span>
                <span aria-hidden="true">✓</span>
              </button>
              <p class="font-mono text-[0.6875rem] break-words text-velnora-forest/55">
                POST /api/checkout/{'{order_id}'}/simulate-payment · transação SQL real
              </p>
            </div>
          )}

          {isPaid && (
            <div class="space-y-6 pt-2">
              {stockUpdates.length > 0 && (
                <div class="mx-auto max-w-lg border border-velnora-forest/25 bg-white p-5 text-left">
                  <p class="auralis-counter text-[0.6875rem] text-velnora-terracotta mb-3">
                    BAIXA ATÔMICA DE ESTOQUE EXECUTADA
                  </p>
                  <div class="space-y-2 font-mono text-xs text-velnora-forest">
                    {stockUpdates.map((u) => (
                      <div key={u.sku_code} class="flex items-center justify-between">
                        <span>{u.sku_code}</span>
                        <span>
                          {u.previous_stock} →{' '}
                          <strong class="text-velnora-terracotta">{u.new_stock} un.</strong> (-{u.decremented})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <a href="/admin" class="auralis-btn-solid">
                  Ver Pedido &amp; Estoque no Admin ↗
                </a>
                <a href="/" class="auralis-btn-glass">
                  Voltar à Vitrine
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div class="mx-auto max-w-xl auralis-panel p-10 sm:p-14 text-center space-y-4">
        <span class="auralis-counter block text-[0.75rem] text-overlay-strong">SACOLA VAZIA</span>
        <h1 class="auralis-h2 text-[1.75rem] sm:text-[2.5rem] text-overlay-ink">
          Nenhum item selecionado
        </h1>
        <p class="auralis-body text-sm text-overlay-strong">
          Adicione peças da coleção Drop 04 para testar o Checkout Express com ViaCEP e Pix Simulado.
        </p>
        <div class="pt-3">
          <a href="/#colecao" class="auralis-btn-solid">
            Ir para a Vitrine ↗
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmitOrder} class="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left: Customer, ViaCEP Address, Shipping & Payment */}
      <div class="lg:col-span-7 space-y-6">
        <div class="flex flex-wrap items-end justify-between gap-4 border-b border-velnora-forest/15 pb-5">
          <div>
            <span class="auralis-counter block text-[0.75rem] text-velnora-terracotta">ZERO-FRICÇÃO</span>
            <h1 class="auralis-h2 mt-1 text-[2rem] sm:text-[3rem] text-velnora-forest">
              Checkout VELNORA
            </h1>
          </div>
          <button
            type="button"
            onClick={fillDemoData}
            class="auralis-btn-glass !py-2 !px-4 !text-xs uppercase tracking-[0.08em]"
          >
            ⚡ Preencher dados demo
          </button>
        </div>

        {/* Step 01: Customer */}
        <div class="auralis-panel p-6 sm:p-8 space-y-5">
          <div class="flex items-center gap-3 border-b border-overlay-line pb-3">
            <span class="auralis-counter text-sm text-overlay-strong">01</span>
            <h2 class="auralis-caps text-[0.9375rem] text-overlay-ink">Dados do Cliente</h2>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label class="block sm:col-span-2">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                NOME COMPLETO
              </span>
              <input
                type="text"
                required
                value={customerName}
                onInput={(e) => setCustomerName((e.currentTarget as HTMLInputElement).value)}
                placeholder="Ex: Rafael Mendes"
                class="auralis-input"
              />
            </label>
            <label class="block">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                E-MAIL
              </span>
              <input
                type="email"
                required
                value={customerEmail}
                onInput={(e) => setCustomerEmail((e.currentTarget as HTMLInputElement).value)}
                placeholder="voce@email.com"
                class="auralis-input"
              />
            </label>
            <label class="block">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                WHATSAPP / TELEFONE
              </span>
              <input
                type="tel"
                required
                value={customerPhone}
                onInput={(e) => setCustomerPhone((e.currentTarget as HTMLInputElement).value)}
                placeholder="(11) 99999-9999"
                class="auralis-input"
              />
            </label>
          </div>
        </div>

        {/* Step 02: ViaCEP Address & Shipping */}
        <div class="auralis-panel p-6 sm:p-8 space-y-5">
          <div class="flex items-center justify-between border-b border-overlay-line pb-3">
            <div class="flex items-center gap-3">
              <span class="auralis-counter text-sm text-overlay-strong">02</span>
              <h2 class="auralis-caps text-[0.9375rem] text-overlay-ink">Entrega &amp; ViaCEP</h2>
            </div>
            <span class="auralis-counter text-[0.625rem] text-overlay-strong/70">API REAL VIACEP</span>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <label class="block sm:col-span-3">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">CEP</span>
              <input
                type="text"
                required
                maxLength={9}
                value={cep}
                onInput={(e) => handleCepInput((e.currentTarget as HTMLInputElement).value)}
                placeholder="01310-100"
                class="auralis-input font-mono"
              />
            </label>
            <div class="sm:col-span-3 flex items-end pb-2.5">
              <p class="font-mono text-[0.6875rem] text-overlay-strong">
                {cepLoading ? 'Buscando CEP...' : cepStatus || 'Digite 8 dígitos para autopreencher'}
              </p>
            </div>

            <label class="block sm:col-span-4">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                RUA / AVENIDA
              </span>
              <input
                type="text"
                required
                value={street}
                onInput={(e) => setStreet((e.currentTarget as HTMLInputElement).value)}
                class="auralis-input"
              />
            </label>
            <label class="block sm:col-span-2">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                NÚMERO
              </span>
              <input
                type="text"
                required
                value={number}
                onInput={(e) => setNumber((e.currentTarget as HTMLInputElement).value)}
                class="auralis-input"
              />
            </label>

            <label class="block sm:col-span-2">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                BAIRRO
              </span>
              <input
                type="text"
                required
                value={neighborhood}
                onInput={(e) => setNeighborhood((e.currentTarget as HTMLInputElement).value)}
                class="auralis-input"
              />
            </label>
            <label class="block sm:col-span-3">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                CIDADE
              </span>
              <input
                type="text"
                required
                value={city}
                onInput={(e) => setCity((e.currentTarget as HTMLInputElement).value)}
                class="auralis-input"
              />
            </label>
            <label class="block sm:col-span-1">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">UF</span>
              <input
                type="text"
                required
                maxLength={2}
                value={stateUf}
                onInput={(e) => setStateUf((e.currentTarget as HTMLInputElement).value.toUpperCase())}
                class="auralis-input text-center font-mono uppercase"
              />
            </label>

            <label class="block sm:col-span-6">
              <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-overlay-strong">
                COMPLEMENTO (OPCIONAL)
              </span>
              <input
                type="text"
                value={complement}
                onInput={(e) => setComplement((e.currentTarget as HTMLInputElement).value)}
                placeholder="Apto, bloco, referência..."
                class="auralis-input"
              />
            </label>
          </div>

          {shippingQuote && (
            <div class="pt-3 space-y-2.5">
              <p class="auralis-counter text-[0.6875rem] text-overlay-strong">
                MODALIDADE DE ENVIO · {shippingQuote.region}
              </p>
              <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {shippingQuote.options.map((opt) => {
                  const active = shippingMethod === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setShippingMethod(opt.code as 'PAC' | 'SEDEX')}
                      class={`flex items-center justify-between border p-4 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-velnora-forest bg-velnora-forest text-velnora-cream'
                          : 'border-velnora-forest/20 bg-white text-velnora-forest hover:border-velnora-terracotta'
                      }`}
                    >
                      <div>
                        <p class="text-sm font-normal uppercase">{opt.code}</p>
                        <p class={`text-xs font-light ${active ? 'text-velnora-cream/75' : 'text-velnora-forest/70'}`}>
                          {opt.estimated_days_min} a {opt.estimated_days_max} dias úteis
                        </p>
                      </div>
                      <span
                        class={`text-sm tabular-nums ${
                          opt.is_free
                            ? active
                              ? 'font-medium text-velnora-terracotta-bright'
                              : 'font-medium text-velnora-terracotta'
                            : 'font-light'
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

        {/* Step 03: Payment */}
        <div class="auralis-panel p-6 sm:p-8 space-y-5">
          <div class="flex items-center gap-3 border-b border-overlay-line pb-3">
            <span class="auralis-counter text-sm text-overlay-strong">03</span>
            <h2 class="auralis-caps text-[0.9375rem] text-overlay-ink">Pagamento</h2>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('pix')}
              class={`border p-4 text-left transition-colors cursor-pointer ${
                paymentMethod === 'pix'
                  ? 'border-velnora-forest bg-velnora-forest text-velnora-cream'
                  : 'border-velnora-forest/20 bg-white text-velnora-forest hover:border-velnora-terracotta'
              }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-normal uppercase">Pix Instantâneo</span>
                <span
                  class={`px-2 py-0.5 text-[0.6875rem] ${
                    paymentMethod === 'pix'
                      ? 'bg-velnora-terracotta text-velnora-cream'
                      : 'border border-velnora-terracotta text-velnora-terracotta'
                  }`}
                >
                  -5% OFF
                </span>
              </div>
              <p
                class={`mt-2 text-xs font-light ${
                  paymentMethod === 'pix' ? 'text-velnora-cream/80' : 'text-velnora-forest/70'
                }`}
              >
                Aprovação imediata + QR Code demo com baixa real de estoque.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('credit_card')}
              class={`border p-4 text-left transition-colors cursor-pointer ${
                paymentMethod === 'credit_card'
                  ? 'border-velnora-forest bg-velnora-forest text-velnora-cream'
                  : 'border-velnora-forest/20 bg-white text-velnora-forest hover:border-velnora-terracotta'
              }`}
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-normal uppercase">Cartão de Crédito</span>
                <span class="text-[0.6875rem] uppercase tracking-[0.08em] opacity-75">6x s/ juros</span>
              </div>
              <p
                class={`mt-2 text-xs font-light ${
                  paymentMethod === 'credit_card' ? 'text-velnora-cream/80' : 'text-velnora-forest/70'
                }`}
              >
                Simulação plug-and-play pronta para Asaas / Pagar.me.
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Right: Sticky Summary Card */}
      <aside class="lg:col-span-5 lg:sticky lg:top-16">
        <div class="auralis-panel-strong p-6 sm:p-8 space-y-6">
          <div class="flex items-center justify-between border-b border-overlay-line pb-4">
            <span class="auralis-caps text-[0.875rem] text-overlay-ink">Resumo do Pedido</span>
            <span class="auralis-counter text-[0.6875rem] text-overlay-strong">
              {String(items.length).padStart(2, '0')} SKU(S)
            </span>
          </div>

          <div class="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.variant_id} class="flex items-center gap-3.5">
                <img
                  src={item.image_url || FALLBACK_IMAGE}
                  alt={item.name}
                  class="h-16 w-14 shrink-0 border border-overlay-line object-cover"
                />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-xs sm:text-sm font-normal uppercase text-overlay-ink">
                    {item.name}
                  </p>
                  <p class="text-[0.75rem] font-light text-overlay-strong">
                    {item.color_name} · Tam. {item.size} · Qtd {item.quantity}
                  </p>
                </div>
                <span class="shrink-0 text-xs font-light tabular-nums text-overlay-ink">
                  {formatBRL(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div class="space-y-2.5 border-y border-overlay-line py-4 text-sm font-light">
            <div class="flex justify-between text-overlay-strong">
              <span>Subtotal</span>
              <span class="tabular-nums text-overlay-ink">{formatBRL(subtotal)}</span>
            </div>
            {pixDiscount > 0 && (
              <div class="flex justify-between text-overlay-accent">
                <span>Desconto Pix (5%)</span>
                <span class="tabular-nums">− {formatBRL(pixDiscount)}</span>
              </div>
            )}
            <div class="flex justify-between text-overlay-strong">
              <span>Frete ({shippingMethod})</span>
              <span class="tabular-nums text-overlay-ink">
                {shippingQuote
                  ? selectedShippingOption?.is_free
                    ? 'GRÁTIS'
                    : formatBRL(shippingCost)
                  : 'Informe o CEP'}
              </span>
            </div>
          </div>

          <div class="flex items-baseline justify-between">
            <span class="auralis-counter text-[0.75rem] text-overlay-strong">TOTAL</span>
            <span class="text-[2rem] sm:text-[2.5rem] font-extralight tabular-nums text-overlay-ink">
              {formatBRL(grandTotal)}
            </span>
          </div>

          {errorMsg && (
            <div class="border border-red-400 bg-red-50 px-4 py-3 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <button type="submit" disabled={submitting} class="auralis-btn-solid w-full justify-between">
            <span>
              {submitting
                ? 'Gerando pedido...'
                : paymentMethod === 'pix'
                ? 'Gerar QR Code Pix'
                : 'Finalizar Pedido'}
            </span>
            <span aria-hidden="true">↗</span>
          </button>

          <p class="text-center auralis-counter text-[0.625rem] text-overlay-strong/55">
            AMBIENTE SEGURO · ESTOQUE RESERVADO NA APROVAÇÃO
          </p>
        </div>
      </aside>
    </form>
  );
}
