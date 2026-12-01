import React, { useEffect, useState } from 'react';
import {
  QrCode,
  CreditCard,
  Building,
  Upload,
  Check,
  Save,
  CheckCircle2,
  Copy,
  Info,
  Shield,
  Eye,
  Zap,
  Key,
  ExternalLink,
  AlertCircle,
  Clock,
  KeyRound,
  Lock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentMethod, PaymentSettings } from '../../types';
import { createUniaoPayPix } from '../../services/uniaoPayService';
import { findNextAvailableDates } from '../../utils/bookingIntelligence';
import { CustomCheckbox } from '../ui/CustomCheckbox';
import { CustomSelect } from '../ui/CustomSelect';

export const PaymentsPanel: React.FC = () => {
  const { paymentSettings, updatePaymentSettings, houses, selectedHouseId, leads } = useApp();
  const [settings, setSettings] = useState<PaymentSettings>(paymentSettings);

  useEffect(() => {
    setSettings(paymentSettings);
  }, [paymentSettings]);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [testingUniaoPay, setTestingUniaoPay] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; data?: any } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Interactive 100% Real Final-Step Preview State
  const [previewStep, setPreviewStep] = useState<3 | 4>(3);
  const [previewMethod, setPreviewMethod] = useState<PaymentMethod>('uniaopay');
  const [previewVoucherConfirmed, setPreviewVoucherConfirmed] = useState(true);
  const [previewCopied, setPreviewCopied] = useState(false);

  const activeHouse = houses.find((h) => h.id === selectedHouseId) || houses[0];
  const previewNights = Math.max(3, activeHouse?.pricing.minNights || 2);
  const previewDates = activeHouse
    ? findNextAvailableDates(activeHouse.id, leads, previewNights)
    : { checkIn: '2026-12-05', checkOut: '2026-12-08' };
  const previewSubtotal = (activeHouse?.pricing.pricePerNight || 1200) * previewNights;
  const previewCleaning = activeHouse?.pricing.cleaningFee || 280;
  const previewService = Math.round(previewSubtotal * (activeHouse?.pricing.serviceFeeRate || 0.05));
  const previewTotal = previewSubtotal + previewCleaning + previewService;

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result) {
        setSettings((prev) => ({
          ...prev,
          pix: {
            ...prev.pix,
            qrCodeImageUrl: reader.result as string,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    updatePaymentSettings(settings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Formas de Pagamento & Checkout
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure suas chaves PIX, anexe a foto do seu QR Code oficial e personalize as regras de recebimento.
          </p>
        </div>

        <button
          onClick={handleSave}
          className="px-5 py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          {savedSuccess ? <Check className="w-4 h-4 text-white" /> : <Save className="w-4 h-4" />}
          <span>{savedSuccess ? 'Configurações Salvas!' : 'Salvar Formas de Pagamento'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Form Settings (2 cols on lg) */}
        <div className="lg:col-span-2 space-y-6">
          {/* UNIÃO 7 PAY SECTION (GATEWAY OFICIAL) */}
          <div className="p-5 bg-gradient-to-br from-white via-pink-50/30 to-slate-50 dark:from-[#131c2e] dark:via-[#1c1528] dark:to-[#131c2e] rounded-2xl border-2 border-pink-200/80 dark:border-[#E61E4D]/35 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#E61E4D] to-[#FF5A5F] text-white flex items-center justify-center shadow-md shadow-pink-500/20">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">União 7 Pay (Gateway PIX Oficial)</h3>
                    <span className="text-[10px] font-bold uppercase bg-pink-100 dark:bg-[#E61E4D]/20 text-[#E61E4D] dark:text-pink-300 px-2 py-0.5 rounded-full">
                      API Ativa
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cobranças PIX automatizadas com Copia e Cola, QR Code e Webhook
                  </span>
                </div>
              </div>

              <CustomCheckbox
                checked={settings.uniaoPay?.enabled ?? true}
                onChange={(checked) =>
                  setSettings((prev) => ({
                    ...prev,
                    uniaoPay: { ...(prev.uniaoPay || {}), enabled: checked } as any,
                  }))
                }
                label={<span className="text-xs font-bold text-slate-700 dark:text-slate-200">Ativo</span>}
              />
            </div>

            {/* API Key Input */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-[#E61E4D]" />
                  Chave de Autenticação (x-api-key) *
                </label>
                <span className="text-[11px] text-slate-400 font-mono">Endpoint: https://meupagamento.site/api/v1/uniaopay/pix/create</span>
              </div>
              <input
                type="text"
                placeholder="Insira sua x-api-key fornecida pela União 7 Pay..."
                value={settings.uniaoPay?.apiKey || ''}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    uniaoPay: { ...(prev.uniaoPay || {}), apiKey: e.target.value } as any,
                  }))
                }
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-semibold focus:ring-2 focus:ring-[#E61E4D] focus:border-[#E61E4D] outline-none shadow-xs"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                A chave é enviada no cabeçalho <code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-pink-300 px-1.5 py-0.5 rounded font-mono">x-api-key</code> para geração instantânea do PIX de cada reserva.
              </p>
            </div>

            {/* Webhook URL Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                  Webhook URL (Retorno Automático de Pagamento)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const url = settings.uniaoPay?.webhookUrl || `${window.location.origin}/api/webhooks/uniaopay`;
                    navigator.clipboard?.writeText(url);
                    setCopiedWebhook(true);
                    setTimeout(() => setCopiedWebhook(false), 2000);
                  }}
                  className="text-[11px] text-[#E61E4D] dark:text-pink-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedWebhook ? 'URL Copiada!' : 'Copiar URL do Webhook'}</span>
                </button>
              </div>
              <input
                type="text"
                placeholder={`${window.location.origin}/api/webhooks/uniaopay`}
                value={settings.uniaoPay?.webhookUrl || ''}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    uniaoPay: { ...(prev.uniaoPay || {}), webhookUrl: e.target.value } as any,
                  }))
                }
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#E61E4D] focus:border-[#E61E4D] outline-none shadow-xs"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Configure esta URL no seu painel ou via comando <code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-pink-300 px-1.5 py-0.5 rounded font-mono">/set_webhook</code> para aprovação automática instantânea quando o cliente pagar.
              </p>
            </div>

            {/* Test Connection Button */}
            <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-pink-100 dark:border-slate-800">
              <button
                type="button"
                disabled={testingUniaoPay}
                onClick={async () => {
                  setTestingUniaoPay(true);
                  setTestResult(null);
                  try {
                    const res = await createUniaoPayPix({
                      apiKey: settings.uniaoPay?.apiKey || '',
                      amount: 1.0,
                      description: 'Teste de Conexão União 7 Pay',
                      external_id: `test_${Date.now()}`,
                      webhook_url: settings.uniaoPay?.webhookUrl,
                    });
                    if (res.success) {
                      setTestResult({
                        success: true,
                        message: `PIX teste gerado com sucesso! Transação: ${res.transaction_id}`,
                        data: res,
                      });
                    } else {
                      setTestResult({
                        success: false,
                        message: res.error || 'Não foi possível validar as credenciais.',
                      });
                    }
                  } catch (err: any) {
                    setTestResult({
                      success: false,
                      message: err.message || 'Erro ao conectar à API União 7 Pay',
                    });
                  } finally {
                    setTestingUniaoPay(false);
                  }
                }}
                className="px-4 py-2 bg-gradient-to-r from-pink-600 to-[#E61E4D] hover:brightness-105 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{testingUniaoPay ? 'Validando na União 7 Pay...' : 'Testar Integração União 7 Pay'}</span>
              </button>

              <CustomCheckbox
                checked={settings.uniaoPay?.autoApproveOnWebhook ?? true}
                onChange={(checked) =>
                  setSettings((prev) => ({
                    ...prev,
                    uniaoPay: { ...(prev.uniaoPay || {}), autoApproveOnWebhook: checked } as any,
                  }))
                }
                label={
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Aprovar reserva automaticamente ao receber webhook
                  </span>
                }
              />
            </div>

            {/* Test Feedback Result */}
            {testResult && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                  testResult.success
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <strong className="block font-bold">{testResult.message}</strong>
                  {testResult.data?.pix_code && (
                    <span className="text-[10px] font-mono text-emerald-700 truncate block mt-0.5">
                      Pix: {testResult.data.pix_code.slice(0, 40)}...
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* PIX SECTION */}
          <div className="p-5 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pagamento via PIX (Recomendado)</h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Compensação instantânea com comprovante</span>
                </div>
              </div>

              <CustomCheckbox
                checked={settings.pix.enabled}
                onChange={(checked) =>
                  setSettings((prev) => ({
                    ...prev,
                    pix: { ...prev.pix, enabled: checked },
                  }))
                }
                label={<span className="text-xs font-bold text-slate-700 dark:text-slate-200">Ativo</span>}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tipo de Chave PIX</label>
                <CustomSelect
                  value={settings.pix.keyType}
                  onChange={(val) =>
                    setSettings((prev) => ({
                      ...prev,
                      pix: { ...prev.pix, keyType: val as any },
                    }))
                  }
                  options={[
                    { value: 'cnpj', label: 'CNPJ' },
                    { value: 'cpf', label: 'CPF' },
                    { value: 'email', label: 'E-mail' },
                    { value: 'phone', label: 'Telefone / Celular' },
                    { value: 'random', label: 'Chave Aleatória (EVP)' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Chave PIX Oficial *</label>
                <input
                  type="text"
                  value={settings.pix.pixKey}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      pix: { ...prev.pix, pixKey: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-[#E61E4D] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nome do Beneficiário / Titular</label>
                <input
                  type="text"
                  value={settings.pix.beneficiaryName}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      pix: { ...prev.pix, beneficiaryName: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-[#E61E4D] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Cidade da Conta</label>
                <input
                  type="text"
                  value={settings.pix.city}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      pix: { ...prev.pix, city: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-[#E61E4D] outline-none"
                />
              </div>
            </div>

            {/* QR Code Photo Upload */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-24 h-24 bg-white border border-slate-200 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                {settings.pix.qrCodeImageUrl ? (
                  <img
                    src={settings.pix.qrCodeImageUrl}
                    alt="QR Code"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-10 h-10 text-slate-400" />
                )}
              </div>

              <div className="flex-1 text-center sm:text-left">
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Foto do QR Code do seu Banco
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-2">
                  Anexe a imagem do QR Code gerada pelo aplicativo do seu banco para o cliente escanear.
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                  <span>Anexar Imagem do QR Code</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Código PIX Copia e Cola (Payload)</label>
              <textarea
                rows={2}
                value={settings.pix.copyPasteCode || ''}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    pix: { ...prev.pix, copyPasteCode: e.target.value },
                  }))
                }
                placeholder="00020126580014br.gov.bcb.pix0136..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono resize-none focus:ring-2 focus:ring-[#E61E4D] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Instruções para o Cliente</label>
              <textarea
                rows={2}
                value={settings.pix.instructions}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    pix: { ...prev.pix, instructions: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-[#E61E4D] outline-none"
              />
            </div>
          </div>

          {/* CREDIT CARD SECTION */}
          <div className="p-5 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Cartão de Crédito</h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Parcelamento em até 12x</span>
                </div>
              </div>

              <CustomCheckbox
                checked={settings.creditCard.enabled}
                onChange={(checked) =>
                  setSettings((prev) => ({
                    ...prev,
                    creditCard: { ...prev.creditCard, enabled: checked },
                  }))
                }
                label={<span className="text-xs font-bold text-slate-700 dark:text-slate-200">Ativo</span>}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Número Máximo de Parcelas</label>
                <CustomSelect
                  value={String(settings.creditCard.maxInstallments)}
                  onChange={(val) =>
                    setSettings((prev) => ({
                      ...prev,
                      creditCard: { ...prev.creditCard, maxInstallments: Number(val) },
                    }))
                  }
                  options={[
                    { value: '1', label: '1x (À vista)' },
                    { value: '3', label: 'Até 3x' },
                    { value: '6', label: 'Até 6x' },
                    { value: '10', label: 'Até 10x' },
                    { value: '12', label: 'Até 12x' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Parcelas Sem Juros</label>
                <CustomSelect
                  value={String(settings.creditCard.interestFreeInstallments)}
                  onChange={(val) =>
                    setSettings((prev) => ({
                      ...prev,
                      creditCard: { ...prev.creditCard, interestFreeInstallments: Number(val) },
                    }))
                  }
                  options={[
                    { value: '1', label: '1x sem juros' },
                    { value: '2', label: '2x sem juros' },
                    { value: '3', label: '3x sem juros' },
                    { value: '6', label: '6x sem juros' },
                    { value: '12', label: '12x sem juros' },
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Instruções do Cartão</label>
              <textarea
                rows={2}
                value={settings.creditCard.instructions}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    creditCard: { ...prev.creditCard, instructions: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-[#E61E4D] outline-none"
              />
            </div>
          </div>

          {/* GENERAL CHECKOUT RULE */}
          <div className="p-4 bg-slate-900 text-white rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="text-xs font-bold">Exigir Comprovante de Pagamento Obrigatório</div>
                <div className="text-[11px] text-slate-300">
                  O cliente só poderá finalizar a reserva após anexar a foto ou comprovante do PIX.
                </div>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireReceipt}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    requireReceipt: e.target.checked,
                  }))
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>
        </div>

        {/* Right Column: Advanced 100% Real Client Preview (Step 3 & Step 4) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-[#E61E4D]" />
              Preview Real do Lead
            </h3>
            <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setPreviewStep(3)}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  previewStep === 3
                    ? 'bg-white dark:bg-[#131c2e] text-[#E61E4D] shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                3. Pagamento
              </button>
              <button
                type="button"
                onClick={() => setPreviewStep(4)}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  previewStep === 4
                    ? 'bg-white dark:bg-[#131c2e] text-[#E61E4D] shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                4. Voucher
              </button>
            </div>
          </div>

          {/* Mobile Checkout Frame Mirroring BookingFlowModal */}
          <div className="bg-white text-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-xl text-xs">
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-white">
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-900 leading-tight">
                  {previewStep === 3 ? '3. Pagamento Seguro' : '4. Confirmação & Voucher'}
                </div>
                <div className="text-[11px] text-gray-500 truncate font-medium">
                  {activeHouse?.title || 'Imóvel Selecionado'}
                </div>
              </div>
              <span className="text-[11px] font-bold text-slate-500 shrink-0">{previewStep}/4</span>
            </div>

            {/* Animated Progress Bar */}
            <div className="w-full bg-gray-100 h-1.5">
              <div
                className="h-full bg-gradient-to-r from-[#E61E4D] via-[#FF385C] to-[#D70466] transition-all duration-300"
                style={{ width: previewStep === 3 ? '75%' : '100%' }}
              />
            </div>

            <div className="px-4 py-1.5 bg-slate-50 border-b border-gray-100 flex items-center justify-between text-[10px] text-gray-500 font-medium">
              <span>Progresso da Reserva:</span>
              <strong className="text-[#E61E4D] font-bold">
                {previewStep === 3 ? '75% concluído' : '100% concluído'}
              </strong>
            </div>

            {/* Step 3 Preview */}
            {previewStep === 3 ? (
              <div className="p-4 space-y-3.5">
                {/* 3-Method Selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMethod('uniaopay')}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-center transition-all cursor-pointer ${
                      previewMethod === 'uniaopay'
                        ? 'border-[#E61E4D] bg-pink-50/60 text-[#E61E4D] font-bold'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    } ${!settings.uniaoPay?.enabled ? 'opacity-40' : ''}`}
                  >
                    <Zap className="w-4 h-4 text-[#E61E4D]" />
                    <span className="text-[10px] leading-tight">União 7 Pay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewMethod('pix')}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-center transition-all cursor-pointer ${
                      previewMethod === 'pix'
                        ? 'border-[#E61E4D] bg-pink-50/60 text-[#E61E4D] font-bold'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    } ${!settings.pix.enabled ? 'opacity-40' : ''}`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span className="text-[10px] leading-tight">PIX Manual</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewMethod('cartao')}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-center transition-all cursor-pointer ${
                      previewMethod === 'cartao'
                        ? 'border-[#E61E4D] bg-pink-50/60 text-[#E61E4D] font-bold'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    } ${!settings.creditCard.enabled ? 'opacity-40' : ''}`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span className="text-[10px] leading-tight">Cartão</span>
                  </button>
                </div>

                {/* Method Body */}
                {previewMethod === 'uniaopay' && (
                  <div className="p-3 bg-gradient-to-b from-pink-50/50 to-slate-50 border border-pink-200 rounded-2xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gray-900 uppercase flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-[#E61E4D]" />
                        União 7 Pay Oficial
                      </span>
                      <span className="text-xs font-extrabold text-[#E61E4D] font-mono">
                        R$ {previewTotal.toLocaleString('pt-BR')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] bg-white p-2 rounded-lg border border-gray-200 text-gray-500">
                      <span>Estadia ({previewNights} noites):</span>
                      <strong className="font-mono text-gray-800">
                        {previewDates.checkIn} → {previewDates.checkOut}
                      </strong>
                    </div>

                    <div className="flex flex-col items-center justify-center p-2.5 bg-white rounded-xl border border-gray-200">
                      {testResult?.data?.qr_base64 ? (
                        <img
                          src={testResult.data.qr_base64}
                          alt="QR Code União 7 Pay"
                          className="w-28 h-28 object-contain"
                        />
                      ) : (
                        <div className="w-28 h-28 border-2 border-dashed border-[#E61E4D]/40 rounded-xl flex flex-col items-center justify-center p-2 text-center bg-pink-50/30">
                          <QrCode className="w-10 h-10 text-[#E61E4D] mb-1" />
                          <span className="text-[10px] font-bold text-gray-900">QR Code PIX Dinâmico</span>
                        </div>
                      )}
                      <span className="text-[10px] text-gray-400 mt-1.5">
                        {settings.uniaoPay?.apiKey ? 'Chave x-api-key configurada' : 'Configure sua x-api-key ao lado'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const code = testResult?.data?.pix_code || settings.pix.copyPasteCode || settings.pix.pixKey;
                        if (code) {
                          navigator.clipboard?.writeText(code);
                          setPreviewCopied(true);
                          setTimeout(() => setPreviewCopied(false), 1800);
                        }
                      }}
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {previewCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{previewCopied ? 'Copiado!' : 'Copiar Código PIX'}</span>
                    </button>
                  </div>
                )}

                {previewMethod === 'pix' && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2.5">
                    <div className="flex items-center justify-between font-bold text-emerald-900">
                      <span className="flex items-center gap-1 text-[11px]">
                        <QrCode className="w-3.5 h-3.5" />
                        PIX Manual ({settings.pix.keyType.toUpperCase()})
                      </span>
                      <span className="font-mono">R$ {previewTotal.toLocaleString('pt-BR')}</span>
                    </div>

                    <div className="p-2 bg-white rounded-lg border border-emerald-300 text-[11px] flex justify-between items-center gap-2">
                      <span className="font-mono font-bold truncate">{settings.pix.pixKey}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(settings.pix.pixKey);
                          setPreviewCopied(true);
                          setTimeout(() => setPreviewCopied(false), 1800);
                        }}
                        className="text-[10px] bg-emerald-700 text-white px-2 py-0.5 rounded font-bold shrink-0 cursor-pointer"
                      >
                        {previewCopied ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>

                    <div className="text-[10px] text-gray-600">
                      <div><strong>Beneficiário:</strong> {settings.pix.beneficiaryName}</div>
                      <div><strong>Cidade:</strong> {settings.pix.city}</div>
                    </div>

                    {settings.pix.qrCodeImageUrl && (
                      <div className="w-24 h-24 bg-white mx-auto rounded-lg border border-emerald-200 p-1 flex items-center justify-center">
                        <img
                          src={settings.pix.qrCodeImageUrl}
                          alt="QR Code"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                )}

                {previewMethod === 'cartao' && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between font-bold text-gray-900">
                      <span className="text-[11px] flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                        Parcelamento Real
                      </span>
                      <span className="font-mono text-[#E61E4D]">R$ {previewTotal.toLocaleString('pt-BR')}</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg border border-gray-200 text-[11px] font-medium text-gray-700">
                      Até {settings.creditCard.maxInstallments}x ·{' '}
                      <strong className="text-emerald-700">
                        {settings.creditCard.interestFreeInstallments}x de R${' '}
                        {(previewTotal / Math.max(1, settings.creditCard.interestFreeInstallments)).toFixed(2).replace('.', ',')} sem juros
                      </strong>
                    </div>
                    <p className="text-[10px] text-gray-500">{settings.creditCard.instructions}</p>
                  </div>
                )}

                {/* Receipt Upload Indicator */}
                <div className="p-2.5 bg-slate-50 border border-dashed border-slate-300 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#E61E4D]" />
                    <span className="font-bold text-[11px] text-slate-700">Comprovante</span>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      settings.requireReceipt && previewMethod !== 'uniaopay'
                        ? 'bg-pink-100 text-[#E61E4D]'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {previewMethod === 'uniaopay'
                      ? 'Webhook Automático'
                      : settings.requireReceipt
                      ? 'Obrigatório'
                      : 'Opcional'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewStep(4)}
                  className="w-full py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span>Confirmar Pagamento e Ver Voucher</span>
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              /* Step 4 Preview: Real Voucher & Lock Credentials */
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-gray-400">Simular Status:</span>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setPreviewVoucherConfirmed(false)}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        !previewVoucherConfirmed ? 'bg-amber-500 text-white' : 'text-gray-500'
                      }`}
                    >
                      Em Análise
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewVoucherConfirmed(true)}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        previewVoucherConfirmed ? 'bg-emerald-600 text-white' : 'text-gray-500'
                      }`}
                    >
                      Aprovada
                    </button>
                  </div>
                </div>

                {previewVoucherConfirmed ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-emerald-900">
                      <strong className="block">Reserva Confirmada!</strong>
                      Voucher oficial e fechadura eletrônica liberados.
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-amber-900">
                      <strong className="block">Pagamento em Verificação</strong>
                      A senha da fechadura será liberada após aprovação.
                    </div>
                  </div>
                )}

                <div className="border border-gray-200 rounded-2xl overflow-hidden">
                  <div className="bg-[#222222] text-white p-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="text-[9px] uppercase tracking-wider text-gray-400">Voucher Oficial</div>
                      <div className="text-xs font-bold truncate">{activeHouse?.title}</div>
                    </div>
                    <span className="font-mono font-bold text-[11px] text-[#FF5A5F] shrink-0">
                      R$ {previewTotal.toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <div className="p-3 space-y-2.5 bg-white">
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div className="p-2 bg-gray-50 rounded-lg">
                        <span className="text-gray-400 uppercase block font-bold">Check-in</span>
                        <strong className="text-gray-900">{previewDates.checkIn}</strong>
                        <span className="block text-gray-500">após {activeHouse?.houseRules.checkInTime}</span>
                      </div>
                      <div className="p-2 bg-gray-50 rounded-lg">
                        <span className="text-gray-400 uppercase block font-bold">Check-out</span>
                        <strong className="text-gray-900">{previewDates.checkOut}</strong>
                        <span className="block text-gray-500">até {activeHouse?.houseRules.checkOutTime}</span>
                      </div>
                    </div>

                    {previewVoucherConfirmed ? (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1.5 text-[11px]">
                        <div className="flex items-center gap-1 font-bold text-emerald-900">
                          <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Acesso Digital Liberado</span>
                        </div>
                        <div className="flex justify-between bg-white px-2 py-1 rounded border border-emerald-200">
                          <span className="text-gray-500">Fechadura:</span>
                          <strong className="font-mono text-emerald-800">
                            {activeHouse?.checkInSecret.lockPassword || '—'}
                          </strong>
                        </div>
                        <div className="flex justify-between bg-white px-2 py-1 rounded border border-emerald-200">
                          <span className="text-gray-500">Wi-Fi:</span>
                          <strong className="font-mono text-gray-800 truncate max-w-[130px]">
                            {activeHouse?.checkInSecret.wifiNetwork || '—'}
                          </strong>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-center text-gray-500 text-[10px] space-y-1">
                        <Lock className="w-4 h-4 mx-auto text-gray-400" />
                        <div className="font-bold text-gray-700">Fechadura Bloqueada</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
