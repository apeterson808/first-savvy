// Base44 Color Palette
export const BASE44_COLORS = {
  softGreen: '#AACC96',
  darkForestGreen: '#25533F',
  peach: '#F4BEAE',
  skyBlue: '#52A5CE',
  pink: '#FF7BAC',
  brown: '#876029',
  burgundy: '#6D1F42',
  lavender: '#D3B6D3',
  yellow: '#EFCE7B',
  lightBlue: '#B8CEE8',
  orange: '#EF6F3C',
  olive: '#AFAB23',
  softTeal: '#5B9EA6',
  terracotta: '#E8857A',
  plum: '#5D3A5D',
  sage: '#8BA888',
  dustyRose: '#C08081',
  slate: '#7B8A8E',
  mutedGold: '#C9A961',
};

export const CHART_COLORS = [
  BASE44_COLORS.skyBlue,
  BASE44_COLORS.softGreen,
  BASE44_COLORS.orange,
  BASE44_COLORS.yellow,
  BASE44_COLORS.pink,
  BASE44_COLORS.peach,
  BASE44_COLORS.lightBlue,
  BASE44_COLORS.lavender,
  BASE44_COLORS.burgundy,
  BASE44_COLORS.brown,
  BASE44_COLORS.olive,
  BASE44_COLORS.darkForestGreen,
  BASE44_COLORS.softTeal,
  BASE44_COLORS.terracotta,
  BASE44_COLORS.plum,
  BASE44_COLORS.sage,
  BASE44_COLORS.dustyRose,
  BASE44_COLORS.slate,
  BASE44_COLORS.mutedGold,
];

export function getAccountDisplayName(account) {
  if (!account) return '';
  return account.display_name ||
         account.account_name ||
         account.name ||
         account.default_display_name ||
         '';
}