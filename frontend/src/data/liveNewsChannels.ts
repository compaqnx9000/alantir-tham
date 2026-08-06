export interface LiveNewsChannel {
  id: string;
  /** Short button label shown in the channel grid */
  code: string;
  name: string;
  /** YouTube channel ID — resolves to current livestream when available */
  channelId: string;
}

export const LIVE_NEWS_CHANNELS: LiveNewsChannel[] = [
  { id: 'dw', code: 'DW', name: 'DW News', channelId: 'UCknLrEdhRCp1aegoMqRaCZg' },
  { id: 'trt', code: 'TRT', name: 'TRT World', channelId: 'UC7fWeaHZQg1p9-4v98L1D1A' },
  { id: 'f24', code: 'F24', name: 'France 24 EN', channelId: 'UCQfwfsi5VrQ8yKZ-UWmAEFg' },
  { id: 'f24fr', code: 'F24 FR', name: 'France 24 FR', channelId: 'UCCCPCZNChQdGa9EkATeye4g' },
  { id: 'euro', code: 'EURO', name: 'Euronews', channelId: 'UCtUbOIRGKZkW7555n6x6q6g' },
  { id: 'sky', code: 'SKY', name: 'Sky News', channelId: 'UCoMdktPbSTixAyNGwb-UYkQ' },
  { id: 'cbs', code: 'CBS', name: 'CBS News', channelId: 'UC8p1vwvWtl6T73JiExfWs1g' },
  { id: 'abc', code: 'ABC', name: 'ABC News Live', channelId: 'UCBi2mrWuNuyYy4gbM6fU18Q' },
  { id: 'nbc', code: 'NBC', name: 'NBC News NOW', channelId: 'UCeY0bbntWzzVIaj2z3QigXg' },
  { id: 'ajen', code: 'AJ EN', name: 'Al Jazeera English', channelId: 'UCNye-wNBqNL5ZzHSJj3l8Bg' },
  { id: 'ajar', code: 'AJ AR', name: 'Al Jazeera Arabic', channelId: 'UCftwRNsjfRo08xYJ31MZXhQ' },
  { id: 'cgtn', code: 'CGTN', name: 'CGTN', channelId: 'UCgrNz-aDmcr2uuto8_DL2jg' },
  { id: 'wion', code: 'WION', name: 'WION', channelId: 'UC_gUM8rL-Lrg6O3adPW9K1g' },
  { id: 'ndtv', code: 'NDTV', name: 'NDTV 24x7', channelId: 'UCZFMm1mMw0F81Z37aaEzTUA' },
  { id: 'arirang', code: 'ARIRANG', name: 'Arirang', channelId: 'UCzznO4ENlJWe_06o0UwCUC' },
  { id: 'abcau', code: 'ABC AU', name: 'ABC News AU', channelId: 'UC5iLnYoF4Ryb63YdGD9RfWQ' },
  { id: 'cna', code: 'CNA', name: 'CNA Singapore', channelId: 'UC83jt4dlz1Gjl58fzQrrKZg' },
  { id: 'nhk', code: 'NHK', name: 'NHK World', channelId: 'UCSPEjw8F2nQDtmUKPFNF7_A' },
  { id: 'sabc', code: 'SABC', name: 'SABC News', channelId: 'UC8yH-uI81UUtEMDsowQyx1g' },
  { id: 'afnews', code: 'AFNEWS', name: 'Africanews', channelId: 'UC1L18dniRa9P8a6HmbzGVzg' },
];

export function newsEmbedUrl(channelId: string) {
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    rel: '0',
    modestbranding: '1',
  });
  return `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(channelId)}&${params}`;
}
