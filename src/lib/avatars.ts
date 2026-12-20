export type PresetAvatar = {
  id: string;
  label: string;
  url: string;
};

function makeNotionistAvatar(seed: string, backgroundColor: string): string {
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${backgroundColor}`;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  {
    id: 'notionist-sneha',
    label: 'Sneha',
    url: makeNotionistAvatar('SnehaR', 'dbeafe'),
  },
  {
    id: 'notionist-rohan',
    label: 'Rohan',
    url: makeNotionistAvatar('RohanS', 'ede9fe'),
  },
  {
    id: 'notionist-anjali',
    label: 'Anjali',
    url: makeNotionistAvatar('AnjaliD', 'fef3c7'),
  },
  {
    id: 'notionist-vikram',
    label: 'Vikram',
    url: makeNotionistAvatar('VikramS', 'dcfce7'),
  },
  {
    id: 'notionist-priya',
    label: 'Priya',
    url: makeNotionistAvatar('PriyaP', 'fce7f3'),
  },
  {
    id: 'notionist-amit',
    label: 'Amit',
    url: makeNotionistAvatar('AmitA', 'e0e7ff'),
  },
];

export function getDefaultAvatarUrl(seed?: string | null): string {
  const key = (seed || 'commercecast').trim();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PRESET_AVATARS[hash % PRESET_AVATARS.length].url;
}
