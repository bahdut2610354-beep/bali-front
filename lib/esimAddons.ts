// eSIM WideRelay add-ons (codes esim_*) are shown as one collapsible row instead of a long list.
export function isEsimAddon(addon: { code?: string | null }): boolean {
  return String(addon?.code || '').startsWith('esim_');
}

const LABELS: Record<string, { title: string; from: string; hint: string }> = {
  ru: { title: 'eSIM Индонезия - мобильный интернет', from: 'от', hint: 'Выберите пакет' },
  en: { title: 'eSIM Indonesia - mobile internet', from: 'from', hint: 'Choose a package' },
  zh: { title: '印尼 eSIM 移动上网', from: '起', hint: '选择套餐' },
  id: { title: 'eSIM Indonesia - internet seluler', from: 'mulai', hint: 'Pilih paket' },
  de: { title: 'eSIM Indonesien - mobiles Internet', from: 'ab', hint: 'Paket wählen' },
  fr: { title: 'eSIM Indonésie - internet mobile', from: 'dès', hint: 'Choisissez un forfait' },
};

export function esimLabels(locale: string) {
  return LABELS[(locale || 'en').slice(0, 2)] || LABELS.en;
}

// Only one eSIM package per booking: picking one replaces any other eSIM selection.
export function toggleWithSingleEsim<T extends { id: number | string; code?: string | null }>(
  current: number[],
  id: number,
  all: T[],
): number[] {
  if (current.includes(id)) return current.filter((item) => item !== id);
  const picked = all.find((a) => Number(a.id) === id);
  if (picked && isEsimAddon(picked)) {
    const esimIds = new Set(all.filter(isEsimAddon).map((a) => Number(a.id)));
    return [...current.filter((item) => !esimIds.has(item)), id];
  }
  return [...current, id];
}
