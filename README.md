# CleanSynk

Sistema web e móvel para **reservar máquinas em lavanderias self-service**, pagar on-line e acompanhar a lavagem, com um **painel para o dono da lavanderia** gerenciar máquinas, preços, receita e ocorrências.

Projeto de Desenvolvimento II · Análise e Desenvolvimento de Sistemas · UniSenac Pelotas
Autores: **Felipe Ponciano de Almeida** e **Lucas Devantier Pinto**

---

## Acesso para avaliação

O sistema está publicado e funciona no navegador do computador e do celular.

| | |
|---|---|
| **Aplicativo** | https://cleansynk.vercel.app |
| **API** | https://cleansynk-api.vercel.app (teste rápido: `/health`) |

### Credenciais de teste

| Perfil | E-mail | Senha |
|---|---|---|
| Cliente | `joao@teste.com` | `123456` |
| Administrador (dono da Bigo Lavanderia) | `Felipe@teste.com` | `@84Felipee` |
| Administrador (dono da Lavô e da Lavanderia Centro) | `Lucas@teste.com` | `123456` |

Também é possível criar uma conta de **Cliente** na tela de cadastro. Para ver no painel do administrador a reserva feita como cliente, reserve uma máquina da **Bigo Lavanderia**.

### Pagamento de teste

O Stripe está em **modo de teste**: nenhum valor é cobrado de verdade. Na tela de pagamento, use:

- Cartão: `4242 4242 4242 4242`
- Validade: qualquer data futura (ex.: `12/30`)
- CVC: qualquer número de 3 dígitos (ex.: `123`)

### Roteiro sugerido

**Como cliente**
1. Entre com a conta de cliente. A lista mostra as lavanderias mais próximas (o navegador pede a localização; sem ela, a lista aparece sem ordenar por distância).
2. Abra uma lavanderia, toque em **Escolher máquina**, escolha o programa, o horário (agora ou mais tarde no mesmo dia) e uma máquina livre.
3. Pague com o cartão de teste. De volta ao app, a reserva aparece em **Reservas** como paga ou agendada.
4. Abra a reserva para ver os detalhes e, se quiser, **cancele com estorno**.

**Como administrador**
1. Entre com a conta de administrador. A **Visão geral** mostra receita, reservas, uso das máquinas e alertas.
2. Em **Lavanderias**: cadastre uma máquina, registre uma manutenção ou libere uma máquina e troque a foto.
3. Em **Relatórios**: veja o uso por programa e a receita por lavanderia, e registre uma ocorrência para a **IA analisar**.
4. Em **Perfil**: altere os preços dos programas de cada lavanderia.

---

## Funcionalidades

**Cliente**
- Cadastro e login
- Lavanderias ordenadas pela distância e cidade atual (OpenStreetMap)
- Disponibilidade das máquinas e preços de cada programa (Lavagem 30 min, Secagem 35 min, Lava e Seca 65 min)
- Reserva para agora ou agendada no mesmo dia, de 30 em 30 minutos, das 7h às 22h
- Pagamento com cartão pelo Stripe e cancelamento com estorno
- Histórico de reservas e notificações

**Administrador**
- Cadastro de lavanderias (com foto e endereço geocodificado) e de máquinas
- Preço de cada programa por lavanderia
- Registro de manutenção e liberação de máquinas
- Relatórios de receita e de uso
- Análise de ocorrências com IA (OpenRouter), com alternativa por regras se os modelos falharem
- Cada administrador vê apenas as próprias lavanderias

**Regras importantes**
- **Controle de concorrência:** a reserva bloqueia a linha da máquina no banco (`SELECT ... FOR UPDATE`). Em teste com 50 pedidos simultâneos para a mesma máquina e horário, em produção: 1 aceito, 49 recusados, 0 erros.
- Reserva não paga em **10 minutos** é cancelada e a máquina volta a ficar livre.
- Pagamento que chega depois do cancelamento é **estornado automaticamente** pelo webhook.
- O valor cobrado é sempre calculado no servidor.

---

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Aplicativo | React Native, Expo (SDK 57), NativeWind, TypeScript |
| API | Node.js, Express 5, TypeScript, JWT, bcrypt |
| Banco de dados | PostgreSQL (Neon), Prisma 7 |
| Pagamentos | Stripe (Checkout, PaymentSheet, webhook e estorno) |
| IA | OpenRouter (modelos gratuitos) |
| Mapas | OpenStreetMap / Nominatim |
| Hospedagem | Vercel (site estático e função serverless) |

## Estrutura do repositório

```
back/    API REST (Express + Prisma)
  controllers/   regras de negócio
  routes/        rotas da API
  lib/           Prisma, helpers e limite de tentativas
  prisma/        schema e migrações do banco
  scripts/       teste de concorrência e dados de demonstração
front/   Aplicativo (Expo / React Native)
  app/           telas do cliente (app/, app/user/) e do administrador (app/admin/)
  src/           componentes, contexto de autenticação e cliente da API
```

---

## Como rodar localmente

Pré-requisitos: Node.js 20 ou mais recente e um banco PostgreSQL (o projeto usa o Neon).

### API (`back/`)

```bash
cd back
npm install                 # também gera o cliente do Prisma
npx prisma migrate deploy   # cria as tabelas
npm run dev                 # http://localhost:3000
```

Crie `back/.env` com:

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `JWT_SECRET` | Assinatura dos tokens de login |
| `STRIPE_SECRET_KEY` | Chave secreta do Stripe (modo de teste) |
| `STRIPE_WEBHOOK_SECRET` | Segredo do webhook do Stripe (`whsec_...`) |
| `FRONTEND_URL` | Endereço do app, para a volta do pagamento na web |
| `ADMIN_SIGNUP_CODE` | Código exigido para cadastrar um administrador |
| `OPENROUTER_API_KEY` | Chave do OpenRouter para a IA |
| `OPENROUTER_MODEL` | Modelo preferido (opcional; há uma lista de reserva) |
| `GOOGLE_MAPS_API_KEY` | Opcional; sem ela, a geolocalização usa o OpenStreetMap |

### Aplicativo (`front/`)

```bash
cd front
npm install
npx expo start --web        # ou: npx expo start, para abrir no celular
```

Crie `front/.env` com:

| Variável | Para que serve |
|---|---|
| `EXPO_PUBLIC_API_URL` | Endereço da API (ex.: `http://localhost:3000` ou a URL publicada) |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Chave pública do Stripe (`pk_test_...`) |

### Scripts úteis (`back/`)

```bash
# Prova de concorrência: N reservas simultâneas na mesma máquina e horário
# (usa a API local; para testar a publicada, defina API_URL=https://cleansynk-api.vercel.app)
npx tsx scripts/teste-concorrencia.mts <email> <senha> <maquina_id> [quantidade]

# Dados de demonstração (reservas pagas dos últimos 30 dias); --limpar apaga
npx tsx scripts/seed-demo.mts
```

---

## Publicação

Cada alteração integrada à branch `main` é publicada automaticamente na Vercel: o projeto `cleansynk` (pasta `front/`) e o projeto `cleansynk-api` (pasta `back/`).
