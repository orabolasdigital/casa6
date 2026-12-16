/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Componente padronizado de Dados Astrais de Nascimento (Site + Painel)
 * - Dia: suspenso 1..31
 * - Mês: suspenso 1 - Janeiro .. 12 - Dezembro
 * - Ano: digitável (4 dígitos)
 * - Hora: suspenso 00..23 | Minuto: suspenso 00..59
 * - Estado: 27 estados brasileiros (AC..TO)
 * - Cidade: ativada após escolher o estado, carregando municípios oficiais via IBGE (com cache e fallback)
 */

import React, { useEffect, useState } from 'react';

export const BRAZIL_STATES_27: ReadonlyArray<{ uf: string; name: string; fallbackCities: string[] }> = [
  { uf: 'AC', name: 'Acre', fallbackCities: ['Rio Branco', 'Cruzeiro do Sul', 'Sena Madureira'] },
  { uf: 'AL', name: 'Alagoas', fallbackCities: ['Maceió', 'Arapiraca', 'Palmeira dos Índios'] },
  { uf: 'AP', name: 'Amapá', fallbackCities: ['Macapá', 'Santana', 'Laranjal do Jari'] },
  { uf: 'AM', name: 'Amazonas', fallbackCities: ['Manaus', 'Parintins', 'Itacoatiara'] },
  { uf: 'BA', name: 'Bahia', fallbackCities: ['Salvador', 'Feira de Santana', 'Vitória da Conquista', 'Camaçari', 'Ilhéus'] },
  { uf: 'CE', name: 'Ceará', fallbackCities: ['Fortaleza', 'Caucaia', 'Juazeiro do Norte', 'Sobral', 'Crato'] },
  { uf: 'DF', name: 'Distrito Federal', fallbackCities: ['Brasília'] },
  { uf: 'ES', name: 'Espírito Santo', fallbackCities: ['Vitória', 'Vila Velha', 'Serra', 'Cariacica', 'Cachoeiro de Itapemirim'] },
  { uf: 'GO', name: 'Goiás', fallbackCities: ['Goiânia', 'Aparecida de Goiânia', 'Anápolis', 'Rio Verde'] },
  { uf: 'MA', name: 'Maranhão', fallbackCities: ['São Luís', 'Imperatriz', 'Caxias', 'Timon'] },
  { uf: 'MT', name: 'Mato Grosso', fallbackCities: ['Cuiabá', 'Várzea Grande', 'Rondonópolis', 'Sinop'] },
  { uf: 'MS', name: 'Mato Grosso do Sul', fallbackCities: ['Campo Grande', 'Dourados', 'Três Lagoas', 'Corumbá'] },
  { uf: 'MG', name: 'Minas Gerais', fallbackCities: ['Belo Horizonte', 'Uberlândia', 'Contagem', 'Juiz de Fora', 'Betim', 'Montes Claros'] },
  { uf: 'PA', name: 'Pará', fallbackCities: ['Belém', 'Ananindeua', 'Santarém', 'Marabá'] },
  { uf: 'PB', name: 'Paraíba', fallbackCities: ['João Pessoa', 'Campina Grande', 'Santa Rita', 'Patos'] },
  { uf: 'PR', name: 'Paraná', fallbackCities: ['Curitiba', 'Londrina', 'Maringá', 'Ponta Grossa', 'Cascavel', 'Foz do Iguaçu'] },
  { uf: 'PE', name: 'Pernambuco', fallbackCities: ['Recife', 'Jaboatão dos Guararapes', 'Olinda', 'Caruaru', 'Petrolina', 'Arcoverde'] },
  { uf: 'PI', name: 'Piauí', fallbackCities: ['Teresina', 'Parnaíba', 'Picos', 'Pedro II'] },
  { uf: 'RJ', name: 'Rio de Janeiro', fallbackCities: ['Rio de Janeiro', 'Niterói', 'São Gonçalo', 'Duque de Caxias', 'Nova Iguaçu', 'Campos dos Goytacazes', 'Petrópolis'] },
  { uf: 'RN', name: 'Rio Grande do Norte', fallbackCities: ['Natal', 'Mossoró', 'Parnamirim'] },
  { uf: 'RS', name: 'Rio Grande do Sul', fallbackCities: ['Porto Alegre', 'Caxias do Sul', 'Canoas', 'Pelotas', 'Santa Maria', 'Novo Hamburgo'] },
  { uf: 'RO', name: 'Rondônia', fallbackCities: ['Porto Velho', 'Ji-Paraná', 'Ariquemes'] },
  { uf: 'RR', name: 'Roraima', fallbackCities: ['Boa Vista', 'Rorainópolis'] },
  { uf: 'SC', name: 'Santa Catarina', fallbackCities: ['Florianópolis', 'Joinville', 'Blumenau', 'São José', 'Chapecó', 'Itajaí', 'Balneário Camboriú', 'Concórdia'] },
  { uf: 'SP', name: 'São Paulo', fallbackCities: ['São Paulo', 'Guarulhos', 'Campinas', 'São Bernardo do Campo', 'Santo André', 'Osasco', 'Sorocaba', 'Ribeirão Preto', 'Santos', 'São José dos Campos', 'Jundiaí', 'Piracicaba', 'Cotia', 'Mogi das Cruzes', 'São Caetano do Sul', 'Barueri', 'Marília', 'Araraquara', 'Botucatu', 'Americana', 'Barretos', 'Boituva'] },
  { uf: 'SE', name: 'Sergipe', fallbackCities: ['Aracaju', 'Nossa Senhora do Socorro', 'Lagarto'] },
  { uf: 'TO', name: 'Tocantins', fallbackCities: ['Palmas', 'Araguaína', 'Gurupi'] }
];

export const ASTRAL_MONTHS = [
  { value: '01', label: '1 - Janeiro' },
  { value: '02', label: '2 - Fevereiro' },
  { value: '03', label: '3 - Março' },
  { value: '04', label: '4 - Abril' },
  { value: '05', label: '5 - Maio' },
  { value: '06', label: '6 - Junho' },
  { value: '07', label: '7 - Julho' },
  { value: '08', label: '8 - Agosto' },
  { value: '09', label: '9 - Setembro' },
  { value: '10', label: '10 - Outubro' },
  { value: '11', label: '11 - Novembro' },
  { value: '12', label: '12 - Dezembro' }
] as const;

export const ASTRAL_DAYS = Array.from({ length: 31 }, (_, i) => ({
  value: String(i + 1).padStart(2, '0'),
  label: String(i + 1)
}));

export const ASTRAL_HOURS = Array.from({ length: 24 }, (_, i) => ({
  value: String(i).padStart(2, '0'),
  label: String(i).padStart(2, '0')
}));

export const ASTRAL_MINUTES = Array.from({ length: 60 }, (_, i) => ({
  value: String(i).padStart(2, '0'),
  label: String(i).padStart(2, '0')
}));

const ibgeCityCache = new Map<string, string[]>();

export async function fetchCitiesByUF(uf: string): Promise<string[]> {
  const normUf = (uf || '').trim().toUpperCase();
  if (!normUf) return [];

  if (ibgeCityCache.has(normUf)) {
    return ibgeCityCache.get(normUf)!;
  }

  const stateEntry = BRAZIL_STATES_27.find((s) => s.uf === normUf);
  const fallback = stateEntry ? [...stateEntry.fallbackCities].sort((a, b) => a.localeCompare(b, 'pt-BR')) : [];

  try {
    const res = await fetch(
      `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${encodeURIComponent(normUf)}/municipios?orderBy=nome`
    );
    if (!res.ok) throw new Error('IBGE HTTP error');
    const data: Array<{ nome: string }> = await res.json();
    const names = Array.from(new Set(data.map((item) => item.nome).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'pt-BR')
    );
    if (names.length > 0) {
      ibgeCityCache.set(normUf, names);
      return names;
    }
  } catch {
    // Fallback silencioso para a lista local em caso de offline
  }

  ibgeCityCache.set(normUf, fallback);
  return fallback;
}

export interface AstralBirthValues {
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  birthHour: string;
  birthMinute: string;
  birthState: string;
  birthCity: string;
}

interface AstralBirthFieldsProps extends AstralBirthValues {
  onChange: (patch: Partial<AstralBirthValues>) => void;
  required?: boolean;
  compact?: boolean;
  labelClassName?: string;
  inputClassName?: string;
}

export const AstralBirthFields: React.FC<AstralBirthFieldsProps> = ({
  birthDay,
  birthMonth,
  birthYear,
  birthHour,
  birthMinute,
  birthState,
  birthCity,
  onChange,
  required = true,
  compact = false,
  labelClassName,
  inputClassName
}) => {
  const [cities, setCities] = useState<string[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);

  const normalizedDay = birthDay ? String(parseInt(birthDay, 10) || '').padStart(2, '0') : '';
  const normalizedMonth = birthMonth ? String(parseInt(birthMonth, 10) || '').padStart(2, '0') : '';
  const normalizedHour =
    birthHour !== '' && birthHour !== undefined ? String(parseInt(birthHour, 10)).padStart(2, '0') : '';
  const normalizedMinute =
    birthMinute !== '' && birthMinute !== undefined ? String(parseInt(birthMinute, 10)).padStart(2, '0') : '';
  const normalizedState = (birthState || '').trim().toUpperCase();

  useEffect(() => {
    let active = true;
    if (!normalizedState) {
      setCities([]);
      setLoadingCities(false);
      return;
    }
    setLoadingCities(true);
    fetchCitiesByUF(normalizedState)
      .then((list) => {
        if (!active) return;
        setCities(list);
      })
      .finally(() => {
        if (active) setLoadingCities(false);
      });
    return () => {
      active = false;
    };
  }, [normalizedState]);

  const baseLabel =
    labelClassName ||
    (compact
      ? 'block text-[11px] font-bold text-[#22205A] mb-1'
      : 'block text-xs font-bold text-[#22205A] mb-1');

  const baseInput =
    inputClassName ||
    (compact
      ? 'w-full px-2.5 py-2 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-[#22205A] text-xs focus:outline-none focus:border-[#22205A]'
      : 'w-full px-3 py-2.5 rounded-xl border border-[#DCD6CC] bg-[#FAF8F5] text-[#22205A] text-sm focus:outline-none focus:border-[#22205A]');

  // Se o cliente já tinha uma cidade salva que não apareceu ainda ou com grafia diferente, inclui na lista
  const cityOptions =
    birthCity && !cities.includes(birthCity) ? [birthCity, ...cities] : cities;

  return (
    <div className="space-y-3">
      {/* Data de Nascimento: Dia (1-31) | Mês (1 - Janeiro..12 - Dezembro) | Ano (4 dígitos) */}
      <div className="grid grid-cols-12 gap-2.5">
        <div className="col-span-3">
          <label className={baseLabel}>Dia {required ? '*' : ''}</label>
          <select
            required={required}
            value={normalizedDay === '00' ? '' : normalizedDay}
            onChange={(e) => onChange({ birthDay: e.target.value })}
            className={baseInput}
          >
            <option value="">Dia</option>
            {ASTRAL_DAYS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-5">
          <label className={baseLabel}>Mês {required ? '*' : ''}</label>
          <select
            required={required}
            value={normalizedMonth === '00' ? '' : normalizedMonth}
            onChange={(e) => onChange({ birthMonth: e.target.value })}
            className={baseInput}
          >
            <option value="">Mês</option>
            {ASTRAL_MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-4">
          <label className={baseLabel}>Ano {required ? '*' : ''}</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            required={required}
            placeholder="Ex: 1990"
            value={birthYear || ''}
            onChange={(e) => onChange({ birthYear: e.target.value.replace(/\D/g, '').slice(0, 4) })}
            className={baseInput}
          />
        </div>
      </div>

      {/* Horário de Nascimento: Hora (00-23) | Minutos (00-59) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className={baseLabel}>Hora de Nascimento (00 a 23)</label>
          <select
            value={normalizedHour}
            onChange={(e) => onChange({ birthHour: e.target.value })}
            className={baseInput}
          >
            <option value="">Hora</option>
            {ASTRAL_HOURS.map((h) => (
              <option key={h.value} value={h.value}>
                {h.label}h
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={baseLabel}>Minutos (00 a 59)</label>
          <select
            value={normalizedMinute}
            onChange={(e) => onChange({ birthMinute: e.target.value })}
            className={baseInput}
          >
            <option value="">Min</option>
            {ASTRAL_MINUTES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label} min
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Local de Nascimento: Estado (27 UFs) -> ativa Cidade correspondente */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-5">
          <label className={baseLabel}>Estado (UF) {required ? '*' : ''}</label>
          <select
            required={required}
            value={normalizedState}
            onChange={(e) => {
              const nextUf = e.target.value;
              onChange({ birthState: nextUf, birthCity: '' });
            }}
            className={baseInput}
          >
            <option value="">Selecione o estado...</option>
            {BRAZIL_STATES_27.map((st) => (
              <option key={st.uf} value={st.uf}>
                {st.uf} - {st.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-7">
          <label className={baseLabel}>Cidade de Nascimento {required ? '*' : ''}</label>
          <select
            required={required}
            disabled={!normalizedState || loadingCities}
            value={birthCity || ''}
            onChange={(e) => onChange({ birthCity: e.target.value })}
            className={`${baseInput} disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            <option value="">
              {!normalizedState
                ? 'Selecione o estado primeiro...'
                : loadingCities
                ? 'Carregando cidades...'
                : 'Selecione a cidade...'}
            </option>
            {cityOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
