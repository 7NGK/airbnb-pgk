import React, { useEffect, useState } from 'react';
import {
  Send,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Bell,
  Eye,
  EyeOff,
  Save,
  Trash2,
  ExternalLink,
  MessageSquare,
  HelpCircle,
  Sparkles,
  User,
  CreditCard,
  DoorOpen,
  Plus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TelegramSettings } from '../../types';
import { CustomCheckbox } from '../ui/CustomCheckbox';
import { ConfirmModal } from '../ui/ConfirmModal';

export const TelegramPanel: React.FC = () => {
  const {
    telegramSettings,
    updateTelegramSettings,
    testTelegramConnection,
    notificationLogs,
    clearNotificationLogs,
  } = useApp();

  const [settings, setSettings] = useState<TelegramSettings>(telegramSettings);

  useEffect(() => {
    setSettings(telegramSettings);
  }, [telegramSettings]);
  const [showToken, setShowToken] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [newDmChatId, setNewDmChatId] = useState('');
  const [newDmLabel, setNewDmLabel] = useState('');

  const handleSave = () => {
    updateTelegramSettings(settings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      // First save current inputs
      updateTelegramSettings(settings);
      const res = await testTelegramConnection();
      setTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-md shadow-sky-500/20">
            <Send className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              Integração Oficial com Telegram Bot
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400">
                API Direta
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Receba alertas instantâneos de novos leads, comprovantes de pagamento e reservas aprovadas direto no seu celular.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleTest}
            disabled={isTesting}
            className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
            <span>{isTesting ? 'Enviando Teste...' : 'Testar Conexão com Telegram'}</span>
          </button>

          <button
            onClick={() => setShowSaveConfirm(true)}
            className="px-5 py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            {savedSuccess ? <CheckCircle2 className="w-4 h-4 text-white" /> : <Save className="w-4 h-4" />}
            <span>{savedSuccess ? 'Salvo!' : 'Salvar Configurações'}</span>
          </button>
        </div>
      </div>

      {/* Test Feedback Notice */}
      {testResult && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${
            testResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {testResult.success ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          )}
          <div className="text-xs">
            <strong className="block font-bold mb-0.5">
              {testResult.success ? 'Conexão Realizada com Sucesso!' : 'Atenção ao Conectar'}
            </strong>
            <span>{testResult.message}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Credentials Form (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Credenciais da API do Telegram</h3>
              <CustomCheckbox
                checked={settings.enabled}
                onChange={(checked) => setSettings((prev) => ({ ...prev, enabled: checked }))}
                label={<span className="text-xs font-bold text-slate-700 dark:text-slate-200">Notificações Ativas</span>}
              />
            </div>

            {/* Bot Token */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Bot Token (Fornecido pelo @BotFather) *
                </label>
                <a
                  href="https://t.me/BotFather"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 font-medium"
                >
                  Criar bot no @BotFather
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  placeholder="Ex: 7123456789:AAHk-9XyZ1234567890abcdefghijklmn"
                  value={settings.botToken}
                  onChange={(e) => setSettings((prev) => ({ ...prev, botToken: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono pr-10 focus:ring-2 focus:ring-sky-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Chat ID */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Chat ID ou ID do Canal / Grupo *
                </label>
                <a
                  href="https://t.me/userinfobot"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 font-medium"
                >
                  Descobrir ID com @userinfobot
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="text"
                placeholder="Ex: 123456789 (DM Admin) ou -1001234567890 (Grupo)"
                value={settings.chatId}
                onChange={(e) => setSettings((prev) => ({ ...prev, chatId: e.target.value.replace(/[^0-9-]/g, '') }))}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-sky-500 outline-none"
              />
            </div>

            {/* Extra DM Recipients (Admin DM + Specific User IDs) */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-sky-500" />
                  <span>Destinatários de DM Direta (Admin Supremo & Usuários Específicos)</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Adicione seu ID pessoal do Telegram ou de usuários autorizados para o bot enviar mensagens privadas organizadas de cada registro e etapa.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="ID Telegram (ex: 519283746)"
                  value={newDmChatId}
                  onChange={(e) => setNewDmChatId(e.target.value.replace(/[^0-9-]/g, ''))}
                  className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
                <input
                  type="text"
                  placeholder="Nome / Rótulo (ex: Admin DM)"
                  value={newDmLabel}
                  onChange={(e) => setNewDmLabel(e.target.value)}
                  className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleanId = newDmChatId.trim();
                    if (!cleanId) return;
                    const list = settings.dmRecipients || [];
                    if (list.some((r) => r.chatId === cleanId)) return;
                    setSettings((prev) => ({
                      ...prev,
                      dmRecipients: [
                        ...(prev.dmRecipients || []),
                        {
                          id: `dm-${Date.now()}`,
                          chatId: cleanId,
                          label: newDmLabel.trim() || `Usuário ${cleanId}`,
                        },
                      ],
                    }));
                    setNewDmChatId('');
                    setNewDmLabel('');
                  }}
                  className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar ID</span>
                </button>
              </div>

              {(settings.dmRecipients || []).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {(settings.dmRecipients || []).map((rec) => (
                    <div
                      key={rec.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      <span className="font-bold text-slate-800 dark:text-white">{rec.label}</span>
                      <span className="font-mono text-[11px] text-sky-500">{rec.chatId}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            dmRecipients: (prev.dmRecipients || []).filter((r) => r.id !== rec.id),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Remover destinatário"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Tutorial */}
            <div className="p-3.5 bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25 rounded-xl text-xs text-sky-950 dark:text-sky-200 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
                Como configurar seu Telegram em 2 minutos:
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-sky-900 dark:text-sky-300 pl-1">
                <li>Abra o Telegram e converse com o <strong>@BotFather</strong>, envie <code>/newbot</code> e siga as instruções para obter o Token.</li>
                <li>Inicie uma conversa com o seu próprio bot (clique em "Começar" ou envie <code>/start</code> nele).</li>
                <li>Fale com o <strong>@userinfobot</strong> para descobrir o seu <strong>Chat ID</strong> numérico.</li>
                <li>Cole o Token e o Chat ID nos campos acima e clique em <strong>"Testar Conexão com Telegram"</strong>!</li>
              </ol>
            </div>
          </div>

          {/* Trigger Toggles */}
          <div className="p-5 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Bell className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              Eventos que Disparam Notificações
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
                <CustomCheckbox
                  className="w-full"
                  checked={settings.events.onNewLead}
                  onChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      events: { ...prev.events, onNewLead: checked },
                    }))
                  }
                  label={<strong className="text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-indigo-500" /> Novo Lead Cadastrado (Etapa 2)</strong>}
                  description={
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Notifica com nome, WhatsApp, datas e valor assim que o lead preenche o formulário.
                    </span>
                  }
                />
              </div>

              <div className="p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
                <CustomCheckbox
                  className="w-full"
                  checked={settings.events.onReceiptUploaded}
                  onChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      events: { ...prev.events, onReceiptUploaded: checked },
                    }))
                  }
                  label={<strong className="text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5 text-emerald-500" /> Comprovante de Pagamento Anexado (Etapa 3)</strong>}
                  description={
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Alerta urgente com detalhes para você conferir o PIX ou transação no seu banco.
                    </span>
                  }
                />
              </div>

              <div className="p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
                <CustomCheckbox
                  className="w-full"
                  checked={settings.events.onBookingConfirmed}
                  onChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      events: { ...prev.events, onBookingConfirmed: checked },
                    }))
                  }
                  label={<strong className="text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Reserva Confirmada & Aprovada</strong>}
                  description={
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Envia confirmação oficial com a senha da fechadura eletrônica liberada.
                    </span>
                  }
                />
              </div>

              <div className="p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
                <CustomCheckbox
                  className="w-full"
                  checked={settings.events.onCheckInReminder}
                  onChange={(checked) =>
                    setSettings((prev) => ({
                      ...prev,
                      events: { ...prev.events, onCheckInReminder: checked },
                    }))
                  }
                  label={<strong className="text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><DoorOpen className="w-3.5 h-3.5 text-amber-500" /> Entradas e Saídas (Check-in / Check-out)</strong>}
                  description={
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Lembretes diários das casas com chegadas e partidas previstas.
                    </span>
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Notification Logs */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-sky-500" />
              Histórico de Disparos ({notificationLogs.length})
            </h3>
            {notificationLogs.length > 0 && (
              <button
                onClick={clearNotificationLogs}
                className="text-[11px] text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
              >
                Limpar Logs
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-xs max-h-[520px] overflow-y-auto space-y-2.5">
            {notificationLogs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <Bell className="w-6 h-6 mx-auto mb-2 opacity-30" />
                Nenhuma notificação enviada ainda.
                <div className="text-[11px] text-slate-400 mt-1">
                  Clique em "Testar Conexão com Telegram" para disparar o primeiro teste.
                </div>
              </div>
            ) : (
              notificationLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{log.type}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        log.status === 'sent'
                          ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400'
                          : log.status === 'simulated'
                          ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-400'
                          : 'bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-400'
                      }`}
                    >
                      {log.status === 'sent' ? 'Entregue' : log.status === 'simulated' ? 'Modo Espera' : 'Falha'}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-snug">{log.message}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                    <span>{new Date(log.timestamp).toLocaleTimeString('pt-BR')}</span>
                    {log.details && <span className="truncate max-w-[140px] text-red-400">{log.details}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      <ConfirmModal
        isOpen={showSaveConfirm}
        title="Confirmar Alterações do Telegram?"
        description="As configurações do bot, destinatários e eventos de notificação serão salvas e sincronizadas."
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        variant="brand"
        onConfirm={() => {
          setShowSaveConfirm(false);
          handleSave();
        }}
        onCancel={() => setShowSaveConfirm(false)}
      />
    </div>
  );
};
