import { useEffect, useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  $cartItems,
  $cartSubtotal,
  $cartWeightGrams,
  $freeShippingProgress,
  $freeShippingRemaining,
  FREE_SHIPPING_THRESHOLD,
  PIX_DISCOUNT_PERCENT,
  clearCart,
  hydrateCart,
  removeFromCart,
  updateCartQuantity,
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
      class="h-44 w-44 sm:h-48 sm:w-48 border border-velnora-plum/15 bg-white p-2"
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

function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatCardExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function detectCardBrand(num: string): string {
  const digits = num.replace(/\D/g, '');
  if (digits.startsWith('4')) return 'VISA';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'MASTERCARD';
  if (/^3[47]/.test(digits)) return 'AMEX';
  return 'VELNORA PAY';
}

export default function CheckoutForm() {
  const items = useStore($cartItems);
  const subtotal = useStore($cartSubtotal);
  const totalWeight = useStore($cartWeightGrams);
  const freeShippingRemaining = useStore($freeShippingRemaining);
  const freeShippingProgress = useStore($freeShippingProgress);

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

  // Demo Credit Card fields (client-side simulation only — never transmitted)
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [installments, setInstallments] = useState<number>(3);

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState<boolean>(false);
  const [stepError, setStepError] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [cardAuthStage, setCardAuthStage] = useState<string>('');
  const [cardDeclinedMsg, setCardDeclinedMsg] = useState<string>('');
  const [stockUpdates, setStockUpdates] = useState<
    { sku_code: string; previous_stock: number; decremented: number; new_stock: number }[]
  >([]);
  const [copiedPix, setCopiedPix] = useState(false);

  useEffect(() => {
    hydrateCart();
  }, []);

  // Smoothly align viewport with the newly active step when advancing/going back
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (currentStep === 1 && !step1Done && !step2Done) return;
    const raf = window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-checkout-step="${currentStep}"]`);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [currentStep]);

  // When an order is created (Pix / Card Auth / Confirmed), scroll smoothly to the top
  useEffect(() => {
    if (!createdOrder || typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [createdOrder?.id, createdOrder?.status]);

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

  function fillDemoCard() {
    setCardNumber('4532 1100 8842 9012');
    setCardHolder((customerName || 'GUILHERME VELNORA').toUpperCase());
    setCardExpiry('08/29');
    setCardCvv('842');
    setInstallments(3);
  }

  function fillDemoData() {
    setCustomerName('Guilherme Velnora');
    setCustomerEmail('contato@velnora.store');
    setCustomerPhone('(11) 99888-7766');
    setNumber('1000');
    setComplement('Studio 42');
    handleCepInput('01310100');
    setCardNumber('4532 1100 8842 9012');
    setCardHolder('GUILHERME VELNORA');
    setCardExpiry('08/29');
    setCardCvv('842');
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
  const installmentValue = Math.round((grandTotal / installments) * 100) / 100;
  const cardBrand = detectCardBrand(cardNumber);
  const cardLast4 = cardNumber.replace(/\D/g, '').slice(-4) || '9012';

  // Live Stepper Progress
  const step1Done = Boolean(
    customerName.trim().length >= 3 &&
      customerEmail.includes('@') &&
      customerPhone.replace(/\D/g, '').length >= 10
  );
  const step2Done = Boolean(
    cep.replace(/\D/g, '').length === 8 &&
      street.trim() &&
      number.trim() &&
      city.trim() &&
      stateUf.trim().length === 2
  );
  const step3Done =
    paymentMethod === 'pix' ||
    (cardNumber.replace(/\D/g, '').length >= 13 &&
      cardHolder.trim().length >= 3 &&
      cardExpiry.length === 5 &&
      cardCvv.replace(/\D/g, '').length >= 3);

  function goToNextFromStep1() {
    if (!step1Done) {
      setStepError('Preencha nome completo, e-mail válido e WhatsApp (com DDD) para continuar.');
      return;
    }
    setStepError('');
    setCurrentStep(2);
  }

  function goToNextFromStep2() {
    if (!step2Done) {
      setStepError('Informe um CEP válido e complete rua, número, bairro, cidade e UF para continuar.');
      return;
    }
    setStepError('');
    setCurrentStep(3);
  }

  function handleStepperClick(targetStep: 1 | 2 | 3) {
    setStepError('');
    if (targetStep === 1) {
      setCurrentStep(1);
    } else if (targetStep === 2 && (step1Done || currentStep >= 2)) {
      setCurrentStep(2);
    } else if (targetStep === 3 && ((step1Done && step2Done) || currentStep === 3)) {
      setCurrentStep(3);
    }
  }

  async function handleSubmitOrder(e: Event) {
    e.preventDefault();
    if (items.length === 0) return;

    if (currentStep === 1) {
      goToNextFromStep1();
      return;
    }
    if (currentStep === 2) {
      goToNextFromStep2();
      return;
    }

    if (paymentMethod === 'credit_card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 13 || cardHolder.trim().length < 3 || cardExpiry.length < 5 || cardCvv.length < 3) {
        setErrorMsg('Preencha os dados do cartão fictício (ou clique em "Preencher cartão demo") para simular.');
        return;
      }
    }

    setSubmitting(true);
    setErrorMsg('');
    setCardDeclinedMsg('');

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
    setCardDeclinedMsg('');

    try {
      if (createdOrder.payment_method === 'credit_card') {
        setCardAuthStage('Tokenizando cartão no gateway demo...');
        await new Promise((r) => setTimeout(r, 450));
        setCardAuthStage(`Consultando emissor ${cardBrand} (${installments}x sem juros)...`);
        await new Promise((r) => setTimeout(r, 550));
        setCardAuthStage('Autorizado! Executando baixa atômica de estoque...');
      }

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
      setCardAuthStage('');
    }
  }

  async function handleSimulateCardDecline() {
    setSimulating(true);
    setCardDeclinedMsg('');
    setErrorMsg('');
    setCardAuthStage('Consultando emissor do cartão...');
    await new Promise((r) => setTimeout(r, 600));
    setSimulating(false);
    setCardAuthStage('');
    setCardDeclinedMsg(
      'Transação recusada pelo emissor demo (código 51 — saldo insuficiente simulado). Nenhum estoque foi baixado; você pode tentar autorizar novamente.'
    );
  }

  function handleCopyPix() {
    const code = createdOrder?.payment_payload_json?.copy_paste_code;
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  }

  /* ==========================================================================
     STATE 1: ORDER CREATED / PAYMENT SIMULATION / CONFIRMED
     ========================================================================== */
  if (createdOrder) {
    const isPaid = createdOrder.status === 'paid';
    const isCard = createdOrder.payment_method === 'credit_card';
    const pixCode = createdOrder.payment_payload_json?.copy_paste_code || '';

    return (
      <div class="mx-auto max-w-3xl space-y-6">
        <div class="overflow-hidden border border-velnora-plum/15 bg-white">
          {/* Midnight Editorial Header */}
          <div class="relative overflow-hidden bg-velnora-midnight px-6 py-8 sm:px-10 sm:py-10 text-center text-white">
            <div
              aria-hidden="true"
              class="pointer-events-none absolute -top-24 right-0 h-60 w-60 rounded-full bg-velnora-royal/30 blur-3xl"
            />
            <div class="relative z-10 space-y-4">
              <div class="flex justify-center">
                <span class="inline-flex items-center gap-2 border border-velnora-light-lavender/25 bg-velnora-dark-plum/80 px-4 py-1.5 auralis-counter text-[0.6875rem] text-velnora-lavender">
                  <span class="h-1.5 w-1.5 rounded-full bg-velnora-lavender animate-pulse" aria-hidden="true" />
                  {isPaid
                    ? 'PEDIDO CONFIRMADO · ESTOQUE BAIXADO'
                    : isCard
                    ? 'AGUARDANDO AUTORIZAÇÃO DO CARTÃO'
                    : 'AGUARDANDO PAGAMENTO PIX'}
                </span>
              </div>

              <div>
                <p class="auralis-counter text-[0.6875rem] text-velnora-light-lavender/75">
                  PEDIDO {createdOrder.order_number}
                </p>
                <h1 class="auralis-h2 mt-2 text-[1.85rem] sm:text-[2.75rem] text-white">
                  {isPaid ? (
                    <>
                      Pagamento{' '}
                      <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-lavender">
                        aprovado
                      </span>
                    </>
                  ) : isCard ? (
                    <>
                      Autorizar{' '}
                      <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-lavender">
                        cartão
                      </span>
                    </>
                  ) : (
                    <>
                      Finalize seu{' '}
                      <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-lavender">
                        Pix
                      </span>
                    </>
                  )}
                </h1>
                <p class="auralis-body mx-auto mt-2 max-w-[48ch] text-sm text-velnora-light-lavender/80">
                  {isPaid
                    ? 'Sua compra foi confirmada e a reserva das suas peças no estoque foi concluída.'
                    : isCard
                    ? 'Simule a autorização ou recusa do emissor para testar o fluxo completo de cartão de crédito.'
                    : 'Escaneie o QR Code Pix abaixo ou use o botão de demonstração para simular o webhook de aprovação.'}
                </p>
              </div>

              <div class="pt-1">
                <p class="text-[2.35rem] sm:text-[3.25rem] font-extralight leading-none tabular-nums text-white">
                  {formatBRL(createdOrder.total)}
                </p>
                {isCard && (
                  <p class="mt-2 text-xs text-velnora-lavender">
                    {installments}x de {formatBRL(Number(createdOrder.total) / installments)} sem juros · {cardBrand} •••• {cardLast4}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Body: Pix QR OR Credit Card Auth OR Paid Receipt */}
          <div class="p-6 sm:p-10 text-center space-y-6">
            {!isPaid && !isCard && (
              <div class="mx-auto max-w-md space-y-5 border border-velnora-plum/15 bg-velnora-pearl p-6">
                <div class="flex justify-center">
                  <DemoPixQrSvg payload={pixCode || createdOrder.order_number} />
                </div>

                <div class="text-left space-y-2">
                  <p class="auralis-counter text-[0.625rem] text-velnora-royal">
                    PIX COPIA E COLA (MOCKPIXPROVIDER)
                  </p>
                  <div class="flex items-center gap-2 border border-velnora-plum/20 bg-white p-2.5">
                    <code class="flex-1 truncate font-mono text-[11px] text-velnora-plum">{pixCode}</code>
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      class="shrink-0 bg-velnora-plum px-3 py-1 text-[0.6875rem] uppercase tracking-[0.08em] text-white transition-colors hover:bg-velnora-royal cursor-pointer"
                    >
                      {copiedPix ? '✓ Copiado' : 'Copiar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!isPaid && isCard && (
              <div class="mx-auto max-w-md space-y-4">
                {/* Visual Mini Card Summary */}
                <div class="relative overflow-hidden border border-velnora-light-lavender/20 bg-gradient-to-br from-velnora-midnight via-velnora-dark-plum to-velnora-royal p-5 text-left text-white">
                  <div class="flex items-center justify-between">
                    <span class="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-velnora-lavender">
                      SIMULAÇÃO GATEWAY · AMBIENTE DEMO
                    </span>
                    <span class="font-mono text-xs font-semibold tracking-[0.12em] text-white">
                      {cardBrand}
                    </span>
                  </div>
                  <p class="mt-5 font-mono text-base sm:text-lg tracking-[0.18em] text-white">
                    •••• •••• •••• {cardLast4}
                  </p>
                  <div class="mt-4 flex items-end justify-between text-[0.6875rem] text-velnora-light-lavender/85">
                    <div>
                      <span class="block text-[0.5625rem] uppercase tracking-[0.12em] text-velnora-light-lavender/55">
                        TITULAR
                      </span>
                      <span class="uppercase">{cardHolder || customerName || 'CLIENTE VELNORA'}</span>
                    </div>
                    <div class="text-right">
                      <span class="block text-[0.5625rem] uppercase tracking-[0.12em] text-velnora-light-lavender/55">
                        PARCELAMENTO
                      </span>
                      <span>
                        {installments}x {formatBRL(Number(createdOrder.total) / installments)}
                      </span>
                    </div>
                  </div>
                </div>

                {cardAuthStage && (
                  <div class="flex items-center justify-center gap-2.5 border border-velnora-royal/30 bg-velnora-ice-lavender px-4 py-3 text-xs font-medium text-velnora-plum">
                    <span class="h-2 w-2 rounded-full bg-velnora-royal animate-ping" aria-hidden="true" />
                    <span>{cardAuthStage}</span>
                  </div>
                )}

                {cardDeclinedMsg && (
                  <div class="border border-red-300 bg-red-50 px-4 py-3 text-left text-xs text-red-800">
                    {cardDeclinedMsg}
                  </div>
                )}
              </div>
            )}

            {!isPaid && (
              <div class="pt-1 space-y-3">
                {errorMsg && <p class="text-xs text-red-700">{errorMsg}</p>}
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSimulateApproval}
                    disabled={simulating}
                    class="inline-flex items-center justify-center gap-2 bg-velnora-royal px-6 py-3.5 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors hover:bg-velnora-soft-violet disabled:opacity-45 cursor-pointer"
                  >
                    <span>
                      {simulating
                        ? 'Processando autorização...'
                        : isCard
                        ? '[Demo] Autorizar Pagamento no Cartão'
                        : '[Demo] Simular Pagamento Aprovado'}
                    </span>
                    <span aria-hidden="true">✓</span>
                  </button>

                  {isCard && (
                    <button
                      type="button"
                      onClick={handleSimulateCardDecline}
                      disabled={simulating}
                      class="inline-flex items-center justify-center gap-2 border border-velnora-plum/25 bg-white px-5 py-3.5 text-[0.75rem] uppercase tracking-[0.08em] text-velnora-plum transition-colors hover:border-red-400 hover:text-red-700 disabled:opacity-45 cursor-pointer"
                    >
                      <span>[Demo] Simular Recusa</span>
                    </button>
                  )}
                </div>
                <p class="font-mono text-[0.6875rem] break-words text-velnora-muted">
                  POST /api/checkout/{'{order_id}'}/simulate-payment · transação SQL real
                </p>
              </div>
            )}

            {isPaid && (
              <div class="space-y-6 pt-1">
                {stockUpdates.length > 0 && (
                  <div class="mx-auto max-w-lg border border-velnora-plum/15 bg-velnora-ice-lavender/75 p-5 text-left">
                    <p class="auralis-counter text-[0.6875rem] text-velnora-royal mb-3">
                      BAIXA ATÔMICA DE ESTOQUE EXECUTADA
                    </p>
                    <div class="space-y-2 font-mono text-xs text-velnora-obsidian">
                      {stockUpdates.map((u) => (
                        <div key={u.sku_code} class="flex items-center justify-between border-b border-velnora-plum/10 pb-1.5 last:border-0 last:pb-0">
                          <span>{u.sku_code}</span>
                          <span>
                            {u.previous_stock} →{' '}
                            <strong class="text-velnora-royal">{u.new_stock} un.</strong> (-{u.decremented})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                  <a
                    href="/admin"
                    class="inline-flex items-center justify-center gap-2 bg-velnora-royal px-6 py-3.5 text-[0.8125rem] uppercase tracking-[0.1em] text-white transition-colors hover:bg-velnora-soft-violet"
                  >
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
      </div>
    );
  }

  /* ==========================================================================
     STATE 2: EMPTY CART
     ========================================================================== */
  if (items.length === 0) {
    return (
      <div class="mx-auto max-w-xl border border-velnora-plum/15 bg-white p-10 sm:p-14 text-center space-y-4">
        <span class="auralis-counter block text-[0.6875rem] text-velnora-royal">SACOLA VAZIA</span>
        <h1 class="auralis-h2 text-[1.75rem] sm:text-[2.5rem] text-velnora-plum">
          Nenhum item{' '}
          <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-royal">
            selecionado
          </span>
        </h1>
        <p class="auralis-body text-sm text-velnora-muted">
          Adicione peças da coleção VELNORA para testar o Checkout Express com ViaCEP, Pix e simulação de Cartão de Crédito.
        </p>
        <div class="pt-3">
          <a
            href="/#colecao"
            class="inline-flex items-center gap-2 bg-velnora-royal px-6 py-3 text-[0.8125rem] uppercase tracking-[0.1em] text-white transition-colors hover:bg-velnora-soft-violet"
          >
            Ir para a Vitrine ↗
          </a>
        </div>
      </div>
    );
  }

  /* ==========================================================================
     STATE 3: ACTIVE CHECKOUT FORM
     ========================================================================== */
  return (
    <div class="space-y-7">
      {/* Top Bar: Editorial Title + Back Link + Demo Fill + Live 3-Step Indicator */}
      <div class="space-y-5 border-b border-velnora-plum/15 pb-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <a
              href="/#colecao"
              class="mb-3 inline-flex items-center gap-1.5 text-[0.6875rem] uppercase tracking-[0.12em] text-velnora-muted transition-colors hover:text-velnora-royal"
            >
              ← Continuar comprando
            </a>
            <span class="auralis-counter block text-[0.6875rem] text-velnora-royal">
              CHECKOUT EXPRESS · ZERO-FRICÇÃO
            </span>
            <h1 class="auralis-h2 mt-1 text-[2rem] sm:text-[2.85rem] text-velnora-plum">
              Checkout{' '}
              <span class="font-serif italic lowercase tracking-normal text-[1.12em] text-velnora-royal">
                VELNORA
              </span>
            </h1>
          </div>

          <button
            type="button"
            onClick={fillDemoData}
            class="inline-flex items-center gap-2 border border-velnora-plum/20 bg-velnora-ice-lavender px-4 py-2.5 text-[0.75rem] font-normal uppercase tracking-[0.1em] text-velnora-plum transition-colors hover:border-velnora-royal hover:bg-velnora-royal hover:text-white cursor-pointer"
          >
            <span>⚡ Preencher dados demo</span>
          </button>
        </div>

        {/* Interactive 3-Step Progress Bar (Zero Mobile Overflow) */}
        <ol class="grid grid-cols-3 gap-1.5 sm:gap-3" aria-label="Etapas do checkout">
          {[
            { step: 1 as const, num: '01', label: 'Dados', done: step1Done },
            { step: 2 as const, num: '02', label: 'Entrega', done: step2Done },
            { step: 3 as const, num: '03', label: 'Pagamento', done: step3Done && currentStep === 3 },
          ].map((st) => {
            const isActive = currentStep === st.step;
            const canClick =
              st.step === 1 ||
              (st.step === 2 && (step1Done || currentStep >= 2)) ||
              (st.step === 3 && ((step1Done && step2Done) || currentStep === 3));
            return (
              <li key={st.num} class="min-w-0">
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => handleStepperClick(st.step)}
                  class={`flex w-full min-w-0 items-center justify-between gap-1 overflow-hidden border px-2 py-2 sm:px-3.5 sm:py-2.5 text-[0.625rem] sm:text-[0.6875rem] uppercase tracking-[0.06em] sm:tracking-[0.12em] transition-colors ${
                    isActive
                      ? 'border-velnora-plum bg-velnora-plum text-white cursor-pointer'
                      : st.done
                      ? 'border-velnora-royal/40 bg-velnora-ice-lavender text-velnora-plum cursor-pointer'
                      : 'border-velnora-plum/15 bg-white text-velnora-muted opacity-65 cursor-not-allowed'
                  }`}
                >
                  <span class="flex min-w-0 items-center gap-1 sm:gap-2">
                    <span
                      class={`shrink-0 font-mono ${
                        isActive
                          ? 'text-velnora-lavender font-semibold'
                          : st.done
                          ? 'text-velnora-royal font-semibold'
                          : 'text-velnora-muted'
                      }`}
                    >
                      {st.num}
                    </span>
                    <span class="truncate">{st.label}</span>
                  </span>
                  {st.done && !isActive && (
                    <span class="flex h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 items-center justify-center bg-velnora-royal text-[0.5625rem] text-white">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <form onSubmit={handleSubmitOrder} class="grid grid-cols-1 gap-6 lg:gap-8 lg:grid-cols-12 lg:items-start">
        {/* Step-by-Step Guided Form (2nd on mobile, Left on desktop) */}
        <div class="order-2 lg:order-1 lg:col-span-7 space-y-4">
          {stepError && (
            <div class="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
              {stepError}
            </div>
          )}

          {/* ================================================================
              STEP 01: DADOS DO CLIENTE
             ================================================================ */}
          {currentStep === 1 ? (
            <div data-checkout-step="1" class="border border-velnora-plum/20 bg-white p-5 sm:p-8 space-y-5 auralis-enter">
              <div class="flex items-center justify-between border-b border-velnora-plum/15 pb-3">
                <div class="flex items-center gap-3">
                  <span class="auralis-counter text-sm text-velnora-royal">01</span>
                  <h2 class="auralis-caps text-[0.9375rem] text-velnora-plum">Dados do Cliente</h2>
                </div>
                <span class="text-[0.625rem] uppercase tracking-[0.12em] text-velnora-royal">
                  Etapa 1 de 3
                </span>
              </div>

              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label class="block sm:col-span-2">
                  <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                  <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                  <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
                    WHATSAPP / TELEFONE
                  </span>
                  <input
                    type="tel"
                    required
                    maxLength={15}
                    value={customerPhone}
                    onInput={(e) => setCustomerPhone(formatPhoneBR((e.currentTarget as HTMLInputElement).value))}
                    placeholder="(11) 99999-9999"
                    class="auralis-input font-mono"
                  />
                </label>
              </div>

              <div class="pt-2">
                <button
                  type="button"
                  onClick={goToNextFromStep1}
                  class="flex w-full items-center justify-between bg-velnora-royal px-6 py-3.5 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors hover:bg-velnora-soft-violet cursor-pointer"
                >
                  <span>Continuar para Entrega</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          ) : (
            <div class="flex items-center justify-between gap-3 border border-velnora-royal/30 bg-velnora-ice-lavender/65 px-5 py-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="flex h-4 w-4 shrink-0 items-center justify-center bg-velnora-royal text-[0.625rem] text-white">
                    ✓
                  </span>
                  <span class="auralis-caps text-[0.8125rem] text-velnora-plum">
                    01 · Dados do Cliente
                  </span>
                </div>
                <p class="mt-1 truncate text-xs font-light text-velnora-muted">
                  {customerName} · {customerEmail} · {customerPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStepError('');
                  setCurrentStep(1);
                }}
                class="shrink-0 text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-velnora-royal underline underline-offset-4 hover:text-velnora-plum cursor-pointer"
              >
                Editar
              </button>
            </div>
          )}

          {/* ================================================================
              STEP 02: ENTREGA & VIACEP
             ================================================================ */}
          {currentStep < 2 ? (
            <div class="flex items-center justify-between border border-velnora-plum/15 bg-white/70 px-5 py-4 text-velnora-muted">
              <div class="flex items-center gap-3">
                <span class="auralis-counter text-xs">02</span>
                <span class="auralis-caps text-[0.8125rem]">Entrega &amp; ViaCEP</span>
              </div>
              <span class="text-[0.625rem] uppercase tracking-[0.1em]">Próxima etapa</span>
            </div>
          ) : currentStep === 2 ? (
            <div data-checkout-step="2" class="border border-velnora-plum/20 bg-white p-5 sm:p-8 space-y-5 auralis-enter">
              <div class="flex items-center justify-between border-b border-velnora-plum/15 pb-3">
                <div class="flex items-center gap-3">
                  <span class="auralis-counter text-sm text-velnora-royal">02</span>
                  <h2 class="auralis-caps text-[0.9375rem] text-velnora-plum">Entrega &amp; ViaCEP</h2>
                </div>
                <span class="auralis-counter text-[0.625rem] text-velnora-royal">Etapa 2 de 3</span>
              </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-6">
              <label class="block sm:col-span-3">
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">CEP</span>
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
                <p class="font-mono text-[0.6875rem] text-velnora-muted">
                  {cepLoading ? 'Buscando CEP...' : cepStatus || 'Digite 8 dígitos para autopreencher'}
                </p>
              </div>

              <label class="block sm:col-span-4">
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">UF</span>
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
                <span class="mb-1.5 block auralis-counter text-[0.6875rem] text-velnora-muted">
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
                <p class="auralis-counter text-[0.6875rem] text-velnora-muted">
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
                            ? 'border-velnora-plum bg-velnora-plum text-white'
                            : 'border-velnora-plum/20 bg-velnora-pearl/50 text-velnora-obsidian hover:border-velnora-royal'
                        }`}
                      >
                        <div>
                          <p class="text-sm font-normal uppercase">{opt.code}</p>
                          <p class={`text-xs font-light ${active ? 'text-velnora-light-lavender/80' : 'text-velnora-muted'}`}>
                            {opt.estimated_days_min} a {opt.estimated_days_max} dias úteis
                          </p>
                        </div>
                        <span
                          class={`text-sm tabular-nums ${
                            opt.is_free
                              ? active
                                ? 'font-medium text-velnora-lavender'
                                : 'font-medium text-velnora-royal'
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
              <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStepError('');
                    setCurrentStep(1);
                  }}
                  class="border border-velnora-plum/20 bg-white px-5 py-3.5 text-[0.75rem] uppercase tracking-[0.1em] text-velnora-plum transition-colors hover:border-velnora-royal cursor-pointer"
                >
                  ← Voltar
                </button>
                <button
                  type="button"
                  onClick={goToNextFromStep2}
                  class="flex flex-1 items-center justify-between bg-velnora-royal px-6 py-3.5 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors hover:bg-velnora-soft-violet cursor-pointer"
                >
                  <span>Continuar para Pagamento</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          ) : (
            <div class="flex items-center justify-between gap-3 border border-velnora-royal/30 bg-velnora-ice-lavender/65 px-5 py-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="flex h-4 w-4 shrink-0 items-center justify-center bg-velnora-royal text-[0.625rem] text-white">
                    ✓
                  </span>
                  <span class="auralis-caps text-[0.8125rem] text-velnora-plum">
                    02 · Entrega ({shippingMethod})
                  </span>
                </div>
                <p class="mt-1 truncate text-xs font-light text-velnora-muted">
                  {street}, {number} · {city}/{stateUf} · CEP {cep}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStepError('');
                  setCurrentStep(2);
                }}
                class="shrink-0 text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-velnora-royal underline underline-offset-4 hover:text-velnora-plum cursor-pointer"
              >
                Editar
              </button>
            </div>
          )}

          {/* ================================================================
              STEP 03: PAGAMENTO (Pix + Cartão de Crédito Simulado)
             ================================================================ */}
          {currentStep < 3 ? (
            <div class="flex items-center justify-between border border-velnora-plum/15 bg-white/70 px-5 py-4 text-velnora-muted">
              <div class="flex items-center gap-3">
                <span class="auralis-counter text-xs">03</span>
                <span class="auralis-caps text-[0.8125rem]">Pagamento</span>
              </div>
              <span class="text-[0.625rem] uppercase tracking-[0.1em]">Etapa final</span>
            </div>
          ) : (
            <div data-checkout-step="3" class="border border-velnora-plum/20 bg-white p-5 sm:p-8 space-y-5 auralis-enter">
              <div class="flex items-center justify-between border-b border-velnora-plum/15 pb-3">
                <div class="flex items-center gap-3">
                  <span class="auralis-counter text-sm text-velnora-royal">03</span>
                  <h2 class="auralis-caps text-[0.9375rem] text-velnora-plum">Pagamento</h2>
                </div>
                <span class="auralis-counter text-[0.625rem] text-velnora-royal">Etapa 3 de 3</span>
              </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('pix')}
                class={`border p-4 text-left transition-colors cursor-pointer ${
                  paymentMethod === 'pix'
                    ? 'border-velnora-plum bg-velnora-plum text-white'
                    : 'border-velnora-plum/20 bg-velnora-pearl/50 text-velnora-obsidian hover:border-velnora-royal'
                }`}
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-normal uppercase">Pix Instantâneo</span>
                  <span
                    class={`px-2 py-0.5 text-[0.6875rem] font-medium ${
                      paymentMethod === 'pix'
                        ? 'bg-velnora-lavender text-velnora-midnight'
                        : 'border border-velnora-royal text-velnora-royal'
                    }`}
                  >
                    -5% OFF
                  </span>
                </div>
                <p
                  class={`mt-2 text-xs font-light ${
                    paymentMethod === 'pix' ? 'text-velnora-light-lavender/80' : 'text-velnora-muted'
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
                    ? 'border-velnora-plum bg-velnora-plum text-white'
                    : 'border-velnora-plum/20 bg-velnora-pearl/50 text-velnora-obsidian hover:border-velnora-royal'
                }`}
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-normal uppercase">Cartão de Crédito</span>
                  <span
                    class={`text-[0.6875rem] uppercase tracking-[0.08em] ${
                      paymentMethod === 'credit_card' ? 'text-velnora-lavender' : 'text-velnora-muted'
                    }`}
                  >
                    até 6x s/ juros
                  </span>
                </div>
                <p
                  class={`mt-2 text-xs font-light ${
                    paymentMethod === 'credit_card' ? 'text-velnora-light-lavender/80' : 'text-velnora-muted'
                  }`}
                >
                  Simulação interativa de cartão com parcelamento e autorização demo.
                </p>
              </button>
            </div>

            {/* Interactive Credit Card Simulation Form */}
            {paymentMethod === 'credit_card' && (
              <div class="space-y-5 border border-velnora-plum/15 bg-velnora-ice-lavender/60 p-5 sm:p-6">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="auralis-counter text-[0.625rem] text-velnora-royal">
                    SIMULAÇÃO DE CARTÃO · NÃO USE DADOS REAIS
                  </span>
                  <button
                    type="button"
                    onClick={fillDemoCard}
                    class="border border-velnora-plum/20 bg-white px-3 py-1 text-[0.6875rem] uppercase tracking-[0.08em] text-velnora-plum transition-colors hover:border-velnora-royal hover:text-velnora-royal cursor-pointer"
                  >
                    ⚡ Preencher cartão demo
                  </button>
                </div>

                {/* Live Visual Credit Card Preview */}
                <div class="relative mx-auto max-w-sm overflow-hidden border border-velnora-light-lavender/25 bg-gradient-to-br from-velnora-midnight via-velnora-dark-plum to-velnora-royal p-5 text-white shadow-[0_18px_40px_rgba(23,18,31,0.28)]">
                  <div
                    aria-hidden="true"
                    class="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-velnora-lavender/20 blur-2xl"
                  />
                  <div class="relative z-10 flex items-center justify-between">
                    <div class="h-7 w-10 border border-velnora-lavender/50 bg-velnora-lavender/25" />
                    <span class="font-mono text-xs font-semibold tracking-[0.14em] text-velnora-lavender">
                      {cardBrand}
                    </span>
                  </div>

                  <p class="relative z-10 mt-6 font-mono text-base sm:text-lg tracking-[0.16em] text-white">
                    {cardNumber || '•••• •••• •••• ••••'}
                  </p>

                  <div class="relative z-10 mt-5 flex items-end justify-between gap-4 text-[0.6875rem]">
                    <div class="min-w-0">
                      <span class="block text-[0.5625rem] uppercase tracking-[0.12em] text-velnora-light-lavender/60">
                        TITULAR
                      </span>
                      <span class="block truncate uppercase tracking-[0.06em] text-velnora-light-lavender">
                        {cardHolder || customerName || 'NOME NO CARTÃO'}
                      </span>
                    </div>
                    <div class="shrink-0 text-right">
                      <span class="block text-[0.5625rem] uppercase tracking-[0.12em] text-velnora-light-lavender/60">
                        VALIDADE
                      </span>
                      <span class="font-mono text-velnora-light-lavender">
                        {cardExpiry || 'MM/AA'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Inputs */}
                <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-6">
                  <label class="block sm:col-span-6">
                    <span class="mb-1.5 block auralis-counter text-[0.625rem] text-velnora-plum">
                      NÚMERO DO CARTÃO (FICTÍCIO)
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={19}
                      value={cardNumber}
                      onInput={(e) => setCardNumber(formatCardNumber((e.currentTarget as HTMLInputElement).value))}
                      placeholder="4532 1100 8842 9012"
                      class="auralis-input font-mono"
                    />
                  </label>

                  <label class="block sm:col-span-6">
                    <span class="mb-1.5 block auralis-counter text-[0.625rem] text-velnora-plum">
                      NOME IMPRESSO NO CARTÃO
                    </span>
                    <input
                      type="text"
                      value={cardHolder}
                      onInput={(e) => setCardHolder((e.currentTarget as HTMLInputElement).value.toUpperCase())}
                      placeholder="GUILHERME VELNORA"
                      class="auralis-input uppercase"
                    />
                  </label>

                  <label class="block sm:col-span-2">
                    <span class="mb-1.5 block auralis-counter text-[0.625rem] text-velnora-plum">
                      VALIDADE
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      value={cardExpiry}
                      onInput={(e) => setCardExpiry(formatCardExpiry((e.currentTarget as HTMLInputElement).value))}
                      placeholder="08/29"
                      class="auralis-input font-mono"
                    />
                  </label>

                  <label class="block sm:col-span-2">
                    <span class="mb-1.5 block auralis-counter text-[0.625rem] text-velnora-plum">
                      CVV
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardCvv}
                      onInput={(e) => setCardCvv((e.currentTarget as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="842"
                      class="auralis-input font-mono"
                    />
                  </label>

                  <label class="block sm:col-span-2">
                    <span class="mb-1.5 block auralis-counter text-[0.625rem] text-velnora-plum">
                      PARCELAS
                    </span>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(Number((e.currentTarget as HTMLSelectElement).value))}
                      class="auralis-input cursor-pointer"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n}x {formatBRL(grandTotal / n)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

              {errorMsg && (
                <div class="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStepError('');
                    setCurrentStep(2);
                  }}
                  class="border border-velnora-plum/20 bg-white px-5 py-3.5 text-[0.75rem] uppercase tracking-[0.1em] text-velnora-plum transition-colors hover:border-velnora-royal cursor-pointer"
                >
                  ← Voltar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  class="flex flex-1 items-center justify-between bg-velnora-royal px-6 py-3.5 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-velnora-soft-violet disabled:opacity-45 cursor-pointer"
                >
                  <span>
                    {submitting
                      ? 'Gerando pedido...'
                      : paymentMethod === 'pix'
                      ? `Gerar QR Code Pix (${formatBRL(grandTotal)})`
                      : `Pagar em ${installments}x (${formatBRL(grandTotal)})`}
                  </span>
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary Card: FIRST on Mobile (expandable), Right Sticky Sidebar on Desktop */}
        <aside class="order-1 lg:order-2 lg:col-span-5 lg:sticky lg:top-24">
          <div class="border border-velnora-plum/15 bg-white">
            {/* Mobile Compact Summary Header (click to expand/collapse items) */}
            <button
              type="button"
              onClick={() => setMobileSummaryOpen((o) => !o)}
              aria-expanded={mobileSummaryOpen}
              class="lg:hidden flex w-full items-center justify-between gap-3 px-5 py-4 text-left cursor-pointer"
            >
              <div>
                <span class="auralis-caps block text-[0.8125rem] text-velnora-plum">
                  Resumo do Pedido ({String(items.length).padStart(2, '0')}{' '}
                  {items.length === 1 ? 'item' : 'itens'})
                </span>
                <span class="mt-0.5 block text-[0.6875rem] font-light text-velnora-royal">
                  {mobileSummaryOpen ? 'Ocultar itens ▲' : 'Ver itens e editar ▾'}
                </span>
              </div>
              <div class="text-right">
                <span class="block text-[1.25rem] font-light leading-none tabular-nums text-velnora-plum">
                  {formatBRL(grandTotal)}
                </span>
                {pixDiscount > 0 && (
                  <span class="mt-0.5 block text-[0.625rem] font-medium text-velnora-royal">
                    -5% Pix aplicado
                  </span>
                )}
              </div>
            </button>

            <div class={`${mobileSummaryOpen ? 'block border-t border-velnora-plum/15' : 'hidden'} lg:block p-5 sm:p-8 space-y-6`}>
              <div class="hidden lg:flex items-center justify-between border-b border-velnora-plum/15 pb-4">
                <span class="auralis-caps text-[0.875rem] text-velnora-plum">Resumo do Pedido</span>
                <span class="auralis-counter text-[0.6875rem] text-velnora-royal">
                  {String(items.length).padStart(2, '0')} {items.length === 1 ? 'ITEM' : 'ITENS'}
                </span>
              </div>

            {/* Free Shipping Progress Strip */}
            <div class="border border-velnora-plum/15 bg-velnora-ice-lavender/70 p-3.5 space-y-2">
              <div class="flex items-center justify-between text-[0.6875rem]">
                <span class="uppercase tracking-[0.1em] text-velnora-plum font-medium">
                  {freeShippingRemaining <= 0
                    ? '✓ Frete Grátis PAC desbloqueado'
                    : `Faltam ${formatBRL(freeShippingRemaining)} p/ Frete Grátis`}
                </span>
                <span class="font-mono text-velnora-royal">{freeShippingProgress}%</span>
              </div>
              <div class="h-1.5 w-full overflow-hidden bg-velnora-plum/15">
                <div
                  class="h-full bg-velnora-royal transition-all duration-500"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
              <p class="text-[0.625rem] text-velnora-muted">
                Válido para pedidos a partir de {formatBRL(FREE_SHIPPING_THRESHOLD)}
              </p>
            </div>

            {/* Editable Cart Items */}
            <div class="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.variant_id} class="flex items-start gap-3.5 border-b border-velnora-plum/10 pb-3.5 last:border-0 last:pb-0">
                  <img
                    src={item.image_url || FALLBACK_IMAGE}
                    alt={item.name}
                    class="h-16 w-14 shrink-0 border border-velnora-plum/15 object-cover bg-velnora-ice-lavender"
                  />
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-xs sm:text-sm font-normal uppercase text-velnora-obsidian">
                      {item.name}
                    </p>
                    <p class="text-[0.75rem] font-light text-velnora-muted">
                      {item.color_name} · Tam. {item.size}
                    </p>
                    <div class="mt-2 flex items-center gap-2">
                      <div class="inline-flex items-center border border-velnora-plum/20 bg-velnora-pearl text-xs">
                        <button
                          type="button"
                          aria-label="Diminuir quantidade"
                          onClick={() => updateCartQuantity(item.variant_id, -1)}
                          class="px-2 py-0.5 text-velnora-plum hover:bg-velnora-ice-lavender cursor-pointer"
                        >
                          −
                        </button>
                        <span class="px-2 font-mono text-[0.75rem] tabular-nums text-velnora-plum">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Aumentar quantidade"
                          disabled={item.quantity >= item.max_stock}
                          onClick={() => updateCartQuantity(item.variant_id, 1)}
                          class="px-2 py-0.5 text-velnora-plum hover:bg-velnora-ice-lavender disabled:opacity-35 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variant_id)}
                        class="text-[0.625rem] uppercase tracking-[0.1em] text-velnora-muted hover:text-red-700 cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                  <span class="shrink-0 text-xs sm:text-sm font-normal tabular-nums text-velnora-plum">
                    {formatBRL(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Totals Breakdown */}
            <div class="space-y-2.5 border-y border-velnora-plum/15 py-4 text-sm font-light">
              <div class="flex justify-between text-velnora-muted">
                <span>Subtotal</span>
                <span class="tabular-nums text-velnora-obsidian">{formatBRL(subtotal)}</span>
              </div>
              {pixDiscount > 0 && (
                <div class="flex justify-between text-velnora-royal font-medium">
                  <span>Desconto Pix (5%)</span>
                  <span class="tabular-nums">− {formatBRL(pixDiscount)}</span>
                </div>
              )}
              <div class="flex justify-between text-velnora-muted">
                <span>Frete ({shippingMethod})</span>
                <span class="tabular-nums text-velnora-obsidian">
                  {shippingQuote
                    ? selectedShippingOption?.is_free
                      ? 'GRÁTIS'
                      : formatBRL(shippingCost)
                    : 'Informe o CEP'}
                </span>
              </div>
            </div>

            <div>
              <div class="flex items-baseline justify-between">
                <span class="auralis-counter text-[0.75rem] text-velnora-muted">TOTAL</span>
                <span class="text-[2rem] sm:text-[2.45rem] font-extralight leading-none tabular-nums text-velnora-plum">
                  {formatBRL(grandTotal)}
                </span>
              </div>
              {paymentMethod === 'credit_card' && (
                <p class="mt-1.5 text-right text-xs text-velnora-royal">
                  em {installments}x de {formatBRL(installmentValue)} sem juros
                </p>
              )}
            </div>

            {errorMsg && (
              <div class="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              class="hidden lg:flex w-full items-center justify-between bg-velnora-royal px-6 py-4 text-[0.8125rem] font-normal uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-velnora-soft-violet disabled:opacity-45 cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Gerando pedido...'
                  : currentStep === 1
                  ? 'Continuar para Entrega'
                  : currentStep === 2
                  ? 'Continuar para Pagamento'
                  : paymentMethod === 'pix'
                  ? 'Gerar QR Code Pix'
                  : `Pagar em ${installments}x no Cartão`}
              </span>
              <span aria-hidden="true">{currentStep < 3 ? '→' : '↗'}</span>
            </button>

            <p class="text-center auralis-counter text-[0.625rem] text-velnora-muted/75">
              AMBIENTE DEMO SEGURO · ESTOQUE RESERVADO NA APROVAÇÃO
            </p>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
