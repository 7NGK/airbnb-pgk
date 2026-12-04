import React, { useState } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  FileText,
  Calendar,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Upload,
  Send,
  Eye,
  Trash2,
  Save,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BookingStatus, LeadBooking, PaymentMethod, PaymentStatus } from '../../types';
import { ConfirmModal } from '../ui/ConfirmModal';
import { CustomSelect } from '../ui/CustomSelect';

interface LeadEditorModalProps {
  lead: LeadBooking;
  isOpen: boolean;
  onClose: () => void;
}

export const LeadEditorModal: React.FC<LeadEditorModalProps> = ({
  lead,
  isOpen,
  onClose,
}) => {
  const { updateLeadBooking, deleteLeadBooking, approveBooking, houses } = useApp();

  // Form states for all editable fields
  const [fullName, setFullName] = useState(lead.lead.fullName);
  const [cpf, setCpf] = useState(lead.lead.cpf);
  const [whatsapp, setWhatsapp] = useState(lead.lead.whatsapp);
  const [email, setEmail] = useState(lead.lead.email);
  const [specialRequests, setSpecialRequests] = useState(lead.lead.specialRequests || '');

  const [checkIn, setCheckIn] = useState(lead.dates.checkIn);
  const [checkOut, setCheckOut] = useState(lead.dates.checkOut);
  const [guests, setGuests] = useState(lead.dates.guests);

  const [pricePerNight, setPricePerNight] = useState(lead.pricing.pricePerNight);
  const [cleaningFee, setCleaningFee] = useState(lead.pricing.cleaningFee);
  const [serviceFee, setServiceFee] = useState(lead.pricing.serviceFee);
  const [discount, setDiscount] = useState(lead.pricing.discount || 0);

  const [bookingStatus, setBookingStatus] = useState<BookingStatus>(lead.status);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(lead.paymentStatus);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(lead.payment.method);
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>(lead.payment.receiptUrl);
  const [adminNotes, setAdminNotes] = useState(lead.adminNotes || '');

  const [isSaving, setIsSaving] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  if (!isOpen) return null;

  // Calculated nights and total
  const dIn = new Date(checkIn);
  const dOut = new Date(checkOut);
  const diffTime = Math.abs(dOut.getTime() - dIn.getTime());
  const calculatedNights = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const subtotal = pricePerNight * calculatedNights;
  const grandTotal = Math.max(0, subtotal + cleaningFee + serviceFee - discount);

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateLeadBooking(lead.id, {
        lead: {
          ...lead.lead,
          fullName,
          cpf,
          whatsapp,
          email,
          specialRequests,
        },
        dates: {
          checkIn,
          checkOut,
          nights: calculatedNights,
          guests,
        },
        pricing: {
          pricePerNight,
          subtotal,
          cleaningFee,
          serviceFee,
          discount,
          total: grandTotal,
        },
        status: bookingStatus,
        paymentStatus,
        payment: {
          ...lead.payment,
          method: paymentMethod,
          receiptUrl,
        },
        adminNotes,
      });

      setActionFeedback('Dados da reserva atualizados com sucesso!');
      setTimeout(() => {
        setActionFeedback(null);
        onClose();
      }, 1000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async () => {
    setIsSaving(true);
    try {
      const res = await approveBooking(lead.id);
      setActionFeedback(res.message);
      setBookingStatus('confirmada');
      setPaymentStatus('pago');
      setTimeout(() => {
        setActionFeedback(null);
        onClose();
      }, 1500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-slate-900 text-white shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/20 font-bold">
                #{lead.id}
              </span>
              <h2 className="text-base font-bold">
                Gerenciar e Editar Lead & Reserva
              </h2>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              {lead.houseTitle} · Criado em {new Date(lead.createdAt).toLocaleDateString('pt-BR')}
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Feedback Alert */}
        {actionFeedback && (
          <div className="px-6 py-2.5 bg-emerald-500 text-white text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{actionFeedback}</span>
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm text-gray-800">
          {/* Status Controls Strip */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Etapa / Status da Reserva:
              </label>
              <CustomSelect
                size="sm"
                value={bookingStatus}
                onChange={(val) => setBookingStatus(val as BookingStatus)}
                options={[
                  { value: 'lead_iniciado', label: 'Lead Iniciado (Dados Preenchidos)' },
                  { value: 'aguardando_pagamento', label: 'Aguardando Pagamento' },
                  { value: 'em_analise', label: 'Em Análise de Comprovante' },
                  { value: 'confirmada', label: 'Confirmada & Aprovada (Voucher Liberado)' },
                  { value: 'cancelada', label: 'Cancelada' },
                  { value: 'concluida', label: 'Concluída (Estadia Finalizada)' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Status do Pagamento:
              </label>
              <CustomSelect
                size="sm"
                value={paymentStatus}
                onChange={(val) => setPaymentStatus(val as PaymentStatus)}
                options={[
                  { value: 'pendente', label: 'Pendente' },
                  { value: 'em_analise', label: 'Em Análise' },
                  { value: 'pago', label: 'Pago e Compensado' },
                  { value: 'recusado', label: 'Recusado' },
                  { value: 'estornado', label: 'Estornado' },
                ]}
              />
            </div>
          </div>

          {/* Section 1: Lead Personal Data */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              1. Informações do Hóspede (Lead)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nome Completo</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">CPF / Documento</label>
                <input
                  type="text"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">WhatsApp / Telefone</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">E-mail</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white outline-none"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Observações do Cliente</label>
              <textarea
                rows={2}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:bg-white outline-none resize-none"
              />
            </div>
          </div>

          {/* Section 2: Dates & Guests */}
          <div className="pt-2 border-t border-gray-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              2. Datas e Hóspedes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Check-in</label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Check-out</label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Qtd Hóspedes ({calculatedNights} noites)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Financials & Pricing */}
          <div className="pt-2 border-t border-gray-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" />
              3. Valores e Cobrança
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Valor Diária (R$)</label>
                <input
                  type="number"
                  value={pricePerNight}
                  onChange={(e) => setPricePerNight(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Taxa Limpeza (R$)</label>
                <input
                  type="number"
                  value={cleaningFee}
                  onChange={(e) => setCleaningFee(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Taxa Serviço (R$)</label>
                <input
                  type="number"
                  value={serviceFee}
                  onChange={(e) => setServiceFee(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">Desconto (R$)</label>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium text-emerald-700"
                />
              </div>
            </div>

            <div className="mt-3 p-3 bg-slate-900 text-white rounded-xl flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Valor Total Calculado:
              </span>
              <span className="text-lg font-bold font-mono text-emerald-400">
                R$ {grandTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Section 4: Receipt & Payment Method */}
          <div className="pt-2 border-t border-gray-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              4. Comprovante de Pagamento & Método
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Método de Pagamento Escolhido:
                </label>
                <CustomSelect
                  size="sm"
                  value={paymentMethod}
                  onChange={(val) => setPaymentMethod(val as PaymentMethod)}
                  options={[
                    { value: 'uniaopay', label: 'União 7 Pay (PIX Automático)' },
                    { value: 'elitepay', label: 'Elite PAYbr (PIX Automático)' },
                    { value: 'pix', label: 'PIX (Transferência Instantânea)' },
                    { value: 'cartao', label: 'Cartão de Crédito' },
                    { value: 'transferencia', label: 'Transferência Bancária / TED' },
                  ]}
                />

                <div className="mt-3">
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Notas Internas do Admin:
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Adicione anotações confidenciais sobre este lead..."
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs outline-none resize-none"
                  />
                </div>
              </div>

              {/* Receipt Image Box */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Foto do Comprovante:
                </label>
                {receiptUrl ? (
                  <div className="relative border border-slate-300 rounded-xl overflow-hidden bg-slate-900 p-2 flex flex-col items-center justify-center">
                    <img
                      src={receiptUrl}
                      alt="Comprovante"
                      className="max-h-44 object-contain rounded"
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <a
                        href={receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white rounded text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Abrir Original</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setReceiptUrl(undefined)}
                        className="px-2.5 py-1 bg-red-600/80 hover:bg-red-700 text-white rounded text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remover</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-44 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors p-3 text-center">
                    <Upload className="w-6 h-6 text-gray-400 mb-1" />
                    <span className="text-xs font-bold text-gray-700">Nenhum comprovante anexado</span>
                    <span className="text-[10px] text-gray-400">Clique para fazer upload manual</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReceiptUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleDelete}
            className="text-xs text-red-600 hover:text-red-700 font-bold flex items-center gap-1 px-3 py-2 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Excluir Lead</span>
          </button>

          <div className="flex items-center gap-2.5">
            {bookingStatus !== 'confirmada' && (
              <button
                type="button"
                onClick={handleApprove}
                disabled={isSaving}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Aprovar & Notificar Telegram</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSaveConfirm(true)}
              disabled={isSaving}
              className="px-5 py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showSaveConfirm}
        title="Confirmar Alterações da Reserva?"
        description={`Os dados, valores e status da reserva #${lead.id} serão atualizados e sincronizados.`}
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        variant="brand"
        onConfirm={() => {
          setShowSaveConfirm(false);
          handleSave();
        }}
        onCancel={() => setShowSaveConfirm(false)}
      />

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Excluir Reserva / Lead"
        description={`Tem certeza que deseja excluir a reserva #${lead.id} (${lead.lead.fullName})? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir Reserva"
        variant="danger"
        onConfirm={() => {
          deleteLeadBooking(lead.id);
          setShowDeleteConfirm(false);
          onClose();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};
