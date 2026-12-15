/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Área de Membros Oficial (/membros)
 * - Login: E-mail de cadastro + Senha (CPF cadastrado)
 * - Cadastro Avulso sincronizado em tempo real com Firestore (crm_contatos) e Calculadoras Astrais
 * - Minhas Bússolas: Bússola Pessoal liberada para todos os cadastros; Amorosa, Profissional e Reconexão com prévia + botão de compra
 * - Meu Mapa Natal & Atendimentos: prévia + botão de compra para não-compradores + vitrine dos 4 atendimentos (Pronto Socorro, Mapa Natal, Revolução Solar, Combo Astral)
 * - Minhas Compras: histórico unificado de pedidos e assinatura Patota Astral
 * - Meu Cadastro: atualização completa dos dados pessoais e astrais sincronizada com o banco de dados
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  Lock,
  Download,
  FileText,
  CheckCircle2,
  Compass,
  ShieldCheck,
  LogOut,
  Eye,
  EyeOff,
  Sparkles,
  ShoppingBag,
  Settings,
  UserPlus,
  LogIn,
  AlertCircle,
  Heart,
  Briefcase,
  Sun,
  Moon,
  Star,
  Calendar,
  MapPin,
  Clock,
  Save,
  Crown,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import { OrderRecord } from '../../types';
import {
  CRMContactDetail,
  calculatePatotaSubscriptionState,
  subscribeCRMContacts
} from '../../services/crmService';
import {
  AstrologicalTransitMonth,
  BussolaItem,
  BussolaType,
  downloadBussolaPDF,
  getBussolaTransitosList,
  getBussolaTypeLabel,
  subscribeBussolaItems,
  subscribeBussolaTransitos
} from '../../services/bussolaService';
import {
  NatalMapAnalysisRecord,
  downloadNatalMapPDF,
  subscribeNatalAnalyses
} from '../../services/natalMapService';
import {
  CATALOG_ATENDIMENTOS,
  AtendimentoProduct
} from '../../services/catalogService';
import {
  authenticateMemberByEmailAndCpf,
  buildLiveBussolaForMember,
  cleanCPF,
  extractTeaserSnippet,
  fetchMemberOrders,
  formatCPF,
  formatWhatsAppMask,
  registerAvulsoMember,
  resolveMemberAccessEntitlements,
  updateMemberProfile
} from '../../services/memberPortalService';
import { calculateFullNatalChart, parseDate, parseTime } from '../../utils/astroEngine';
import { AstroChartMandala } from '../../components/AstroChartMandala';
import { MercadoPagoCheckoutModal } from '../../components/common/MercadoPagoCheckoutModal';

type AuthMode = 'login' | 'register';
type MemberWorkspaceTab = 'bussolas' | 'mapa' | 'compras' | 'cadastro';

const UF_OPTIONS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
];

const BUSSOLA_CATALOG: Array<{
  tipo: BussolaType;
  title: string;
  shortTitle: string;
  price: number;
  tagline: string;
  badge: string;
}> = [
  {
    tipo: 'pessoal',
    title: 'Bússola Pessoal',
    shortTitle: 'Pessoal',
    price: 47,
    tagline: 'Rotina, vitalidade, decisões do mês e autocuidado prático.',
    badge: 'Liberada para cadastrados'
  },
  {
    tipo: 'amorosa',
    title: 'Bússola Amorosa',
    shortTitle: 'Amorosa',
    price: 47,
    tagline: 'Vínculos afetivos, trocas sinceras, timing e conversas importantes.',
    badge: 'Avulsa • R$ 47'
  },
  {
    tipo: 'profissional',
    title: 'Bússola Profissional',
    shortTitle: 'Profissional',
    price: 47,
    tagline: 'Carreira, projetos, ritmo produtivo e decisões estratégicas.',
    badge: 'Avulsa • R$ 47'
  },
  {
    tipo: 'reconexao',
    title: 'Bússola de Reconexão',
    shortTitle: 'Reconexão',
    price: 47,
    tagline: 'Maternidade, respiro emocional, limites e reconexão interna.',
    badge: 'Avulsa • R$ 47'
  }
];

function maskCpfDisplay(cpf?: string): string {
  const digits = cleanCPF(cpf);
  if (digits.length !== 11) return 'CPF vinculado';
  return `***.***.***-${digits.slice(9, 11)}`;
}

export const MembrosView: React.FC = () => {
  // Estado de Autenticação
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginCpf, setLoginCpf] = useState('');
  const [showPasswordCpf, setShowPasswordCpf] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);

  // Estado do Formulário de Cadastro Avulso
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regCpf, setRegCpf] = useState('');
  const [regBirthDay, setRegBirthDay] = useState('');
  const [regBirthMonth, setRegBirthMonth] = useState('');
  const [regBirthYear, setRegBirthYear] = useState('');
  const [regBirthHour, setRegBirthHour] = useState('');
  const [regBirthMinute, setRegBirthMinute] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regState, setRegState] = useState('SP');

  // Estado da Sessão Autenticada
  const [memberContact, setMemberContact] = useState<CRMContactDetail | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [activeTab, setActiveTab] = useState<MemberWorkspaceTab>('bussolas');

  // Dados Sincronizados em Tempo Real com Firestore
  const [allBussolaItems, setAllBussolaItems] = useState<BussolaItem[]>([]);
  const [allTransits, setAllTransits] = useState<AstrologicalTransitMonth[]>(() =>
    getBussolaTransitosList()
  );
  const [natalAnalysesMap, setNatalAnalysesMap] = useState<Record<string, NatalMapAnalysisRecord>>({});
  const atendimentosList: AtendimentoProduct[] = CATALOG_ATENDIMENTOS;

  // Seleções de UI nas Bússolas
  const [selectedBussolaType, setSelectedBussolaType] = useState<BussolaType>('pessoal');
  const [selectedCompetenciaByType, setSelectedCompetenciaByType] = useState<
    Partial<Record<BussolaType, string>>
  >({});
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Estado da Aba Meu Cadastro (edição)
  const [editNome, setEditNome] = useState('');
  const [editSobrenome, setEditSobrenome] = useState('');
  const [editApelido, setEditApelido] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editCpf, setEditCpf] = useState('');
  const [editDay, setEditDay] = useState('');
  const [editMonth, setEditMonth] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editHour, setEditHour] = useState('');
  const [editMinute, setEditMinute] = useState('');
  const [editCidade, setEditCidade] = useState('');
  const [editUf, setEditUf] = useState('SP');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Modal de Checkout PagBank integrado para desbloqueio imediato
  const [checkoutModal, setCheckoutModal] = useState<{
    open: boolean;
    serviceType: 'bussula' | 'patota' | 'loja' | 'atendimento';
    itemTitle: string;
    amount: number;
  }>({
    open: false,
    serviceType: 'bussula',
    itemTitle: '',
    amount: 0
  });

  // 1. Restaura sessão salva se o usuário já autenticou nesta aba
  useEffect(() => {
    const savedEmail = sessionStorage.getItem('casa6_member_email');
    const savedCpf = sessionStorage.getItem('casa6_member_cpf');
    if (savedEmail && savedCpf) {
      setLoginEmail(savedEmail);
      setLoginCpf(formatCPF(savedCpf));
      setAuthLoading(true);
      authenticateMemberByEmailAndCpf(savedEmail, savedCpf)
        .then((res) => {
          if (res.ok && res.contact) {
            setMemberContact(res.contact);
            setOrders(res.orders || []);
          }
        })
        .finally(() => setAuthLoading(false));
    }
  }, []);

  // 3. Subscriptions em tempo real quando o membro está autenticado
  useEffect(() => {
    if (!memberContact) return;

    const unsubBussolas = subscribeBussolaItems((items) => {
      setAllBussolaItems(items);
    });
    const unsubTransits = subscribeBussolaTransitos((transits) => {
      if (transits.length > 0) setAllTransits(transits);
    });
    const unsubNatal = subscribeNatalAnalyses((map) => {
      setNatalAnalysesMap(map);
    });
    const unsubCRM = subscribeCRMContacts((contacts) => {
      const fresh = contacts.find(
        (c) =>
          c.id === memberContact.id ||
          (c.email || '').trim().toLowerCase() === (memberContact.email || '').trim().toLowerCase()
      );
      if (fresh) {
        setMemberContact((prev) =>
          prev && prev.updatedAt === fresh.updatedAt && prev.sol === fresh.sol && prev.cpf === fresh.cpf
            ? prev
            : fresh
        );
      }
    });

    return () => {
      unsubBussolas();
      unsubTransits();
      unsubNatal();
      unsubCRM();
    };
  }, [memberContact?.id, memberContact?.email]);

  // 4. Popula o formulário de edição sempre que memberContact mudar
  useEffect(() => {
    if (!memberContact) return;
    setEditNome(memberContact.nome || '');
    setEditSobrenome(memberContact.sobrenome || '');
    setEditApelido(memberContact.apelido || memberContact.nome || '');
    setEditEmail(memberContact.email || '');
    setEditWhatsapp(memberContact.whatsapp || '');
    setEditCpf(formatCPF(memberContact.cpf || sessionStorage.getItem('casa6_member_cpf') || ''));

    const parsedDate = parseDate(memberContact.dataNascimento);
    setEditDay(parsedDate ? String(parsedDate.day).padStart(2, '0') : memberContact.diaNascimento || '');
    setEditMonth(
      parsedDate
        ? String(parsedDate.month).padStart(2, '0')
        : memberContact.mesNumero
        ? String(memberContact.mesNumero).padStart(2, '0')
        : ''
    );
    setEditYear(parsedDate ? String(parsedDate.year) : memberContact.anoNascimento || '');

    const parsedTime = parseTime(memberContact.horarioNascimento);
    setEditHour(parsedTime ? String(parsedTime.hour).padStart(2, '0') : '12');
    setEditMinute(parsedTime ? String(parsedTime.minute).padStart(2, '0') : '00');

    setEditCidade(memberContact.cidade || '');
    setEditUf((memberContact.uf || 'SP').toUpperCase());
  }, [memberContact]);

  // 5. Regras de Liberação de Conteúdo (Bússola Pessoal liberada; outras Bússolas e Mapa Natal exigem compra)
  const entitlements = useMemo(
    () => resolveMemberAccessEntitlements(memberContact, orders),
    [memberContact, orders]
  );

  // 6. Bússolas salvas no Firestore para este membro, agrupadas por tipo
  const memberBussolasByType = useMemo(() => {
    const grouped: Record<BussolaType, BussolaItem[]> = {
      pessoal: [],
      amorosa: [],
      profissional: [],
      reconexao: []
    };
    if (!memberContact) return grouped;

    const targetId = memberContact.id;
    const targetEmail = (memberContact.email || '').trim().toLowerCase();

    allBussolaItems.forEach((item) => {
      const sameId = item.clienteId && item.clienteId === targetId;
      const sameEmail =
        targetEmail &&
        item.email &&
        item.email.trim().toLowerCase() === targetEmail;
      if (sameId || sameEmail) {
        const t: BussolaType = item.tipo || 'pessoal';
        grouped[t].push(item);
      }
    });

    (Object.keys(grouped) as BussolaType[]).forEach((t) => {
      grouped[t].sort((a, b) => (b.updatedAt || b.competencia || '').localeCompare(a.updatedAt || a.competencia || ''));
    });

    return grouped;
  }, [allBussolaItems, memberContact]);

  // Item ativo (salvo no DB ou gerado ao vivo pelo motor oficial como prévia/leitura)
  const activeBussolaItem: BussolaItem | null = useMemo(() => {
    if (!memberContact) return null;
    const savedList = memberBussolasByType[selectedBussolaType] || [];
    const chosenComp = selectedCompetenciaByType[selectedBussolaType];
    if (savedList.length > 0) {
      if (chosenComp) {
        const found = savedList.find((item) => item.competencia === chosenComp);
        if (found) return found;
      }
      return savedList[0];
    }
    return buildLiveBussolaForMember(memberContact, selectedBussolaType, allTransits);
  }, [memberContact, memberBussolasByType, selectedBussolaType, selectedCompetenciaByType, allTransits]);

  // 7. Mapa Natal calculado em tempo real com os dados cadastrais do membro
  const natalChart = useMemo(() => {
    if (!memberContact) return null;
    return calculateFullNatalChart(
      memberContact.fullName || memberContact.nome,
      memberContact.dataNascimento || '15/05/1995',
      memberContact.horarioNascimento || '12:00',
      memberContact.cidade || 'São Paulo',
      memberContact.uf || 'SP'
    );
  }, [memberContact]);

  const memberNatalAnalysis: NatalMapAnalysisRecord | null = useMemo(() => {
    if (!memberContact) return null;
    if (natalAnalysesMap[memberContact.id]) return natalAnalysesMap[memberContact.id];
    const targetEmail = (memberContact.email || '').trim().toLowerCase();
    const byEmail = Object.values(natalAnalysesMap).find(
      (rec) => (rec.clientEmail || '').trim().toLowerCase() === targetEmail
    );
    return byEmail || null;
  }, [memberContact, natalAnalysesMap]);

  // 8. Os 4 atendimentos oficiais exibidos na aba do Mapa Natal
  const featuredAtendimentos = useMemo(() => {
    const preferredIds = [
      'pronto-socorro-astrologico',
      'mapa-natal',
      'mapa-revolucao-solar',
      'combo-mapa-roda-revolucao'
    ];
    const ordered: AtendimentoProduct[] = [];
    preferredIds.forEach((pid) => {
      const found =
        atendimentosList.find((a) => a.id === pid) ||
        CATALOG_ATENDIMENTOS.find((a) => a.id === pid);
      if (found) ordered.push(found);
    });
    return ordered;
  }, [atendimentosList]);

  // 9. Estado da Assinatura Patota Astral
  const patotaState = useMemo(
    () => (memberContact ? calculatePatotaSubscriptionState(memberContact) : null),
    [memberContact]
  );

  // 10. Histórico unificado de compras (Firestore orders + CRM servicesHistory)
  const unifiedPurchases = useMemo(() => {
    const rows: Array<{
      id: string;
      title: string;
      date: string;
      amount: number;
      status: string;
      voucherCode?: string;
      serviceType?: string;
    }> = [];

    const seenKeys = new Set<string>();

    orders.forEach((ord) => {
      const key = ord.id;
      seenKeys.add(key);
      rows.push({
        id: ord.id,
        title: ord.itemTitle,
        date: ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('pt-BR') : '—',
        amount: Number(ord.amount) || 0,
        status:
          ord.status === 'approved'
            ? 'Confirmado'
            : ord.status === 'pending' || ord.status === 'in_process'
            ? 'Pendente'
            : 'Confirmado',
        voucherCode: ord.voucherCode,
        serviceType: ord.serviceType
      });
    });

    (memberContact?.servicesHistory || []).forEach((srv) => {
      if (!seenKeys.has(srv.id)) {
        rows.push({
          id: srv.id,
          title: srv.serviceName,
          date: srv.date || '—',
          amount: Number(srv.amount) || 0,
          status:
            srv.status === 'concluido'
              ? 'Concluído'
              : srv.status === 'agendado'
              ? 'Agendado'
              : 'Em andamento'
        });
      }
    });

    return rows;
  }, [orders, memberContact]);

  // Dados pré-preenchidos para abrir o Checkout PagBank
  const checkoutCustomerData = useMemo(() => {
    if (!memberContact) return undefined;
    const pDate = parseDate(memberContact.dataNascimento);
    const pTime = parseTime(memberContact.horarioNascimento);
    return {
      firstName: memberContact.nome,
      lastName: memberContact.sobrenome,
      email: memberContact.email,
      whatsapp: memberContact.whatsapp,
      cpf: formatCPF(memberContact.cpf || sessionStorage.getItem('casa6_member_cpf') || ''),
      birthData: {
        birthDay: pDate ? String(pDate.day).padStart(2, '0') : memberContact.diaNascimento || '',
        birthMonth: pDate ? String(pDate.month).padStart(2, '0') : '',
        birthYear: pDate ? String(pDate.year) : memberContact.anoNascimento || '',
        birthHour: pTime ? String(pTime.hour).padStart(2, '0') : '12',
        birthMinute: pTime ? String(pTime.minute).padStart(2, '0') : '00',
        city: memberContact.cidade || '',
        state: memberContact.uf || 'SP'
      }
    };
  }, [memberContact]);

  // Handlers de Autenticação e Cadastro
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setWelcomeBanner(null);
    setAuthLoading(true);
    try {
      const res = await authenticateMemberByEmailAndCpf(loginEmail, loginCpf);
      if (!res.ok || !res.contact) {
        setAuthError(res.error || 'Não foi possível validar seu acesso.');
        return;
      }
      sessionStorage.setItem('casa6_member_email', res.contact.email);
      sessionStorage.setItem('casa6_member_cpf', cleanCPF(loginCpf));
      setMemberContact(res.contact);
      setOrders(res.orders || []);
      if (res.firstAccessLinked) {
        setWelcomeBanner(
          'Primeiro acesso confirmado! Seu CPF foi vinculado com segurança ao seu cadastro como sua senha permanente.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setWelcomeBanner(null);
    setAuthLoading(true);
    try {
      const res = await registerAvulsoMember({
        firstName: regFirstName,
        lastName: regLastName,
        email: regEmail,
        whatsapp: regWhatsapp,
        cpf: regCpf,
        birthDay: regBirthDay,
        birthMonth: regBirthMonth,
        birthYear: regBirthYear,
        birthHour: regBirthHour,
        birthMinute: regBirthMinute,
        city: regCity,
        state: regState
      });
      if (!res.ok || !res.contact) {
        setAuthError(res.error || 'Verifique os dados informados e tente novamente.');
        return;
      }
      sessionStorage.setItem('casa6_member_email', res.contact.email);
      sessionStorage.setItem('casa6_member_cpf', cleanCPF(regCpf));
      setMemberContact(res.contact);
      setOrders(res.orders || []);
      setWelcomeBanner(
        'Cadastro concluído com sucesso! Sua Bússola Pessoal já está calculada e liberada aqui na sua Área de Membros.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('casa6_member_email');
    sessionStorage.removeItem('casa6_member_cpf');
    setMemberContact(null);
    setOrders([]);
    setLoginEmail('');
    setLoginCpf('');
    setWelcomeBanner(null);
    setAuthError('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberContact) return;
    setProfileFeedback(null);
    setIsSavingProfile(true);
    try {
      const res = await updateMemberProfile(memberContact, {
        nome: editNome,
        sobrenome: editSobrenome,
        apelido: editApelido,
        email: editEmail,
        whatsapp: editWhatsapp,
        cpf: editCpf,
        birthDay: editDay,
        birthMonth: editMonth,
        birthYear: editYear,
        birthHour: editHour,
        birthMinute: editMinute,
        cidade: editCidade,
        uf: editUf
      });
      if (!res.ok || !res.contact) {
        setProfileFeedback({
          type: 'error',
          text: res.error || 'Não foi possível atualizar o cadastro.'
        });
        return;
      }
      setMemberContact(res.contact);
      sessionStorage.setItem('casa6_member_email', res.contact.email);
      sessionStorage.setItem('casa6_member_cpf', cleanCPF(editCpf));
      setProfileFeedback({
        type: 'success',
        text: 'Dados atualizados e sincronizados com seu Mapa Natal e Bússolas!'
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleOpenCheckout = (
    serviceType: 'bussula' | 'patota' | 'loja' | 'atendimento',
    itemTitle: string,
    amount: number
  ) => {
    setCheckoutModal({
      open: true,
      serviceType,
      itemTitle,
      amount
    });
  };

  const handleCheckoutSuccess = async () => {
    if (!memberContact) return;
    const freshOrders = await fetchMemberOrders(
      memberContact.email,
      memberContact.cpf || sessionStorage.getItem('casa6_member_cpf') || ''
    );
    setOrders(freshOrders);
    setWelcomeBanner(
      `Compra confirmada (${checkoutModal.itemTitle})! Seu acesso foi sincronizado automaticamente na Área de Membros.`
    );
  };

  const handleDownloadBussola = async (item: BussolaItem) => {
    setIsDownloadingPdf(true);
    try {
      downloadBussolaPDF(item, memberContact || undefined);
    } finally {
      setTimeout(() => setIsDownloadingPdf(false), 600);
    }
  };

  const handleDownloadMapaNatal = async () => {
    if (!memberContact || !natalChart) return;
    setIsDownloadingPdf(true);
    try {
      await downloadNatalMapPDF(natalChart, memberNatalAnalysis);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Texto de prévia (teaser) do Mapa Natal para quem ainda não comprou
  const natalTeaserText = useMemo(() => {
    if (memberNatalAnalysis?.closingMessage || memberNatalAnalysis?.rawMeetingNotes) {
      return extractTeaserSnippet(
        memberNatalAnalysis.closingMessage || memberNatalAnalysis.rawMeetingNotes,
        230
      );
    }
    if (natalChart) {
      const sunInterpretation = natalChart.planets.find((p) => p.name === 'Sol')?.interpretation;
      const moonInterpretation = natalChart.planets.find((p) => p.name === 'Lua')?.interpretation;
      const combined = [
        `Seu Mapa Natal revela um eixo solar em ${natalChart.sunSign}, Lua em ${natalChart.moonSign} e Ascendente em ${natalChart.ascendantSign}.`,
        sunInterpretation,
        moonInterpretation
      ]
        .filter(Boolean)
        .join(' ');
      return extractTeaserSnippet(combined, 230);
    }
    return 'Seu Mapa Natal revela como sua essência, suas emoções, seus relacionamentos e seu propósito profissional se entrelaçam na prática...';
  }, [memberNatalAnalysis, natalChart]);

  // =========================================================================
  // TELA 1: LOGIN & CADASTRO AVULSO (NÃO AUTENTICADO)
  // =========================================================================
  if (!memberContact) {
    return (
      <div className="bg-[#FAF8F5] min-h-screen py-14 sm:py-20 px-4 sm:px-6 text-[#22205A]">
        <div className="max-w-3xl mx-auto">
          {/* Cabeçalho Editorial */}
          <div className="text-center mb-8 sm:mb-10">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[0.22em] text-[#B87D20] mb-3">
              CASA 6 • BIANCA TOFOLI
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#2B2566] tracking-tight">
              Área de Membros
            </h1>
            <p className="text-sm sm:text-base text-[#5E5A82] mt-2.5 max-w-xl mx-auto leading-relaxed">
              Acesse suas Bússolas Astrológicas, seu Mapa Natal, seu histórico de compras e mantenha seus dados astrais sempre atualizados em um só lugar.
            </p>
          </div>

          {/* Card Principal */}
          <div className="bg-white border border-[#E5E0D8] rounded-3xl shadow-sm overflow-hidden">
            {/* Abas Entrar / Criar Cadastro */}
            <div className="grid grid-cols-2 border-b border-[#EFEAE2] bg-[#FAF8F5]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`py-4 px-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                  authMode === 'login'
                    ? 'bg-white text-[#2B2566] border-b-2 border-[#2B2566]'
                    : 'text-[#68638C] hover:text-[#2B2566]'
                }`}
              >
                <LogIn className="h-4 w-4" />
                <span>Já tenho cadastro (Entrar)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`py-4 px-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                  authMode === 'register'
                    ? 'bg-white text-[#2B2566] border-b-2 border-[#2B2566]'
                    : 'text-[#68638C] hover:text-[#2B2566]'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                <span>Não tenho cadastro (Criar conta)</span>
              </button>
            </div>

            <div className="p-6 sm:p-10">
              {authError && (
                <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-medium flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {authMode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-5 max-w-md mx-auto">
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA] text-xs text-[#5E5A82] leading-relaxed">
                    <strong className="text-[#2B2566] block mb-1">Como fazer login:</strong>
                    Use o seu <strong>e-mail de cadastro</strong> e a sua <strong>senha é sempre o seu CPF</strong> (somente números ou formatado).
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#2B2566] mb-1.5">
                      Login (Seu E-mail cadastrado)
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3.5 h-4 w-4 text-[#8B86A8]" />
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="seuemail@exemplo.com"
                        className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#2B2566] mb-1.5">
                      Senha (Seu CPF)
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#8B86A8]" />
                      <input
                        type={showPasswordCpf ? 'text' : 'password'}
                        required
                        inputMode="numeric"
                        value={loginCpf}
                        onChange={(e) => setLoginCpf(formatCPF(e.target.value))}
                        placeholder="000.000.000-00"
                        maxLength={14}
                        className="w-full pl-10 pr-11 py-3 text-sm bg-white border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswordCpf((prev) => !prev)}
                        className="absolute right-3 top-3 text-[#7A7599] hover:text-[#2B2566] p-0.5"
                        aria-label="Mostrar ou ocultar CPF"
                      >
                        {showPasswordCpf ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#7A7599] mt-1.5">
                      Se você já tinha cadastro na Casa 6 e é seu primeiro acesso no novo site, digite seu CPF válido para vinculá-lo automaticamente.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3.5 px-6 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {authLoading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Validando acesso...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4 text-[#F0B55E]" />
                        <span>Entrar na Área de Membros</span>
                      </>
                    )}
                  </button>

                  <div className="pt-3 text-center border-t border-[#F0ECE4]">
                    <p className="text-xs text-[#68638C]">
                      Ainda não tem cadastro na Casa 6?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('register');
                          setAuthError('');
                        }}
                        className="font-bold text-[#2B2566] underline hover:text-[#B87D20]"
                      >
                        Criar meu cadastro gratuito agora
                      </button>
                    </p>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-6">
                  <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA] text-xs text-[#5E5A82] leading-relaxed">
                    <strong className="text-[#2B2566] block mb-1">Cadastro gratuito na Casa 6:</strong>
                    Preencha seus dados pessoais e de nascimento. Com eles, sincronizamos seu perfil com as calculadoras astrais e já liberamos gratuitamente a sua <strong>Bússola Pessoal</strong>. Nos próximos acessos, entre com seu <strong>E-mail</strong> e seu <strong>CPF</strong> como senha.
                  </div>

                  {/* Dados Pessoais */}
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-3">
                      1. Seus Dados de Acesso e Contato
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Nome *</label>
                        <input
                          type="text"
                          required
                          value={regFirstName}
                          onChange={(e) => setRegFirstName(e.target.value)}
                          placeholder="Ex: Maria"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Sobrenome *</label>
                        <input
                          type="text"
                          required
                          value={regLastName}
                          onChange={(e) => setRegLastName(e.target.value)}
                          placeholder="Ex: Silva"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">E-mail (será seu login) *</label>
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="seuemail@exemplo.com"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">WhatsApp (com DDD) *</label>
                        <input
                          type="tel"
                          required
                          value={regWhatsapp}
                          onChange={(e) => setRegWhatsapp(formatWhatsAppMask(e.target.value))}
                          placeholder="(11) 99999-9999"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">
                          CPF (será sempre a sua senha de entrada) *
                        </label>
                        <input
                          type="text"
                          required
                          inputMode="numeric"
                          value={regCpf}
                          onChange={(e) => setRegCpf(formatCPF(e.target.value))}
                          placeholder="000.000.000-00"
                          maxLength={14}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Dados de Nascimento (Mapa Astral) */}
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-3">
                      2. Dados de Nascimento (para cálculo da Bússola e Mapa Natal)
                    </h3>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Dia *</label>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          required
                          value={regBirthDay}
                          onChange={(e) => setRegBirthDay(e.target.value)}
                          placeholder="DD"
                          className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Mês *</label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          required
                          value={regBirthMonth}
                          onChange={(e) => setRegBirthMonth(e.target.value)}
                          placeholder="MM"
                          className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Ano *</label>
                        <input
                          type="number"
                          min={1920}
                          max={new Date().getFullYear()}
                          required
                          value={regBirthYear}
                          onChange={(e) => setRegBirthYear(e.target.value)}
                          placeholder="AAAA"
                          className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Hora *</label>
                        <input
                          type="number"
                          min={0}
                          max={23}
                          required
                          value={regBirthHour}
                          onChange={(e) => setRegBirthHour(e.target.value)}
                          placeholder="HH"
                          className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">Minuto *</label>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          required
                          value={regBirthMinute}
                          onChange={(e) => setRegBirthMinute(e.target.value)}
                          placeholder="MM"
                          className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">
                          Cidade de nascimento *
                        </label>
                        <input
                          type="text"
                          required
                          value={regCity}
                          onChange={(e) => setRegCity(e.target.value)}
                          placeholder="Ex: São Paulo"
                          className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#2B2566] mb-1">
                          Estado (UF) *
                        </label>
                        <select
                          required
                          value={regState}
                          onChange={(e) => setRegState(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                        >
                          {UF_OPTIONS.map((uf) => (
                            <option key={uf} value={uf}>
                              {uf}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3.5 px-6 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {authLoading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Salvando cadastro e calculando seu mapa...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-[#F0B55E]" />
                        <span>Concluir Cadastro e Acessar minha Bússola Pessoal</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TELA 2: ÁREA DE TRABALHO AUTENTICADA DO MEMBRO
  // =========================================================================
  const isSelectedBussolaUnlocked = entitlements.unlockedBussolas[selectedBussolaType];
  const savedItemsForSelectedType = memberBussolasByType[selectedBussolaType] || [];

  return (
    <div className="bg-[#FAF8F5] min-h-screen py-10 sm:py-14 px-4 sm:px-6 text-[#22205A]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Cabeçalho do Membro */}
        <div className="bg-[#2B2566] text-white rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F0B55E]">
                  ÁREA DE MEMBROS • CASA 6
                </span>
                {memberContact.patotaStatus === 'Ativo' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#F0B55E]/20 border border-[#F0B55E]/40 text-[#F0B55E] text-[11px] font-bold">
                    <Crown className="h-3 w-3" />
                    Patota Astral Ativa
                  </span>
                )}
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold">
                Olá, {memberContact.apelido || memberContact.nome}!
              </h1>
              <p className="text-xs sm:text-sm text-white/75 mt-1">
                {memberContact.email} • Senha vinculada: {maskCpfDisplay(memberContact.cpf)}
              </p>

              {/* Tríade Astrológica Sincronizada */}
              <div className="flex flex-wrap gap-2.5 mt-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs">
                  <Sun className="h-3.5 w-3.5 text-[#F0B55E]" />
                  <span className="text-white/70">Sol:</span>
                  <strong>{memberContact.sol || natalChart?.sunSign || '—'}</strong>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs">
                  <Moon className="h-3.5 w-3.5 text-[#F0B55E]" />
                  <span className="text-white/70">Lua:</span>
                  <strong>{memberContact.lua || natalChart?.moonSign || '—'}</strong>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs">
                  <Star className="h-3.5 w-3.5 text-[#F0B55E]" />
                  <span className="text-white/70">Ascendente:</span>
                  <strong>{memberContact.ascendente || natalChart?.ascendantSign || '—'}</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start lg:self-center">
              <button
                type="button"
                onClick={() => setActiveTab('cadastro')}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-2 transition-colors"
              >
                <Settings className="h-4 w-4 text-[#F0B55E]" />
                <span>Atualizar Cadastro</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2.5 rounded-xl bg-white text-[#2B2566] hover:bg-[#FAF8F5] text-xs font-bold flex items-center gap-2 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Sair</span>
              </button>
            </div>
          </div>
        </div>

        {/* Aviso de Boas-Vindas / Desbloqueio */}
        {welcomeBanner && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-3.5 text-xs sm:text-sm text-emerald-900 font-medium flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>{welcomeBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setWelcomeBanner(null)}
              className="text-xs font-bold text-emerald-800 hover:underline shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Navegação de Abas da Área de Trabalho */}
        <div className="bg-white border border-[#E5E0D8] rounded-2xl p-2 grid grid-cols-2 lg:grid-cols-4 gap-2 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('bussolas')}
            className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'bussolas'
                ? 'bg-[#2B2566] text-white shadow-xs'
                : 'text-[#5E5A82] hover:bg-[#FAF8F5]'
            }`}
          >
            <Compass className={`h-4 w-4 ${activeTab === 'bussolas' ? 'text-[#F0B55E]' : ''}`} />
            <span>Minhas Bússolas</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mapa')}
            className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'mapa'
                ? 'bg-[#2B2566] text-white shadow-xs'
                : 'text-[#5E5A82] hover:bg-[#FAF8F5]'
            }`}
          >
            <Sparkles className={`h-4 w-4 ${activeTab === 'mapa' ? 'text-[#F0B55E]' : ''}`} />
            <span>Meu Mapa Natal</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('compras')}
            className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'compras'
                ? 'bg-[#2B2566] text-white shadow-xs'
                : 'text-[#5E5A82] hover:bg-[#FAF8F5]'
            }`}
          >
            <ShoppingBag className={`h-4 w-4 ${activeTab === 'compras' ? 'text-[#F0B55E]' : ''}`} />
            <span>Minhas Compras ({unifiedPurchases.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cadastro')}
            className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              activeTab === 'cadastro'
                ? 'bg-[#2B2566] text-white shadow-xs'
                : 'text-[#5E5A82] hover:bg-[#FAF8F5]'
            }`}
          >
            <User className={`h-4 w-4 ${activeTab === 'cadastro' ? 'text-[#F0B55E]' : ''}`} />
            <span>Meu Cadastro</span>
          </button>
        </div>

        {/* ================================================================= */}
        {/* ABA 1: MINHAS BÚSSOLAS                                            */}
        {/* ================================================================= */}
        {activeTab === 'bussolas' && (
          <div className="space-y-6">
            {/* Seletor das 4 Bússolas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {BUSSOLA_CATALOG.map((card) => {
                const unlocked = entitlements.unlockedBussolas[card.tipo];
                const isSelected = selectedBussolaType === card.tipo;
                const countSaved = memberBussolasByType[card.tipo]?.length || 0;
                const IconComp =
                  card.tipo === 'pessoal'
                    ? Compass
                    : card.tipo === 'amorosa'
                    ? Heart
                    : card.tipo === 'profissional'
                    ? Briefcase
                    : Sparkles;

                return (
                  <button
                    key={card.tipo}
                    type="button"
                    onClick={() => setSelectedBussolaType(card.tipo)}
                    className={`text-left p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-[#2B2566] text-white border-[#2B2566] shadow-md'
                        : 'bg-white text-[#22205A] border-[#E5E0D8] hover:border-[#2B2566]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <div
                        className={`p-2 rounded-xl ${
                          isSelected ? 'bg-white/15 text-[#F0B55E]' : 'bg-[#FAF8F5] text-[#2B2566]'
                        }`}
                      >
                        <IconComp className="h-4 w-4" />
                      </div>
                      {unlocked ? (
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                            isSelected
                              ? 'bg-emerald-400/20 text-emerald-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          Liberada
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                            isSelected
                              ? 'bg-[#F0B55E]/20 text-[#F0B55E]'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          <Lock className="h-2.5 w-2.5" />
                          Prévia
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading font-bold text-sm">{card.title}</h3>
                    <p
                      className={`text-xs mt-1 leading-snug ${
                        isSelected ? 'text-white/75' : 'text-[#68638C]'
                      }`}
                    >
                      {card.tagline}
                    </p>
                    {countSaved > 0 && (
                      <p
                        className={`text-[10px] font-semibold mt-2 ${
                          isSelected ? 'text-[#F0B55E]' : 'text-[#B87D20]'
                        }`}
                      >
                        {countSaved} edição(ões) sincronizada(s) no seu histórico
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Painel de Leitura ou Teaser Bloqueado da Bússola Selecionada */}
            {activeBussolaItem ? (
              <div className="bg-white border border-[#E5E0D8] rounded-3xl overflow-hidden shadow-xs">
                {/* Cabeçalho da Bússola */}
                <div className="p-6 sm:p-8 border-b border-[#EFEAE2] bg-[#FAF8F5] flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#B87D20]">
                        {getBussolaTypeLabel(activeBussolaItem.tipo)} • {activeBussolaItem.competencia}
                      </span>
                      {isSelectedBussolaUnlocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                          <CheckCircle2 className="h-3 w-3" /> Acesso Completo Liberado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold">
                          <Lock className="h-3 w-3" /> Prévia Exclusiva
                        </span>
                      )}
                    </div>
                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                      {`${getBussolaTypeLabel(activeBussolaItem.tipo)} — ${activeBussolaItem.apelidoCliente || memberContact.nome}`}
                    </h2>
                    <p className="text-xs text-[#68638C] mt-1">
                      Sol em {activeBussolaItem.sol || memberContact.sol} • Lua em{' '}
                      {activeBussolaItem.lua || memberContact.lua} • Ascendente em{' '}
                      {activeBussolaItem.ascendente || memberContact.ascendente}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Seletor de mês quando houver várias competências salvas */}
                    {isSelectedBussolaUnlocked && savedItemsForSelectedType.length > 1 && (
                      <select
                        value={activeBussolaItem.competencia}
                        onChange={(e) =>
                          setSelectedCompetenciaByType((prev) => ({
                            ...prev,
                            [selectedBussolaType]: e.target.value
                          }))
                        }
                        className="px-3.5 py-2.5 rounded-xl border border-[#DED8CE] bg-white text-xs font-bold text-[#2B2566]"
                      >
                        {savedItemsForSelectedType.map((it) => (
                          <option key={it.id} value={it.competencia}>
                            Edição {it.competencia}
                          </option>
                        ))}
                      </select>
                    )}

                    {isSelectedBussolaUnlocked ? (
                      <button
                        type="button"
                        disabled={isDownloadingPdf}
                        onClick={() => handleDownloadBussola(activeBussolaItem)}
                        className="px-5 py-3 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white text-xs font-bold flex items-center gap-2 transition-colors disabled:opacity-60"
                      >
                        <Download className="h-4 w-4 text-[#F0B55E]" />
                        <span>{isDownloadingPdf ? 'Gerando PDF...' : 'Baixar PDF (Mobile)'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenCheckout(
                            'bussula',
                            getBussolaTypeLabel(selectedBussolaType),
                            47
                          )
                        }
                        className="px-5 py-3 rounded-xl bg-[#F0B55E] hover:bg-[#E0A346] text-[#22205A] text-xs font-extrabold flex items-center gap-2 transition-colors shadow-xs"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Comprar Bússola — R$ 47,00</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Conteúdo Completo (LIBERADO) vs. Início do Texto + CTA de Compra (BLOQUEADO) */}
                {isSelectedBussolaUnlocked ? (
                  <div className="p-6 sm:p-8 space-y-6">
                    {/* Palavra de Ordem */}
                    {activeBussolaItem.palavraOrdem && (
                      <div className="p-5 rounded-2xl bg-[#2B2566] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F0B55E]">
                            PALAVRA DE ORDEM DO CICLO
                          </span>
                          <p className="font-heading text-2xl font-bold mt-0.5">
                            {activeBussolaItem.palavraOrdem}
                          </p>
                        </div>
                        <span className="text-xs text-white/75 max-w-md">
                          Leve essa palavra como lembrete prático nas suas escolhas e combinados durante este mês.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA]">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-2">
                          Foco Principal do Mês
                        </h3>
                        <p className="text-sm text-[#2E2A5C] leading-relaxed whitespace-pre-line">
                          {activeBussolaItem.focoMensal}
                        </p>
                      </div>

                      <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA]">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-2">
                          Cuidados e Pontos de Atenção
                        </h3>
                        <p className="text-sm text-[#2E2A5C] leading-relaxed whitespace-pre-line">
                          {activeBussolaItem.cuidados}
                        </p>
                      </div>

                      <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/70">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 mb-2">
                          Dias Astrais Favoráveis
                        </h3>
                        <p className="text-sm text-[#22205A] leading-relaxed whitespace-pre-line">
                          {activeBussolaItem.diasAstrais}
                        </p>
                      </div>

                      <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200/70">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 mb-2">
                          Dias que Pedem Mais Respiro
                        </h3>
                        <p className="text-sm text-[#22205A] leading-relaxed whitespace-pre-line">
                          {activeBussolaItem.diasAtencao}
                        </p>
                      </div>
                    </div>

                    {activeBussolaItem.direcionamentoPratico && (
                      <div className="p-5 rounded-2xl bg-white border border-[#E5E0D8]">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#2B2566] mb-2">
                          Direcionamento Prático
                        </h3>
                        <p className="text-sm text-[#2E2A5C] leading-relaxed whitespace-pre-line">
                          {activeBussolaItem.direcionamentoPratico}
                        </p>
                      </div>
                    )}

                    {activeBussolaItem.perguntaDiario && (
                      <div className="p-5 rounded-2xl bg-[#FAF8F5] border-l-4 border-[#F0B55E]">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-1.5">
                          Pergunta para o seu Diário
                        </h3>
                        <p className="text-sm font-medium italic text-[#2B2566] leading-relaxed">
                          “{activeBussolaItem.perguntaDiario}”
                        </p>
                      </div>
                    )}

                    {/* Resumo e Checkpoints personalizados da Bianca (se preenchidos) */}
                    {(activeBussolaItem.resumoBianca || activeBussolaItem.checkpointsBianca) && (
                      <div className="p-6 rounded-2xl bg-[#2B2566]/5 border border-[#2B2566]/15 space-y-3">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#2B2566]">
                          Apontamentos & Checkpoints da Bianca Tofoli
                        </h3>
                        {activeBussolaItem.resumoBianca && (
                          <p className="text-sm text-[#2E2A5C] leading-relaxed whitespace-pre-line">
                            {activeBussolaItem.resumoBianca}
                          </p>
                        )}
                        {activeBussolaItem.checkpointsBianca && (
                          <ul className="space-y-2 pt-1">
                            {activeBussolaItem.checkpointsBianca
                              .split('\n')
                              .map((line) => line.trim())
                              .filter(Boolean)
                              .map((cp: string, idx: number) => (
                                <li
                                  key={idx}
                                  className="text-sm text-[#2E2A5C] flex items-start gap-2"
                                >
                                  <CheckCircle2 className="h-4 w-4 text-[#B87D20] shrink-0 mt-0.5" />
                                  <span>{cp}</span>
                                </li>
                              ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* MODO PRÉVIA BLOQUEADA: Exibe início do texto + CTA "Você quer acessar mais? Compre a Bússola" */
                  <div className="p-6 sm:p-8">
                    <div className="relative rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA] p-6 overflow-hidden">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-2">
                        Início da sua {getBussolaTypeLabel(selectedBussolaType)}
                      </h3>
                      <p className="text-sm sm:text-base text-[#2E2A5C] leading-relaxed">
                        {extractTeaserSnippet(activeBussolaItem.focoMensal, 230)}
                      </p>

                      {/* Continuação esmaecida para evidenciar que há conteúdo completo reservado */}
                      <div className="mt-4 select-none pointer-events-none blur-[4px] opacity-45 space-y-2 text-sm text-[#5E5A82]">
                        <p>
                          Nos dias mais favoráveis deste ciclo, os trânsitos ativam decisões importantes no seu mapa natal e trazem clareza para combinados, limites saudáveis e movimento concreto.
                        </p>
                        <p>
                          Confira também seus dias de atenção, direcionamento prático da semana, pergunta do diário e o PDF completo no formato mobile para consultar no celular.
                        </p>
                      </div>

                      {/* Overlay CTA */}
                      <div className="mt-6 pt-6 border-t border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className="p-2.5 rounded-xl bg-[#2B2566] text-[#F0B55E] shrink-0">
                            <Lock className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="font-heading font-bold text-base sm:text-lg text-[#2B2566]">
                              Você quer acessar mais? Compre a Bússola
                            </h4>
                            <p className="text-xs sm:text-sm text-[#68638C] mt-0.5">
                              Libere o texto completo da sua {getBussolaTypeLabel(selectedBussolaType)}, todos os dias astrais, direcionamento prático e download em PDF Mobile.
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleOpenCheckout(
                              'bussula',
                              getBussolaTypeLabel(selectedBussolaType),
                              47
                            )
                          }
                          className="px-6 py-3.5 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 transition-colors"
                        >
                          <span>Compre a Bússola (R$ 47,00)</span>
                          <ArrowRight className="h-4 w-4 text-[#F0B55E]" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#E5E0D8] rounded-3xl p-8 text-center text-sm text-[#68638C]">
                Complete sua data e horário de nascimento na aba <strong>Meu Cadastro</strong> para visualizar sua Bússola personalizada.
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 2: MEU MAPA NATAL & ATENDIMENTOS DA BIANCA                    */}
        {/* ================================================================= */}
        {activeTab === 'mapa' && (
          <div className="space-y-8">
            {/* Bloco 1: Mapa Natal do Membro (Completo se comprado, Prévia + Botão de Compra se não comprado) */}
            <div className="bg-white border border-[#E5E0D8] rounded-3xl overflow-hidden shadow-xs">
              <div className="p-6 sm:p-8 border-b border-[#EFEAE2] bg-[#FAF8F5] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#B87D20] block mb-1">
                    MAPA ASTRAL DE NASCIMENTO • CASA 6
                  </span>
                  <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566]">
                    Mapa Natal de {memberContact.fullName || memberContact.nome}
                  </h2>
                  <p className="text-xs text-[#68638C] mt-1">
                    Nascimento: {memberContact.dataNascimento || '—'} às{' '}
                    {memberContact.horarioNascimento || '12:00'} • {memberContact.cidade || 'Brasil'}
                    {memberContact.uf ? `/${memberContact.uf}` : ''}
                  </p>
                </div>

                {entitlements.unlockedMapaNatal ? (
                  <button
                    type="button"
                    disabled={isDownloadingPdf}
                    onClick={handleDownloadMapaNatal}
                    className="px-5 py-3 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white text-xs font-bold flex items-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <Download className="h-4 w-4 text-[#F0B55E]" />
                    <span>{isDownloadingPdf ? 'Gerando PDF...' : 'Baixar Mapa Natal (PDF Mobile)'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenCheckout('atendimento', 'Mapa Natal', 480)}
                    className="px-5 py-3 rounded-xl bg-[#F0B55E] hover:bg-[#E0A346] text-[#22205A] text-xs font-extrabold flex items-center gap-2 transition-colors"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Comprar Mapa Natal — R$ 480,00</span>
                  </button>
                )}
              </div>

              {entitlements.unlockedMapaNatal && natalChart ? (
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    <div className="bg-[#FAF8F5] border border-[#EAE4DA] rounded-2xl p-4 flex items-center justify-center">
                      <AstroChartMandala chartData={natalChart} />
                    </div>
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20]">
                        Posições Planetárias Principais
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {natalChart.planets.slice(0, 10).map((planet) => (
                          <div
                            key={planet.id}
                            className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4DA] text-xs"
                          >
                            <div className="font-bold text-[#2B2566]">
                              {planet.symbol} {planet.name} em {planet.sign}
                            </div>
                            <div className="text-[#68638C] mt-0.5">
                              Casa {planet.house} • {planet.signDegree}°{String(planet.signMinute).padStart(2, '0')}’
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Checkpoints e Resumo da Bianca */}
                  {memberNatalAnalysis && (
                    <div className="p-6 rounded-2xl bg-[#FAF8F5] border border-[#E5E0D8] space-y-4">
                      <h3 className="font-heading font-bold text-lg text-[#2B2566]">
                        Leitura & Checkpoints da Bianca Tofoli
                      </h3>
                      {(memberNatalAnalysis.closingMessage || memberNatalAnalysis.rawMeetingNotes) && (
                        <p className="text-sm text-[#2E2A5C] leading-relaxed whitespace-pre-line">
                          {memberNatalAnalysis.closingMessage || memberNatalAnalysis.rawMeetingNotes}
                        </p>
                      )}
                      {memberNatalAnalysis.checkpoints?.map((sec) => (
                        <div key={sec.id} className="pt-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-1.5">
                            {sec.order}. {sec.title}
                          </h4>
                          <ul className="space-y-1.5">
                            {sec.items.map((item, idx) => (
                              <li key={idx} className="text-sm text-[#2E2A5C] flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 text-[#2B2566] shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* MODO PRÉVIA DO MAPA NATAL PARA QUEM AINDA NÃO COMPROU */
                <div className="p-6 sm:p-8">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B87D20]">
                        Sol (Essência)
                      </span>
                      <p className="font-heading font-bold text-lg text-[#2B2566] mt-0.5">
                        {natalChart?.sunSign || memberContact.sol || '—'}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B87D20]">
                        Lua (Emoções)
                      </span>
                      <p className="font-heading font-bold text-lg text-[#2B2566] mt-0.5">
                        {natalChart?.moonSign || memberContact.lua || '—'}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B87D20]">
                        Ascendente (Caminho)
                      </span>
                      <p className="font-heading font-bold text-lg text-[#2B2566] mt-0.5">
                        {natalChart?.ascendantSign || memberContact.ascendente || '—'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA] p-6">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-2">
                      Prévia do seu Mapa Astral
                    </h3>
                    <p className="text-sm sm:text-base text-[#2E2A5C] leading-relaxed">
                      {natalTeaserText}
                    </p>

                    <div className="mt-4 select-none pointer-events-none blur-[4px] opacity-45 space-y-2 text-sm text-[#5E5A82]">
                      <p>
                        A análise completa inclui a Mandala Astrológica oficial, todos os planetas nas 12 casas, aspectos maiores, leitura individual ao vivo com a Bianca Tofoli e dossiê completo em PDF Mobile com os checkpoints da sua sessão.
                      </p>
                    </div>

                    <div className="mt-6 pt-6 border-t border-[#E5E0D8] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 rounded-xl bg-[#2B2566] text-[#F0B55E] shrink-0">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="font-heading font-bold text-base sm:text-lg text-[#2B2566]">
                            Quer ver todo o seu Mapa Astral e a leitura da Bianca?
                          </h4>
                          <p className="text-xs sm:text-sm text-[#68638C] mt-0.5">
                            Clique no botão para comprar seu atendimento completo e desbloquear sua Mandala, leitura aprofundada e PDF oficial aqui na Área de Membros.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenCheckout('atendimento', 'Mapa Natal', 480)}
                        className="px-6 py-3.5 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 transition-colors"
                      >
                        <span>Clique para comprar seu Mapa Natal</span>
                        <ArrowRight className="h-4 w-4 text-[#F0B55E]" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bloco 2: Vitrine dos 4 Atendimentos Oficiais (Pronto Socorro, Mapa Natal, Revolução Solar, Combo Astral) */}
            <div className="space-y-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#B87D20] block">
                  ATENDIMENTOS COM BIANCA TOFOLI
                </span>
                <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566] mt-0.5">
                  Escolha o atendimento ideal para o seu momento
                </h3>
                <p className="text-xs sm:text-sm text-[#68638C] mt-1">
                  Seus dados cadastrais e de nascimento já vão preenchidos automaticamente na hora da compra.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {featuredAtendimentos.map((service) => {
                  const isCombo = service.id === 'combo-mapa-roda-revolucao';
                  const displayTitle = isCombo
                    ? 'Combo Astral (Mapa Natal + Roda + Revolução Solar)'
                    : service.title;
                  return (
                    <div
                      key={service.id}
                      className={`rounded-3xl p-6 border flex flex-col justify-between transition-all ${
                        isCombo
                          ? 'bg-[#2B2566] text-white border-[#2B2566] shadow-md'
                          : 'bg-white text-[#22205A] border-[#E5E0D8] hover:border-[#2B2566]/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-md ${
                              isCombo
                                ? 'bg-[#F0B55E]/20 text-[#F0B55E]'
                                : 'bg-[#FAF8F5] text-[#B87D20] border border-[#EAE4DA]'
                            }`}
                          >
                            {isCombo ? 'COMBO COMPLETO' : 'ATENDIMENTO INDIVIDUAL'}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              isCombo ? 'text-white/75' : 'text-[#68638C]'
                            }`}
                          >
                            Online • Com Bianca Tofoli
                          </span>
                        </div>

                        <h4 className="font-heading text-lg sm:text-xl font-bold leading-snug">
                          {displayTitle}
                        </h4>
                        <p
                          className={`text-xs sm:text-sm mt-2 leading-relaxed ${
                            isCombo ? 'text-white/80' : 'text-[#5E5A82]'
                          }`}
                        >
                          {service.description}
                        </p>

                        <ul className="mt-4 space-y-1.5">
                          {(service.features || []).slice(0, 3).map((feat: string, idx: number) => (
                            <li
                              key={idx}
                              className={`text-xs flex items-start gap-2 ${
                                isCombo ? 'text-white/85' : 'text-[#4B4770]'
                              }`}
                            >
                              <CheckCircle2
                                className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                                  isCombo ? 'text-[#F0B55E]' : 'text-[#B87D20]'
                                }`}
                              />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div
                        className={`mt-6 pt-4 border-t flex items-center justify-between gap-3 ${
                          isCombo ? 'border-white/15' : 'border-[#EFEAE2]'
                        }`}
                      >
                        <div>
                          <span
                            className={`block text-[10px] uppercase tracking-wider font-bold ${
                              isCombo ? 'text-white/60' : 'text-[#8B86A8]'
                            }`}
                          >
                            Investimento
                          </span>
                          <span className="font-heading text-xl font-black">
                            {service.priceFormatted}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleOpenCheckout(
                              'atendimento',
                              displayTitle,
                              service.price
                            )
                          }
                          className={`px-5 py-3 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-colors ${
                            isCombo
                              ? 'bg-[#F0B55E] hover:bg-[#E0A346] text-[#22205A]'
                              : 'bg-[#2B2566] hover:bg-[#1E1A4D] text-white'
                          }`}
                        >
                          <span>Comprar agora</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 3: MINHAS COMPRAS & ASSINATURAS                               */}
        {/* ================================================================= */}
        {activeTab === 'compras' && (
          <div className="space-y-6">
            {/* Status Patota Astral */}
            {patotaState && memberContact.patotaStatus !== 'Não Assinante' && (
              <div className="bg-white border border-[#E5E0D8] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-3 rounded-2xl bg-[#2B2566] text-[#F0B55E] shrink-0">
                    <Crown className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#B87D20]">
                      COMUNIDADE PATOTA ASTRAL
                    </span>
                    <h3 className="font-heading font-bold text-lg text-[#2B2566]">
                      Plano {patotaState.planLabel} • {patotaState.statusLabel}
                    </h3>
                    <p className="text-xs text-[#68638C] mt-0.5">
                      Cliente desde {memberContact.clienteDesde || '—'} • {patotaState.countdownText}
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E5E0D8] text-xs font-bold text-[#2B2566] self-start sm:self-center">
                  {patotaState.expiresAtFormatted
                    ? `Validade: ${patotaState.expiresAtFormatted}`
                    : patotaState.statusLabel}
                </span>
              </div>
            )}

            {/* Lista de Compras */}
            <div className="bg-white border border-[#E5E0D8] rounded-3xl overflow-hidden shadow-xs">
              <div className="p-6 border-b border-[#EFEAE2] bg-[#FAF8F5] flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#B87D20] block">
                    HISTÓRICO SINCRONIZADO
                  </span>
                  <h2 className="font-heading text-xl font-bold text-[#2B2566]">
                    Todas as suas compras na Casa 6
                  </h2>
                </div>
                <span className="text-xs font-bold text-[#68638C]">
                  {unifiedPurchases.length} registro(s)
                </span>
              </div>

              {unifiedPurchases.length === 0 ? (
                <div className="p-10 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#FAF8F5] border border-[#EAE4DA] mx-auto flex items-center justify-center text-[#8B86A8]">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-base text-[#2B2566]">
                      Você ainda não possui compras avulsas registradas aqui
                    </h3>
                    <p className="text-xs sm:text-sm text-[#68638C] mt-1 max-w-md mx-auto">
                      Sua Bússola Pessoal já está liberada gratuitamente na aba <strong>Minhas Bússolas</strong>. Quando você adquirir outras Bússolas, Atendimentos ou produtos da Lojinha, tudo aparecerá automaticamente aqui.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('bussolas')}
                      className="px-5 py-2.5 rounded-xl bg-[#2B2566] text-white text-xs font-bold"
                    >
                      Ver minhas Bússolas
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('mapa')}
                      className="px-5 py-2.5 rounded-xl border border-[#DED8CE] text-[#2B2566] text-xs font-bold hover:bg-[#FAF8F5]"
                    >
                      Conhecer Atendimentos
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#EFEAE2]">
                  {unifiedPurchases.map((row) => (
                    <div
                      key={row.id}
                      className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF8F5]/60 transition-colors"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE4DA] text-[#2B2566] shrink-0">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="font-heading font-bold text-sm sm:text-base text-[#2B2566]">
                            {row.title}
                          </h4>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#68638C] mt-1">
                            <span>Data: {row.date}</span>
                            {row.voucherCode && (
                              <span className="font-mono text-[11px] text-[#2B2566] bg-[#FAF8F5] px-2 py-0.5 rounded border border-[#E5E0D8]">
                                Voucher: {row.voucherCode}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          {row.status}
                        </span>
                        <span className="font-heading font-bold text-base text-[#2B2566]">
                          R$ {row.amount.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 4: MEU CADASTRO (ATUALIZAÇÃO SINCRONIZADA COM O BANCO)        */}
        {/* ================================================================= */}
        {activeTab === 'cadastro' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-2 bg-white border border-[#E5E0D8] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6"
            >
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#B87D20] block">
                  SINCRONIZADO COM O BANCO DE DADOS E CALCULADORAS
                </span>
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#2B2566] mt-0.5">
                  Meus Dados Cadastrais e de Nascimento
                </h2>
                <p className="text-xs sm:text-sm text-[#68638C] mt-1">
                  Ao atualizar seus dados aqui, seu Mapa Natal e suas Bússolas são recalculados e sincronizados automaticamente.
                </p>
              </div>

              {profileFeedback && (
                <div
                  className={`p-4 rounded-2xl text-xs sm:text-sm font-medium flex items-center gap-2.5 border ${
                    profileFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-rose-50 text-rose-900 border-rose-200'
                  }`}
                >
                  {profileFeedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  )}
                  <span>{profileFeedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#2B2566] mb-1">Nome *</label>
                  <input
                    type="text"
                    required
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2B2566] mb-1">Sobrenome *</label>
                  <input
                    type="text"
                    required
                    value={editSobrenome}
                    onChange={(e) => setEditSobrenome(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2B2566] mb-1">
                    Como prefere ser chamada(o)
                  </label>
                  <input
                    type="text"
                    value={editApelido}
                    onChange={(e) => setEditApelido(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2B2566] mb-1">WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(formatWhatsAppMask(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2B2566] mb-1">
                    E-mail (Login) *
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2B2566] mb-1">
                    CPF (Senha de acesso) *
                  </label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={editCpf}
                    onChange={(e) => setEditCpf(formatCPF(e.target.value))}
                    maxLength={14}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl focus:outline-none focus:border-[#2B2566]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#EFEAE2]">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#B87D20] mb-3 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Data, Horário e Local de Nascimento</span>
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Dia</label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={editDay}
                      onChange={(e) => setEditDay(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Mês</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={editMonth}
                      onChange={(e) => setEditMonth(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Ano</label>
                    <input
                      type="number"
                      min={1920}
                      max={new Date().getFullYear()}
                      value={editYear}
                      onChange={(e) => setEditYear(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Hora</label>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={editHour}
                      onChange={(e) => setEditHour(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Minuto</label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={editMinute}
                      onChange={(e) => setEditMinute(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-[#DED8CE] rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Cidade</label>
                    <input
                      type="text"
                      value={editCidade}
                      onChange={(e) => setEditCidade(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#DED8CE] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#2B2566] mb-1">Estado (UF)</label>
                    <select
                      value={editUf}
                      onChange={(e) => setEditUf(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED8CE] rounded-xl"
                    >
                      {UF_OPTIONS.map((uf) => (
                        <option key={uf} value={uf}>
                          {uf}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSavingProfile}
                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-[#2B2566] hover:bg-[#1E1A4D] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Save className="h-4 w-4 text-[#F0B55E]" />
                <span>{isSavingProfile ? 'Salvando alterações...' : 'Salvar e Sincronizar Cadastro'}</span>
              </button>
            </form>

            {/* Cartão Lateral: Perfil Astrológico Calculado */}
            <div className="bg-white border border-[#E5E0D8] rounded-3xl p-6 shadow-xs space-y-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#B87D20]">
                  CALCULADORA SINCRONIZADA
                </span>
                <h3 className="font-heading font-bold text-lg text-[#2B2566] mt-0.5">
                  Seu Perfil Astrológico
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  ['Sol', memberContact.sol || natalChart?.sunSign],
                  ['Lua', memberContact.lua || natalChart?.moonSign],
                  ['Ascendente', memberContact.ascendente || natalChart?.ascendantSign],
                  ['Vênus', memberContact.venus],
                  ['Marte', memberContact.marte],
                  ['Júpiter', memberContact.jupiter],
                  ['Saturno', memberContact.saturno],
                  ['Meio do Céu', memberContact.meioDoCeu]
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4DA]"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-[#8B86A8] block">
                      {label}
                    </span>
                    <strong className="text-[#2B2566]">{val || '—'}</strong>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE4DA] text-xs text-[#68638C] space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#B87D20]" />
                  <span>Horário: {memberContact.horarioNascimento || '12:00'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#B87D20]" />
                  <span>
                    Local: {memberContact.cidade || '—'}
                    {memberContact.uf ? ` / ${memberContact.uf}` : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Checkout Transparente PagBank para desbloqueio imediato */}
      <MercadoPagoCheckoutModal
        isOpen={checkoutModal.open}
        onClose={() => setCheckoutModal((prev) => ({ ...prev, open: false }))}
        serviceType={checkoutModal.serviceType}
        itemTitle={checkoutModal.itemTitle}
        amount={checkoutModal.amount}
        customerData={checkoutCustomerData}
        onSuccess={handleCheckoutSuccess}
      />
    </div>
  );
};
