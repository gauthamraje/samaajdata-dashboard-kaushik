import React, { useEffect, useState } from 'react';
import {
  Phone, Mail, ExternalLink, ChevronDown, Wind, School, Building2,
  ShieldCheck, Vote, AlertCircle, CheckCircle2, XCircle, Compass, Loader2
} from 'lucide-react';
import { NukkadBadge } from './NukkadLogo';
import { OaqBadge } from './OaqLogo';

const fmtNum = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : Number(n).toLocaleString('en-IN'));

export function pickWardAir(nukkadData, oaqAir) {
  const oaq = oaqAir || (nukkadData?.found ? nukkadData.oaqAir : null) || null;
  if (oaq && oaq.aqi != null) return { air: oaq, isOaq: true };
  const nukkadAir = nukkadData?.found ? nukkadData.air : null;
  if (nukkadAir && nukkadAir.aqi != null) return { air: nukkadAir, isOaq: false };
  return { air: null, isOaq: false };
}

function formatReadTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function SectionAccordion({ title, summary, open, onToggle, icon: Icon, id, children }) {
  return (
    <div id={id} className="rounded-xl border border-[#DCD9D2] bg-white overflow-hidden scroll-mt-4">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F6F5F2] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {Icon && (
            <div className="w-7 h-7 rounded-lg bg-[#F1EFEA] flex items-center justify-center shrink-0">
              <Icon className="w-3.5 h-3.5 text-[#4B5059]" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#16181D] truncate">{title}</span>
              <NukkadBadge size="xs" />
            </div>
            {summary && <p className="text-[11px] text-[#4B5059] truncate mt-0.5">{summary}</p>}
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-[#4B5059] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-3.5 pb-3.5 pt-1 border-t border-[#E8E5DE]">{children}</div>}
    </div>
  );
}

/**
 * Compact 2-column Ward Facts grid placed immediately below the Name of the Ward.
 */
export function NukkadWardFactsGrid({
  nukkadData,
  nukkadLoading,
  oaqAir = null,
  wardProps = {},
  onOpenSection,
}) {
  const { air, isOaq } = pickWardAir(nukkadData, oaqAir);

  if (nukkadLoading && !nukkadData && !air) {
    return (
      <div className="rounded-xl border border-[#DCD9D2] bg-white p-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[#4B5059]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading ward facts…</span>
        </div>
        <NukkadBadge size="xs" />
      </div>
    );
  }

  const w = nukkadData?.found ? nukkadData.ward : null;
  const score = nukkadData?.found ? nukkadData.score : null;
  const schools = nukkadData?.found ? nukkadData.schools : null;
  const services = nukkadData?.found ? nukkadData.services : null;
  const pollingBooths = nukkadData?.found ? nukkadData.pollingBooths : null;
  const healthAndPolice = nukkadData?.found ? nukkadData.healthAndPolice : null;

  const km2 = w?.km2 ?? (wardProps.km2 != null && wardProps.km2 !== '' ? wardProps.km2 : null);
  const pop = w?.pop ?? (wardProps.pop2011 != null && wardProps.pop2011 !== '' ? wardProps.pop2011 : null);

  if (!nukkadData?.found && !air && km2 == null && pop == null) {
    return null;
  }

  const airSubline = air
    ? air.coverage === 'in_ward'
      ? `In ward · ${air.stationCount > 1 ? `${air.stationCount} sensors` : air.stationName}`
      : air.coverage === 'in_area'
        ? `In area · ${air.stationCount} sensors`
        : `${air.distanceKm} km · ${air.stationName}`
    : null;

  return (
    <div className="rounded-xl border border-[#DCD9D2] bg-white p-3.5 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">Ward facts</span>
        <div className="flex items-center gap-1.5">
          {isOaq && <OaqBadge size="xs" />}
          {nukkadData?.found && <NukkadBadge size="xs" href={nukkadData?.nukkadWardUrl} />}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {/* Size & People */}
        <div className="p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] flex flex-col justify-between gap-0.5">
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] flex items-center gap-1">
            <Compass className="w-3 h-3" /> Size &amp; People
          </span>
          <p className="text-sm font-semibold text-[#16181D] leading-tight">
            {km2 != null ? `${Number(km2).toLocaleString('en-IN')} km²` : '—'}
          </p>
          <p className="text-[10px] text-[#4B5059] truncate">
            {pop ? `${fmtNum(pop)} people (2011)` : 'Pop. not listed'}
          </p>
        </div>

        {/* Ward Score */}
        <div className="p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] flex flex-col justify-between gap-0.5">
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059]">Ward Score</span>
          {score?.score != null ? (
            <>
              <div className="flex items-baseline gap-0.5">
                <span className="text-base font-bold text-[#16181D] leading-none">{score.score}</span>
                <span className="text-[10px] text-[#4B5059]">/100</span>
              </div>
              <p className="text-[10px] text-[#4B5059] truncate">
                {score.checksCount} checks{score.cityScore != null ? ` · City ${score.cityScore}` : ''}
              </p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-[#33363C] leading-tight">
                {score?.checksCount || 0}/{score?.minChecks || 5} checks
              </span>
              <p className="text-[10px] text-[#4B5059] truncate">Needs {score?.minChecks || 5} for score</p>
            </>
          )}
        </div>

        {/* Air Today */}
        <button
          type="button"
          onClick={() => air && onOpenSection?.('air')}
          disabled={!air}
          className={`p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] text-left flex flex-col justify-between gap-0.5 transition-colors ${
            air ? 'hover:border-[#9C978D] cursor-pointer' : 'cursor-default'
          }`}
        >
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] flex items-center justify-between gap-1 w-full">
            <span className="flex items-center gap-1"><Wind className="w-3 h-3" /> Air Today</span>
            {isOaq && <span className="text-[8px] font-bold text-[#0F766E]">OAQ</span>}
          </span>
          {air ? (
            <>
              <div className="flex items-center gap-1.5">
                <span
                  className="px-1.5 py-0.5 rounded text-xs font-bold leading-none tabular-nums"
                  style={{ backgroundColor: air.color, color: air.ink }}
                >
                  {air.aqi}
                </span>
                <span className="text-xs font-semibold text-[#16181D] truncate">{air.band}</span>
              </div>
              <p className="text-[10px] text-[#4B5059] truncate w-full" title={air.stationName}>
                {airSubline}
              </p>
            </>
          ) : (
            <>
              <span className="text-xs font-medium text-[#4B5059]">No air data</span>
              <p className="text-[10px] text-[#9C978D] truncate">No monitor within 15 km</p>
            </>
          )}
        </button>

        {/* Schools */}
        <button
          type="button"
          onClick={() => onOpenSection?.('schools')}
          className="p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] hover:border-[#9C978D] text-left flex flex-col justify-between gap-0.5 transition-colors"
        >
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] flex items-center gap-1">
            <School className="w-3 h-3" /> Schools
          </span>
          <p className="text-sm font-semibold text-[#16181D] leading-tight">{schools?.count ?? '—'}</p>
          <p className="text-[10px] text-[#4B5059] truncate">
            {schools?.enrolled ? `${fmtNum(schools.enrolled)} students` : 'UDISE+ records'}
          </p>
        </button>

        {/* Services */}
        <button
          type="button"
          onClick={() => onOpenSection?.('services')}
          className="p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] hover:border-[#9C978D] text-left flex flex-col justify-between gap-0.5 transition-colors"
        >
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] flex items-center gap-1">
            <Building2 className="w-3 h-3" /> Services
          </span>
          <p className="text-sm font-semibold text-[#16181D] leading-tight">{services?.total ?? '—'}</p>
          <p className="text-[10px] text-[#4B5059] truncate">
            {services?.groups?.length ? services.groups.slice(0, 2).map((g) => g.kind).join(', ') : 'Ration, clinics, banks'}
          </p>
        </button>

        {/* Polling Booths */}
        <button
          type="button"
          onClick={() => onOpenSection?.('booths')}
          className="p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] hover:border-[#9C978D] text-left flex flex-col justify-between gap-0.5 transition-colors"
        >
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] flex items-center gap-1">
            <Vote className="w-3 h-3" /> Polling Booths
          </span>
          <p className="text-sm font-semibold text-[#16181D] leading-tight">{pollingBooths?.count ?? '—'}</p>
          <p className="text-[10px] text-[#4B5059] truncate">
            {healthAndPolice?.police?.length ? `${healthAndPolice.police.length} police stn` : 'Voter booths'}
          </p>
        </button>
      </div>
    </div>
  );
}

/**
 * Inline ward-level Air Quality card powered by NOTF OAQ (with Nukkad CPCB fallback).
 */
export function OaqAirQualityCard({ oaqAir = null, nukkadAir = null, loading = false }) {
  if (loading && !oaqAir && !nukkadAir) {
    return (
      <div id="nukkad-sec-air" className="rounded-xl border border-[#DCD9D2] bg-white p-3.5 flex items-center justify-between gap-2 scroll-mt-4">
        <div className="flex items-center gap-2 text-xs text-[#4B5059]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Loading air quality…</span>
        </div>
        <OaqBadge size="xs" />
      </div>
    );
  }

  const isOaq = Boolean(oaqAir && oaqAir.aqi != null);
  const air = isOaq ? oaqAir : (nukkadAir && nukkadAir.aqi != null ? nukkadAir : null);
  if (!air) return null;

  const p = air.pollutants || {};
  const w = air.weather || {};
  const metricPills = [
    p.pm25 != null && { label: 'PM2.5', value: `${p.pm25} µg/m³` },
    p.pm10 != null && { label: 'PM10', value: `${p.pm10} µg/m³` },
    p.no2 != null && { label: 'NO₂', value: `${p.no2} µg/m³` },
    p.so2 != null && { label: 'SO₂', value: `${p.so2} µg/m³` },
    p.o3 != null && { label: 'O₃', value: `${p.o3} µg/m³` },
    p.co != null && { label: 'CO', value: `${p.co} mg/m³` },
    w.temp != null && { label: 'Temp', value: `${w.temp}°C` },
    w.humid != null && { label: 'Humidity', value: `${w.humid}%` },
  ].filter(Boolean);

  const readLabel = formatReadTime(air.readAt) || air.updated || null;
  const coverageText =
    air.coverage === 'in_ward'
      ? `In this ward · ${air.stationCount} ${air.stationCount === 1 ? 'monitor' : 'monitors'}`
      : air.coverage === 'in_area'
        ? `In this area · ${air.stationCount} ${air.stationCount === 1 ? 'monitor' : 'monitors'}`
        : `Nearest monitor · ${air.distanceKm} km`;

  return (
    <div id="nukkad-sec-air" className="rounded-xl border border-[#DCD9D2] bg-white p-3.5 flex flex-col gap-2.5 scroll-mt-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059] flex items-center gap-1.5">
          <Wind className="w-3.5 h-3.5 text-[#0F766E]" />
          Air quality
        </span>
        {isOaq ? (
          <OaqBadge size="xs" href={air.sourceUrl || 'https://oaq.notf.in/'} />
        ) : (
          <NukkadBadge size="xs" />
        )}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="px-2.5 py-1.5 rounded-lg text-base font-bold leading-none tabular-nums shrink-0"
            style={{ backgroundColor: air.color, color: air.ink }}
          >
            {air.aqi}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-semibold text-[#16181D]">{air.band}</span>
              {air.lead && (
                <span className="text-[10px] text-[#4B5059]">· Lead: {air.lead}</span>
              )}
            </div>
            {air.advice && (
              <p className="text-[11px] text-[#4B5059] leading-snug mt-0.5">{air.advice}</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span
          className={`px-2 py-0.5 rounded-full font-semibold ${
            air.coverage === 'in_ward' || air.coverage === 'in_area'
              ? 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]'
              : 'bg-[#F6F5F2] text-[#4B5059] border border-[#E8E5DE]'
          }`}
        >
          {coverageText}
        </span>
        {air.minAqi != null && air.maxAqi != null && air.minAqi !== air.maxAqi && (
          <span className="px-2 py-0.5 rounded-full bg-[#F6F5F2] text-[#4B5059] border border-[#E8E5DE]">
            Range {air.minAqi}–{air.maxAqi}
          </span>
        )}
        {readLabel && (
          <span className="text-[#4B5059]">
            {readLabel}{air.stale ? ' (older reading)' : ''}
          </span>
        )}
      </div>

      {metricPills.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
          {metricPills.map((m) => (
            <div key={m.label} className="px-2 py-1.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE]">
              <p className="text-[9px] font-bold uppercase tracking-wider text-[#4B5059]">{m.label}</p>
              <p className="text-xs font-semibold text-[#16181D] tabular-nums mt-0.5">{m.value}</p>
            </div>
          ))}
        </div>
      )}

      {Array.isArray(air.stations) && air.stations.length > 0 && (
        <details open={air.stations.length <= 2} className="rounded-lg border border-[#E8E5DE] bg-[#F6F5F2]">
          <summary className="px-3 py-2 text-[11px] font-semibold text-[#16181D] cursor-pointer select-none">
            Monitors used ({air.stations.length})
          </summary>
          <ul className="px-3 pb-2.5 pt-1 flex flex-col gap-1.5 border-t border-[#E8E5DE]">
            {air.stations.slice(0, 5).map((st, idx) => (
              <li
                key={`${st.id || st.name}-${idx}`}
                className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[#E8E5DE] last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#16181D] truncate">{st.name}</p>
                  <p className="text-[10px] text-[#4B5059] truncate">
                    {st.providerLabel} · {st.inWard ? 'In ward' : `${st.distanceKm} km`}
                    {st.pm25 != null ? ` · PM2.5 ${st.pm25}` : ''}
                  </p>
                </div>
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shrink-0"
                  style={{ backgroundColor: st.color, color: st.ink }}
                >
                  {st.aqi}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/**
 * Inline Nukkad detail sections (Street checks, Representatives, Schools, Services, Health & Police, Polling booths).
 */
export function NukkadWardSections({
  nukkadData,
  openSection,
  onToggleSection,
}) {
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [selectedOfficerGroup, setSelectedOfficerGroup] = useState(null);
  const [selectedServiceKind, setSelectedServiceKind] = useState(null);

  useEffect(() => {
    setSelectedTopicId(nukkadData?.citizenChecks?.topics?.[0]?.id || null);
    setSelectedOfficerGroup(nukkadData?.representatives?.officers?.[0]?.group || null);
    setSelectedServiceKind(nukkadData?.services?.groups?.[0]?.kind || null);
  }, [nukkadData?.ward?.id, nukkadData?.city?.id]);

  if (!nukkadData?.found) return null;

  const {
    representatives: rep = {},
    citizenChecks,
    schools,
    services,
    healthAndPolice,
    pollingBooths,
    nukkadWardUrl,
  } = nukkadData;

  const activeTopic =
    (citizenChecks?.topics || []).find((t) => t.id === selectedTopicId) ||
    citizenChecks?.topics?.[0] ||
    null;
  const activeOfficerGroup =
    (rep.officers || []).find((g) => g.group === selectedOfficerGroup) ||
    rep.officers?.[0] ||
    null;
  const activeServiceGroup =
    (services?.groups || []).find((g) => g.kind === selectedServiceKind) ||
    services?.groups?.[0] ||
    null;

  const cllr = rep.councillor;
  const cba = rep.councillorsByArea || [];
  const mla = rep.mla;
  const mp = rep.mp;

  return (
    <div className="flex flex-col gap-3">
      {/* What people found here (Street Checks) */}
      {citizenChecks?.topics?.length > 0 && (
        <div className="rounded-xl border border-[#DCD9D2] bg-white p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">
              What people found here
            </span>
            <NukkadBadge size="xs" href={nukkadWardUrl} />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {citizenChecks.topics.map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => setSelectedTopicId(tp.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  activeTopic?.id === tp.id
                    ? 'bg-[#C2410C] text-white'
                    : 'bg-[#F6F5F2] text-[#33363C] border border-[#DCD9D2] hover:border-[#9C978D]'
                }`}
              >
                {tp.title}
              </button>
            ))}
          </div>

          {activeTopic && (
            <div className="flex flex-col gap-2.5 pt-1">
              {activeTopic.lines.map((line, idx) => {
                const wardPct = Math.round((line.wardShare || 0) * 100);
                const cityPct = Math.round((line.cityShare || 0) * 100);
                return (
                  <div key={idx} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-[#33363C] leading-snug">
                        <strong className="text-[#16181D]">{line.k}</strong> of {line.n} {line.unit} {line.say}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#16181D] shrink-0">{wardPct}%</span>
                    </div>
                    <div className="relative h-1.5 w-full rounded-full bg-[#F1EFEA]">
                      <div
                        className="h-full rounded-full bg-[#C2410C]"
                        style={{ width: `${wardPct}%` }}
                      />
                      <div
                        className="absolute -top-0.5 w-0.5 h-2.5 bg-[#16181D]"
                        style={{ left: `${cityPct}%` }}
                        title={`City average: ${cityPct}%`}
                      />
                    </div>
                  </div>
                );
              })}
              <p className="text-[10px] text-[#9C978D]">Dark tick marks the whole-city average.</p>
            </div>
          )}
        </div>
      )}

      {/* Who represents this ward */}
      <div className="rounded-xl border border-[#DCD9D2] bg-white p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">
            Who represents this ward
          </span>
          <NukkadBadge size="xs" href={nukkadWardUrl} />
        </div>

        {cllr ? (
          <div className="p-3 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Councillor</span>
              <p className="text-sm font-semibold text-[#16181D] truncate">{cllr.name}</p>
              <p className="text-[11px] text-[#4B5059]">
                {[cllr.party, cllr.election].filter(Boolean).join(' · ')}
              </p>
            </div>
            {cllr.phone && (
              <a
                href={`tel:${String(cllr.phone).replace(/[^0-9+]/g, '')}`}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 transition-colors"
              >
                <Phone className="w-3 h-3" />
                Call
              </a>
            )}
          </div>
        ) : cba.length > 0 ? (
          <div className="flex flex-col gap-2">
            {cba.slice(0, 2).map((c, idx) => (
              <div key={`${c.name}-${idx}`} className="p-2.5 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Councillor · Ward {c.new_ward}
                  </span>
                  <p className="text-xs font-semibold text-[#16181D] truncate">{c.name}</p>
                  <p className="text-[10px] text-[#4B5059] truncate">
                    {[c.party, c.matched?.join(', ')].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {c.phone && (
                  <a
                    href={`tel:${String(c.phone).replace(/[^0-9+]/g, '')}`}
                    className="shrink-0 p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-2.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#9A3412]">No elected councillor</p>
              <p className="text-[11px] text-[#4B5059] mt-0.5 leading-snug">
                {rep.councilNote || 'Council term ended; administration runs the city.'}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-1.5">
          {mla && (
            <div className="px-3 py-2 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059]">MLA · {mla.constituency}</span>
                <p className="text-xs font-semibold text-[#16181D] truncate">
                  {mla.name} <span className="text-[#4B5059] font-normal">({mla.party})</span>
                </p>
              </div>
              {mla.url && (
                <a
                  href={mla.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View MyNeta record"
                  className="text-[#4B5059] hover:text-[#16181D] shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
          {mp && (
            <div className="px-3 py-2 rounded-lg bg-[#F6F5F2] border border-[#E8E5DE] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059]">MP · {mp.constituency}</span>
                <p className="text-xs font-semibold text-[#16181D] truncate">
                  {mp.name} <span className="text-[#4B5059] font-normal">({mp.party})</span>
                </p>
              </div>
              {mp.url && (
                <a
                  href={mp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View MyNeta record"
                  className="text-[#4B5059] hover:text-[#16181D] shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {rep.officers && rep.officers.length > 0 && (
          <details className="rounded-lg border border-[#E8E5DE] bg-[#F6F5F2]">
            <summary className="px-3 py-2 text-xs font-semibold text-[#16181D] cursor-pointer select-none">
              City &amp; ward officers ({rep.officers.reduce((s, g) => s + g.items.length, 0)})
            </summary>
            <div className="px-3 pb-3 pt-1.5 flex flex-col gap-2 border-t border-[#E8E5DE]">
              <div className="flex flex-wrap gap-1">
                {rep.officers.map((g) => (
                  <button
                    key={g.group}
                    type="button"
                    onClick={() => setSelectedOfficerGroup(g.group)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                      activeOfficerGroup?.group === g.group
                        ? 'bg-[#16181D] text-white'
                        : 'bg-white text-[#4B5059] border border-[#DCD9D2] hover:text-[#16181D]'
                    }`}
                  >
                    {g.group}
                  </button>
                ))}
              </div>
              {activeOfficerGroup && (
                <ul className="flex flex-col gap-2">
                  {activeOfficerGroup.items.slice(0, 4).map((o, i) => (
                    <li key={`${o.name}-${i}`} className="text-[11px] flex flex-col gap-0.5 pb-1.5 border-b border-[#E8E5DE] last:border-0 last:pb-0">
                      <span className="font-semibold text-[#16181D]">{o.post}</span>
                      <span className="text-[#4B5059]">{o.name}</span>
                      <div className="flex flex-wrap gap-3 mt-0.5">
                        {o.phone && (
                          <a
                            href={`tel:${String(o.phone).split(',')[0].replace(/[^0-9+]/g, '')}`}
                            className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                          >
                            <Phone className="w-3 h-3" /> {o.phone.split(',')[0]}
                          </a>
                        )}
                        {o.email && (
                          <a
                            href={`mailto:${o.email.split(',')[0].trim()}`}
                            className="inline-flex items-center gap-1 text-[#4B5059] hover:text-[#16181D] truncate"
                          >
                            <Mail className="w-3 h-3" /> {o.email.split(',')[0].trim()}
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        )}
      </div>

      {/* Schools */}
      {schools && (
        <SectionAccordion
          id="nukkad-sec-schools"
          title="Schools in this ward"
          summary={schools.count ? `${schools.count} schools · ${fmtNum(schools.enrolled)} students (UDISE+)` : 'No UDISE+ schools mapped here'}
          open={openSection === 'schools'}
          onToggle={() => onToggleSection?.('schools')}
          icon={School}
        >
          {schools.items.length === 0 ? (
            <p className="text-xs text-[#4B5059] pt-2">No schools with known coordinates in this ward.</p>
          ) : (
            <ul className="flex flex-col gap-2 pt-2 max-h-56 overflow-y-auto">
              {schools.items.slice(0, 12).map((s, i) => (
                <li key={`${s.name}-${i}`} className="flex items-center justify-between gap-2 py-1.5 border-b border-[#E8E5DE] last:border-0">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#16181D] truncate">{s.name}</p>
                    <p className="text-[10px] text-[#4B5059]">
                      {[s.mgmt, s.students ? `${fmtNum(s.students)} students` : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {s.girlsToilet != null && (
                    <span title={`Girls' toilet: ${s.girlsToilet}`} className="shrink-0">
                      {/^yes/i.test(String(s.girlsToilet)) ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#9C978D]" />
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </SectionAccordion>
      )}

      {/* Services */}
      {services && services.total > 0 && (
        <SectionAccordion
          id="nukkad-sec-services"
          title="Services near you"
          summary={services.groups.slice(0, 3).map((g) => `${g.count} ${g.kind}`).join(' · ')}
          open={openSection === 'services'}
          onToggle={() => onToggleSection?.('services')}
          icon={Building2}
        >
          <div className="flex flex-col gap-2 pt-2">
            <div className="flex flex-wrap gap-1">
              {services.groups.map((g) => (
                <button
                  key={g.kind}
                  type="button"
                  onClick={() => setSelectedServiceKind(g.kind)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    activeServiceGroup?.kind === g.kind
                      ? 'bg-[#16181D] text-white'
                      : 'bg-[#F6F5F2] text-[#4B5059] border border-[#DCD9D2] hover:text-[#16181D]'
                  }`}
                >
                  {g.kind} ({g.count})
                </button>
              ))}
            </div>
            {activeServiceGroup && (
              <ul className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                {activeServiceGroup.items.map((item, i) => (
                  <li key={`${item.name}-${i}`} className="flex items-center justify-between gap-2 py-1 border-b border-[#E8E5DE] last:border-0 text-xs">
                    <span className="text-[#16181D] truncate">{item.name}</span>
                    {item.phone && (
                      <a
                        href={`tel:${String(item.phone).split(',')[0].replace(/[^0-9+]/g, '')}`}
                        className="text-[11px] text-emerald-700 font-medium hover:underline shrink-0"
                      >
                        {item.phone.split(',')[0]}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SectionAccordion>
      )}

      {/* Health & Police */}
      {healthAndPolice && (healthAndPolice.health.length > 0 || healthAndPolice.police.length > 0) && (
        <SectionAccordion
          id="nukkad-sec-health"
          title="Health & police"
          summary={[
            healthAndPolice.health.length ? `${healthAndPolice.health.length} health centres` : null,
            healthAndPolice.police.length ? `${healthAndPolice.police.length} police stations` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          open={openSection === 'health'}
          onToggle={() => onToggleSection?.('health')}
          icon={ShieldCheck}
        >
          <div className="flex flex-col gap-2.5 pt-2 text-xs">
            {healthAndPolice.police.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059] mb-1">Police</p>
                <ul className="flex flex-col gap-1">
                  {healthAndPolice.police.map((p, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 text-[#16181D]">
                      <span className="truncate">{p.name}</span>
                      {p.phone && (
                        <a href={`tel:${String(p.phone).replace(/[^0-9+]/g, '')}`} className="text-emerald-700 font-medium shrink-0">
                          {p.phone}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {healthAndPolice.health.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059] mb-1">Health facilities</p>
                <ul className="flex flex-col gap-1 text-[#33363C]">
                  {healthAndPolice.health.map((h, i) => (
                    <li key={i} className="truncate">{h.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </SectionAccordion>
      )}

      {/* Polling Booths */}
      {pollingBooths && pollingBooths.count > 0 && (
        <SectionAccordion
          id="nukkad-sec-booths"
          title="Where people vote"
          summary={`${pollingBooths.count} polling booths`}
          open={openSection === 'booths'}
          onToggle={() => onToggleSection?.('booths')}
          icon={Vote}
        >
          <ul className="flex flex-col gap-1.5 pt-2 max-h-48 overflow-y-auto text-xs">
            {pollingBooths.items.map((b, i) => (
              <li key={i} className="py-1 border-b border-[#E8E5DE] last:border-0">
                <p className="text-[#16181D] font-medium">
                  {b.name} {b.partNumber ? <span className="text-[#4B5059]">(Part {b.partNumber})</span> : null}
                </p>
                {b.bloName && (
                  <p className="text-[10px] text-[#4B5059] mt-0.5">
                    BLO: {b.bloName}
                    {b.bloPhone && (
                      <>
                        {' · '}
                        <a href={`tel:${String(b.bloPhone).replace(/[^0-9+]/g, '')}`} className="text-emerald-700 font-medium">
                          {b.bloPhone}
                        </a>
                      </>
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </SectionAccordion>
      )}
    </div>
  );
}
