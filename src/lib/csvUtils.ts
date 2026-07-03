// CSV utility functions for leads import/export

export interface LeadCSVRow {
  nome: string;
  telefone: string;
  email?: string;
  origem?: string;
  tipo_imovel?: string;
  faixa_preco?: string;
  interesse?: string;
  corretor?: string;
  status?: string;
  funil?: string;
  etapa?: string;
}

export interface ImportResult {
  success: number;
  updated: number;
  duplicates: number;
  invalid: number;
  errors: string[];
}

export const parseCSV = (text: string): LeadCSVRow[] => {
  const lines = text.split('\n').filter(line => line.trim());
  if (lines.length < 2) return [];

  const headers = lines[0].split(/[,;]/).map(h => h.trim().toLowerCase().replace(/"/g, ''));
  
  // Map common variations
  const headerMap: Record<string, string> = {
    'nome': 'nome',
    'name': 'nome',
    'telefone': 'telefone',
    'phone': 'telefone',
    'celular': 'telefone',
    'whatsapp': 'telefone',
    'email': 'email',
    'e-mail': 'email',
    'origem': 'origem',
    'source': 'origem',
    'tipo': 'tipo_imovel',
    'tipo_imovel': 'tipo_imovel',
    'property_type': 'tipo_imovel',
    'faixa_preco': 'faixa_preco',
    'price_range': 'faixa_preco',
    'preco': 'faixa_preco',
    'interesse': 'interesse',
    'interest': 'interesse',
    'observacao': 'interesse',
    'obs': 'interesse',
    'corretor': 'corretor',
    'responsavel': 'corretor',
    'assigned_to': 'corretor',
    'status': 'status',
    'situacao': 'status',
    'ativo': 'status',
    'funil': 'funil',
    'pipeline': 'funil',
    'etapa': 'etapa',
    'stage': 'etapa',
    'coluna': 'etapa',
  };

  const normalizedHeaders = headers.map(h => headerMap[h] || h);

  return lines.slice(1).map(line => {
    const values = line.split(/[,;]/).map(v => v.trim().replace(/"/g, ''));
    const row: Record<string, string> = {};
    
    normalizedHeaders.forEach((header, index) => {
      if (values[index]) {
        row[header] = values[index];
      }
    });

    return row as unknown as LeadCSVRow;
  }).filter(row => row.nome && row.telefone);
};

export const generateCSV = (leads: any[], profiles: any[]): string => {
  const headers = [
    'Nome',
    'Telefone',
    'Email',
    'Etapa',
    'Status',
    'Origem',
    'Corretor',
    'Tipo Imóvel',
    'Faixa Preço',
    'Data Criação'
  ];

  const rows = leads.map(lead => {
    const corretor = profiles.find(p => p.id === lead.assigned_to);
    return [
      lead.name,
      lead.phone,
      lead.email || '',
      lead.stage,
      lead.status,
      lead.source,
      corretor?.full_name || '',
      lead.property_type || '',
      lead.price_range || '',
      new Date(lead.created_at).toLocaleDateString('pt-BR')
    ];
  });

  const csvContent = [
    headers.join(';'),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(';'))
  ].join('\n');

  return csvContent;
};

export const downloadCSV = (content: string, filename: string) => {
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
};

export const generateTemplateCSV = (): string => {
  const headers = ['nome', 'telefone', 'email', 'origem', 'tipo_imovel', 'faixa_preco', 'interesse', 'corretor', 'status', 'etapa'];
  const example = ['João Silva', '11999999999', 'joao@email.com', 'site', 'apartamento', '500000-800000', 'Interesse em apartamento 3 quartos', 'Maria Souza', 'ativo', 'Novo'];

  return [
    headers.join(';'),
    example.join(';')
  ].join('\n');
};

export const normalizePhoneForCheck = (phone: string): string => {
  return phone.replace(/\D/g, '');
};

const escapeCSV = (val: unknown): string => {
  const s = val === null || val === undefined ? '' : String(val);
  // Escape double quotes by doubling them
  return `"${s.replace(/"/g, '""')}"`;
};

const LEAD_COLS: (keyof LeadCSVRow)[] = [
  'nome', 'telefone', 'email', 'origem', 'tipo_imovel', 'faixa_preco', 'interesse', 'corretor', 'status', 'etapa',
];

export const generateImportedCSV = (rows: LeadCSVRow[]): string => {
  const headers = LEAD_COLS;
  const body = rows.map((r) => headers.map((h) => escapeCSV(r[h])).join(';'));
  return [headers.join(';'), ...body].join('\n');
};

export const generateFailedCSV = (rows: (LeadCSVRow & { motivo: string })[]): string => {
  const headers = [...LEAD_COLS, 'motivo'];
  const body = rows.map((r) =>
    [...LEAD_COLS.map((h) => escapeCSV(r[h])), escapeCSV(r.motivo)].join(';')
  );
  return [headers.join(';'), ...body].join('\n');
};
