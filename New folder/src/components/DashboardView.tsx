import { useState, useEffect, useRef, ReactNode } from "react";
import {
  Shield,
  Activity,
  Clock,
  ArrowUpRight,
  Database,
  RefreshCw,
  CreditCard,
  Box,
  FileText,
  Camera,
  Instagram,
  Facebook
} from "lucide-react";

interface ActivityItem {
  id: string;
  type: string;
  message: string;
  status: "COMPLETED" | "VERIFIED" | "ACTIVE";
  countryName: string;
  time: string;
  icon: ReactNode;
}

interface DashboardViewProps {
  onNavigate?: (pageId: string) => void;
  selectedCountry?: { name: string; flag: string; code: string } | null;
  onRequestAdminAccess?: () => void;
  onRequirePremiumLock?: () => void;
  cpuMonitoringEnabled?: boolean;
  maxConcurrentDevices?: number;
  isMobileMode?: boolean;
}

export default function DashboardView({
  selectedCountry,
  onRequestAdminAccess,
  onRequirePremiumLock,
  cpuMonitoringEnabled = true,
  maxConcurrentDevices = 8,
  isMobileMode = false
}: DashboardViewProps) {
  const welcomeClickCountRef = useRef<number>(0);
  const welcomeClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleWelcomeCardClick = () => {
    if (!onRequestAdminAccess) return;
    if (welcomeClickTimerRef.current) {
      clearTimeout(welcomeClickTimerRef.current);
    }
    welcomeClickCountRef.current += 1;
    if (welcomeClickCountRef.current >= 11) {
      welcomeClickCountRef.current = 0;
      welcomeClickTimerRef.current = null;
      onRequestAdminAccess();
      return;
    }
    welcomeClickTimerRef.current = setTimeout(() => {
      welcomeClickCountRef.current = 0;
      welcomeClickTimerRef.current = null;
    }, 2500);
  };

  useEffect(() => {
    return () => {
      if (welcomeClickTimerRef.current) {
        clearTimeout(welcomeClickTimerRef.current);
      }
    };
  }, []);
  // 1. Clock & Uptime State
  const [time, setTime] = useState<Date>(new Date());
  const [uptimeSeconds, setUptimeSeconds] = useState<number>(37625); // 00d 10h 27m 05s

  // 2. Statistics & Fluctuations
  const [activeSessions, setActiveSessions] = useState<number>(12);
  const [connectedDevices, setConnectedDevices] = useState<number>(7);
  const [activityCount, setActivityCount] = useState<number>(153);
  const [storageUsed, setStorageUsed] = useState<number>(34.3);

  // 3. Real-time Line Chart State (11 data points across -60s to LIVE)
  const [chartData, setChartData] = useState<number[]>([
    56, 51, 51, 50, 46, 47, 47, 46, 44, 46, 51
  ]);

  const defaultCountryName = selectedCountry?.name || "United States of America";

  // 4. Recent Activity Logs State (latest 3 verified dispatches)
  const [activities, setActivities] = useState<ActivityItem[]>([
    {
      id: "act-1",
      type: "Instagram",
      message: "Instagram account generated",
      status: "COMPLETED",
      countryName: defaultCountryName,
      time: "07:04:41",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Instagram className="w-4.5 h-4.5" />
        </div>
      )
    },
    {
      id: "act-2",
      type: "Facebook",
      message: "Facebook account generated",
      status: "COMPLETED",
      countryName: defaultCountryName,
      time: "07:02:19",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#1877F2] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Facebook className="w-4.5 h-4.5 fill-white" />
        </div>
      )
    },
    {
      id: "act-3",
      type: "3D Models",
      message: "3D model created",
      status: "COMPLETED",
      countryName: defaultCountryName,
      time: "06:58:03",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#9333ea] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Box className="w-4.5 h-4.5" />
        </div>
      )
    }
  ]);

  const activityTemplates: Array<{
    message: string;
    type: string;
    status: "COMPLETED" | "VERIFIED" | "ACTIVE";
    icon: ReactNode;
  }> = [
    {
      message: "Instagram account generated",
      type: "Instagram",
      status: "COMPLETED",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Instagram className="w-4.5 h-4.5" />
        </div>
      )
    },
    {
      message: "Facebook account generated",
      type: "Facebook",
      status: "COMPLETED",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#1877F2] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Facebook className="w-4.5 h-4.5 fill-white" />
        </div>
      )
    },
    {
      message: "3D model created",
      type: "3D Models",
      status: "COMPLETED",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-[#9333ea] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Box className="w-4.5 h-4.5" />
        </div>
      )
    },
    {
      message: "Document verified successfully",
      type: "Document",
      status: "VERIFIED",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
          <FileText className="w-4.5 h-4.5" />
        </div>
      )
    },
    {
      message: "Live camera pipeline synced",
      type: "Live Cam",
      status: "COMPLETED",
      icon: (
        <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center text-white shrink-0 shadow-xs">
          <Camera className="w-4.5 h-4.5" />
        </div>
      )
    }
  ];

  const pushNewActivity = (countryLabel: string) => {
    const randomTemplate =
      activityTemplates[Math.floor(Math.random() * activityTemplates.length)];
    const now = new Date();
    const timeString = now.toTimeString().split(" ")[0];

    const newActivity: ActivityItem = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: randomTemplate.type,
      message: randomTemplate.message,
      status: randomTemplate.status,
      countryName: countryLabel,
      time: timeString,
      icon: randomTemplate.icon
    };

    setActivities((prev) => [newActivity, ...prev.slice(0, 2)]);
    setActivityCount((prev) => prev + 1);
  };

  // Update displayed country name when user switches country
  useEffect(() => {
    if (!selectedCountry?.name) return;
    setActivities((prev) =>
      prev.map((item) => ({ ...item, countryName: selectedCountry.name }))
    );
  }, [selectedCountry?.name]);

  // 5. Live Timers
  useEffect(() => {
    const clockTimer = setInterval(() => {
      setTime(new Date());
      setUptimeSeconds((prev) => prev + 1);
    }, 1000);

    const liveUpdateTimer = setInterval(() => {
      setActiveSessions((prev) => {
        const delta = Math.random() > 0.5 ? 1 : -1;
        const next = prev + delta;
        return next >= 10 && next <= 16 ? next : prev;
      });

      setConnectedDevices((prev) => {
        const cap = Math.max(1, maxConcurrentDevices);
        const minDev = Math.min(5, cap);
        const clampedPrev = Math.min(Math.max(prev, 1), cap);
        const delta = Math.random() > 0.75 ? (Math.random() > 0.5 ? 1 : -1) : 0;
        const next = clampedPrev + delta;
        return next >= minDev && next <= cap ? next : clampedPrev;
      });

      setStorageUsed((prev) => {
        const delta = (Math.random() - 0.5) * 0.06;
        const next = Number((prev + delta).toFixed(1));
        return next >= 32 && next <= 42 ? next : prev;
      });

      if (cpuMonitoringEnabled) {
        setChartData((prev) => {
          const last = prev[prev.length - 1];
          const change = Math.floor((Math.random() - 0.48) * 10);
          const nextPoint = Math.min(Math.max(last + change, 28), 78);
          return [...prev.slice(1), nextPoint];
        });
      }

      pushNewActivity(selectedCountry?.name || "United States of America");
    }, 4500);

    return () => {
      clearInterval(clockTimer);
      clearInterval(liveUpdateTimer);
    };
  }, [selectedCountry?.name, cpuMonitoringEnabled, maxConcurrentDevices]);

  const formatUptime = (totalSeconds: number) => {
    const days = Math.floor(totalSeconds / (3600 * 24));
    const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (num: number) => String(num).padStart(2, "0");
    return `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  };

  // SVG Chart Geometry
  const svgWidth = 600;
  const svgHeight = 175;
  const padX = 12;
  const padY = 14;
  const plotWidth = svgWidth - padX * 2;
  const plotHeight = svgHeight - padY * 2;
  const minVal = 15;
  const maxVal = 90;

  const chartCoords = chartData.map((val, idx) => {
    const x = padX + (idx / Math.max(chartData.length - 1, 1)) * plotWidth;
    const y = padY + plotHeight - ((val - minVal) / (maxVal - minVal)) * plotHeight;
    return { x, y };
  });

  const linePath = chartCoords
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    chartCoords.length > 0
      ? `M ${chartCoords[0].x.toFixed(1)} ${(svgHeight - padY).toFixed(1)} ` +
        chartCoords.map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ") +
        ` L ${chartCoords[chartCoords.length - 1].x.toFixed(1)} ${(svgHeight - padY).toFixed(1)} Z`
      : "";

  const storagePercent = Math.min(100, Math.round((storageUsed / 50) * 100));

  if (isMobileMode) {
    return (
      <div className="space-y-2 select-none">
        {/* Compact Hero + Live Clock Combined Card (preserves 11-tap Admin Access) */}
        <div
          onClick={handleWelcomeCardClick}
          className="rounded-xl p-2.5 relative overflow-hidden flex items-center justify-between gap-2.5 shadow-sm border border-slate-800/80 cursor-default"
          style={{
            background:
              "radial-gradient(circle at 82% 28%, rgba(16, 185, 129, 0.14) 0%, rgba(12, 20, 29, 0) 55%), linear-gradient(135deg, #0b131c 0%, #0e1a24 55%, #0c2120 100%)"
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-950/80 border border-emerald-500/30 rounded-full text-[8.5px] font-bold text-emerald-400 uppercase tracking-wider mb-1">
              <Shield className="w-2.5 h-2.5" />
              <span>SYSTEM PROTECTED</span>
            </div>
            <h1 className="text-[15px] font-extrabold tracking-tight text-white leading-tight truncate">
              Welcome, System Operator
            </h1>
            <div className="flex items-center gap-1.5 text-[9px] font-bold text-emerald-400 uppercase mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>LIVE STATUS: ACTIVE</span>
            </div>
          </div>

          <div className="shrink-0 text-right bg-white/5 border border-white/10 rounded-lg px-2 py-1.5">
            <div className="text-[13px] font-black text-white font-mono tabular-nums leading-none">
              {time.toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true
              })}
            </div>
            <div className="text-[8.5px] text-slate-300 font-medium mt-0.5 truncate max-w-[115px]">
              {time.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric"
              })}
            </div>
            <div className="text-[8px] font-mono text-emerald-300 tabular-nums mt-0.5">
              {formatUptime(uptimeSeconds)}
            </div>
          </div>
        </div>

        {/* 2x2 Compact KPI Stat Cards */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs p-2 flex items-center justify-between">
            <div>
              <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider block">
                ACTIVE SESSIONS
              </span>
              <span className="text-[16px] font-black text-slate-900 font-mono tabular-nums leading-tight">
                {activeSessions}
              </span>
            </div>
            <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-100/80 flex items-center justify-center text-blue-500 shrink-0">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs p-2 flex items-center justify-between">
            <div className="min-w-0 flex-1 pr-1.5">
              <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider block">
                CONNECTED DEVICES
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-[16px] font-black text-slate-900 font-mono tabular-nums leading-tight">
                  {Math.min(connectedDevices, Math.max(1, maxConcurrentDevices))}
                </span>
                <span className="text-[9.5px] font-semibold text-slate-400">
                  /{Math.max(1, maxConcurrentDevices)}
                </span>
              </div>
            </div>
            <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-100/80 flex items-center justify-center text-amber-500 shrink-0">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs p-2 flex items-center justify-between">
            <div>
              <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider block">
                PROCESSED LOGS
              </span>
              <span className="text-[16px] font-black text-slate-900 font-mono tabular-nums leading-tight">
                {activityCount}
              </span>
            </div>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-indigo-500 shrink-0">
              <Database className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs p-2 flex items-center justify-between">
            <div>
              <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-wider block">
                STORAGE ({storagePercent}%)
              </span>
              <span className="text-[15px] font-black text-slate-900 font-mono tabular-nums leading-tight">
                {storageUsed.toFixed(1)} GB
              </span>
            </div>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-100/80 flex items-center justify-center text-emerald-600 shrink-0">
              <Database className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        {/* Compact Live CPU Thread Activity Chart */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs p-2.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className="text-[10px] font-extrabold text-slate-900 uppercase tracking-wide flex items-center gap-1">
              <Activity className="w-3 h-3 text-emerald-500" />
              <span>LIVE CPU THREAD ACTIVITY</span>
            </h3>
            <span className="text-[8.5px] font-mono font-bold text-emerald-600 uppercase">
              {cpuMonitoringEnabled ? "LIVE" : "PAUSED"}
            </span>
          </div>
          <svg
            className="w-full h-[68px]"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="cpuThreadGradMobile" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[36, 76, 116, 156].map((yPos) => (
              <line
                key={yPos}
                x1={padX}
                y1={yPos}
                x2={svgWidth - padX}
                y2={yPos}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            ))}
            <path d={areaPath} fill="url(#cpuThreadGradMobile)" />
            <path
              d={linePath}
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {chartCoords.map((pt, idx) => {
              const isLast = idx === chartCoords.length - 1;
              return (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={isLast ? 4 : 3}
                  fill={isLast ? "#10b981" : "#ffffff"}
                  stroke="#10b981"
                  strokeWidth="2"
                />
              );
            })}
          </svg>
          <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
            <span>-60s</span>
            <span>-30s</span>
            <span className="font-bold text-emerald-600">LIVE</span>
          </div>
        </div>

        {/* Compact Recent Activity Logs (Top 2 visible on single screen) */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-[10px] font-extrabold text-slate-900 uppercase tracking-wide">
              RECENT ACTIVITY LOGS
            </h3>
            <button
              type="button"
              onClick={() => {
                if (onRequirePremiumLock) {
                  onRequirePremiumLock();
                  return;
                }
                pushNewActivity(selectedCountry?.name || "United States of America");
              }}
              className="text-[9.5px] font-bold text-blue-600 cursor-pointer"
            >
              Simulate +
            </button>
          </div>
          <div className="space-y-1.5">
            {activities.slice(0, 2).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between px-2 py-1.5 bg-slate-50/90 rounded-lg border border-slate-200/60"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="scale-75 origin-left -mr-2">{act.icon}</div>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-bold text-slate-800 truncate leading-tight">
                      {act.message}
                    </div>
                    <div className="text-[9px] text-slate-400 font-medium truncate">
                      {act.countryName}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 pl-1.5">
                  <span className="text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                    {act.status}
                  </span>
                  <span className="text-[9px] text-slate-400 font-mono tabular-nums">
                    {act.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 select-none">
      {/* Row 1: Welcome Hero Banner & Local System Time */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Welcome Banner */}
        <div
          onClick={handleWelcomeCardClick}
          className="md:col-span-8 rounded-2xl p-4 relative overflow-hidden flex flex-col justify-between min-h-[140px] shadow-sm border border-slate-800/80 cursor-default"
          style={{
            background:
              "radial-gradient(circle at 82% 28%, rgba(16, 185, 129, 0.14) 0%, rgba(12, 20, 29, 0) 55%), linear-gradient(135deg, #0b131c 0%, #0e1a24 55%, #0c2120 100%)"
          }}
        >
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-950/80 border border-emerald-500/30 rounded-full text-[9.5px] font-bold text-emerald-400 uppercase tracking-wider mb-2">
              <Shield className="w-3 h-3" />
              <span>SYSTEM PROTECTED</span>
            </div>
            <h1 className="text-[20px] font-extrabold tracking-tight text-white leading-tight">
              Welcome, System Operator
            </h1>
            <p className="text-[11px] text-slate-300/85 font-medium mt-1">
              KYC DEEP CAM identity verification and synthetic camera feed manager is active.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-2">
            <div className="flex items-center gap-2 text-[10px] font-bold text-emerald-400 tracking-wide uppercase">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
              <span>LIVE STATUS: ACTIVE</span>
            </div>
            <div className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-slate-300 tabular-nums">
              UPTIME:{" "}
              <span className="text-white font-bold">{formatUptime(uptimeSeconds)}</span>
            </div>
          </div>
        </div>

        {/* Local System Time Card */}
        <div className="md:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between min-h-[140px]">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-widest">
              LOCAL SYSTEM TIME
            </span>
            <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="my-1.5">
            <div className="text-[22px] xl:text-[24px] font-black text-slate-900 font-mono tabular-nums tracking-tight leading-none">
              {time.toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true
              })}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              {time.toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[9.5px]">
            <span className="font-mono font-semibold text-slate-400 uppercase tracking-wider">
              SYNC: NTP ATOMIC
            </span>
            <span className="font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              REAL-TIME
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* 1. Active Sessions */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between min-h-[104px]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                ACTIVE SESSIONS
              </span>
              <span className="text-[22px] font-black text-slate-900 font-mono tabular-nums leading-tight block mt-1">
                {activeSessions}
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100/80 flex items-center justify-center text-blue-500 shrink-0">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-blue-600 uppercase tracking-wide">
            <ArrowUpRight className="w-3 h-3" />
            <span>LIVE TELEMETRY</span>
          </div>
        </div>

        {/* 2. Connected Devices */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between min-h-[104px]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                CONNECTED DEVICES
              </span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-[22px] font-black text-slate-900 font-mono tabular-nums leading-tight">
                  {Math.min(connectedDevices, Math.max(1, maxConcurrentDevices))}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  / {Math.max(1, maxConcurrentDevices)} max
                </span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100/80 flex items-center justify-center text-amber-500 shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(
                  100,
                  (Math.min(connectedDevices, Math.max(1, maxConcurrentDevices)) /
                    Math.max(1, maxConcurrentDevices)) *
                    100
                )}%`
              }}
            />
          </div>
        </div>

        {/* 3. Processed Logs */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between min-h-[104px]">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                PROCESSED LOGS
              </span>
              <span className="text-[22px] font-black text-slate-900 font-mono tabular-nums leading-tight block mt-1">
                {activityCount}
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-indigo-500 shrink-0">
              <Database className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-indigo-600 uppercase tracking-wide">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span>TICKING DISPATCHER</span>
          </div>
        </div>

        {/* 4. Storage Allocated */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              STORAGE ALLOCATED
            </span>
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70 text-[9.5px] font-bold text-emerald-600 font-mono tabular-nums">
              {storagePercent}%
            </span>
          </div>

          <div className="flex items-center justify-between mt-1">
            <div>
              <span className="text-[20px] font-black text-slate-900 font-mono tabular-nums leading-tight block">
                {storageUsed.toFixed(1)} GB
              </span>
              <span className="text-[10px] text-slate-400 font-medium block">
                of 50.0 GB Limit
              </span>
            </div>
            <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
              <Database className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${storagePercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Row 3: Live CPU Thread Activity Chart & Recent Activity Logs */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Live CPU Thread Activity (7 cols) */}
        <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between min-h-[265px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[11.5px] font-extrabold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-500" />
                <span>LIVE CPU THREAD ACTIVITY</span>
              </h3>
              <p className="text-[10.5px] text-slate-400 font-medium mt-0.5">
                Synchronous signal synthesis frequency from virtual camera threads.
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[9.5px] font-mono font-bold uppercase tracking-wider shrink-0 ${
                cpuMonitoringEnabled
                  ? "bg-slate-50 border-slate-200 text-slate-600"
                  : "bg-amber-50 border-amber-200 text-amber-700"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cpuMonitoringEnabled ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>{cpuMonitoringEnabled ? "AUTO-REFRESH" : "MONITORING PAUSED"}</span>
            </span>
          </div>

          {/* Line + Area SVG Graph */}
          <div className="flex-1 my-2 flex items-center justify-center overflow-hidden">
            <svg
              className="w-full h-[155px]"
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="cpuThreadGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Dashed horizontal reference lines */}
              {[36, 76, 116, 156].map((yPos) => (
                <line
                  key={yPos}
                  x1={padX}
                  y1={yPos}
                  x2={svgWidth - padX}
                  y2={yPos}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              ))}

              {/* Shaded area under curve */}
              <path d={areaPath} fill="url(#cpuThreadGrad)" />

              {/* Trend line */}
              <path
                d={linePath}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Circular point markers */}
              {chartCoords.map((pt, idx) => {
                const isLast = idx === chartCoords.length - 1;
                return (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={isLast ? 4 : 3}
                    fill={isLast ? "#10b981" : "#ffffff"}
                    stroke="#10b981"
                    strokeWidth="2"
                  />
                );
              })}
            </svg>
          </div>

          {/* Bottom Time Axis */}
          <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-400 pt-1">
            <span>-60s</span>
            <span>-45s</span>
            <span>-30s</span>
            <span>-15s</span>
            <span className="font-bold text-emerald-600">LIVE</span>
          </div>
        </div>

        {/* Recent Activity Logs (5 cols) */}
        <div className="md:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between min-h-[265px]">
          <div className="flex items-center justify-between pb-2">
            <h3 className="text-[11.5px] font-extrabold text-slate-900 uppercase tracking-wide">
              RECENT ACTIVITY LOGS
            </h3>
            <span className="text-[10.5px] text-slate-400 font-medium">Real-Time</span>
          </div>

          {/* 3 Activity Rows */}
          <div className="flex-1 flex flex-col justify-center gap-2 my-1">
            {activities.map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between p-2.5 bg-slate-50/75 hover:bg-slate-100/70 rounded-xl border border-slate-200/60 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {act.icon}
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-slate-800 truncate leading-tight">
                      {act.message}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                      in {act.countryName}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0 pl-2 gap-1">
                  <span
                    className={`text-[8.5px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border ${
                      act.status === "VERIFIED" || act.type === "3D Models"
                        ? "bg-emerald-50 text-emerald-600 border-emerald-200/70"
                        : "bg-indigo-50 text-indigo-600 border-indigo-200/70"
                    }`}
                  >
                    {act.status}
                  </span>
                  <span className="text-[9.5px] text-slate-400 font-mono tabular-nums">
                    {act.time}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Footer Action */}
          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10.5px]">
            <span className="text-slate-400 font-medium">
              Showing latest verified dispatches
            </span>
            <button
              type="button"
              onClick={() => {
                if (onRequirePremiumLock) {
                  onRequirePremiumLock();
                  return;
                }
                pushNewActivity(selectedCountry?.name || "United States of America");
              }}
              className="font-bold text-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
            >
              Simulate New Event +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
