import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  $chatMessages,
  $isChatLoading,
  $isChatOpen,
  $pendingPrompt,
  appendChatMessage,
  closeChat,
  getOrCreateSessionId,
  toggleChat,
} from '../../stores/chatStore';
import { addToCart } from '../../stores/cartStore';
import { FALLBACK_IMAGE, formatBRL, getPublicApiUrl, type RecommendedSku } from '../../lib/api';

const QUICK_PROMPTS = [
  'Tenho 1,78m e 75kg, qual jaqueta preta em estoque você recomenda?',
  'Quais tênis ou botas tem no tamanho 40?',
  'Simule o frete para o CEP 01310-100',
  'Como funciona troca ou reembolso?',
];

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} class="font-semibold text-velnora-forest">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('http://') || part.startsWith('https://')) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 border border-velnora-terracotta bg-velnora-terracotta/10 px-2.5 py-0.5 text-xs font-medium text-velnora-terracotta underline underline-offset-2 hover:bg-velnora-terracotta hover:text-velnora-cream transition-colors"
        >
          Abrir Atendimento WhatsApp ↗
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function AiSellerWidget() {
  const isOpen = useStore($isChatOpen);
  const messages = useStore($chatMessages);
  const loading = useStore($isChatLoading);
  const pendingPrompt = useStore($pendingPrompt);

  const [input, setInput] = useState('');
  const [addedSkuId, setAddedSkuId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  useEffect(() => {
    if (pendingPrompt && isOpen) {
      const prompt = pendingPrompt;
      $pendingPrompt.set('');
      void sendMessage(prompt);
    }
  }, [pendingPrompt, isOpen]);

  async function sendMessage(rawText?: string) {
    const text = (rawText ?? input).trim();
    if (!text || $isChatLoading.get()) return;

    setInput('');
    appendChatMessage({ role: 'user', text });
    $isChatLoading.set(true);

    try {
      const res = await fetch(`${getPublicApiUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: getOrCreateSessionId(),
          message: text,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Falha ao consultar o Consultor IA.');
      }

      const data = await res.json();
      appendChatMessage({
        role: 'assistant',
        text: data.reply,
        recommended_skus: data.recommended_skus || [],
        engine: data.engine,
      });
    } catch (error) {
      appendChatMessage({
        role: 'assistant',
        text:
          error instanceof Error
            ? `Não consegui conectar à API agora (${error.message}). Verifique se o back-end FastAPI está rodando na porta 8000.`
            : 'Erro inesperado ao contatar o consultor.',
      });
    } finally {
      $isChatLoading.set(false);
    }
  }

  function handleQuickAdd(sku: RecommendedSku) {
    addToCart(
      {
        variant_id: sku.variant_id,
        product_slug: sku.product_slug,
        sku_code: sku.sku_code,
        name: sku.name,
        color_name: sku.color,
        color_hex: sku.color_hex,
        size: sku.size,
        price: Number(sku.price),
        max_stock: sku.stock_quantity,
        weight_grams: sku.weight_grams || 500,
        image_url: sku.image_url,
      },
      1,
      false
    );
    setAddedSkuId(sku.variant_id);
    setTimeout(() => setAddedSkuId((cur) => (cur === sku.variant_id ? null : cur)), 1800);
  }

  return (
    <div class="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end">
      {/* Chat Panel */}
      {isOpen && (
        <div class="mb-3 flex h-[min(560px,calc(100dvh-100px))] sm:h-[min(620px,calc(100vh-120px))] w-[calc(100vw-32px)] sm:w-[410px] flex-col overflow-hidden border border-velnora-forest/25 bg-velnora-cream shadow-2xl">
          {/* Header (Deep Forest) */}
          <div class="flex items-center justify-between border-b border-velnora-forest/20 bg-velnora-forest px-5 py-4 text-velnora-cream">
            <div class="flex items-center gap-3">
              <span class="auralis-dot" aria-hidden="true" />
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="auralis-caps text-[0.8125rem] text-velnora-cream">Consultor Velnora</h3>
                  <span class="border border-velnora-cream/25 px-1.5 py-0.5 auralis-counter text-[0.5625rem] text-velnora-terracotta">
                    IA + LIVE DB
                  </span>
                </div>
                <p class="mt-0.5 text-[0.6875rem] font-light text-velnora-cream/75">
                  Estoque real · Guia de medidas · Frete
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => closeChat()}
              aria-label="Minimizar chat"
              class="flex h-8 w-8 items-center justify-center border border-velnora-cream/25 text-xs text-velnora-cream hover:bg-velnora-cream/10 transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} class="flex-1 overflow-y-auto px-4 py-4 space-y-4 font-sans">
            {messages.map((msg) => (
              <div
                key={msg.id}
                class={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  class={`max-w-[88%] px-3.5 py-2.5 text-[0.8125rem] leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-velnora-forest text-velnora-cream font-normal'
                      : 'border border-velnora-forest/15 bg-white text-velnora-forest font-normal'
                  }`}
                >
                  {msg.role === 'user' ? msg.text : renderFormattedText(msg.text)}
                </div>

                {/* Recommended SKU Cards */}
                {msg.recommended_skus && msg.recommended_skus.length > 0 && (
                  <div class="mt-2.5 w-full space-y-2">
                    <p class="auralis-counter text-[0.625rem] text-velnora-terracotta">
                      PEÇAS EM ESTOQUE ({msg.recommended_skus.length})
                    </p>
                    <div class="grid grid-cols-1 gap-2">
                      {msg.recommended_skus.map((sku) => {
                        const justAdded = addedSkuId === sku.variant_id;
                        return (
                          <div
                            key={sku.variant_id}
                            class="flex items-center gap-3 border border-velnora-forest/15 bg-white p-2.5 text-velnora-forest"
                          >
                            <a
                              href={`/produtos/${sku.product_slug}`}
                              class="h-16 w-14 shrink-0 overflow-hidden bg-velnora-sand"
                            >
                              <img
                                src={sku.image_url || FALLBACK_IMAGE}
                                alt={sku.name}
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
                                }}
                                class="h-full w-full object-cover"
                              />
                            </a>
                            <div class="min-w-0 flex-1">
                              <a
                                href={`/produtos/${sku.product_slug}`}
                                class="block truncate font-display text-xs font-normal uppercase text-velnora-forest hover:text-velnora-terracotta"
                              >
                                {sku.name}
                              </a>
                              <div class="mt-0.5 flex items-center gap-1.5 text-[0.6875rem] text-velnora-forest/65">
                                <span
                                  class="inline-block h-2.5 w-2.5 border border-velnora-forest/30"
                                  style={{ backgroundColor: sku.color_hex }}
                                />
                                <span class="truncate">{sku.color}</span>
                                <span>·</span>
                                <span class="font-mono text-velnora-forest">Tam. {sku.size}</span>
                              </div>
                              <div class="mt-2 flex items-center justify-between gap-2">
                                <span class="font-display text-sm font-medium tabular-nums text-velnora-forest">
                                  {formatBRL(sku.price)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickAdd(sku)}
                                  class={`px-3 py-1 font-display text-[0.6875rem] uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                                    justAdded
                                      ? 'bg-velnora-terracotta text-velnora-cream'
                                      : 'bg-velnora-forest text-velnora-cream hover:bg-velnora-terracotta'
                                  }`}
                                >
                                  {justAdded ? '✓ Na sacola' : '+ Adicionar'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <span class="mt-1 auralis-counter text-[0.5625rem] text-velnora-forest/45">
                  {msg.timestamp}
                </span>
              </div>
            ))}

            {loading && (
              <div class="flex items-start">
                <div class="flex items-center gap-2.5 border border-velnora-forest/15 bg-white px-4 py-3 text-xs text-velnora-forest">
                  <span class="auralis-dot" aria-hidden="true" />
                  <span class="font-mono text-[0.6875rem]">Consultando estoque disponível...</span>
                </div>
              </div>
            )}

            {messages.length <= 1 && !loading && (
              <div class="pt-1 space-y-2">
                <p class="auralis-counter text-[0.625rem] text-velnora-forest/60">
                  SUGESTÕES RÁPIDAS
                </p>
                <div class="flex flex-col gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      class="border border-velnora-forest/15 bg-white px-3 py-2 text-left text-[0.75rem] font-normal text-velnora-forest transition-colors hover:border-velnora-terracotta hover:bg-velnora-sand cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            class="border-t border-velnora-forest/15 bg-white p-3"
          >
            <div class="flex items-stretch border border-velnora-forest/25 bg-velnora-cream">
              <input
                type="text"
                value={input}
                onInput={(e) => setInput((e.currentTarget as HTMLInputElement).value)}
                placeholder="Pergunte sobre peças, medidas ou frete..."
                class="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 font-sans text-sm font-normal text-velnora-forest placeholder:text-velnora-forest/45 outline-none"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                class="bg-velnora-forest px-4 text-sm text-velnora-cream transition-colors hover:bg-velnora-terracotta disabled:opacity-35 cursor-pointer"
                aria-label="Enviar mensagem"
              >
                ↑
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Deep Forest + Terracotta Live Button Trigger */}
      <button
        type="button"
        onClick={() => toggleChat()}
        aria-label="Abrir Consultor IA VELNORA"
        class="auralis-btn-solid shadow-[0_12px_32px_rgba(48,36,61,0.28)]"
      >
        <span>{isOpen ? 'Minimizar IA' : 'Consultor IA'}</span>
        <span class="auralis-dot" aria-hidden="true" />
      </button>
    </div>
  );
}
