import { ConsolePage, ConsolePageHeader } from "@/features/console/ConsolePage";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Globe,
  KeyRound,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import {
  ComposedChart,
  Area,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { getWidgetKeysUsage } from "@/api/usage";
import { getWidgetKeys } from "@/api/widgetKeys";
import { InfoTooltip, SegmentedControl, Select } from "@/components/common";
import type { UsageData, DomainStat } from "@/api/types";
import { cn } from "@/lib/utils";
import ChartTooltip from "./components/ChartTooltip";
import ResolutionRateTooltipContent from "./components/ResolutionRateTooltipContent";
import {
  getDateRange,
  getDateKeysInRange,
  getGroupKeyForDate,
  getTooltipDateLabel,
  getChartDateLabel,
  formatResolutionRate,
  combineResolutionRate,
} from "./utils";

const DATE_RANGE_OPTIONS: Array<{ value: "7d" | "30d" | "90d"; label: string }> =
  [
    { value: "7d", label: "7일" },
    { value: "30d", label: "30일" },
    { value: "90d", label: "90일" },
  ];

const GROUP_BY_OPTIONS: Array<{ value: "1d" | "7d" | "30d"; label: string }> = [
  { value: "1d", label: "일별" },
  { value: "7d", label: "주별" },
  { value: "30d", label: "월별" },
];

export default function DashboardContent() {
  const [selectedWidgetKey, setSelectedWidgetKey] = useState<string | "all">(
    "all",
  );
  const [selectedDomain, setSelectedDomain] = useState<string | "all">("all");
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d">("30d");
  const [groupBy, setGroupBy] = useState<"1d" | "7d" | "30d">("1d");

  const { startDate, endDate } = useMemo(
    () => getDateRange(dateRange),
    [dateRange],
  );

  // 위젯 키 목록 조회
  const {
    data: widgetKeys = [],
    isLoading: keysLoading,
    error: keysError,
  } = useQuery({
    queryKey: ["widgetKeys"],
    queryFn: getWidgetKeys,
  });

  // 출처(도메인 + 앱 ID) 목록: 선택된 위젯 키 기준으로 allowedDomains + allowedAppIds 합침
  const sources = useMemo(() => {
    if (widgetKeys.length === 0) return [];
    const list =
      selectedWidgetKey === "all"
        ? [
            ...new Set([
              ...widgetKeys.flatMap((k) => k.allowedDomains ?? []),
              ...widgetKeys.flatMap((k) => k.allowedAppIds ?? []),
            ]),
          ]
        : (() => {
            const k = widgetKeys.find((x) => x.id === selectedWidgetKey);
            return k
              ? [
                  ...new Set([
                    ...(k.allowedDomains ?? []),
                    ...(k.allowedAppIds ?? []),
                  ]),
                ]
              : [];
          })();
    return [...list].sort();
  }, [widgetKeys, selectedWidgetKey]);

  const handleWidgetKeyChange = (widgetKeyId: string) => {
    setSelectedWidgetKey(widgetKeyId);
    setSelectedDomain("all");
  };

  const {
    data: allStats = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: [
      "widgetKeysUsage",
      startDate,
      endDate,
      selectedWidgetKey,
      selectedDomain,
    ],
    queryFn: () =>
      getWidgetKeysUsage({
        startDate,
        endDate,
        widgetKeyId:
          selectedWidgetKey === "all" ? undefined : selectedWidgetKey,
        domain: selectedDomain === "all" ? undefined : selectedDomain,
      }),
  });

  // 선택된 위젯 키의 데이터 필터링
  const filteredStats = useMemo(() => {
    const emptyStats = {
      widgetKeyName: "위젯 키 없음",
      totalTokens: 0,
      totalRequests: 0,
      resolutionRate: undefined as number | undefined,
      usageData: [] as UsageData[],
      domainStats: [] as DomainStat[],
    };

    if (selectedWidgetKey === "all") {
      if (allStats.length === 0) return emptyStats;
      // 모든 위젯 키 통합 (date + domain 기준으로 머지하여 도메인 필터 지원)
      const combinedUsageData = new Map<string, UsageData>();
      const combinedDomainStats = new Map<
        string,
        { tokens: number; requests: number }
      >();

      allStats.forEach((stat) => {
        stat.usageData.forEach((data) => {
          const key = data.domain ? `${data.date}__${data.domain}` : data.date;
          const existing = combinedUsageData.get(key);
          if (existing) {
            existing.tokens += data.tokens;
            existing.requests += data.requests;
          } else {
            combinedUsageData.set(key, { ...data });
          }
        });
        stat.domainStats.forEach((ds) => {
          const existing = combinedDomainStats.get(ds.domain);
          if (existing) {
            existing.tokens += ds.tokens;
            existing.requests += ds.requests;
          } else {
            combinedDomainStats.set(ds.domain, {
              tokens: ds.tokens,
              requests: ds.requests,
            });
          }
        });
      });

      const usageData = Array.from(combinedUsageData.values()).sort((a, b) =>
        a.date.localeCompare(b.date),
      );
      return {
        widgetKeyName: "모든 위젯 키",
        totalTokens: usageData.reduce((sum, d) => sum + d.tokens, 0),
        totalRequests: usageData.reduce((sum, d) => sum + d.requests, 0),
        resolutionRate: combineResolutionRate(allStats),
        usageData,
        domainStats: Array.from(combinedDomainStats.entries()).map(
          ([domain, stats]) => ({
            domain,
            ...stats,
          }),
        ),
      };
    }

    const found = allStats.find((s) => s.widgetKeyId === selectedWidgetKey);
    return found || emptyStats;
  }, [selectedWidgetKey, allStats]);

  // API가 이미 날짜·도메인·위젯키로 필터링된 데이터 반환
  const usageData = useMemo(() => {
    if (!filteredStats?.usageData) return [];
    return [...filteredStats.usageData].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }, [filteredStats]);

  // 그룹바이 처리
  const groupedData = useMemo(() => {
    if (groupBy === "1d") return usageData;

    const grouped = new Map<string, UsageData>();

    usageData.forEach((data) => {
      const groupKey = getGroupKeyForDate(
        data.date,
        groupBy === "7d" ? "7d" : "30d",
      );

      const existing = grouped.get(groupKey);
      if (existing) {
        existing.tokens += data.tokens;
        existing.requests += data.requests;
      } else {
        grouped.set(groupKey, { ...data, date: groupKey });
      }
    });

    return Array.from(grouped.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }, [usageData, groupBy]);

  // 차트용 데이터: startDate~endDate 전체를 채우고, 없는 날짜는 0으로
  const chartData = useMemo(() => {
    const dataByDate = new Map<string, { tokens: number; requests: number }>();
    groupedData.forEach((d) => {
      dataByDate.set(d.date, { tokens: d.tokens, requests: d.requests });
    });

    return getDateKeysInRange(startDate, endDate, groupBy).map((date) => ({
      date,
      tokens: dataByDate.get(date)?.tokens ?? 0,
      requests: dataByDate.get(date)?.requests ?? 0,
    }));
  }, [startDate, endDate, groupBy, groupedData]);

  // 요약 지표 계산
  const totalTokens = usageData.reduce((sum, d) => sum + d.tokens, 0);
  const totalRequests = usageData.reduce((sum, d) => sum + d.requests, 0);
  const dayCount = usageData.length || 1;
  const dailyAvgTokens = Math.floor(totalTokens / dayCount);
  const dailyAvgRequests = Math.floor(totalRequests / dayCount);
  const avgTokensPerRequest =
    totalRequests > 0 ? Math.floor(totalTokens / totalRequests) : 0;
  const peakDay = usageData.length
    ? usageData.reduce((best, d) => (d.tokens > best.tokens ? d : best))
    : null;

  const knownAppIds = useMemo(
    () => new Set(widgetKeys.flatMap((k) => k.allowedAppIds ?? [])),
    [widgetKeys],
  );
  const knownDomains = useMemo(
    () => new Set(widgetKeys.flatMap((k) => k.allowedDomains ?? [])),
    [widgetKeys],
  );

  const sortedDomainStats = useMemo(
    () => [...filteredStats.domainStats].sort((a, b) => b.tokens - a.tokens),
    [filteredStats.domainStats],
  );
  const sortedWidgetStats = useMemo(
    () => [...allStats].sort((a, b) => b.totalTokens - a.totalTokens),
    [allStats],
  );
  const totalAllTokens = useMemo(
    () => allStats.reduce((sum, item) => sum + item.totalTokens, 0),
    [allStats],
  );

  const hasError = error || keysError;

  return (
    <ConsolePage>
      <ConsolePageHeader
        title="사용량 대시보드"
        description="위젯별·출처별 사용량과 답변 현황을 확인하세요."
      />

      {hasError && (
        <div className="mb-4 rounded-chat-md border border-red-100 bg-red-50 px-4 py-6 text-center">
          <p className="font-medium text-red-600">
            사용량 데이터를 불러오는데 실패했습니다.
          </p>
          <p className="mt-1 text-sm text-chat-subtle">
            {(error ?? keysError) instanceof Error
              ? (error ?? keysError)!.message
              : "알 수 없는 오류"}
          </p>
        </div>
      )}

      {!hasError && (
        <div className="space-y-4">
          {/* 상단 컴팩트 필터 바 */}
          <section
            aria-label="대시보드 필터"
            className="flex flex-col gap-2 rounded-chat-lg border border-chat-border bg-chat-sidebar p-3 md:flex-row md:items-center md:justify-between"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:flex md:min-w-0 md:flex-1 md:items-center">
              <Select
                ariaLabel="위젯 키 선택"
                value={selectedWidgetKey}
                onValueChange={handleWidgetKeyChange}
                options={[
                  { value: "all", label: "모든 위젯 키" },
                  ...widgetKeys.map((key) => ({
                    value: key.id,
                    label: `${key.name}${key.secretKey === "***" ? " (공유받음)" : ""}`,
                  })),
                ]}
                selectedLabel={
                  selectedWidgetKey === "all"
                    ? "모든 위젯 키"
                    : (widgetKeys.find((k) => k.id === selectedWidgetKey)
                        ?.name ?? "모든 위젯 키")
                }
                variant="form"
                width="full"
                className="md:w-auto md:min-w-0 md:max-w-[220px] md:flex-1 md:shrink"
                disabled={keysLoading}
              />
              <Select
                ariaLabel="출처(도메인 또는 앱 ID) 선택"
                value={selectedDomain}
                onValueChange={setSelectedDomain}
                options={[
                  { value: "all", label: "모든 출처" },
                  ...sources.map((source) => ({
                    value: source,
                    label: source,
                  })),
                ]}
                variant="form"
                width="full"
                className="md:w-auto md:min-w-0 md:max-w-[220px] md:flex-1 md:shrink"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:flex-nowrap">
              <SegmentedControl
                ariaLabel="조회 기간"
                value={dateRange}
                onValueChange={setDateRange}
                options={DATE_RANGE_OPTIONS}
              />
              <SegmentedControl
                ariaLabel="집계 단위"
                value={groupBy}
                onValueChange={setGroupBy}
                options={GROUP_BY_OPTIONS}
              />
            </div>
          </section>

          {/* 상단 KPI 4열 요약 */}
          <section
            aria-label="핵심 사용량 지표"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <div className="rounded-chat-lg border border-chat-border bg-chat-surface px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-chat-subtle">
                <span>총 토큰 사용량</span>
                <Activity className="size-3.5 shrink-0" />
              </div>
              {isLoading ? (
                <div className="mt-2 h-7 w-24 animate-pulse rounded-chat-sm bg-chat-hover" />
              ) : (
                <p className="mt-1.5 text-xl font-bold tracking-tight text-chat-ink tabular-nums">
                  {totalTokens.toLocaleString()}
                </p>
              )}
              <p className="mt-1 text-xs text-chat-subtle tabular-nums">
                일평균 {dailyAvgTokens.toLocaleString()} 토큰
              </p>
            </div>

            <div className="rounded-chat-lg border border-chat-border bg-chat-surface px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-chat-subtle">
                <span>총 요청 수</span>
                <MessageSquare className="size-3.5 shrink-0" />
              </div>
              {isLoading ? (
                <div className="mt-2 h-7 w-20 animate-pulse rounded-chat-sm bg-chat-hover" />
              ) : (
                <p className="mt-1.5 text-xl font-bold tracking-tight text-chat-ink tabular-nums">
                  {totalRequests.toLocaleString()}건
                </p>
              )}
              <p className="mt-1 text-xs text-chat-subtle tabular-nums">
                일평균 {dailyAvgRequests.toLocaleString()}건 ·{" "}
                {avgTokensPerRequest.toLocaleString()} 토큰/건
              </p>
            </div>

            <div className="rounded-chat-lg border border-chat-border bg-chat-surface px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-chat-subtle">
                <span className="flex items-center gap-1">
                  해결률
                  <InfoTooltip
                    content={<ResolutionRateTooltipContent />}
                    label="해결률 설명"
                  />
                </span>
                <CheckCircle2 className="size-3.5 shrink-0" />
              </div>
              {isLoading ? (
                <div className="mt-2 h-7 w-16 animate-pulse rounded-chat-sm bg-chat-hover" />
              ) : (
                <p className="mt-1.5 text-xl font-bold tracking-tight text-chat-ink tabular-nums">
                  {formatResolutionRate(filteredStats.resolutionRate)}
                </p>
              )}
              <p className="mt-1 text-xs text-chat-subtle">
                선택한 필터 기준 답변 해결 비율
              </p>
            </div>

            <div className="rounded-chat-lg border border-chat-border bg-chat-surface px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-chat-subtle">
                <span>최다 사용일</span>
                <TrendingUp className="size-3.5 shrink-0" />
              </div>
              {isLoading ? (
                <div className="mt-2 h-7 w-24 animate-pulse rounded-chat-sm bg-chat-hover" />
              ) : (
                <p className="mt-1.5 text-xl font-bold tracking-tight text-chat-ink tabular-nums">
                  {peakDay ? peakDay.date : "—"}
                </p>
              )}
              <p className="mt-1 text-xs text-chat-subtle tabular-nums">
                {peakDay
                  ? `${peakDay.tokens.toLocaleString()} 토큰`
                  : "집계된 데이터 없음"}
              </p>
            </div>
          </section>

          {/* 차트 2열 나란히 */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* 토큰 사용량 추이 */}
            <section className="min-w-0 rounded-chat-lg border border-chat-border bg-chat-surface">
              <div className="flex items-center justify-between gap-3 border-b border-chat-border px-4 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-chat-ink">
                  <Activity className="size-4 text-chat-subtle" />
                  토큰 사용량 추이
                </h2>
                <span className="text-xs text-chat-subtle tabular-nums">
                  {totalTokens.toLocaleString()} 토큰
                </span>
              </div>
              <div className="p-4">
                {isLoading ? (
                  <div className="h-[200px] animate-pulse rounded-chat-md bg-chat-sidebar" />
                ) : chartData.length === 0 ? (
                  <div className="flex h-[200px] items-center justify-center text-sm text-chat-subtle">
                    데이터가 없습니다.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <ComposedChart
                      data={chartData.map((d) => ({
                        date: getChartDateLabel(d.date, groupBy),
                        tokens: d.tokens,
                        fullDate: getTooltipDateLabel(d.date, groupBy),
                      }))}
                      margin={{ top: 4, right: 8, left: 0, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient
                          id="tokensAreaGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="var(--chat-brand)"
                            stopOpacity={0.35}
                          />
                          <stop
                            offset="100%"
                            stopColor="var(--chat-brand)"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--chat-border)"
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: "var(--chat-subtle)" }}
                        angle={-45}
                        textAnchor="end"
                        height={44}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "var(--chat-subtle)" }}
                        tickFormatter={(value: number) => {
                          if (value >= 1000000)
                            return `${(value / 1000000).toFixed(1)}M`;
                          if (value >= 1000)
                            return `${(value / 1000).toFixed(1)}K`;
                          return value.toString();
                        }}
                      />
                      <Tooltip
                        content={(p) => <ChartTooltip {...p} unit="토큰" />}
                        payloadUniqBy={(item) => item.dataKey}
                        cursor={{ fill: "rgba(0,0,0,0.04)" }}
                      />
                      <Area
                        type="monotone"
                        dataKey="tokens"
                        fill="url(#tokensAreaGradient)"
                        stroke="none"
                        legendType="none"
                      />
                      <Line
                        type="monotone"
                        dataKey="tokens"
                        stroke="var(--chat-brand)"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{
                          r: 5,
                          fill: "var(--chat-brand)",
                          stroke: "var(--chat-surface)",
                          strokeWidth: 2,
                        }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            {/* 요청 수 추이 */}
            <section className="min-w-0 rounded-chat-lg border border-chat-border bg-chat-surface">
              <div className="flex items-center justify-between gap-3 border-b border-chat-border px-4 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-chat-ink">
                  <BarChart3 className="size-4 text-chat-subtle" />
                  요청 수 추이
                </h2>
                <span className="text-xs text-chat-subtle tabular-nums">
                  {totalRequests.toLocaleString()}건
                </span>
              </div>
              <div className="p-4">
                {isLoading ? (
                  <div className="h-[200px] animate-pulse rounded-chat-md bg-chat-sidebar" />
                ) : chartData.length === 0 ? (
                  <div className="flex h-[200px] items-center justify-center text-sm text-chat-subtle">
                    데이터가 없습니다.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart
                      data={chartData.map((d) => ({
                        date: getChartDateLabel(d.date, groupBy),
                        requests: d.requests,
                        fullDate: getTooltipDateLabel(d.date, groupBy),
                      }))}
                      margin={{ top: 4, right: 8, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--chat-border)"
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: "var(--chat-subtle)" }}
                        angle={-45}
                        textAnchor="end"
                        height={44}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "var(--chat-subtle)" }}
                        tickFormatter={(value: number) => value.toString()}
                      />
                      <Tooltip
                        content={(p) => <ChartTooltip {...p} unit="건" />}
                        cursor={{ fill: "rgba(0,0,0,0.04)" }}
                      />
                      <Bar
                        dataKey="requests"
                        fill="var(--chart-2)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          {/* 하단 상세 통계 */}
          <div
            className={cn(
              "grid grid-cols-1 gap-4",
              selectedWidgetKey === "all" && "lg:grid-cols-2",
            )}
          >
            {/* 출처(도메인/앱 ID)별 통계 */}
            <section className="min-w-0 rounded-chat-lg border border-chat-border bg-chat-surface">
              <div className="flex items-center justify-between gap-2 border-b border-chat-border px-4 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-chat-ink">
                  <Globe className="size-4 text-chat-subtle" />
                  출처별 통계
                  <span className="rounded-full bg-chat-hover px-1.5 py-0.5 text-[11px] leading-none font-medium text-chat-muted">
                    {sortedDomainStats.length}
                  </span>
                </h2>
                <span className="text-xs text-chat-subtle">도메인 / 앱 ID</span>
              </div>
              <div className="p-4">
                {sortedDomainStats.length === 0 ? (
                  <p className="rounded-chat-md bg-chat-sidebar py-6 text-center text-sm text-chat-subtle">
                    출처 데이터가 없습니다.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {sortedDomainStats.map((ds) => {
                      const isAppId =
                        knownAppIds.has(ds.domain) ||
                        (!knownDomains.has(ds.domain) &&
                          /^(com|kr|net|org|io|app|dev|co)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)+$/.test(
                            ds.domain,
                          ));
                      return (
                        <li
                          key={ds.domain}
                          className="rounded-chat-md border border-chat-border px-3 py-2.5 transition-colors hover:bg-chat-sidebar/60"
                          title={ds.domain}
                        >
                          <div className="mb-1 flex items-center gap-2">
                            <p
                              className="min-w-0 flex-1 truncate text-sm font-medium text-chat-ink"
                              title={ds.domain}
                            >
                              {ds.domain}
                            </p>
                            {isAppId && (
                              <span className="inline-flex shrink-0 items-center rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                앱
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2.5 text-xs text-chat-subtle">
                            <span className="font-medium text-chat-ink tabular-nums">
                              {ds.tokens.toLocaleString()} 토큰
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {ds.requests.toLocaleString()}건
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">
                              평균{" "}
                              {ds.requests > 0
                                ? Math.floor(
                                    ds.tokens / ds.requests,
                                  ).toLocaleString()
                                : "—"}
                              /건
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>

            {/* 위젯 키별 통계 */}
            {selectedWidgetKey === "all" && (
              <section className="min-w-0 rounded-chat-lg border border-chat-border bg-chat-surface">
                <div className="flex items-center justify-between gap-2 border-b border-chat-border px-4 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-chat-ink">
                    <KeyRound className="size-4 text-chat-subtle" />
                    위젯 키별 통계
                    <span className="rounded-full bg-chat-hover px-1.5 py-0.5 text-[11px] leading-none font-medium text-chat-muted">
                      {sortedWidgetStats.length}
                    </span>
                  </h2>
                  <span className="text-xs text-chat-subtle">
                    선택 시 상세 필터
                  </span>
                </div>
                <div className="p-4">
                  {sortedWidgetStats.length === 0 ? (
                    <p className="rounded-chat-md bg-chat-sidebar py-6 text-center text-sm text-chat-subtle">
                      위젯 키가 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {sortedWidgetStats.map((stat, idx) => {
                        const pct =
                          totalAllTokens > 0
                            ? Math.round(
                                (stat.totalTokens / totalAllTokens) * 100,
                              )
                            : 0;
                        return (
                          <button
                            key={stat.widgetKeyId}
                            type="button"
                            className="w-full cursor-pointer rounded-chat-md border border-transparent bg-chat-sidebar/80 p-3 text-left transition-colors hover:border-chat-border hover:bg-chat-hover/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-brand/20"
                            onClick={() =>
                              handleWidgetKeyChange(stat.widgetKeyId)
                            }
                          >
                            <div className="mb-1.5 flex items-start gap-2.5">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-chat-hover text-xs font-medium text-chat-muted">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-sm font-medium text-chat-ink">
                                    {stat.widgetKeyName}
                                  </p>
                                  {stat.widgetKey === "***" && (
                                    <span className="inline-flex shrink-0 items-center rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                                      공유받음
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 truncate font-mono text-xs text-chat-subtle">
                                  {stat.widgetKey}
                                </p>
                              </div>
                              <span className="shrink-0 text-sm font-semibold text-chat-ink tabular-nums">
                                {stat.totalTokens.toLocaleString()} 토큰
                              </span>
                            </div>
                            <div className="mb-1.5 ml-7 flex items-center justify-between text-xs text-chat-subtle">
                              <span className="flex items-center gap-2">
                                <span className="tabular-nums">
                                  {stat.totalRequests.toLocaleString()}건
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  해결률{" "}
                                  <span className="font-medium text-chat-ink-2 tabular-nums">
                                    {formatResolutionRate(stat.resolutionRate)}
                                  </span>
                                </span>
                              </span>
                              <span className="tabular-nums">{pct}%</span>
                            </div>
                            <div className="ml-7 h-1.5 overflow-hidden rounded-full bg-chat-hover">
                              <div
                                className="h-full rounded-full bg-chat-brand"
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </ConsolePage>
  );
}
