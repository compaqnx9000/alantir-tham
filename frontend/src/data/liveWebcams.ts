export type WebcamRegionId =
  | 'middle_east'
  | 'europe'
  | 'n_america'
  | 'asia'
  | 'africa'
  | 'oceania'
  | 's_america';

export interface WebcamStream {
  id: string;
  title: string;
  /** Prefer channel live; fall back to a known video id */
  channelId?: string;
  videoId?: string;
}

export interface WebcamSource {
  id: string;
  label: string;
  streams: WebcamStream[];
}

export interface WebcamLocation {
  id: string;
  label: string;
  sources: WebcamSource[];
}

export interface WebcamRegion {
  id: WebcamRegionId;
  label: string;
  locations: WebcamLocation[];
}

/**
 * Curated public YouTube live / 24-7 cams.
 * Stream availability changes; channel live_stream auto-resolves when the channel is live.
 */
export const LIVE_WEBCAM_REGIONS: WebcamRegion[] = [
  {
    id: 'middle_east',
    label: 'MIDDLE EAST',
    locations: [
      {
        id: 'israel',
        label: 'ISRAEL',
        sources: [
          {
            id: 'intel-cams',
            label: 'INTEL CAMS | OSINT',
            streams: [
              {
                id: 'me-multi',
                title: 'LIVE: Middle East real-time cameras — Intel Cams | OSINT',
                // Popular multi-cam OSINT live (video id may rotate; channel preferred when known)
                videoId: 'gCNeDWCI0vo',
              },
            ],
          },
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'jerusalem-skyline',
                title: 'Jerusalem skyline cam',
                videoId: 'sDPIvPj2J_8',
              },
            ],
          },
        ],
      },
      {
        id: 'jerusalem',
        label: 'JERUSALEM',
        sources: [
          {
            id: 'prayer',
            label: 'JFMM LIVE PRAYER CAMERAS',
            streams: [
              {
                id: 'kotel',
                title: 'Western Wall / Kotel live',
                videoId: 'mLVStjg5QO4',
              },
            ],
          },
        ],
      },
      {
        id: 'tel_aviv',
        label: 'TEL AVIV',
        sources: [
          {
            id: 'intel-cams',
            label: 'INTEL CAMS | OSINT',
            streams: [
              {
                id: 'ta-central',
                title: 'Tel Aviv area live cams',
                videoId: 'gCNeDWCI0vo',
              },
            ],
          },
        ],
      },
      {
        id: 'dubai',
        label: 'DUBAI',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'dubai-marina',
                title: 'Dubai Marina live',
                videoId: 'OSyT3FyC6Mg',
              },
            ],
          },
        ],
      },
      {
        id: 'turkey',
        label: 'TURKEY',
        sources: [
          {
            id: 'source-global',
            label: 'SOURCE GLOBAL NEWS',
            streams: [
              {
                id: 'istanbul',
                title: 'Istanbul live views',
                channelId: 'UC7fWeaHZQg1p9-4v98L1D1A',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'europe',
    label: 'EUROPE',
    locations: [
      {
        id: 'london',
        label: 'LONDON',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'london-abbey',
                title: 'London Abbey Road / city cams',
                videoId: 'riZQaZR0-hA',
              },
            ],
          },
        ],
      },
      {
        id: 'paris',
        label: 'PARIS',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'eiffel',
                title: 'Paris live cam',
                videoId: '3LXQWU67Ufk',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'n_america',
    label: 'N. AMERICA',
    locations: [
      {
        id: 'nyc',
        label: 'NEW YORK',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'times-square',
                title: 'Times Square live',
                videoId: '4qyZLflp-sI',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'asia',
    label: 'ASIA',
    locations: [
      {
        id: 'tokyo',
        label: 'TOKYO',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'shibuya',
                title: 'Tokyo / Shibuya area live',
                videoId: 'DjdUEyjx8GM',
              },
            ],
          },
        ],
      },
      {
        id: 'seoul',
        label: 'SEOUL',
        sources: [
          {
            id: 'arirang',
            label: 'ARIRANG',
            streams: [
              {
                id: 'seoul-live',
                title: 'Seoul / Arirang live',
                channelId: 'UCzznO4ENlJWe_06o0UwCUC',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'africa',
    label: 'AFRICA',
    locations: [
      {
        id: 'cape_town',
        label: 'CAPE TOWN',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'table-mountain',
                title: 'Cape Town live views',
                videoId: 'o4Yvt_wglOE',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'oceania',
    label: 'OCEANIA',
    locations: [
      {
        id: 'sydney',
        label: 'SYDNEY',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'harbour',
                title: 'Sydney Harbour live',
                videoId: '2VdLh-1x4hE',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 's_america',
    label: 'S. AMERICA',
    locations: [
      {
        id: 'rio',
        label: 'RIO',
        sources: [
          {
            id: 'earthcam',
            label: 'EARTHCAM',
            streams: [
              {
                id: 'copacabana',
                title: 'Rio / Copacabana live',
                videoId: 'chElHV99xak',
              },
            ],
          },
        ],
      },
    ],
  },
];

export function webcamEmbedUrl(stream: WebcamStream) {
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    rel: '0',
    modestbranding: '1',
  });
  if (stream.channelId) {
    return `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(stream.channelId)}&${params}`;
  }
  if (stream.videoId) {
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(stream.videoId)}?${params}`;
  }
  return '';
}
