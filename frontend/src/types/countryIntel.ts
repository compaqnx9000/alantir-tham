/** Country Intel dialog — schema matching the 8-tab intel panel. */

export type IntelTabId =
  | 'overview'
  | 'economy'
  | 'trade'
  | 'society'
  | 'demographics'
  | 'security'
  | 'environment'
  | 'intel';

export interface CountryIdentity {
  name: string;
  officialName: string;
  iso2: string;
  iso3: string;
  capital: string;
  region: string;
  flagEmoji: string;
  tags: string[];
}

export interface OverallStatus {
  score: number;
  max: number;
  level: string;
  trend: string;
  trendDirection: 'up' | 'down' | 'flat';
}

export interface RiskCard {
  id: string;
  label: string;
  score: number;
  color: string;
  summary: string;
}

export interface QuickStat {
  label: string;
  value: string;
  note?: string;
}

export interface ExchangeRate {
  quote: string;
  rate: number;
}

export interface OverviewPage {
  overall: OverallStatus;
  risks: RiskCard[];
  executiveSummary: string;
  keyDevelopments: string[];
  riskFactors: string[];
  quickStats: QuickStat[];
  economicOutlook: string;
  exchangeRates: {
    base: string;
    rates: ExchangeRate[];
  };
}

export type MetricTone = 'positive' | 'negative' | 'neutral';

export interface EconomyMetric {
  label: string;
  value: string;
  note?: string;
  tone?: MetricTone;
}

export interface SeriesPoint {
  year: number;
  value: number;
}

export interface EconomyChartSeries {
  id: string;
  title: string;
  type: 'line' | 'bar';
  color: string;
  negativeColor?: string;
  unit?: string;
  valuePrefix?: string;
  valueSuffix?: string;
  points: SeriesPoint[];
}

export interface EconomyPage {
  metrics: EconomyMetric[];
  charts: EconomyChartSeries[];
  fiscalTrade: EconomyMetric[];
  additional: EconomyMetric[];
  currency: {
    code: string;
    name: string;
    rates: ExchangeRate[];
  };
}

export interface ChartLineSeries {
  id: string;
  label: string;
  color: string;
  fill?: string;
  points: SeriesPoint[];
}

export interface MultiLineChart {
  id: string;
  title: string;
  valueSuffix?: string;
  lines: ChartLineSeries[];
  /** Optional explicit year ticks on x-axis */
  ticks?: number[];
}

export interface TradePage {
  metrics: EconomyMetric[];
  balanceChart: MultiLineChart;
  merchandise: EconomyMetric[];
  transport: EconomyMetric[];
}

export interface SocietyRow {
  label: string;
  value: string;
  tone?: MetricTone;
  /** Optional progress bar under the row (0–100). */
  bar?: {
    pct: number;
    color: string;
  };
}

export interface SocietyPage {
  metrics: EconomyMetric[];
  demographics: SocietyRow[];
  populationTrend: MultiLineChart;
  health: SocietyRow[];
  education: SocietyRow[];
  connectivity: SocietyRow[];
}

export interface DemographicsPage {
  ageStructure: MultiLineChart;
  birthDeath: MultiLineChart;
  keyIndicators: EconomyMetric[];
  urbanization: MultiLineChart;
  fertility: MultiLineChart;
}

export interface ThreatVector {
  label: string;
  value: number;
  color: string;
}

export interface MilitarySite {
  name: string;
  type: string;
  distanceKm: number;
}

export interface SecurityPage {
  assessment: string;
  threatScore: {
    value: number;
    note: string;
  };
  conflict: {
    value: number;
    note: string;
  };
  threatVectors: ThreatVector[];
  eventVolume: MultiLineChart;
  militaryProximity: MilitarySite[];
  militaryMetrics: EconomyMetric[];
  spendingTrend: MultiLineChart;
}

export interface EnvironmentPage {
  forestArea: MultiLineChart;
  resources: SocietyRow[];
  waterSanitation: SocietyRow[];
}

export type IntelSeverity = 'CRIT' | 'HIGH' | 'MED' | 'LOW';

export type IntelFilterId = 'ALL' | IntelSeverity;

export interface IntelArticle {
  id: string;
  severity: IntelSeverity;
  title: string;
  source: string;
  /** Relative age label, e.g. "5h ago" */
  age: string;
  /** Minutes ago — used for sorting */
  ageMinutes: number;
}

export interface IntelPage {
  totalArticles: number;
  articles: IntelArticle[];
}

export const INTEL_FILTERS: { id: IntelFilterId; label: string }[] = [
  { id: 'ALL', label: 'ALL' },
  { id: 'CRIT', label: 'CRIT' },
  { id: 'HIGH', label: 'HIGH' },
  { id: 'MED', label: 'MED' },
  { id: 'LOW', label: 'LOW' },
];

export interface CountryIntelProfile {
  meta: {
    version: number;
    updatedAt: string;
    sources: string[];
  };
  identity: CountryIdentity;
  pages: {
    overview: OverviewPage | null;
    economy: EconomyPage | null;
    trade: TradePage | null;
    society: SocietyPage | null;
    demographics: DemographicsPage | null;
    security: SecurityPage | null;
    environment: EnvironmentPage | null;
    intel: IntelPage | null;
  };
}

export const INTEL_TABS: { id: IntelTabId; label: string }[] = [
  { id: 'overview', label: 'OVERVIEW' },
  { id: 'economy', label: 'ECONOMY' },
  { id: 'trade', label: 'TRADE' },
  { id: 'society', label: 'SOCIETY' },
  { id: 'demographics', label: 'DEMOGRAPHICS' },
  { id: 'security', label: 'SECURITY' },
  { id: 'environment', label: 'ENVIRONMENT' },
  { id: 'intel', label: 'INTEL' },
];
