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
        <strong key={idx} class="font-semibold text-white">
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
          class="inline-flex items-center gap-1 rounded-full bg-[#ee0b1f]/20 border border-[#ee0b1f]/50 px-2.5 py-0.5 text-xs font-medium text-[#ff4d5e] underline decoration-[#ee0b1f]/60 hover:bg-[#ee0b1f] hover:text-white transition"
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
    <div class="fixed bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end">
      {/* Chat Panel */}
      {isOpen && (
        <div class="hanzo-glass mb-3 sm:mb-4 flex h-[min(540px,calc(100dvh-96px))] sm:h-[min(620px,calc(100vh-120px))] w-[calc(100vw-28px)] sm:w-[410px] flex-col overflow-hidden rounded-[22px] sm:rounded-[26px]">
          {/* Header */}
          <div class="flex items-center justify-between border-b border-white/10 bg-black/50 px-4 py-3 sm:px-5 sm:py-4">
            <div class="flex items-center gap-2.5 sm:gap-3">
              <div class="relative flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-[#ee0b1f]/40 bg-[#140709]">
                <img src="/images/bacchi-scorpion.png" alt="Consultor Bacchi" class="h-4 w-4 sm:h-5 sm:w-5 object-contain" />
                <span class="hanzo-status-dot absolute -bottom-0.5 -right-0.5 border-2 border-[#0e0e12]" />
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="text-xs sm:text-sm font-semibold tracking-tight text-white">Consultor Bacchi</h3>
                  <span class="rounded-full bg-[#ee0b1f]/15 border border-[#ee0b1f]/40 px-1.5 py-0.5 font-mono text-[8.5px] sm:text-[9px] uppercase tracking-wider text-[#ff3b4c]">
                    IA + Live DB
                  </span>
                </div>
                <p class="text-[10.5px] sm:text-[11px] text-white/50">Estoque real · Guia de medidas · Frete</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => closeChat()}
              aria-label="Minimizar chat"
              class="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/5 text-xs text-white/60 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} class="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                class={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  class={`max-w-[88%] rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 text-[13px] sm:text-[13.5px] leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#ee0b1f] text-white rounded-br-sm shadow-[0_8px_24px_rgba(238,11,31,0.28)]'
                      : 'border border-white/10 bg-[#14141a] text-white/85 rounded-bl-sm'
                  }`}
                >
                  {renderFormattedText(msg.text)}
                </div>

                {/* Clickable Recommended SKU Cards */}
                {msg.recommended_skus && msg.recommended_skus.length > 0 && (
                  <div class="mt-2.5 w-full space-y-2">
                    <p class="px-1 font-mono text-[10px] uppercase tracking-widest text-white/40">
                      SKUs em estoque real ({msg.recommended_skus.length})
                    </p>
                    <div class="grid grid-cols-1 gap-2">
                      {msg.recommended_skus.map((sku) => {
                        const justAdded = addedSkuId === sku.variant_id;
                        return (
                          <div
                            key={sku.variant_id}
                            class="flex items-center gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border border-white/10 bg-[#0d0d12] p-2 sm:p-2.5 transition hover:border-[#ee0b1f]/50"
                          >
                            <a
                              href={`/produtos/${sku.product_slug}`}
                              class="h-12 w-10 sm:h-16 sm:w-14 shrink-0 overflow-hidden rounded-lg sm:rounded-xl border border-white/10 bg-black"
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
                                class="block truncate text-xs font-medium text-white hover:text-[#ff2438]"
                              >
                                {sku.name}
                              </a>
                              <div class="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/55">
                                <span
                                  class="inline-block h-2 w-2 rounded-full border border-white/30"
                                  style={{ backgroundColor: sku.color_hex }}
                                />
                                <span class="truncate">{sku.color}</span>
                                <span>·</span>
                                <span class="font-mono text-white/80">Tam. {sku.size}</span>
                              </div>
                              <div class="mt-1.5 flex items-center justify-between gap-2">
                                <span class="hanzo-numeral text-sm sm:text-base text-white">
                                  {formatBRL(sku.price)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickAdd(sku)}
                                  class={`rounded-full px-2.5 py-1 sm:px-3 text-[10.5px] sm:text-[11px] font-medium transition cursor-pointer ${
                                    justAdded
                                      ? 'bg-emerald-500 text-black'
                                      : 'bg-[#ee0b1f] text-white hover:bg-[#ff2438]'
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

                <span class="mt-1 px-1 font-mono text-[10px] text-white/30">
                  {msg.timestamp}
                </span>
              </div>
            ))}

            {loading && (
              <div class="flex items-start">
                <div class="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#14141a] px-4 py-3 text-xs text-white/60">
                  <span class="inline-block h-2 w-2 animate-bounce rounded-full bg-[#ee0b1f]" />
                  <span class="inline-block h-2 w-2 animate-bounce rounded-full bg-[#ee0b1f] [animation-delay:120ms]" />
                  <span class="inline-block h-2 w-2 animate-bounce rounded-full bg-[#ee0b1f] [animation-delay:240ms]" />
                  <span class="ml-1 font-mono text-[11px]">Consultando banco de SKUs...</span>
                </div>
              </div>
            )}

            {/* Quick Prompt Suggestions on first turn */}
            {messages.length <= 1 && !loading && (
              <div class="pt-1 space-y-1.5">
                <p class="px-1 font-mono text-[10px] uppercase tracking-widest text-white/35">
                  Sugestões rápidas
                </p>
                <div class="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      class="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-left text-[11.5px] text-white/75 transition hover:border-[#ee0b1f]/60 hover:bg-[#ee0b1f]/10 hover:text-white cursor-pointer"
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
            class="border-t border-white/10 bg-black/55 p-2.5 sm:p-3"
          >
            <div class="flex items-center gap-2 rounded-full border border-white/15 bg-[#121218] pl-3.5 sm:pl-4 pr-1 sm:pr-1.5 py-1 sm:py-1.5 focus-within:border-[#ee0b1f]/70 transition">
              <input
                type="text"
                value={input}
                onInput={(e) => setInput((e.currentTarget as HTMLInputElement).value)}
                placeholder="Pergunte sobre peças, medidas ou frete..."
                class="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-white/40 outline-none"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                class="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-[#ee0b1f] text-sm text-white transition hover:bg-[#ff2438] disabled:opacity-35 cursor-pointer"
                aria-label="Enviar mensagem"
              >
                ↑
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Hanzo Status Pill Trigger (sleek 40px orb on mobile, expanded pill on desktop) */}
      <button
        type="button"
        onClick={() => toggleChat()}
        aria-label="Abrir Consultor IA BACCHI"
        class="group relative flex items-center gap-2.5 rounded-full border border-[#ee0b1f]/60 bg-[#120a0d]/95 p-1.5 sm:pl-2.5 sm:pr-5 sm:py-2 text-white shadow-[0_8px_24px_rgba(0,0,0,0.7),0_0_16px_rgba(238,11,31,0.2)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#ff2438] cursor-pointer"
      >
        <span class="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#1d070a] border border-[#ee0b1f]/45">
          <img
            src="/images/bacchi-scorpion.png"
            alt="BACCHI IA"
            class="h-4 w-4 sm:h-5 sm:w-5 object-contain transition-transform duration-300 group-hover:scale-110"
          />
          <span class="hanzo-status-dot absolute -top-0.5 -right-0.5 border-2 border-[#120a0d]" />
        </span>
        <div class="hidden sm:block text-left leading-tight">
          <span class="block text-xs font-semibold tracking-tight text-white">Consultor IA</span>
          <span class="block font-mono text-[10px] text-white/55">
            {isOpen ? 'Minimizar' : 'Online · Medidas & Estoque'}
          </span>
        </div>
      </button>
    </div>
  );
}
