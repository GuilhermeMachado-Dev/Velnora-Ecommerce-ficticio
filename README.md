# BACCHI — Loja Oficial & Vendedor Consultivo IA

E-commerce contemporâneo de moda e streetwear construído sobre o **Auralis Design System** (atmosfera *cool slate*, iluminação difusa, film grain 13%, geometria arquitetônica reta, *Ink Cards* de alto contraste, tipografia **Google Sans Flex** + **Onest** e indicador `LiveDot` `#6fff85`).

## Arquitetura

- **Front-end (`/frontend`)**: Astro 5 (SSR via `@astrojs/vercel`), Preact Islands, Nano Stores (`cartStore`, `chatStore`), Tailwind CSS e tokens Auralis em `frontend/src/styles/design-system.css` + fontes self-hosted em `frontend/public/fonts/auralis`.
- **Back-end (`/backend`)**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async) e Alembic.
- **Banco de Dados & Cache**: PostgreSQL 16 + Redis 7 via `docker-compose.yml` — com fallback local automático para SQLite async (`aiosqlite`) e rate-limit em memória quando Docker não estiver ativo.
- **Vendedor Consultivo IA**: LangChain (`langchain-google-genai`) + Gemini Flash com *Tool Calling* somente leitura conectado ao estoque real por SKU, tabela oficial de medidas (`size_guide_json`) e simulador de frete, com fallback determinístico local.
- **Providers Plug-and-Play**: `PaymentProvider` (`MockPixProvider`) e `ShippingProvider` (`MockShippingProvider`), prontos para troca por Asaas/Pagar.me e Melhor Envio em produção.

## Funcionalidades Principais

- **Vitrine E-Commerce (`/`)**: barra de anúncio comercial, navegação por departamentos, hero com produtos reais em destaque, seção *Compre por Categoria*, catálogo interativo com filtros (categoria, tamanho, preço, busca e ordenação) e **compra rápida em 1 clique**.
- **Página de Produto (`/produtos/[slug]`)**: galeria dinâmica por cor, bloqueio visual de tamanhos esgotados (SKU real), simulador de frete inline por CEP, tabela técnica de medidas e detalhes de construção.
- **Sacola & Checkout Express (`/checkout`)**: barra dinâmica de Frete Grátis (R$ 299+), desconto automático de 5% no Pix, autopreenchimento real via **ViaCEP**, geração de QR Code Pix e baixa atômica de estoque em transação SQL.
- **Painel Admin Protegido (`/admin`)**:
  - Tela de autenticação com sessão assinada **HMAC-SHA256** (`HttpOnly` cookie + Bearer).
  - **Dashboard Interativa**: total de peças saindo, clientes únicos/recorrentes, faturamento e **simulador de margem de lucro**, destaque da **peça mais vendida**, ranking interativo por **estado (UF)** com filtro cruzado, saída por categoria e modo de prévia simulada.
  - **Pedidos Reais & Estoque Live por SKU**: acompanhamento de pedidos e ajuste instantâneo de estoque por variante.
- **Consultor IA Flutuante**: disponível em todas as páginas com cards clicáveis de SKUs em estoque real.

## Segurança Implementada

- **Autenticação Admin (`backend/app/core/security.py`)**: rotas `/api/admin/*` e `GET /api/checkout/{order_id}` protegidas por sessão HMAC-SHA256 com comparação em tempo constante e limite contra *brute-force* no login (`10 tentativas / 5 min` por IP).
- **Proteção de Pagamento Simulado**: `simulate-payment` controlado por `ALLOW_DEMO_PAYMENT_SIMULATION` e restrito a sessões autenticadas em produção.
- **CORS & Headers HTTP**: origens explicitamente configuradas via `CORS_ORIGINS` (sem wildcards), headers `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` (produção), `CSP` em `vercel.json` e ocultação automática de `/docs` e `/openapi.json` em produção.
- **Rate Limiting & Memória**: limites por IP em `/api/chat`, `/api/checkout/shipping-quote` e `/api/checkout/orders`, histórico da IA limitado por **LRU + TTL** (`500` sessões / `30 min`) e validação estrita de e-mail, UF, CEP e limite de itens no checkout.

## Setup e Execução Local

### 1. Infraestrutura (opcional — Docker Postgres + Redis)
```bash
docker compose up -d
```
> Sem Docker, o back-end usa automaticamente `sqlite+aiosqlite:///./bacchi_demo.db`.

### 2. Back-end (FastAPI na porta 8000)
```powershell
cd backend
copy .env.example .env
# Preencha GEMINI_API_KEY e ajuste ADMIN_USERNAME / ADMIN_PASSWORD / ADMIN_SECRET_KEY se desejar
uv sync
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --reload --port 8000
```

### 3. Front-end (Astro 5 na porta 4321)
```powershell
cd frontend
copy .env.example .env
npm.cmd install
npm.cmd run dev
```

## Endereços Locais
- **Loja Oficial:** `http://localhost:4321`
- **Painel Admin:** `http://localhost:4321/admin` *(padrão local: `admin` / `bacchi-admin-2026` — altere em `backend/.env`)*
- **Swagger da API (apenas dev):** `http://localhost:8000/docs`

## Variáveis Obrigatórias em Produção
Consulte `backend/.env.example` e configure no provedor de deploy:
- `APP_ENV=production`
- `ADMIN_USERNAME`, `ADMIN_PASSWORD` (senha forte) e `ADMIN_SECRET_KEY` (64+ caracteres aleatórios)
- `CORS_ORIGINS` (domínio oficial da loja)
- `ALLOW_DEMO_PAYMENT_SIMULATION=false` (ao ativar gateway real com webhook assinado)
- `DATABASE_URL` (PostgreSQL) e `GEMINI_API_KEY`
