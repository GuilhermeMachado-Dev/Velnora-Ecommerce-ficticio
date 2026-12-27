import { atom } from 'nanostores';
import type { RecommendedSku } from '../lib/api';

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  recommended_skus?: RecommendedSku[];
  engine?: string;
  timestamp: string;
}

const SESSION_KEY = 'velnora_chat_session_v1';

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr-session';
  let id = window.localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = `velnora-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    window.localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export const $isChatOpen = atom<boolean>(false);
export const $isChatLoading = atom<boolean>(false);
export const $pendingPrompt = atom<string>('');

export const $chatMessages = atom<ChatMessage[]>([
  {
    id: 'welcome',
    role: 'assistant',
    text:
      'Olá. Sou o **Consultor Velnora**. Consulto nosso estoque real por SKU, calculo seu tamanho ideal pela tabela de medidas e simulo frete na hora. Como posso ajudar na sua escolha hoje?',
    timestamp: 'Agora',
  },
]);

export function openChat(): void {
  $isChatOpen.set(true);
}

export function closeChat(): void {
  $isChatOpen.set(false);
}

export function toggleChat(): void {
  $isChatOpen.set(!$isChatOpen.get());
}

export function openChatWithPrompt(prompt: string): void {
  $isChatOpen.set(true);
  $pendingPrompt.set(prompt);
}

export function appendChatMessage(msg: Omit<ChatMessage, 'id' | 'timestamp'>): void {
  const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  $chatMessages.set([
    ...$chatMessages.get(),
    {
      ...msg,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
    },
  ]);
}
