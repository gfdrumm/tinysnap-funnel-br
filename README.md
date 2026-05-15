# Maquina do Tempo Funnel - PT-BR

Funil de vendas traduzido e adaptado para o Brasil. Design pronto para deploy estático no Vercel.

---

## O que está pronto

- **7 páginas traduzidas** para português brasileiro
- **Tom casual e simples** - frases curtas, palavras fáceis
- **Todas as imagens locais** - não depende mais do servidor Maquina do Tempo
- **Design responsivo** - funciona no celular e desktop
- **Vercel.json configurado** - rotas prontas para deploy

## Estrutura do funil

```
/                  → Landing page (01-landing)
/quiz              → Quiz passo 1 - Upload de foto (02-quiz-1)
/quiz/estilo       → Quiz passo 2 - Escolha de estilo (02-quiz-2)
/quiz/criando      → Quiz passo 3 - Tela de carregamento (02-quiz-3)
/lead              → Coleta de email (03-lead-collection)
/checkout          → Checkout com planos (04-checkout)
/checkout/2        → Checkout alternativo (04-checkout-2)
```

## Como subir no Vercel

1. Crie um repositório no GitHub
2. Envie todos os arquivos desta pasta
3. Conecte o repo no [vercel.com](https://vercel.com)
4. Deploy automático (é site estático, zero config)

---

## O que NÃO funciona ainda (precisa de backend)

### Pagamento
O checkout é **visual apenas**. Os botões "Desbloquear Minha Galeria Completa" e "Finalizar Pedido" não cobram cartão de verdade.

Para hookar pagamento, você precisa:
1. **Gateway de pagamento**: Stripe, MercadoPago ou PagSeguro
2. **Backend (API)**: Node.js, Python, etc.
3. **Banco de dados**: para guardar usuários e assinaturas

**Recomendação para Brasil**: MercadoPago ou PagSeguro (aceitam Pix, boleto, cartão brasileiro).

### Upload de fotos + IA
O quiz de upload é **frontend apenas**. A foto não vai para lugar nenhum e não gera retratos de verdade.

Para funcionar:
1. Backend para receber e processar imagens
2. Integração com API de IA (Midjourney, DALL-E, Stable Diffusion, etc.)
3. Ou contratar um serviço pronto como o Maquina do Tempo original

### Autenticação
Não existe login/senha. O botão "Entrar" no header não funciona.

### Timer dinâmico
O contador "40% OFF acaba em 07:25" é estático. Precisa de JavaScript para fazer a contagem regressiva de verdade.

### Formulários
Os forms não enviam dados para nenhum servidor.

---

## Próximos passos recomendados

1. **Deploy estático no Vercel** (5 minutos)
2. **Conectar formulários** a um serviço como Formspree, Google Forms ou AirTable
3. **Substituir links de políticas** (privacidade, termos) por páginas reais
4. **Adicionar Google Analytics / Pixel** para rastrear conversões
5. **Backend de pagamento** (esse é o mais trabalhoso)

---

## Tech Stack Atual

- HTML estático puro
- CSS (Tailwind compilado)
- Zero JavaScript funcional (só o que veio do original)
- Assets 100% locais

---

## Nota importante

Isso é um **funnel frontend** clonado e traduzido. O design, copy e imagens estão prontos. Mas é como uma "casca" bonita - por dentro está vazio. Você precisa "enchê-lo" com backend para que:
- Pessoas consigam pagar
- Fotos sejam processadas por IA
- Usuários recebam os retratos por email

Se quiser uma versão MVP rápida, considere usar um serviço pronto (tipo Zapier + Stripe + Email) em vez de programar tudo do zero.
