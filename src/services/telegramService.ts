import { HouseListing, LeadBooking, TelegramSettings } from '../types';

export interface TelegramSendResult {
  success: boolean;
  statusText?: string;
  error?: string;
  simulated?: boolean;
  responsePayload?: any;
}

/**
 * Sends a real message to a Telegram chat via Bot API
 */
export async function sendTelegramNotification(
  settings: TelegramSettings,
  messageText: string,
  parseMode: 'HTML' | 'Markdown' = 'HTML'
): Promise<TelegramSendResult> {
  const token = settings.botToken?.trim();
  const primaryId = settings.chatId?.trim();
  const extraIds = (settings.dmRecipients || [])
    .map((r) => r.chatId?.trim())
    .filter((id): id is string => Boolean(id));

  const targetChatIds = Array.from(
    new Set([primaryId, ...extraIds].filter((id): id is string => Boolean(id)))
  );

  // If no credentials configured yet, we return simulated success with notice
  if (!token || targetChatIds.length === 0) {
    return {
      success: false,
      simulated: true,
      error: 'Token do Bot ou Chat ID / ID de Usuário DM não configurados no painel Telegram.',
    };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const results = await Promise.all(
      targetChatIds.map(async (targetId) => {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: targetId,
            text: messageText,
            parse_mode: parseMode,
            disable_web_page_preview: false,
          }),
        });
        const data = await response.json().catch(() => ({}));
        return { targetId, ok: response.ok && Boolean(data.ok), data, status: response.status, statusText: response.statusText };
      })
    );

    const succeeded = results.filter((r) => r.ok);
    const failed = results.filter((r) => !r.ok);

    if (succeeded.length === 0) {
      const firstErr = failed[0];
      return {
        success: false,
        error: firstErr?.data?.description || `Erro HTTP ${firstErr?.status}: ${firstErr?.statusText}`,
        responsePayload: firstErr?.data,
      };
    }

    return {
      success: true,
      statusText: `Mensagem entregue na DM/Chat de ${succeeded.length}/${targetChatIds.length} destinatário(s)!`,
      responsePayload: succeeded[0].data,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Falha de conexão com a API do Telegram (verifique sua internet ou CORS).',
    };
  }
}

/**
 * Formats a Telegram message for a newly captured lead (Step 2)
 */
export function formatNewLeadMessage(booking: LeadBooking, house: HouseListing): string {
  const formatMoney = (val: number) => `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

  return `<b>🔔 NOVO LEAD INICIADO NO SISTEMA</b>
━━━━━━━━━━━━━━━━━━━━
🏡 <b>Imóvel:</b> ${escapeHtml(house.title)}
📍 <b>Local:</b> ${escapeHtml(house.subtitle)}

👤 <b>DADOS DO CLIENTE:</b>
• <b>Nome:</b> ${escapeHtml(booking.lead.fullName)}
• <b>WhatsApp:</b> ${escapeHtml(booking.lead.whatsapp)}
• <b>E-mail:</b> ${escapeHtml(booking.lead.email)}
• <b>CPF/Doc:</b> ${escapeHtml(booking.lead.cpf || 'Não informado')}

📅 <b>DETALHES DA ESTADIA:</b>
• <b>Check-in:</b> ${booking.dates.checkIn}
• <b>Check-out:</b> ${booking.dates.checkOut}
• <b>Hóspedes:</b> ${booking.dates.guests} pessoa(s)
• <b>Noites:</b> ${booking.dates.nights} noites
💰 <b>Total Estimado:</b> ${formatMoney(booking.pricing.total)}

📊 <b>Status:</b> 🟡 <i>Etapa de Dados Preenchida (Aguardando Pagamento)</i>
🆔 <b>Código:</b> <code>#${booking.id}</code>
━━━━━━━━━━━━━━━━━━━━
<i>⚡ Notificação automática do HostSmart Admin</i>`;
}

/**
 * Formats a Telegram message when the guest submits a payment receipt / method (Step 3)
 */
export function formatPaymentUploadedMessage(booking: LeadBooking, house: HouseListing): string {
  const formatMoney = (val: number) => `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  const methodLabel =
    booking.payment.method === 'pix'
      ? '⚡ PIX'
      : booking.payment.method === 'cartao'
      ? `💳 Cartão de Crédito (${booking.payment.installments || 1}x)`
      : '🏦 Transferência Bancária';

  return `<b>💳 COMPROVANTE / PAGAMENTO RECEBIDO!</b>
━━━━━━━━━━━━━━━━━━━━
🏡 <b>Imóvel:</b> ${escapeHtml(house.title)}
🆔 <b>Reserva:</b> <code>#${booking.id}</code>

👤 <b>Cliente:</b> ${escapeHtml(booking.lead.fullName)}
📱 <b>WhatsApp:</b> ${escapeHtml(booking.lead.whatsapp)}
💰 <b>Valor Total:</b> <b>${formatMoney(booking.pricing.total)}</b>
💳 <b>Forma de Pagamento:</b> ${methodLabel}

📸 <b>Comprovante:</b> ${booking.payment.receiptUrl ? '✅ Anexado no sistema' : '⚠️ Não anexado'}
📅 <b>Datas:</b> ${booking.dates.checkIn} até ${booking.dates.checkOut}

🔔 <b>AÇÃO RECOMENDADA:</b>
Acesse o Painel do Administrador para conferir o comprovante e confirmar a liberação da fechadura.
━━━━━━━━━━━━━━━━━━━━
<i>⚡ HostSmart - Sistema Inteligente</i>`;
}

/**
 * Formats a Telegram message when the admin confirms/approves a booking (Step 4)
 */
export function formatBookingConfirmedMessage(booking: LeadBooking, house: HouseListing): string {
  const formatMoney = (val: number) => `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

  return `<b>✅ RESERVA CONFIRMADA & APROVADA!</b>
━━━━━━━━━━━━━━━━━━━━
🏡 <b>Imóvel:</b> ${escapeHtml(house.title)}
🆔 <b>Reserva:</b> <code>#${booking.id}</code>

👤 <b>Hóspede:</b> ${escapeHtml(booking.lead.fullName)}
📱 <b>WhatsApp:</b> ${escapeHtml(booking.lead.whatsapp)}
📅 <b>Período:</b> ${booking.dates.checkIn} a ${booking.dates.checkOut} (${booking.dates.nights} noites)
👥 <b>Hóspedes:</b> ${booking.dates.guests}
💰 <b>Total Pago:</b> <b>${formatMoney(booking.pricing.total)}</b>

🔑 <b>ACESSO LIBERADO:</b>
• <b>Fechadura:</b> <code>${house.checkInSecret.lockPassword || '8924#'}</code>
• <b>Wi-Fi:</b> ${house.checkInSecret.wifiNetwork || 'HostSmart_Oasis'} (Senha: <code>${house.checkInSecret.wifiPassword || 'oasis2026'}</code>)
• <b>Voucher:</b> Emitido para o cliente

━━━━━━━━━━━━━━━━━━━━
<i>🎉 Parabéns por mais uma hospedagem confirmada!</i>`;
}

/**
 * Formats a test message to verify the bot
 */
export function formatTestTelegramMessage(): string {
  const now = new Date().toLocaleString('pt-BR');
  return `<b>🤖 HOSTSMART - TESTE DE CONEXÃO DO BOT</b>
━━━━━━━━━━━━━━━━━━━━
✅ <b>Conexão bem sucedida com o Telegram!</b>
🕒 <b>Horário:</b> ${now}

O seu sistema de reservas e gestão de casas agora está conectado em tempo real para enviar:
• 👤 Novos leads cadastrados
• 📅 Solicitações de reservas
• 💸 Comprovantes de pagamentos
• ✅ Confirmações de hospedagem
• 🚪 Entradas (Check-in) e Saídas (Check-out)

<i>Tudo funcionando perfeitamente! 🚀</i>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
