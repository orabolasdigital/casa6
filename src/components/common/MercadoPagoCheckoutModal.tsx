/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Modal Oficial de Checkout Transparente Mercado Pago (Checkout Bricks @mercadopago/sdk-react)
 * 
 * Design Atualizado:
 * - Cantos Retos e Sóbrios (rounded-sm)
 * - Tipografia Sóbria e Legível (font-sans)
 * - Cores Oficiais da Casa 6
 * - Apenas Pix e Cartão de Crédito (Boleto Ocultado)
 * - Golden Rule of React Hooks: Todos os hooks no topo antes de qualquer condicional
 * - Tokenização direta no navegador via Payment Brick (PCI-DSS Compliant)
 * - Anti-Fraude com recálculo obrigatório de valor no backend
 * - Geração de Voucher Único (C6<YY><MM><DD>-<3primeirosCPF>)
 * - Bônus de 1ª Compra registrado
 * - Tríplice Confirmação: Síncrona + Webhook HMAC-SHA256 + Polling Ativo a cada 3s
 * - Validação estrita de CPF com algoritmo dos 11 dígitos da Receita Federal
 * - Disparo de Mensagem Oficial no WhatsApp
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  CheckCircle,
  ShieldCheck,
  Copy,
  Check,
  Lock,
  ArrowRight,
  ArrowLeft,
  Truck,
  Sparkles,
  MessageCircle,
  ExternalLink,
  Loader2,
  Gift,
  AlertCircle,
  CreditCard,
  QrCode
} from 'lucide-react';
import {
  createOrderRecord,
  saveCustomerRecord,
  validateCPF,
  generateVoucherCode,
  CustomerRecord
} from '../../services/mercadopago';
import {
  encryptCardWithPagBank,
  createPagBankOrder,
  checkPagBankOrderStatus,
  calculatePagBankInstallments,
  PagBankInstallmentPlan
} from '../../services/pagbank';
import {
  sanitizeName,
  validateName,
  formatWhatsAppNumber,
  validateWhatsAppNumber,
  validateEmailAddress,
  lookupCRMContactByEmail,
  saveCRMContactRecord
} from '../../services/formValidation';
import { getCRMContactsList, saveCRMContactDetail } from '../../services/crmService';
import { getEmailAutomationSettings } from '../../services/adminConfigService';
import { enqueueAndDispatchEmails } from '../../services/emailAutomationService';
import { saveAppointmentItem } from '../../services/agendaService';
import { recordSitePurchaseInCashflow } from '../../services/cashflowService';
import { SITE_CONFIG } from '../../config/site';
import { BirthData, ShippingAddress } from '../../types';
import { AstralBirthFields } from './AstralBirthFields';
import {
  CouponItem,
  validateCouponCode,
  recordCouponUsage,
  getCapturedCouponFromUrl,
  normalizeCouponCode
} from '../../services/couponService';

// Modo temporário enquanto o PagBank finaliza a liberação da whitelist de produção:
// O cliente escolhe Pix ou Cartão (1x, 2x ou 3x), cadastra no CRM como "Aguardando Pagamento"
// e solicita o link de pagamento diretamente no WhatsApp da Bianca.
// Para reativar o Checkout Transparente PagBank, basta mudar para false.
const DIRECT_WHATSAPP_PAYMENT_MODE = true;

interface MercadoPagoCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  serviceType: 'bussula' | 'patota' | 'loja' | 'atendimento';
  itemTitle: string;
  amount: number;
  customerData?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    whatsapp?: string;
    cpf?: string;
    birthData?: BirthData;
  };
  onSuccess?: (orderId: string) => void;
}

export const MercadoPagoCheckoutModal: React.FC<MercadoPagoCheckoutModalProps> = ({
  isOpen,
  onClose,
  serviceType,
  itemTitle,
  amount,
  customerData,
  onSuccess
}) => {
  // =========================================================================
  // REGRA DE OURO DOS HOOKS DO REACT:
  // Todos os useState, useEffect, useMemo e useCallback OBRIGATORIAMENTE no topo!
  // NENHUM if (!isOpen) return null; antes dos hooks!
  // =========================================================================

  // 1. Controle de Etapa (1: Identificação, 2: Envio/Dados Astrais, 3: Pagamento, 4: Concluído)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // 2. Etapa 1: Informações Pessoais (SEM CPF)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');

  // 3. Etapa 2 (Lojinha): Endereço de Envio
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [shippingNotes, setShippingNotes] = useState('');
  const [isLoadingCep, setIsLoadingCep] = useState(false);
  const [cepError, setCepError] = useState('');

  // 4. Etapa 2 (Patota Astral / Bússola): Dados Astrais & CPF
  const [cpf, setCpf] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [birthHour, setBirthHour] = useState('');
  const [birthMinute, setBirthMinute] = useState('');
  const [birthCity, setBirthCity] = useState('');
  const [birthState, setBirthState] = useState('');

  // 5. Etapa 3: PagBank Checkout Transparente (PIX e Cartão de Crédito)
  const [pagbankMethod, setPagbankMethod] = useState<'pix' | 'credit_card'>('pix');
  const [cardHolderName, setCardHolderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardInstallments, setCardInstallments] = useState<number>(1);
  const [installmentPlans, setInstallmentPlans] = useState<PagBankInstallmentPlan[]>([]);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [stepError, setStepError] = useState('');

  // 6. Pix Pendente & Polling Redundante
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const [pixQrCode, setPixQrCode] = useState<string>('');
  const [pixQrCodeUrl, setPixQrCodeUrl] = useState<string>('');
  const [copiedPix, setCopiedPix] = useState(false);
  const [isPollingActive, setIsPollingActive] = useState(false);

  // 7. Resultado da Compra Aprovada
  const [confirmedOrderId, setConfirmedOrderId] = useState('');
  const [confirmedVoucher, setConfirmedVoucher] = useState('');
  const [confirmedBonus, setConfirmedBonus] = useState('');

  // 7.0 Cupom de Desconto (aplicável a todos os serviços + auto-aplicado via ?cupom=CODIGO)
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponItem | null>(null);
  const [couponDiscountAmount, setCouponDiscountAmount] = useState(0);
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  const effectiveAmount = Math.max(1, Math.round((amount - couponDiscountAmount) * 100) / 100);

  const handleApplyCoupon = async (codeOverride?: string) => {
    const codeToTest = normalizeCouponCode(codeOverride ?? couponInput);
    if (!codeToTest) {
      setCouponFeedback({ type: 'error', text: 'Digite o código do cupom.' });
      return;
    }
    setIsValidatingCoupon(true);
    setCouponFeedback(null);
    try {
      const res = await validateCouponCode(codeToTest, serviceType, amount);
      if (res.valid && res.coupon) {
        setCouponInput(res.coupon.code);
        setAppliedCoupon(res.coupon);
        setCouponDiscountAmount(res.discountAmount);
        setCouponFeedback({
          type: 'success',
          text: `Cupom ${res.coupon.code} aplicado! Desconto de R$ ${res.discountAmount.toFixed(2).replace('.', ',')}.`
        });
      } else {
        setAppliedCoupon(null);
        setCouponDiscountAmount(0);
        setCouponFeedback({ type: 'error', text: res.error || 'Cupom inválido.' });
      }
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscountAmount(0);
    setCouponInput('');
    setCouponFeedback(null);
  };

  // Fluxo temporário: registra o cliente no CRM com tag "Aguardando Pagamento" e direciona para o WhatsApp da Bianca enviar o link
  const handleRequestPaymentLinkWhatsApp = async () => {
    setStepError('');
    setIsProcessingPayment(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const cleanCpf = cpf.replace(/\D/g, '');
      const orderId = `PED-${Date.now().toString().slice(-6)}`;
      const orderVoucher = generateVoucherCode(cleanCpf || whatsapp.replace(/\D/g, ''));
      const bonusCode = `BEMVINDA-${orderVoucher}`;

      const birthDataPayload: BirthData | undefined = !isLoja
        ? {
            birthDay,
            birthMonth,
            birthYear,
            birthHour,
            birthMinute,
            city: birthCity,
            state: birthState
          }
        : undefined;

      const shippingPayload: ShippingAddress | undefined = isLoja
        ? {
            cep,
            street,
            number,
            complement,
            neighborhood,
            city,
            state
          }
        : undefined;

      const selectedPlan = installmentPlans.find((p) => p.installments === cardInstallments);
      const paymentLabel =
        pagbankMethod === 'pix'
          ? `Pix à vista (R$ ${effectiveAmount.toFixed(2).replace('.', ',')})`
          : cardInstallments === 1
          ? `Cartão de Crédito 1x de R$ ${effectiveAmount.toFixed(2).replace('.', ',')}`
          : selectedPlan
          ? `Cartão de Crédito ${cardInstallments}x de R$ ${(selectedPlan.installmentValueCents / 100).toFixed(2).replace('.', ',')} (total R$ ${(selectedPlan.totalAmountCents / 100).toFixed(2).replace('.', ',')})`
          : `Cartão de Crédito em ${cardInstallments}x (R$ ${effectiveAmount.toFixed(2).replace('.', ',')})`;

      // 1. Salva registro de cliente e pedido pendente
      await saveCustomerRecord({
        id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        fullName,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: cleanEmail,
        whatsapp,
        cpf: cleanCpf,
        shippingAddress: shippingPayload,
        birthData: birthDataPayload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastOrderId: orderId
      });

      await createOrderRecord({
        memberEmail: cleanEmail,
        memberCpf: cleanCpf,
        customerName: fullName,
        whatsapp: whatsapp.replace(/\D/g, ''),
        serviceType,
        itemTitle: appliedCoupon ? `${itemTitle} (Cupom ${appliedCoupon.code})` : itemTitle,
        amount: effectiveAmount,
        paymentMethod: pagbankMethod,
        voucherCode: orderVoucher,
        bonusConsumacao: bonusCode,
        birthData: birthDataPayload,
        shippingAddress: shippingPayload
      });

      if (appliedCoupon && couponDiscountAmount > 0) {
        recordCouponUsage(appliedCoupon.id, couponDiscountAmount).catch(() => {});
      }

      // 2. Salva/atualiza no CRM com tag "Aguardando Pagamento" + tags do produto/serviço
      try {
        const existingContacts = await getCRMContactsList();
        const existingMatch = existingContacts.find(
          (c) => (c.email || '').trim().toLowerCase() === cleanEmail
        );
        const formattedBirthDate =
          birthDataPayload && birthDataPayload.birthDay && birthDataPayload.birthMonth && birthDataPayload.birthYear
            ? `${String(birthDataPayload.birthDay).padStart(2, '0')}/${String(birthDataPayload.birthMonth).padStart(2, '0')}/${birthDataPayload.birthYear}`
            : existingMatch?.dataNascimento || '';
        const formattedBirthTime =
          birthDataPayload && birthDataPayload.birthHour
            ? `${String(birthDataPayload.birthHour).padStart(2, '0')}:${String(birthDataPayload.birthMinute || '00').padStart(2, '0')}`
            : existingMatch?.horarioNascimento || '';

        const siteAutoTags: string[] = ['Origem: Site', 'Aguardando Pagamento'];
        if (serviceType === 'patota') {
          siteAutoTags.push('Patota', 'Patota Astral');
        } else if (serviceType === 'bussula') {
          siteAutoTags.push('Bússola', 'Assinante Bússola', itemTitle);
        } else if (serviceType === 'atendimento') {
          siteAutoTags.push('Mapa Natal', itemTitle);
        } else {
          siteAutoTags.push('Lojinha Casa 6', itemTitle);
        }

        const mergedTags = Array.from(
          new Set([
            ...(existingMatch?.tags || []).filter((t) => t !== 'Pago'),
            ...siteAutoTags
          ].filter(Boolean))
        );

        await saveCRMContactDetail({
          ...(existingMatch || {}),
          id: existingMatch?.id,
          nome: firstName.trim() || existingMatch?.nome || 'Cliente',
          sobrenome: lastName.trim() || existingMatch?.sobrenome || '',
          fullName: fullName || existingMatch?.fullName,
          email: cleanEmail,
          cpf: cleanCpf || existingMatch?.cpf || '',
          whatsapp: whatsapp.trim() || existingMatch?.whatsapp || '',
          cadastro: new Date().toLocaleDateString('pt-BR'),
          dataNascimento: formattedBirthDate,
          horarioNascimento: formattedBirthTime,
          cidade: birthDataPayload?.city || existingMatch?.cidade || '',
          uf: birthDataPayload?.state || existingMatch?.uf || 'SP',
          tags: mergedTags
        });
      } catch (crmErr) {
        console.warn('[CRM Pending Payment Sync Warning]', crmErr);
      }

      // 3. Monta e abre mensagem automática no WhatsApp da Bianca para envio do link de pagamento
      const extraDetails = isLoja
        ? `\n📍 *Endereço de entrega:* ${street}, ${number}${complement ? ` (${complement})` : ''} - ${neighborhood}, ${city}/${state} - CEP ${cep}`
        : birthDataPayload?.birthDay
        ? `\n✨ *Dados Astrais:* ${String(birthDataPayload.birthDay).padStart(2, '0')}/${String(birthDataPayload.birthMonth).padStart(2, '0')}/${birthDataPayload.birthYear} às ${String(birthDataPayload.birthHour || '12').padStart(2, '0')}:${String(birthDataPayload.birthMinute || '00').padStart(2, '0')} — ${birthDataPayload.city}/${birthDataPayload.state}`
        : '';

      const couponLine = appliedCoupon
        ? `\n🏷️ *Cupom aplicado:* ${appliedCoupon.code} (-R$ ${couponDiscountAmount.toFixed(2).replace('.', ',')})`
        : '';

      const whatsappMsg =
        `Olá, Bianca! ✨ Acabei de preencher meus dados no site da Casa 6 e gostaria de receber o *link de pagamento* para finalizar meu pedido:\n\n` +
        `🛍️ *Produto/Serviço:* ${itemTitle}\n` +
        `💳 *Forma escolhida:* ${paymentLabel}${couponLine}\n` +
        `👤 *Nome:* ${fullName}\n` +
        `📧 *E-mail:* ${cleanEmail}\n` +
        `📱 *WhatsApp:* ${whatsapp}` +
        (cleanCpf ? `\n🪪 *CPF:* ${cpf}` : '') +
        extraDetails +
        `\n\nPode me enviar o link de pagamento, por favor? 💛`;

      const biancaPhone = SITE_CONFIG.whatsappNumberRaw || '5511954409774';
      const waUrl = `https://wa.me/${biancaPhone}?text=${encodeURIComponent(whatsappMsg)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');

      setConfirmedOrderId(orderId);
      setConfirmedVoucher(orderVoucher);
      setConfirmedBonus(bonusCode);
      setCurrentStep(4);
      if (onSuccess) onSuccess(orderId);
    } catch (err: any) {
      setStepError(err?.message || 'Não foi possível registrar a solicitação. Tente novamente.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // 7.1 Alerta de Divergência de Contato no CRM
  const [crmMismatchAlert, setCrmMismatchAlert] = useState<{
    show: boolean;
    existingWhatsapp: string;
    newWhatsapp: string;
  }>({ show: false, existingWhatsapp: '', newWhatsapp: '' });

  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Calcula opções de parcelamento PagBank (máx. 3x, juros pagos pelo comprador)
  useEffect(() => {
    if (!isOpen || !effectiveAmount || effectiveAmount <= 0) return;
    const bin = cardNumber.replace(/\D/g, '').slice(0, 6);
    let cancelled = false;
    calculatePagBankInstallments(effectiveAmount, bin)
      .then((res) => {
        if (!cancelled && res.plans.length > 0) {
          setInstallmentPlans(res.plans.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, effectiveAmount, cardNumber.replace(/\D/g, '').slice(0, 6)]);

  // 9. Sincronização inicial de dados ao abrir o modal
  useEffect(() => {
    if (isOpen) {
      setFirstName(customerData?.firstName || '');
      setLastName(customerData?.lastName || '');
      setEmail(customerData?.email || '');
      setWhatsapp(customerData?.whatsapp || '');
      if (customerData?.cpf) {
        setCpf(customerData.cpf);
      }
      if (customerData?.birthData) {
        setBirthDay(customerData.birthData.birthDay || '');
        setBirthMonth(customerData.birthData.birthMonth || '');
        setBirthYear(customerData.birthData.birthYear || '');
        setBirthHour(customerData.birthData.birthHour || '');
        setBirthMinute(customerData.birthData.birthMinute || '');
        setBirthCity(customerData.birthData.city || '');
        setBirthState(customerData.birthData.state || '');
      }
      setStepError('');
      setCurrentStep(1);
      setPendingPaymentId(null);
      setPixQrCode('');
      setPixQrCodeUrl('');
      setPagbankMethod('pix');
      setCardHolderName('');
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      setCardInstallments(1);
      setIsPollingActive(false);

      // Aplica automaticamente cupom vindo da URL (?cupom=NIVER15), se houver
      const urlCoupon = getCapturedCouponFromUrl();
      if (urlCoupon) {
        setCouponInput(urlCoupon);
        handleApplyCoupon(urlCoupon);
      } else {
        setCouponInput('');
        setAppliedCoupon(null);
        setCouponDiscountAmount(0);
        setCouponFeedback(null);
      }
    }
  }, [isOpen, customerData]);

  // 10. Polling Ativo a cada 3 segundos no PagBank (/api/pagbank/status)
  useEffect(() => {
    if (isPollingActive && pendingPaymentId && currentStep === 3) {
      pollingIntervalRef.current = setInterval(async () => {
        try {
          const statusRes = await checkPagBankOrderStatus(pendingPaymentId);
          if (statusRes.status === 'approved') {
            setIsPollingActive(false);
            if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
            setCurrentStep(4);
            if (onSuccess && confirmedOrderId) {
              try {
                onSuccess(confirmedOrderId);
              } catch {
                // ignora
              }
            }
          }
        } catch (pollErr) {
          console.warn('[PagBank Polling Status Warning]', pollErr);
        }
      }, 3000);
    }

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [isPollingActive, pendingPaymentId, currentStep, onSuccess, confirmedOrderId]);

  // 11. Submissão do Pagamento Transparente via PagBank (PIX ou Cartão Criptografado)
  const handlePagBankSubmit = useCallback(async (methodOverride?: 'pix' | 'credit_card') => {
    const activeMethod = methodOverride || pagbankMethod;
    setIsProcessingPayment(true);
    setStepError('');

    try {
      const cleanEmail = email.trim().toLowerCase();
      const fullName = `${firstName.trim()} ${lastName.trim()}`;

      if (!validateCPF(cpf)) {
        setIsProcessingPayment(false);
        setStepError('Informe um CPF válido (11 dígitos) para concluir o pagamento pelo PagBank.');
        return;
      }

      const cleanCpf = cpf.trim();

      const shippingPayload: ShippingAddress | undefined = serviceType === 'loja'
        ? {
            cep,
            street,
            number,
            complement,
            neighborhood,
            city,
            state,
            notes: shippingNotes
          }
        : undefined;

      const birthDataPayload: BirthData | undefined = serviceType !== 'loja'
        ? {
            birthDay,
            birthMonth,
            birthYear,
            birthHour,
            birthMinute,
            city: birthCity,
            state: birthState
          }
        : undefined;

      let cardPayload:
        | { encrypted: string; securityCode: string; holderName: string; installments: number }
        | undefined;

      if (activeMethod === 'credit_card') {
        const holder = (cardHolderName || fullName).trim();
        const digitsNum = cardNumber.replace(/\D/g, '');
        const [expMonthRaw = '', expYearRaw = ''] = cardExpiry.split('/');
        const cleanCvv = cardCvv.replace(/\D/g, '');

        if (!holder || digitsNum.length < 13 || !expMonthRaw || !expYearRaw || cleanCvv.length < 3) {
          setIsProcessingPayment(false);
          setStepError('Preencha corretamente o nome no cartão, número, validade (MM/AA) e CVV.');
          return;
        }

        const encryptedCard = await encryptCardWithPagBank({
          holder,
          number: digitsNum,
          expMonth: expMonthRaw,
          expYear: expYearRaw,
          securityCode: cleanCvv
        });

        const selectedPlan = installmentPlans.find((p) => p.installments === cardInstallments);
        cardPayload = {
          encrypted: encryptedCard,
          securityCode: cleanCvv,
          holderName: holder,
          installments: Math.min(3, Math.max(1, cardInstallments)),
          totalWithInterestCents:
            cardInstallments > 1 && selectedPlan ? selectedPlan.totalAmountCents : Math.round(effectiveAmount * 100)
        };
      }

      const result = await createPagBankOrder({
        paymentMethod: activeMethod,
        amount: effectiveAmount,
        itemTitle: appliedCoupon ? `${itemTitle} (Cupom ${appliedCoupon.code})` : itemTitle,
        serviceType,
        customer: {
          name: fullName,
          email: cleanEmail,
          cpf: cleanCpf,
          whatsapp
        },
        card: cardPayload,
        shippingAddress: shippingPayload
      });

      if (appliedCoupon && couponDiscountAmount > 0) {
        recordCouponUsage(appliedCoupon.id, couponDiscountAmount).catch(() => {});
      }

      const orderVoucher = generateVoucherCode(cleanCpf);
      const bonusCode = `BEMVINDA-${orderVoucher}`;

      // Salva no banco de dados (/customers e /orders)
      const customerRecord: CustomerRecord = {
        id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        fullName,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: cleanEmail,
        whatsapp,
        cpf: cleanCpf,
        shippingAddress: shippingPayload,
        birthData: birthDataPayload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastOrderId: result.orderId
      };
      await saveCustomerRecord(customerRecord);

      await createOrderRecord({
        memberEmail: cleanEmail,
        memberCpf: cleanCpf,
        customerName: fullName,
        whatsapp: whatsapp.replace(/\D/g, ''),
        serviceType,
        itemTitle,
        amount,
        paymentMethod: activeMethod,
        voucherCode: orderVoucher,
        bonusConsumacao: bonusCode,
        birthData: birthDataPayload,
        shippingAddress: shippingPayload
      });

      // Registro automático no Fluxo de Caixa (Entradas Realizadas do Site)
      try {
        await recordSitePurchaseInCashflow({
          orderId: result.orderId,
          serviceType,
          itemTitle,
          amount,
          customerName: fullName.trim(),
          paymentMethod: activeMethod,
          voucherCode: orderVoucher
        });
      } catch (cfErr) {
        console.warn('[Cashflow Site Sync Error]', cfErr);
      }

      setConfirmedOrderId(result.orderId);
      setConfirmedVoucher(orderVoucher);
      setConfirmedBonus(bonusCode);

      // Sincroniza o cliente e o CPF no CRM (crm_contatos) para liberar acesso imediato na Área de Membros
      try {
        const existingContacts = await getCRMContactsList();
        const existingMatch = existingContacts.find(
          (c) => (c.email || '').trim().toLowerCase() === cleanEmail
        );
        const formattedBirthDate =
          birthDataPayload && birthDataPayload.birthDay && birthDataPayload.birthMonth && birthDataPayload.birthYear
            ? `${String(birthDataPayload.birthDay).padStart(2, '0')}/${String(birthDataPayload.birthMonth).padStart(2, '0')}/${birthDataPayload.birthYear}`
            : existingMatch?.dataNascimento || '';
        const formattedBirthTime =
          birthDataPayload && birthDataPayload.birthHour
            ? `${String(birthDataPayload.birthHour).padStart(2, '0')}:${String(birthDataPayload.birthMinute || '00').padStart(2, '0')}`
            : existingMatch?.horarioNascimento || '';

        const prevHistory = existingMatch?.servicesHistory || [];
        const newHistoryEntry = {
          id: result.orderId || `srv_${Date.now()}`,
          serviceName: itemTitle,
          date: new Date().toLocaleDateString('pt-BR'),
          amount: Number(amount) || 0,
          status: 'concluido' as const
        };

        const siteAutoTags: string[] = ['Origem: Site'];
        if (serviceType === 'patota') {
          siteAutoTags.push('Patota', 'Patota Astral');
        } else if (serviceType === 'bussula') {
          siteAutoTags.push('Bússola', 'Assinante Bússola', itemTitle);
        } else if (serviceType === 'atendimento') {
          siteAutoTags.push('Mapa Natal', itemTitle);
        } else {
          siteAutoTags.push('Lojinha Casa 6', itemTitle);
        }

        const mergedTags = Array.from(
          new Set([...(existingMatch?.tags || []), ...siteAutoTags].filter(Boolean))
        );

        await saveCRMContactDetail({
          ...(existingMatch || {}),
          id: existingMatch?.id,
          nome: firstName.trim() || existingMatch?.nome || 'Cliente',
          sobrenome: lastName.trim() || existingMatch?.sobrenome || '',
          fullName: fullName.trim() || existingMatch?.fullName,
          email: cleanEmail,
          cpf: cleanCpf,
          whatsapp: whatsapp.trim() || existingMatch?.whatsapp || '',
          ...(serviceType === 'patota'
            ? {
                patotaStatus: 'Ativo' as const,
                patotaAssinatura: itemTitle.includes('Anual')
                  ? ('Anual' as const)
                  : itemTitle.includes('Semestral')
                  ? ('Semestral' as const)
                  : ('Trimestral' as const),
                patotaValor: String(amount),
                patotaWhatsAppStatus: 'Pendente' as const,
                clienteDesde: existingMatch?.clienteDesde || new Date().toLocaleDateString('pt-BR')
              }
            : {}),
          cadastro: new Date().toLocaleDateString('pt-BR'),
          ultimaEntrega: new Date().toLocaleDateString('pt-BR'),
          dataNascimento: formattedBirthDate,
          horarioNascimento: formattedBirthTime,
          cidade: birthDataPayload?.city || existingMatch?.cidade || '',
          uf: birthDataPayload?.state || existingMatch?.uf || 'SP',
          tags: mergedTags,
          totalInvested: (existingMatch?.totalInvested || 0) + (Number(amount) || 0),
          servicesHistory: [newHistoryEntry, ...prevHistory]
        });
      } catch (crmSyncErr) {
        console.warn('[CRM Checkout Sync Error]', crmSyncErr);
      }

      // Disparo automático de e-mail personalizado Casa 6 e vinculação na Agenda (bianca.tofoli@gmail.com)
      try {
        const emailSettings = await getEmailAutomationSettings();
        const formattedValue = `R$ ${Number(amount || 0).toFixed(2).replace('.', ',')}`;
        const todayBr = new Date().toLocaleDateString('pt-BR');
        const biancaCopy = emailSettings.copyToBianca ? emailSettings.biancaNotificationEmail : undefined;

        if (serviceType === 'atendimento') {
          await saveAppointmentItem(
            {
              source: 'site',
              clientName: fullName.trim(),
              clientEmail: cleanEmail,
              clientWhatsapp: whatsapp.trim(),
              serviceId: 'atendimento-site',
              serviceName: itemTitle,
              date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
              time: '14:00',
              durationMinutes: 90,
              meetLink: 'https://meet.google.com/novo',
              status: 'agendado',
              gmailAccount: emailSettings.calendarEmail || emailSettings.senderGmail || 'bianca.tofoli@gmail.com',
              amount,
              notes: `Compra realizada pelo site via PagBank (Pedido ${result.orderId}, Voucher ${orderVoucher}).`
            },
            { sendCalendarInvite: true }
          );
        } else if (serviceType === 'patota') {
          await enqueueAndDispatchEmails(
            [
              {
                templateId: 'compra_patota',
                to: cleanEmail,
                recipientName: fullName.trim(),
                cc: biancaCopy,
                variables: {
                  nome: firstName.trim() || fullName.trim(),
                  plano: itemTitle,
                  valor: formattedValue,
                  link_grupo: 'https://chat.whatsapp.com/invite/patota-astral-casa6-oficial',
                  link: 'https://casa6.com.br/membros'
                }
              }
            ],
            { settingsOverride: emailSettings }
          );
        } else if (serviceType === 'loja') {
          await enqueueAndDispatchEmails(
            [
              {
                templateId: 'compra_lojinha',
                to: cleanEmail,
                recipientName: fullName.trim(),
                cc: biancaCopy,
                variables: {
                  nome: firstName.trim() || fullName.trim(),
                  servico: itemTitle,
                  valor: formattedValue,
                  data: todayBr,
                  link: 'https://casa6.com.br/membros'
                }
              }
            ],
            { settingsOverride: emailSettings }
          );
        } else {
          await enqueueAndDispatchEmails(
            [
              {
                templateId: 'cadastro_site',
                to: cleanEmail,
                recipientName: fullName.trim(),
                cc: biancaCopy,
                variables: {
                  nome: firstName.trim() || fullName.trim(),
                  servico: `${itemTitle} (${formattedValue})`,
                  link: 'https://casa6.com.br/membros'
                }
              }
            ],
            { settingsOverride: emailSettings }
          );
        }
      } catch (autoEmailErr) {
        console.warn('[Checkout Auto Email Warning]', autoEmailErr);
      }

      // (A) Aprovado Imediato (Cartão de Crédito)
      if (result.status === 'approved') {
        setIsProcessingPayment(false);
        setCurrentStep(4);
        if (onSuccess) {
          try {
            onSuccess(result.orderId);
          } catch (e) {
            console.warn('[onSuccess callback error]', e);
          }
        }
        return;
      }

      // (B) PIX Pendente ou Análise
      if (result.status === 'pending') {
        setIsProcessingPayment(false);
        if (activeMethod === 'pix' && (result.pix?.qrCodeText || result.pix?.qrCodePngUrl)) {
          setPendingPaymentId(result.id);
          setPixQrCode(result.pix?.qrCodeText || '');
          setPixQrCodeUrl(result.pix?.qrCodePngUrl || '');
          setIsPollingActive(true);
          return;
        } else {
          setCurrentStep(4);
          return;
        }
      }

      // (C) Rejeitado pela Operadora
      if (result.status === 'rejected') {
        setIsProcessingPayment(false);
        setStepError(
          result.statusDetail
            ? `Pagamento não autorizado pelo PagBank (${result.statusDetail}). Verifique os dados do cartão ou tente via Pix.`
            : 'A operadora do cartão não autorizou a transação. Verifique o limite disponível, os dados digitados ou tente via Pix.'
        );
      }
    } catch (err: any) {
      console.error('[PagBank Submit Error]', err);
      setIsProcessingPayment(false);
      setStepError(err.message || 'Falha ao processar o pagamento com o PagBank.');
    } finally {
      setIsProcessingPayment(false);
    }
  }, [
    pagbankMethod,
    email,
    firstName,
    lastName,
    cpf,
    serviceType,
    cep,
    street,
    number,
    complement,
    neighborhood,
    city,
    state,
    shippingNotes,
    birthDay,
    birthMonth,
    birthYear,
    birthHour,
    birthMinute,
    birthCity,
    birthState,
    cardHolderName,
    cardNumber,
    cardExpiry,
    cardCvv,
    cardInstallments,
    itemTitle,
    amount,
    whatsapp,
    onSuccess
  ]);

  // =========================================================================
  // APÓS TODOS OS HOOKS: VERIFICAÇÃO SE O MODAL ESTÁ ABERTO
  // =========================================================================
  if (!isOpen) return null;

  const isLoja = serviceType === 'loja';
  const isPatota = serviceType === 'patota';

  // Máscaras de Entrada
  const formatWhatsapp = (val: string) => {
    const digits = val.replace(/\D/g, '').substring(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.substring(0, 2)}) ${digits.substring(2)}`;
    return `(${digits.substring(0, 2)}) ${digits.substring(2, 7)}-${digits.substring(7)}`;
  };

  const formatCpf = (val: string) => {
    const digits = val.replace(/\D/g, '').substring(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.substring(0, 3)}.${digits.substring(3)}`;
    if (digits.length <= 9) return `${digits.substring(0, 3)}.${digits.substring(3, 6)}.${digits.substring(6)}`;
    return `${digits.substring(0, 3)}.${digits.substring(3, 6)}.${digits.substring(6, 9)}-${digits.substring(9)}`;
  };

  const formatCep = (val: string) => {
    const digits = val.replace(/\D/g, '').substring(0, 8);
    if (digits.length <= 5) return digits;
    return `${digits.substring(0, 5)}-${digits.substring(5)}`;
  };

  // Busca de CEP Automática via ViaCEP
  const handleCepChange = async (val: string) => {
    const formatted = formatCep(val);
    setCep(formatted);
    setCepError('');

    const clean = val.replace(/\D/g, '');
    if (clean.length === 8) {
      setIsLoadingCep(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
        const data = await res.json();
        if (data.erro) {
          setCepError('CEP não encontrado. Preencha o endereço manualmente.');
        } else {
          setStreet(data.logradouro || '');
          setNeighborhood(data.bairro || '');
          setCity(data.localidade || '');
          setState(data.uf || '');
        }
      } catch {
        setCepError('Falha ao consultar CEP. Preencha manualmente.');
      } finally {
        setIsLoadingCep(false);
      }
    }
  };

  // Busca e Autopreenchimento de CRM ao sair do campo E-mail
  const handleEmailBlur = async () => {
    if (!email || !email.includes('@')) return;
    try {
      const contact = await lookupCRMContactByEmail(email);
      if (contact) {
        if (!firstName && contact.firstName) setFirstName(contact.firstName);
        if (!lastName && contact.lastName) setLastName(contact.lastName);

        const cleanExisting = contact.whatsapp.replace(/\D/g, '');
        const cleanCurrent = whatsapp.replace(/\D/g, '');
        if (cleanExisting && cleanCurrent && cleanExisting !== cleanCurrent) {
          setCrmMismatchAlert({
            show: true,
            existingWhatsapp: contact.whatsapp,
            newWhatsapp: whatsapp
          });
        }
      }
    } catch (err) {
      console.warn('[CRM Lookup Error]', err);
    }
  };

  // Validação e Avanço da Etapa 1 (Regras Padronizadas)
  const handleNextFromStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepError('');

    const nameVal = validateName(firstName, 'Nome');
    if (!nameVal.isValid && nameVal.error) {
      setStepError(nameVal.error);
      return;
    }

    const lastNameVal = validateName(lastName, 'Sobrenome');
    if (!lastNameVal.isValid && lastNameVal.error) {
      setStepError(lastNameVal.error);
      return;
    }

    const phoneVal = validateWhatsAppNumber(whatsapp);
    if (!phoneVal.isValid && phoneVal.error) {
      setStepError(phoneVal.error);
      return;
    }

    const emailVal = validateEmailAddress(email);
    if (!emailVal.isValid && emailVal.error) {
      setStepError(emailVal.error);
      return;
    }

    // Salvar/Sincronizar no CRM
    try {
      await saveCRMContactRecord({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName: `${firstName.trim()} ${lastName.trim()}`,
        email: email.trim().toLowerCase(),
        whatsapp: whatsapp.trim(),
        lastSource: serviceType
      });
    } catch (crmErr) {
      console.warn('[CRM Sync Warning]', crmErr);
    }

    setCurrentStep(2);
  };

  // Validação e Avanço da Etapa 2 (com Validação Estrita de CPF de 11 dígitos)
  const handleNextFromStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setStepError('');

    if (isLoja) {
      const cleanCep = cep.replace(/\D/g, '');
      if (cleanCep.length !== 8) {
        setStepError('Informe um CEP válido com 8 dígitos.');
        return;
      }
      if (!street.trim()) {
        setStepError('Informe a rua / logradouro.');
        return;
      }
      if (!number.trim()) {
        setStepError('Informe o número do endereço.');
        return;
      }
      if (!neighborhood.trim()) {
        setStepError('Informe o bairro.');
        return;
      }
      if (!city.trim()) {
        setStepError('Informe a cidade.');
        return;
      }
      if (!state.trim()) {
        setStepError('Informe o estado (UF).');
        return;
      }
    } else {
      // Validação Estrita com o Algoritmo Oficial de CPF da Receita Federal
      if (!validateCPF(cpf)) {
        setStepError('O CPF informado é inválido. Por favor, verifique os 11 dígitos.');
        return;
      }
      if (!birthDay || !birthMonth || !birthYear) {
        setStepError('Informe dia, mês e ano de nascimento.');
        return;
      }
      if (!birthHour || !birthMinute) {
        setStepError('Informe hora e minuto de nascimento.');
        return;
      }
      if (!birthCity.trim() || !birthState.trim()) {
        setStepError('Informe a cidade e estado de nascimento.');
        return;
      }
    }

    setCurrentStep(3);
  };

  const handleCopyPix = () => {
    if (pixQrCode) {
      navigator.clipboard.writeText(pixQrCode);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 3000);
    }
  };

  // Mensagem WhatsApp formatada com todos os dados da transação
  const getWhatsAppApprovedMessage = () => {
    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    if (isLoja) {
      return `Olá, Bianca! Acabei de realizar a compra de "${itemTitle}" pelo site da Casa 6.\n\n` +
        `• Pedido: #${confirmedOrderId}\n` +
        `• Voucher: ${confirmedVoucher}\n` +
        `• Valor: R$ ${amount.toFixed(2).replace('.', ',')}\n` +
        `• Nome: ${fullName}\n` +
        `• WhatsApp: ${whatsapp}\n` +
        `• E-mail: ${email}\n\n` +
        `📍 Endereço de Envio:\n` +
        `${street}, nº ${number}${complement ? ` - ${complement}` : ''}\n` +
        `Bairro: ${neighborhood} - ${city}/${state} (CEP: ${cep})\n` +
        (shippingNotes ? `Obs: ${shippingNotes}\n` : '') +
        `\nTransação aprovada com sucesso! Gostaria de confirmar meu pedido.`;
    }

    if (isPatota) {
      return `Olá, Bianca! Acabei de realizar a assinatura da Patota Astral ("${itemTitle}") pelo site da Casa 6.\n\n` +
        `• Pedido: #${confirmedOrderId}\n` +
        `• Voucher Oficial: ${confirmedVoucher}\n` +
        `• Valor: R$ ${amount.toFixed(2).replace('.', ',')}\n` +
        `• Nome: ${fullName}\n` +
        `• WhatsApp: ${whatsapp}\n` +
        `• E-mail: ${email}\n` +
        (cpf ? `• CPF: ${cpf}\n` : '') +
        `\nTransação aprovada com sucesso! Gostaria de confirmar meu acesso ao grupo VIP da Patota Astral no WhatsApp.`;
    }

    if (serviceType === 'bussula') {
      return `Olá, Bianca! Acabei de adquirir a Bússola Guia ("${itemTitle}") pelo site da Casa 6.\n\n` +
        `• Pedido: #${confirmedOrderId}\n` +
        `• Voucher Oficial: ${confirmedVoucher}\n` +
        `• Valor: R$ ${amount.toFixed(2).replace('.', ',')}\n` +
        `• Nome: ${fullName}\n` +
        `• WhatsApp: ${whatsapp}\n` +
        `• E-mail: ${email}\n` +
        (cpf ? `• CPF: ${cpf}\n` : '') +
        `\nTransação aprovada com sucesso! Gostaria de receber minhas orientações astrais no WhatsApp.`;
    }

    return `Olá, Bianca! Acabei de realizar o pagamento de "${itemTitle}" pelo site da Casa 6.\n\n` +
      `• Pedido: #${confirmedOrderId}\n` +
      `• Voucher Oficial: ${confirmedVoucher}\n` +
      `• Valor: R$ ${amount.toFixed(2).replace('.', ',')}\n` +
      `• Nome: ${fullName}\n` +
      `• WhatsApp: ${whatsapp}\n` +
      `• E-mail: ${email}\n` +
      (cpf ? `• CPF: ${cpf}\n` : '') +
      `\nTransação aprovada com sucesso! Gostaria de confirmar meu agendamento no WhatsApp.`;
  };

  const patotaGroupInviteUrl = 'https://chat.whatsapp.com/invite/patota-astral-casa6-oficial';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2B2566]/85 backdrop-blur-xs animate-in fade-in font-sans checkout-modal"
      role="dialog"
      aria-modal="true"
    >
      {/* Container Principal: Cantos Retos (rounded-sm) e Visual Sóbrio */}
      <div className="relative w-full max-w-xl rounded-sm bg-[#FCFAF7] border border-[#D5CEBF] shadow-2xl overflow-hidden flex flex-col max-h-[94vh] checkout-modal font-sans">
        
        {/* =========================================================================
            OVERLAY DE PROCESSAMENTO SEGURO (MANTÉM A TELA VISÍVEL SEM DESAPARECER)
            ========================================================================= */}
        {isProcessingPayment && (
          <div className="absolute inset-0 bg-[#FCFAF7]/95 backdrop-blur-xs z-50 flex flex-col items-center justify-center p-6 text-center space-y-4 animate-in fade-in duration-200">
            <div className="w-16 h-16 rounded-full bg-[#F0B55E]/15 border-2 border-[#F0B55E] flex items-center justify-center shadow-md animate-pulse">
              <Loader2 className="h-8 w-8 animate-spin text-[#F0B55E]" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#F0B55E]">
                Comunicação Criptografada
              </span>
              <h4 className="text-base sm:text-lg font-bold text-[#2B2566]">
                Processando Transação...
              </h4>
              <p className="text-xs text-[#423C7B] leading-relaxed">
                Estamos validando os dados com a operadora do seu cartão e o PagBank. Por favor, <strong>não feche nem recarregue esta janela</strong>.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#12BB40] bg-green-50 px-3.5 py-1.5 rounded-full border border-green-200 shadow-xs">
              <Lock className="h-3.5 w-3.5" />
              <span>Ambiente Seguro Criptografado PCI-DSS</span>
            </div>
          </div>
        )}
        
        {/* =========================================================================
            HEADER OFICIAL CASA 6 (FONTES SÓBRIAS E CANTOS RETOS)
            ========================================================================= */}
        <div className="bg-gradient-to-r from-[#2B2566] via-[#211B55] to-[#362E7A] text-white p-5 flex items-center justify-between shrink-0 border-b border-[#F0B55E]/30 relative font-sans">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-sm bg-[#FCFAF7] p-1.5 flex items-center justify-center shadow-xs border border-[#F0B55E]/40">
              <img
                src="https://static.wixstatic.com/media/02c8e0_bce65db1891746ca848f16f8403ddaed~mv2.png"
                alt="Casa 6"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#F0B55E]">
                  Casa 6 • Bianca Tofoli
                </span>
                <span className="text-[10px] text-[#E6E3F1]/70">
                  • Checkout Seguro
                </span>
              </div>
              <p className="text-sm sm:text-base font-bold text-white line-clamp-1 mt-0.5 tracking-tight">
                {itemTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <span className="text-[10px] text-[#E6E3F1]/80 uppercase tracking-wider block">Total</span>
              <span className="font-bold text-base sm:text-lg text-[#F0B55E]">
                R$ {amount.toFixed(2).replace('.', ',')}
              </span>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Fechar checkout"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* =========================================================================
            BARRA DE PROGRESSO EM 3 ETAPAS OFICIAIS (CANTOS RETOS)
            ========================================================================= */}
        {currentStep < 4 && (
          <div className="bg-[#F4EFE6] px-5 py-2.5 border-b border-[#E2DCCF] flex items-center justify-between font-sans">
            <div className="flex items-center gap-2 sm:gap-4 w-full">
              {/* Etapa 1 */}
              <div className="flex items-center gap-2">
                <span
                  className={`w-5 h-5 rounded-sm flex items-center justify-center text-[10px] font-bold transition-all ${
                    currentStep === 1
                      ? 'bg-[#F0B55E] text-[#2B2566] ring-1 ring-[#2B2566]'
                      : currentStep > 1
                      ? 'bg-[#12BB40] text-white'
                      : 'bg-[#E2DCCF] text-[#68638C]'
                  }`}
                >
                  {currentStep > 1 ? '✓' : '1'}
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${currentStep === 1 ? 'text-[#2B2566]' : 'text-[#68638C]'}`}>
                  Identificação
                </span>
              </div>

              <div className="flex-1 h-px bg-[#E2DCCF]"></div>

              {/* Etapa 2 */}
              <div className="flex items-center gap-2">
                <span
                  className={`w-5 h-5 rounded-sm flex items-center justify-center text-[10px] font-bold transition-all ${
                    currentStep === 2
                      ? 'bg-[#F0B55E] text-[#2B2566] ring-1 ring-[#2B2566]'
                      : currentStep > 2
                      ? 'bg-[#12BB40] text-white'
                      : 'bg-[#E2DCCF] text-[#68638C]'
                  }`}
                >
                  {currentStep > 2 ? '✓' : '2'}
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${currentStep === 2 ? 'text-[#2B2566]' : 'text-[#68638C]'}`}>
                  {isLoja ? 'Envio' : 'Dados Astrais & CPF'}
                </span>
              </div>

              <div className="flex-1 h-px bg-[#E2DCCF]"></div>

              {/* Etapa 3 */}
              <div className="flex items-center gap-2">
                <span
                  className={`w-5 h-5 rounded-sm flex items-center justify-center text-[10px] font-bold transition-all ${
                    currentStep === 3
                      ? 'bg-[#F0B55E] text-[#2B2566] ring-1 ring-[#2B2566]'
                      : 'bg-[#E2DCCF] text-[#68638C]'
                  }`}
                >
                  3
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${currentStep === 3 ? 'text-[#2B2566]' : 'text-[#68638C]'}`}>
                  Pagamento Seguro
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Mensagem de Erro de Validação */}
        {stepError && (
          <div className="mx-5 mt-4 p-3 rounded-sm bg-red-50 border border-red-200 text-red-800 text-xs font-sans">
            {stepError}
          </div>
        )}

        {/* =========================================================================
            CORPO DO MODAL (FONTES SÓBRIAS E LEGÍVEIS)
            ========================================================================= */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4 font-sans">
          
          {/* =====================================================================
              ETAPA 1: IDENTIFICAÇÃO (SEM CPF)
              ===================================================================== */}
          {currentStep === 1 && (
            <form onSubmit={handleNextFromStep1} className="space-y-4">
              <div className="border-b border-[#E2DCCF] pb-2.5">
                <h3 className="text-sm sm:text-base font-semibold text-[#2B2566] tracking-normal font-sans">
                  1. Seus Dados de Contato
                </h3>
                <p className="text-xs text-[#423C7B] mt-0.5">
                  Informe seus dados para emissão do voucher oficial e notificações.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Primeiro Nome *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={15}
                    autoComplete="given-name"
                    placeholder="Ex: Mariana"
                    value={firstName}
                    onChange={(e) => setFirstName(sanitizeName(e.target.value))}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none transition-colors"
                  />
                  <span className="text-[10px] text-[#68638C]">3 a 15 letras (sem números ou símbolos)</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Sobrenome *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={15}
                    autoComplete="family-name"
                    placeholder="Ex: Duarte"
                    value={lastName}
                    onChange={(e) => setLastName(sanitizeName(e.target.value))}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none transition-colors"
                  />
                  <span className="text-[10px] text-[#68638C]">3 a 15 letras (sem números ou símbolos)</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="(11) 99999-9999"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatWhatsAppNumber(e.target.value))}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none transition-colors"
                  />
                  <span className="text-[10px] text-[#68638C]">DDD + Número válido ou internacional (+...)</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    E-mail para Receber o Pedido *
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="mariana@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={handleEmailBlur}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none transition-colors"
                  />
                  <span className="text-[10px] text-[#68638C]">Provedores válidos (Gmail, Hotmail, Outlook, etc.)</span>
                </div>
              </div>

              {/* Alerta de Divergência de Contato no CRM */}
              {crmMismatchAlert.show && (
                <div className="p-3 bg-[#F4EFE6] border border-[#F0B55E] text-[#2B2566] text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-[#B87314] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-[11px] text-[#B87314]">
                        Cadastro Existente Localizado no CRM
                      </p>
                      <p className="text-[11px] text-[#423C7B] mt-0.5">
                        Identificamos que seu e-mail já possui o WhatsApp <strong>{crmMismatchAlert.existingWhatsapp}</strong> cadastrado. Deseja atualizar seu WhatsApp de contato para <strong>{crmMismatchAlert.newWhatsapp}</strong>?
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1 pl-6">
                    <button
                      type="button"
                      onClick={() => setCrmMismatchAlert({ show: false, existingWhatsapp: '', newWhatsapp: '' })}
                      className="px-3 py-1 bg-[#2B2566] text-white text-[10px] font-bold uppercase rounded-sm hover:bg-[#362E7A] cursor-pointer"
                    >
                      Sim, Atualizar WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWhatsapp(crmMismatchAlert.existingWhatsapp);
                        setCrmMismatchAlert({ show: false, existingWhatsapp: '', newWhatsapp: '' });
                      }}
                      className="px-3 py-1 bg-white border border-[#D5CEBF] text-[#2B2566] text-[10px] font-bold uppercase rounded-sm hover:bg-[#F4EFE6] cursor-pointer"
                    >
                      Manter Número Anterior
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 rounded-sm bg-[#F0B55E] hover:bg-[#dfa247] text-[#2B2566] py-3 px-5 text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer"
                >
                  <span>{isLoja ? 'Avançar para Endereço de Envio' : 'Avançar para Dados Astrais & CPF'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* =====================================================================
              ETAPA 2 (LOJINHA): ENDEREÇO DE ENVIO (VIACEP)
              ===================================================================== */}
          {currentStep === 2 && isLoja && (
            <form onSubmit={handleNextFromStep2} className="space-y-4">
              <div className="border-b border-[#E2DCCF] pb-2.5">
                <h3 className="text-sm sm:text-base font-semibold text-[#2B2566] flex items-center gap-2 tracking-normal font-sans">
                  <Truck className="h-4 w-4 text-[#B87314]" />
                  <span>2. Endereço de Envio</span>
                </h3>
                <p className="text-xs text-[#423C7B] mt-0.5">
                  Informe o CEP para preenchimento automático do endereço.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                  CEP (Obrigatório) *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoComplete="postal-code"
                    placeholder="00000-000"
                    value={cep}
                    onChange={(e) => handleCepChange(e.target.value)}
                    maxLength={9}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] font-mono focus:border-[#2B2566] focus:outline-none"
                  />
                  {isLoadingCep && (
                    <div className="absolute right-3 top-2.5 text-[#B87314] flex items-center gap-1.5 text-xs">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span className="text-[10px]">Buscando CEP...</span>
                    </div>
                  )}
                </div>
                {cepError && (
                  <p className="text-[11px] text-red-600 mt-1">{cepError}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Rua / Avenida / Logradouro *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="address-line1"
                    placeholder="Preenchido pelo CEP"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Número *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="address-line2"
                    placeholder="123"
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Complemento (Opcional)
                  </label>
                  <input
                    type="text"
                    autoComplete="address-line3"
                    placeholder="Apto 101, Bloco B"
                    value={complement}
                    onChange={(e) => setComplement(e.target.value)}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Bairro *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="address-level3"
                    placeholder="Bairro"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Cidade *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="address-level2"
                    placeholder="Cidade"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                    Estado (UF) *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="address-level1"
                    placeholder="SP"
                    maxLength={2}
                    value={state}
                    onChange={(e) => setState(e.target.value.toUpperCase())}
                    className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] uppercase text-center font-bold focus:border-[#2B2566] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                  Observações para a Entrega (Opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Instruções para o entregador, ponto de referência..."
                  value={shippingNotes}
                  onChange={(e) => setShippingNotes(e.target.value)}
                  className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-sm border border-[#D5CEBF] text-xs font-semibold text-[#2B2566] hover:bg-[#F4EFE6] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Voltar</span>
                </button>

                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-2 rounded-sm bg-[#F0B55E] hover:bg-[#dfa247] text-[#2B2566] py-3 px-5 text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer"
                >
                  <span>Avançar para Pagamento Seguro</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* =====================================================================
              ETAPA 2 (PATOTA ASTRAL & BÚSSOLA): DADOS ASTRAIS & CPF OBRIGATÓRIO
              ===================================================================== */}
          {currentStep === 2 && !isLoja && (
            <form onSubmit={handleNextFromStep2} className="space-y-4">
              <div className="border-b border-[#E2DCCF] pb-2.5">
                <h3 className="text-sm sm:text-base font-semibold text-[#2B2566] flex items-center gap-2 tracking-normal font-sans">
                  <Sparkles className="h-4 w-4 text-[#F0B55E]" />
                  <span>2. Dados Astrais & CPF</span>
                </h3>
                <p className="text-xs text-[#423C7B] mt-0.5">
                  Necessários para o mapa astral e acesso individual à Área de Membros.
                </p>
              </div>

              {/* Campo CPF (com validação estrita de 11 dígitos) */}
              <div>
                <label className="block text-[11px] font-semibold text-[#2B2566] mb-1">
                  CPF do Titular (Validado Receita Federal) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="000.000.000-00"
                  value={cpf}
                  onChange={(e) => setCpf(formatCpf(e.target.value))}
                  maxLength={14}
                  className="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-3.5 py-2.5 text-[#2B2566] font-mono focus:border-[#2B2566] focus:outline-none"
                />
              </div>

              {/* Dados Astrais Padronizados (Dia 1-31, Mês 1-12, Ano 4 dígitos, Hora 00-23, Minuto 00-59, 27 UFs -> Cidades IBGE) */}
              <AstralBirthFields
                birthDay={birthDay}
                birthMonth={birthMonth}
                birthYear={birthYear}
                birthHour={birthHour}
                birthMinute={birthMinute}
                birthState={birthState}
                birthCity={birthCity}
                required
                compact
                labelClassName="block text-[10px] font-semibold text-[#2B2566] mb-1"
                inputClassName="w-full text-xs rounded-sm border border-[#D5CEBF] bg-white px-2.5 py-2 text-[#2B2566] focus:border-[#2B2566] focus:outline-none"
                onChange={(patch) => {
                  if (patch.birthDay !== undefined) setBirthDay(patch.birthDay);
                  if (patch.birthMonth !== undefined) setBirthMonth(patch.birthMonth);
                  if (patch.birthYear !== undefined) setBirthYear(patch.birthYear);
                  if (patch.birthHour !== undefined) setBirthHour(patch.birthHour);
                  if (patch.birthMinute !== undefined) setBirthMinute(patch.birthMinute);
                  if (patch.birthState !== undefined) setBirthState(patch.birthState);
                  if (patch.birthCity !== undefined) setBirthCity(patch.birthCity);
                }}
              />

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-sm border border-[#D5CEBF] text-xs font-semibold text-[#2B2566] hover:bg-[#F4EFE6] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Voltar</span>
                </button>

                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-2 rounded-sm bg-[#F0B55E] hover:bg-[#dfa247] text-[#2B2566] py-3 px-5 text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer"
                >
                  <span>{isPatota ? 'Avançar para Assinatura' : 'Avançar para Pagamento Seguro'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* =====================================================================
              ETAPA 3: PAGAMENTO SEGURO VIA CHECKOUT BRICKS (@mercadopago/sdk-react)
              ===================================================================== */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="border-b border-[#E2DCCF] pb-2.5">
                <h3 className="text-sm sm:text-base font-semibold text-[#2B2566] flex items-center gap-2 tracking-normal font-sans">
                  <ShieldCheck className="h-4 w-4 text-[#12BB40]" />
                  <span>3. Pagamento Transparente PagBank</span>
                </h3>
                <p className="text-xs text-[#423C7B] mt-0.5">
                  Pague com Pix Instantâneo ou Cartão de Crédito (em até 3x) diretamente no ambiente seguro PagBank.
                </p>
              </div>

              {/* Resumo do Pedido (Cantos Retos e Tipografia Sóbria) */}
              <div className="p-3.5 rounded-sm bg-[#F4EFE6] border border-[#E2DCCF] text-xs space-y-1.5 font-sans">
                <div className="flex justify-between items-center">
                  <span className="text-[#423C7B]">Titular:</span>
                  <strong className="text-[#2B2566]">{firstName} {lastName}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#423C7B]">Contato:</span>
                  <span className="text-[#2B2566] font-medium">{email} • {whatsapp}</span>
                </div>
                {isLoja && (
                  <div className="flex justify-between items-center border-t border-[#E2DCCF]/60 pt-1.5 mt-1">
                    <span className="text-[#423C7B]">Entrega em:</span>
                    <span className="text-[#2B2566] font-medium truncate max-w-[240px]">
                      {street}, {number} - {city}/{state}
                    </span>
                  </div>
                )}
                {!isLoja && (
                  <div className="flex justify-between items-center border-t border-[#E2DCCF]/60 pt-1.5 mt-1">
                    <span className="text-[#423C7B]">CPF Registrado:</span>
                    <span className="font-mono text-[#2B2566] font-bold">{cpf}</span>
                  </div>
                )}

                {/* Cupom de Desconto (disponível em todos os serviços) */}
                <div className="border-t border-[#E2DCCF]/70 pt-2.5 mt-2 space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#2B2566]">
                    Cupom de Desconto (opcional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Ex: NIVER15"
                      value={couponInput}
                      onChange={(e) => setCouponInput(normalizeCouponCode(e.target.value))}
                      disabled={Boolean(appliedCoupon)}
                      className="flex-1 px-2.5 py-1.5 rounded-sm border border-[#D5CEBF] bg-white text-[#2B2566] font-mono text-xs uppercase disabled:opacity-70"
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="px-3 py-1.5 rounded-sm bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        Remover
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isValidatingCoupon || !couponInput.trim()}
                        onClick={() => handleApplyCoupon()}
                        className="px-3 py-1.5 rounded-sm bg-[#2B2566] text-[#F0B55E] text-[11px] font-bold hover:bg-[#1E1A4D] disabled:opacity-50 cursor-pointer"
                      >
                        {isValidatingCoupon ? '...' : 'Aplicar'}
                      </button>
                    )}
                  </div>
                  {couponFeedback && (
                    <div
                      className={`text-[11px] font-semibold ${
                        couponFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {couponFeedback.text}
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-1 text-xs">
                    <span className="text-[#423C7B] font-semibold">Total a Pagar:</span>
                    <div className="flex items-center gap-2">
                      {couponDiscountAmount > 0 && (
                        <span className="line-through text-[#8C87A3]">
                          R$ {amount.toFixed(2).replace('.', ',')}
                        </span>
                      )}
                      <strong className="text-sm text-[#2B2566]">
                        R$ {effectiveAmount.toFixed(2).replace('.', ',')}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Se Pix estiver Pendente: Exibe QR Code + Copia e Cola + Polling Ativo */}
              {pendingPaymentId && (
                <div className="p-4 rounded-sm bg-white border border-[#12BB40] text-center space-y-3 shadow-xs">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#12BB40] uppercase tracking-wider">
                    <Loader2 className="h-4 w-4 animate-spin text-[#12BB40]" />
                    <span>Aguardando Pagamento Pix (Sincronização em Tempo Real)</span>
                  </div>

                  {pixQrCodeUrl ? (
                    <div className="w-44 h-44 mx-auto bg-white p-2 rounded-sm border border-[#E2DCCF] flex items-center justify-center">
                      <img
                        src={pixQrCodeUrl}
                        alt="QR Code Pix PagBank"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : pixQrCode ? (
                    <div className="w-44 h-44 mx-auto bg-white p-2 rounded-sm border border-[#E2DCCF] flex items-center justify-center">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(pixQrCode)}`}
                        alt="QR Code Pix PagBank"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : null}

                  <p className="text-xs text-[#423C7B]">
                    Escaneie o QR Code no aplicativo do seu banco ou use a chave Copia e Cola:
                  </p>

                  {pixQrCode && (
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-sm bg-[#F4EFE6] hover:bg-[#E6E3F1] text-[#2B2566] text-xs font-bold border border-[#E2DCCF] transition-colors cursor-pointer"
                    >
                      {copiedPix ? <Check className="h-4 w-4 text-[#12BB40]" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedPix ? 'Chave Pix Copiada com Sucesso!' : 'Copiar Código Pix (Copia e Cola)'}</span>
                    </button>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setIsProcessingPayment(true);
                        const statusRes = await checkPagBankOrderStatus(pendingPaymentId);
                        setIsProcessingPayment(false);
                        if (statusRes.status === 'approved') {
                          setCurrentStep(4);
                          if (onSuccess && confirmedOrderId) onSuccess(confirmedOrderId);
                        } else {
                          setStepError('O pagamento ainda consta como pendente no PagBank. Se já pagou, aguarde alguns segundos.');
                        }
                      }}
                      className="w-full py-2.5 px-4 rounded-sm bg-[#12BB40] hover:bg-[#0fa437] text-white text-xs font-bold uppercase tracking-wider shadow-xs cursor-pointer transition-colors"
                    >
                      {isProcessingPayment ? 'Verificando com o PagBank...' : 'Já Realizei o Pagamento / Confirmar'}
                    </button>
                  </div>
                </div>
              )}

              {/* Checkout Transparente PagBank (PIX + Cartão de Crédito com Criptografia RSA PCI-DSS) */}
              {!pendingPaymentId && (
                <div className="space-y-4">
                  {/* CPF obrigatório no PagBank caso o cliente tenha vindo da Lojinha (Etapa 2 foi endereço) */}
                  {isLoja && (
                    <div>
                      <label className="block text-xs font-semibold text-[#2B2566] mb-1">
                        CPF do Titular (obrigatório PagBank) *
                      </label>
                      <input
                        type="text"
                        value={cpf}
                        onChange={(e) => setCpf(formatCpf(e.target.value))}
                        placeholder="000.000.000-00"
                        maxLength={14}
                        className="w-full px-3 py-2.5 rounded-sm border border-[#D5CEBF] bg-white text-sm text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                      />
                    </div>
                  )}

                  {/* Seletor de Forma de Pagamento */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPagbankMethod('pix');
                        setStepError('');
                      }}
                      className={`p-3 rounded-sm border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        pagbankMethod === 'pix'
                          ? 'bg-[#2B2566] text-white border-[#2B2566] shadow-xs'
                          : 'bg-white text-[#2B2566] border-[#D5CEBF] hover:bg-[#F4EFE6]'
                      }`}
                    >
                      <QrCode className={`h-5 w-5 shrink-0 ${pagbankMethod === 'pix' ? 'text-[#F0B55E]' : 'text-[#12BB40]'}`} />
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider">Pix Instantâneo</div>
                        <div className={`text-[10px] ${pagbankMethod === 'pix' ? 'text-white/80' : 'text-[#68638C]'}`}>
                          Aprovação na hora
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPagbankMethod('credit_card');
                        setStepError('');
                      }}
                      className={`p-3 rounded-sm border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        pagbankMethod === 'credit_card'
                          ? 'bg-[#2B2566] text-white border-[#2B2566] shadow-xs'
                          : 'bg-white text-[#2B2566] border-[#D5CEBF] hover:bg-[#F4EFE6]'
                      }`}
                    >
                      <CreditCard className={`h-5 w-5 shrink-0 ${pagbankMethod === 'credit_card' ? 'text-[#F0B55E]' : 'text-[#2B2566]'}`} />
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider">Cartão de Crédito</div>
                        <div className={`text-[10px] ${pagbankMethod === 'credit_card' ? 'text-white/80' : 'text-[#68638C]'}`}>
                          Em até 3x no PagBank
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Painel PIX */}
                  {pagbankMethod === 'pix' && (
                    <div className="p-4 rounded-sm bg-white border border-[#E2DCCF] space-y-3 text-center">
                      {DIRECT_WHATSAPP_PAYMENT_MODE ? (
                        <>
                          <p className="text-xs text-[#423C7B] leading-relaxed">
                            Pagamento via <strong>Pix à vista</strong> no valor de{' '}
                            <strong className="text-[#2B2566]">R$ {effectiveAmount.toFixed(2).replace('.', ',')}</strong>.
                            Ao clicar abaixo, seus dados ficam registrados e a Bianca envia o link/chave Pix direto no seu WhatsApp.
                          </p>
                          <button
                            type="button"
                            disabled={isProcessingPayment}
                            onClick={handleRequestPaymentLinkWhatsApp}
                            className="w-full py-3.5 px-4 rounded-sm bg-[#12BB40] hover:bg-[#0fa437] text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                          >
                            <MessageCircle className="h-4 w-4" />
                            <span>{isProcessingPayment ? 'Registrando pedido...' : 'Solicitar Pagamento (Pix no WhatsApp)'}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <p className="text-xs text-[#423C7B] leading-relaxed">
                            Clique abaixo para gerar o <strong>QR Code Pix oficial do PagBank</strong> no valor de{' '}
                            <strong className="text-[#2B2566]">R$ {effectiveAmount.toFixed(2).replace('.', ',')}</strong>. A confirmação é automática em segundos.
                          </p>
                          <button
                            type="button"
                            disabled={isProcessingPayment}
                            onClick={() => handlePagBankSubmit('pix')}
                            className="w-full py-3 px-4 rounded-sm bg-[#12BB40] hover:bg-[#0fa437] text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                          >
                            <QrCode className="h-4 w-4" />
                            <span>Gerar QR Code Pix PagBank</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Painel Cartão de Crédito */}
                  {pagbankMethod === 'credit_card' && DIRECT_WHATSAPP_PAYMENT_MODE && (
                    <div className="p-4 rounded-sm bg-white border border-[#E2DCCF] space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#2B2566] mb-1.5">
                          Escolha o parcelamento no Cartão de Crédito (1x a 3x) *
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[1, 2, 3].map((n) => {
                            const plan = installmentPlans.find((p) => p.installments === n);
                            const parcelVal = plan
                              ? (plan.installmentValueCents / 100).toFixed(2).replace('.', ',')
                              : (effectiveAmount / n).toFixed(2).replace('.', ',');
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setCardInstallments(n)}
                                className={`p-2.5 rounded-sm border text-center transition-all cursor-pointer ${
                                  cardInstallments === n
                                    ? 'bg-[#2B2566] text-[#F0B55E] border-[#2B2566] font-bold shadow-xs'
                                    : 'bg-[#FAF8F5] text-[#2B2566] border-[#D5CEBF] hover:border-[#2B2566]'
                                }`}
                              >
                                <div className="text-xs font-extrabold">{n}x</div>
                                <div className={`text-[10px] ${cardInstallments === n ? 'text-white/90' : 'text-[#68638C]'}`}>
                                  R$ {parcelVal}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[10px] text-[#68638C] mt-1.5">
                          Em 2x ou 3x aplicam-se as taxas de parcelamento do PagBank.
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isProcessingPayment}
                        onClick={handleRequestPaymentLinkWhatsApp}
                        className="w-full py-3.5 px-4 rounded-sm bg-[#2B2566] hover:bg-[#1E1A4D] text-[#F0B55E] text-xs font-bold uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>
                          {isProcessingPayment
                            ? 'Registrando pedido...'
                            : `Solicitar Pagamento (${cardInstallments}x no Cartão)`}
                        </span>
                      </button>
                    </div>
                  )}

                  {pagbankMethod === 'credit_card' && !DIRECT_WHATSAPP_PAYMENT_MODE && (
                    <div className="p-4 rounded-sm bg-white border border-[#E2DCCF] space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#2B2566] mb-1">
                          Nome impresso no cartão *
                        </label>
                        <input
                          type="text"
                          value={cardHolderName}
                          onChange={(e) => setCardHolderName(e.target.value.toUpperCase())}
                          placeholder={`${firstName} ${lastName}`.toUpperCase() || 'NOME COMPLETO'}
                          className="w-full px-3 py-2.5 rounded-sm border border-[#D5CEBF] bg-white text-sm text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#2B2566] mb-1">
                          Número do cartão *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={cardNumber}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                            setCardNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
                          }}
                          placeholder="0000 0000 0000 0000"
                          maxLength={19}
                          className="w-full px-3 py-2.5 rounded-sm border border-[#D5CEBF] bg-white text-sm font-mono text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#2B2566] mb-1">
                            Validade (MM/AA) *
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                              setCardExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                            }}
                            placeholder="12/29"
                            maxLength={5}
                            className="w-full px-3 py-2.5 rounded-sm border border-[#D5CEBF] bg-white text-sm font-mono text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#2B2566] mb-1">
                            CVV *
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="123"
                            maxLength={4}
                            className="w-full px-3 py-2.5 rounded-sm border border-[#D5CEBF] bg-white text-sm font-mono text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#2B2566] mb-1">
                          Parcelamento (máx. 3x — juros do parcelamento pagos pelo comprador)
                        </label>
                        <select
                          value={cardInstallments}
                          onChange={(e) => setCardInstallments(Number(e.target.value))}
                          className="w-full px-3 py-2.5 rounded-sm border border-[#D5CEBF] bg-white text-sm text-[#2B2566] focus:outline-none focus:border-[#2B2566]"
                        >
                          {(installmentPlans.length > 0
                            ? installmentPlans
                            : [1, 2, 3].map((n) => {
                                const base = Math.round(amount * 100);
                                if (n === 1) {
                                  return { installments: 1, installmentValueCents: base, totalAmountCents: base, interestCents: 0, interestFree: true };
                                }
                                const r = 0.0299;
                                const f = (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
                                const inst = Math.round(base * f);
                                return { installments: n, installmentValueCents: inst, totalAmountCents: inst * n, interestCents: inst * n - base, interestFree: false };
                              })
                          ).map((plan) => (
                            <option key={plan.installments} value={plan.installments}>
                              {plan.installments}x de R$ {(plan.installmentValueCents / 100).toFixed(2).replace('.', ',')}{' '}
                              {plan.installments === 1
                                ? `(à vista — R$ ${(plan.totalAmountCents / 100).toFixed(2).replace('.', ',')})`
                                : `(c/ juros PagBank — total R$ ${(plan.totalAmountCents / 100).toFixed(2).replace('.', ',')})`}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        disabled={isProcessingPayment}
                        onClick={() => handlePagBankSubmit('credit_card')}
                        className="w-full py-3 px-4 rounded-sm bg-[#2B2566] hover:bg-[#1E194D] text-[#F0B55E] text-xs font-bold uppercase tracking-wider shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <Lock className="h-4 w-4" />
                        <span>
                          Pagar R${' '}
                          {(
                            ((installmentPlans.find((p) => p.installments === cardInstallments)?.totalAmountCents ||
                              Math.round(amount * 100)) /
                              100)
                          )
                            .toFixed(2)
                            .replace('.', ',')}{' '}
                          com PagBank
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Botão de Retorno */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm border border-[#D5CEBF] text-xs font-semibold text-[#2B2566] hover:bg-[#F4EFE6] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Voltar</span>
                </button>

                <div className="flex items-center gap-1 text-[11px] text-[#68638C]">
                  <Lock className="h-3.5 w-3.5 text-[#12BB40]" />
                  <span>Criptografia SSL de 256 bits</span>
                </div>
              </div>
            </div>
          )}

          {/* =====================================================================
              ETAPA 4: VALIDAÇÃO & SUCESSO COM VOUCHER, BÔNUS E BOTÃO WHATSAPP
              ===================================================================== */}
          {currentStep === 4 && (
            <div className="text-center py-3 space-y-4 font-sans">
              <div className="w-14 h-14 rounded-full bg-[#12BB40]/15 text-[#12BB40] mx-auto flex items-center justify-center border-2 border-[#12BB40] shadow-sm animate-in zoom-in-75 duration-300">
                <CheckCircle className="h-8 w-8 text-[#12BB40]" />
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 border border-green-200">
                  <span className="w-2 h-2 rounded-full bg-[#12BB40] animate-ping" />
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[#12BB40]">
                    TRANSAÇÃO CONCLUÍDA COM SUCESSO
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#2B2566] tracking-normal font-sans">
                  {isPatota
                    ? 'Assinatura Confirmada com Sucesso!'
                    : serviceType === 'bussula'
                    ? 'Bússola Guia Confirmada com Sucesso!'
                    : isLoja
                    ? 'Compra Confirmada com Sucesso!'
                    : 'Atendimento Confirmado com Sucesso!'}
                </h3>
                <p className="text-xs text-[#423C7B] max-w-md mx-auto leading-relaxed">
                  {isPatota
                    ? `Sua assinatura da Patota Astral foi aprovada com sucesso pela operadora (Pedido #${confirmedOrderId}). Seu voucher oficial está ativo e seu acesso liberado!`
                    : `Sua transação do pedido #${confirmedOrderId} foi autorizada e aprovada com sucesso. Seu voucher oficial já foi gerado!`}
                </p>
              </div>

              {/* Cartão do Voucher e Resumo Oficial da Transação (Cantos Retos e Elegante) */}
              <div className="p-4 rounded-sm bg-gradient-to-br from-[#2B2566] to-[#362E7A] text-white text-left space-y-2 max-w-md mx-auto shadow-md border border-[#F0B55E]/40 font-sans">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs text-[#E6E3F1]">Código do Voucher:</span>
                  <span className="font-mono text-sm font-bold text-[#F0B55E] tracking-wider">
                    {confirmedVoucher || 'C6261111-CONFIRMADO'}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs text-[#E6E3F1]">Número do Pedido:</span>
                  <span className="font-mono text-xs font-semibold text-[#E6E3F1]">
                    #{confirmedOrderId}
                  </span>
                </div>

                {confirmedBonus && (
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-xs text-[#E6E3F1] flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-[#F0B55E]" />
                      <span>Bônus de Boas-Vindas:</span>
                    </span>
                    <span className="font-mono text-xs font-bold text-[#12BB40]">
                      {confirmedBonus}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="text-[#E6E3F1]">Titular:</span>
                  <span className="font-bold text-white">{firstName} {lastName}</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E6E3F1]">Valor Pago:</span>
                  <span className="font-bold text-[#F0B55E]">R$ {amount.toFixed(2).replace('.', ',')}</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E6E3F1]">Status da Transação:</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#12BB40]">
                    <Check className="h-3.5 w-3.5" />
                    <span>Aprovado & Concluído</span>
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E6E3F1]">E-mail Registrado:</span>
                  <span className="text-white truncate max-w-[180px]">{email}</span>
                </div>

                {isLoja && street && (
                  <div className="border-t border-white/10 pt-2 text-[11px] text-[#E6E3F1]">
                    <span className="block font-bold text-white mb-0.5">Endereço de Envio:</span>
                    <span>{street}, nº {number} - {neighborhood}, {city}/{state} (CEP: {cep})</span>
                  </div>
                )}
              </div>

              {/* Botões de Ação no WhatsApp: Direcionamento Imediato */}
              <div className="space-y-2.5 max-w-md mx-auto pt-1 font-sans">
                {/* Botão em Destaque Oficial: Direcionar para o WhatsApp */}
                <a
                  href={`https://wa.me/${SITE_CONFIG.whatsappNumberRaw}?text=${encodeURIComponent(getWhatsAppApprovedMessage())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-sm bg-[#25D366] hover:bg-[#20bd5a] active:scale-98 text-white font-bold py-3.5 px-5 text-xs sm:text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  <MessageCircle className="h-5 w-5 fill-white text-[#25D366]" />
                  <span>DIRECIONAR PARA O WHATSAPP</span>
                </a>

                {/* Se for Patota Astral, também exibe o botão direto do Grupo VIP */}
                {isPatota && (
                  <a
                    href={patotaGroupInviteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-sm bg-[#128C7E] hover:bg-[#075E54] text-white font-semibold py-2.5 px-4 text-xs uppercase tracking-wider shadow-xs transition-colors cursor-pointer"
                  >
                    <span>Entrar no Grupo VIP da Patota no WhatsApp</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                <p className="text-[11px] text-[#68638C] leading-relaxed">
                  ✉️ Uma confirmação oficial completa foi enviada para o seu e-mail <strong>{email}</strong>.
                </p>

                <div className="pt-2 flex items-center justify-center gap-3">
                  <button
                    onClick={() => {
                      sessionStorage.setItem('casa6_member_email', email);
                      if (cpf) sessionStorage.setItem('casa6_member_cpf', cpf);
                      onClose();
                      window.location.href = '/membros';
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2B2566] hover:text-[#B87314] uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <span>Acessar Área de Membros</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>

                  <span className="text-[#E2DCCF]">•</span>

                  <button
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#68638C] hover:text-[#2B2566] uppercase tracking-wider cursor-pointer"
                  >
                    <span>Fechar Janela</span>
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
