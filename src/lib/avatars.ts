export type PresetAvatar = {
  id: string;
  label: string;
  url: string;
};

function makePeepSvg({
  bg,
  skin,
  hair,
  shirt,
  hairStyle,
  glasses = false,
}: {
  bg: string;
  skin: string;
  hair: string;
  shirt: string;
  hairStyle: 'short' | 'bob' | 'curly' | 'bun' | 'parted' | 'spiky';
  glasses?: boolean;
}): string {
  let hairMarkup = '';
  if (hairStyle === 'short') {
    hairMarkup = `<path d="M24 38c0-13 9-21 20-21s20 8 20 21c-3-6-9-9-20-9s-17 3-20 9z" fill="${hair}" stroke="#18181b" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (hairStyle === 'bob') {
    hairMarkup = `<path d="M21 53c-1-18 6-35 23-35s24 17 23 35c-4-4-6-10-6-17-4-4-10-6-17-6s-13 2-17 6c0 7-2 13-6 17z" fill="${hair}" stroke="#18181b" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (hairStyle === 'curly') {
    hairMarkup = `<circle cx="28" cy="25" r="9" fill="${hair}" stroke="#18181b" stroke-width="2.2"/><circle cx="44" cy="21" r="10" fill="${hair}" stroke="#18181b" stroke-width="2.2"/><circle cx="59" cy="26" r="8" fill="${hair}" stroke="#18181b" stroke-width="2.2"/><circle cx="24" cy="36" r="6" fill="${hair}" stroke="#18181b" stroke-width="2.2"/><circle cx="63" cy="36" r="6" fill="${hair}" stroke="#18181b" stroke-width="2.2"/>`;
  } else if (hairStyle === 'bun') {
    hairMarkup = `<circle cx="44" cy="14" r="8" fill="${hair}" stroke="#18181b" stroke-width="2.2"/><path d="M24 38c0-12 9-20 20-20s20 8 20 20c-4-5-10-8-20-8s-16 3-20 8z" fill="${hair}" stroke="#18181b" stroke-width="2.2"/>`;
  } else if (hairStyle === 'parted') {
    hairMarkup = `<path d="M24 39c0-14 9-22 20-22 11 0 20 8 20 22-4-7-12-9-20-7-7 2-14 1-20 7z" fill="${hair}" stroke="#18181b" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else {
    hairMarkup = `<path d="M23 36l4-14 7 5 6-10 7 9 8-6 4 16c-5-5-11-7-19-7s-13 2-17 7z" fill="${hair}" stroke="#18181b" stroke-width="2.2" stroke-linejoin="round"/>`;
  }

  const glassesMarkup = glasses
    ? `<rect x="31" y="39" width="10" height="7" rx="2" fill="none" stroke="#18181b" stroke-width="2"/><rect x="47" y="39" width="10" height="7" rx="2" fill="none" stroke="#18181b" stroke-width="2"/><path d="M41 42h6" stroke="#18181b" stroke-width="2"/>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88"><rect width="88" height="88" fill="${bg}"/><path d="M18 88c2-17 13-24 26-24s24 7 26 24z" fill="${shirt}" stroke="#18181b" stroke-width="2.2"/><rect x="39" y="55" width="10" height="12" rx="4" fill="${skin}" stroke="#18181b" stroke-width="2"/><circle cx="44" cy="41" r="18" fill="${skin}" stroke="#18181b" stroke-width="2.2"/>${hairMarkup}<circle cx="37" cy="42" r="2.1" fill="#18181b"/><circle cx="51" cy="42" r="2.1" fill="#18181b"/><path d="M39 50c3 3 7 3 10 0" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round"/>${glassesMarkup}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  {
    id: 'peep-alex',
    label: 'Alex',
    url: makePeepSvg({ bg: '#DBEAFE', skin: '#F6C6A5', hair: '#1E293B', shirt: '#2563EB', hairStyle: 'short', glasses: true }),
  },
  {
    id: 'peep-maya',
    label: 'Maya',
    url: makePeepSvg({ bg: '#FCE7F3', skin: '#D99B72', hair: '#27272A', shirt: '#0D9488', hairStyle: 'bob' }),
  },
  {
    id: 'peep-sam',
    label: 'Sam',
    url: makePeepSvg({ bg: '#DCFCE7', skin: '#8D5524', hair: '#18181B', shirt: '#4F46E5', hairStyle: 'curly', glasses: true }),
  },
  {
    id: 'peep-priya',
    label: 'Priya',
    url: makePeepSvg({ bg: '#FEF3C7', skin: '#E0AC69', hair: '#1C1917', shirt: '#E11D48', hairStyle: 'bun' }),
  },
  {
    id: 'peep-liam',
    label: 'Liam',
    url: makePeepSvg({ bg: '#EDE9FE', skin: '#F1C27D', hair: '#7C2D12', shirt: '#0F172A', hairStyle: 'parted' }),
  },
  {
    id: 'peep-kai',
    label: 'Kai',
    url: makePeepSvg({ bg: '#E0F2FE', skin: '#F5CBA7', hair: '#334155', shirt: '#059669', hairStyle: 'spiky' }),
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
