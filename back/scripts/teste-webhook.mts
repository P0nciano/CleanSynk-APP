// Prova de que webhooks repetidos do Stripe (simultâneos ou reenviados) não duplicam o registro do pagamento.
// Uso: DATABASE_URL=postgresql://...@localhost:5432/teste npx tsx scripts/teste-webhook.mts [quantidade]
// Só roda em banco local: cria dados e troca o estorno do Stripe por um falso.
if (!["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL ?? "http://vazio").hostname)) {
  console.error("Defina DATABASE_URL com um banco local de teste.");
  process.exit(1);
}
process.env.STRIPE_SECRET_KEY = "sk_test_falsa";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_teste";

const { default: app } = await import("../app");
const { prisma } = await import("../lib/prisma");
const { stripe } = await import("../controllers/PagamentoController");

const quantidade = Number(process.argv[2]) || 20;
let estornos = 0;
// Como o Stripe: devolve uma vez e recusa as seguintes
stripe.refunds.create = (async () => {
  if (estornos++ > 0) throw Object.assign(new Error("já estornado"), { code: "charge_already_refunded" });
}) as any;

const servidor = app.listen(0);
const url = `http://127.0.0.1:${(servidor.address() as { port: number }).port}/webhook/stripe`;

const usuario = await prisma.usuario.create({ data: { nome: "Teste", email: `webhook-${Date.now()}@teste.com`, senha: "x", tipo: "USER" } });
const lavanderia = await prisma.lavanderia.create({ data: { nome: "Teste", endereco: "x", latitude: 0, longitude: 0, proprietario_id: usuario.usuario_id } });
const maquina = await prisma.maquina.create({ data: { lavanderia_id: lavanderia.lavanderia_id, numero: 1, tipo: "Teste", status: "LIVRE" } });

async function enviar(reserva_id: number) {
  const corpo = JSON.stringify({
    id: "evt_teste", object: "event", type: "payment_intent.succeeded",
    data: { object: { id: "pi_teste", amount: 2000, amount_received: 2000, metadata: { reserva_id: String(reserva_id) } } },
  });
  const assinatura = stripe.webhooks.generateTestHeaderString({ payload: corpo, secret: "whsec_teste" });
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "stripe-signature": assinatura }, body: corpo });
  return r.status;
}

let passou = true;
for (const [status, esperado] of [["AGUARDANDO_PAGAMENTO", "PAGO"], ["CANCELADA", "ESTORNADO"]]) {
  const inicio = new Date();
  const { reserva_id } = await prisma.reserva.create({
    data: { maquina_id: maquina.maquina_id, usuario_id: usuario.usuario_id, data_inicio: inicio, data_fim: new Date(inicio.getTime() + 30 * 60_000), status },
  });
  const respostas = await Promise.all(Array.from({ length: quantidade }, () => enviar(reserva_id)));
  respostas.push(await enviar(reserva_id)); // reenvio depois de tudo gravado
  const pagamentos = await prisma.pagamento.findMany({ where: { reserva_id } });
  const ok = respostas.every((r) => r === 200) && pagamentos.length === 1 && pagamentos[0].status === esperado;
  passou &&= ok;
  console.log(`${ok ? "✅" : "❌"} Reserva ${status}: ${respostas.length} webhooks, ${pagamentos.length} registro(s) ${esperado} (esperado: 1), ${respostas.filter((r) => r !== 200).length} erro(s)`);
}
process.exit(passou ? 0 : 1);
