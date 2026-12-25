import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Confetti from 'react-confetti';
import html2canvas from 'html2canvas';
import { 
  X, ChevronRight, ChevronDown, Mail, Share2, CheckCircle2, ExternalLink, Users,
  AlertTriangle, ShieldAlert, PackageSearch, PenTool, Check, ArrowLeft, Sparkles, MapPin, Info
} from 'lucide-react';
import { OaqBadge } from './OaqLogo';

const FALLBACK_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];
const fallbackColor = (name) => {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
};

const formatNumber = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  const abs = Math.abs(n);
  return n.toLocaleString('en-IN', { maximumFractionDigits: abs >= 100 ? 0 : abs >= 10 ? 1 : 2 });
};

const MAX_DETAILS_COLLAPSED = 8;

export default function ActionEngine({ selectedIssue, closeCard, ISSUE_CONFIG, onActionComplete, onWardLocalHelp, onCommunityNearby }) {
  const [actionLevel, setActionLevel] = useState(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [showAllFields, setShowAllFields] = useState(false);
  // Citizen-first: short summary before the full field wall
  const [showFullDetails, setShowFullDetails] = useState(false);

  useEffect(() => {
    setAboutOpen(false);
    setShowAllFields(false);
    setShowFullDetails(false);
  }, [selectedIssue.id]);
  const [civicPoints, setCivicPoints] = useState(0);
  const [actionCompleted, setActionCompleted] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [windowDimensions, setWindowDimensions] = useState({ width: 0, height: 0 });
  const [shareFile, setShareFile] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const certificateRef = useRef(null);

  // Heavy Lifter Pipeline State
  const [activePipelineStep, setActivePipelineStep] = useState(0);

  useEffect(() => {
    // For Confetti
    setWindowDimensions({ width: window.innerWidth, height: window.innerHeight });
  }, []);

  const completeAction = (points) => {
    setCivicPoints(points);
    setActionCompleted(true);
    setShowConfetti(true);
    if (onActionComplete) {
      onActionComplete(selectedIssue.id);
    }
  };

  useEffect(() => {
    if (actionCompleted && certificateRef.current) {
      setIsGenerating(true);
      // Small delay to ensure the DOM has fully rendered the certificate
      const timer = setTimeout(async () => {
        try {
          const canvas = await html2canvas(certificateRef.current, { scale: 2, useCORS: true, backgroundColor: '#09090b' });
          canvas.toBlob((blob) => {
            if (blob) {
              const file = new File([blob], 'samaajdata-impact.png', { type: 'image/png' });
              setShareFile(file);
            }
            setIsGenerating(false);
          }, 'image/png');
        } catch (err) {
          console.error('Pre-generating certificate failed', err);
          setIsGenerating(false);
        }
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [actionCompleted]);

  const handleShare = async () => {
    let finalShareFile = shareFile;
    if (!finalShareFile) {
      if (!certificateRef.current) return;
      setIsGenerating(true);
      try {
        const canvas = await html2canvas(certificateRef.current, { scale: 2, useCORS: true, backgroundColor: '#09090b' });
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('Canvas to Blob failed');
        finalShareFile = new File([blob], 'samaajdata-impact.png', { type: 'image/png' });
        setShareFile(finalShareFile);
      } catch (err) {
        console.error('Synchronous generation failed', err);
        setIsGenerating(false);
        return;
      }
      setIsGenerating(false);
    }

    try {
      if (navigator.canShare && navigator.canShare({ files: [finalShareFile] })) {
        await navigator.share({
          files: [finalShareFile],
          title: 'Civic Impact Certificate',
          text: `I just took civic action on a ${(selectedIssue.subcategory || selectedIssue.category || selectedIssue.type || '').toLowerCase()} issue in my city. Join me on SamaajData!`,
        });
      } else {
        // Fallback if browser doesn't support file sharing
        const link = document.createElement('a');
        link.href = URL.createObjectURL(finalShareFile);
        link.download = 'samaajdata-impact.png';
        link.click();
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Sharing failed, falling back to download', err);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(finalShareFile);
        link.download = 'samaajdata-impact.png';
        link.click();
      }
    }
  };

  // Resolve icon & color from both old mock shape (type) and new API shape (category/subcategory)
  const issueKey = selectedIssue.category || selectedIssue.type;
  const IssueIcon = ISSUE_CONFIG[issueKey]?.icon || ISSUE_CONFIG[selectedIssue.subcategory]?.icon || MapPin;
  const issueColor = ISSUE_CONFIG[issueKey]?.color || ISSUE_CONFIG[selectedIssue.subcategory]?.color || fallbackColor(issueKey);

  // Generic facility panel: everything below comes from the dataset's column metadata
  const fields = Array.isArray(selectedIssue.fields) ? selectedIssue.fields : null;
  const isFacilityPanel = selectedIssue.type !== 'Action' && !!fields;
  const statFields = isFacilityPanel ? fields.filter(f => f.role === 'Metric' && f.numeric).slice(0, 4) : [];
  const detailFields = isFacilityPanel ? fields.filter(f => !statFields.includes(f)) : [];
  const visibleDetails = showAllFields ? detailFields : detailFields.slice(0, MAX_DETAILS_COLLAPSED);
  const datasetInfo = selectedIssue.dataset || null;

  // Parse location and metadata from the normalized API response
  const loc = selectedIssue.location || null;           // { Ward Name, Zone, Sub Division, Location }
  const meta = selectedIssue.metadata || null;          // { Electricity, Water, Gender Access, ... }
  const partner = selectedIssue.partner || null;        // 'BBMP', 'SamaajData', etc.
  const displayLabel =
    ISSUE_CONFIG[selectedIssue.subcategory]?.label ||
    selectedIssue.subcategory ||
    ISSUE_CONFIG[issueKey]?.label ||
    issueKey;

  // Build human-readable location strings
  const locationLine = loc
    ? [loc['Location'], loc['Ward Name'], loc['Zone']].filter(Boolean).join(' · ')
    : null;
  const wardLine = loc
    ? [loc['Ward No. '] && `Ward ${(loc['Ward No. '] || '').trim()}`, loc['Sub Division']].filter(Boolean).join(', ')
    : null;

  const canOpenWardHelp =
    typeof onWardLocalHelp === 'function' &&
    selectedIssue.lat != null &&
    selectedIssue.lng != null &&
    Number.isFinite(Number(selectedIssue.lat)) &&
    Number.isFinite(Number(selectedIssue.lng));

  const canOpenCommunity = typeof onCommunityNearby === 'function';

  const wardHelpButton = canOpenWardHelp ? (
    <>
      <button
        type="button"
        onClick={onWardLocalHelp}
        className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#16181D] text-white text-sm font-bold hover:bg-[#2a2d33] active:scale-[0.98] transition-all"
      >
        <ExternalLink className="w-4 h-4" />
        Ward & local help
      </button>
      <p className="text-[11px] text-[#4B5059] text-center leading-relaxed">
        Opens Nukkad for this spot — ward context and local information.
      </p>
    </>
  ) : null;

  const communityNearbyButton = canOpenCommunity ? (
    <button
      type="button"
      onClick={onCommunityNearby}
      className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-[#DCD9D2] text-[#16181D] text-sm font-semibold hover:bg-[#F1EFEA] active:scale-[0.98] transition-all"
    >
      <Users className="w-4 h-4" />
      Community nearby
    </button>
  ) : null;

  // Determine if we have a real image or need a category-branded placeholder
  const hasImage = !!selectedIssue.img;

  return (
    <motion.div 
      key={`issue-${selectedIssue.id}`}
      layout
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col h-full overflow-y-auto absolute inset-0 bg-white z-10"
    >
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none z-[5000]">
          <Confetti
            width={windowDimensions.width}
            height={windowDimensions.height}
            recycle={false}
            numberOfPieces={400}
            gravity={0.15}
            colors={['#10b981', '#fcd34d', '#3b82f6', '#f43f5e']}
          />
        </div>
      )}

      {/* Content-first chrome — photo only when we actually have one */}
      <div className="sticky top-0 z-20 shrink-0 flex items-center justify-between gap-3 px-4 pt-4 pb-2 bg-white/95 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <div
            className="px-3 py-1.5 rounded-full text-xs font-bold text-[#16181D] flex items-center gap-2 border border-white/10 shrink-0"
            style={{ backgroundColor: `${issueColor}cc` }}
          >
            <IssueIcon className="w-3.5 h-3.5" />
            {displayLabel}
          </div>
          {partner && !actionLevel && (
            <div className="px-2.5 py-1 rounded-full text-[10px] font-bold text-[#4B5059] bg-[#F1EFEA] border border-[#DCD9D2] truncate max-w-[10rem]">
              {partner}
            </div>
          )}
          {selectedIssue.source === 'oaq' && !actionLevel && (
            <OaqBadge size="xs" href={selectedIssue.sourceUrl || 'https://oaq.notf.in/'} />
          )}
        </div>
        <button
          type="button"
          onClick={closeCard}
          aria-label="Close"
          className="w-9 h-9 shrink-0 rounded-full bg-[#F1EFEA] border border-[#DCD9D2] flex items-center justify-center text-[#33363C] hover:text-[#16181D] hover:bg-[#F1EFEA] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {hasImage && !actionLevel && (
        <motion.div
          layout
          className="relative w-full h-40 shrink-0 overflow-hidden mx-4 mt-1 rounded-xl border border-[#DCD9D2]"
        >
          <img
            src={selectedIssue.img}
            alt=""
            className="w-full h-full object-cover"
          />
        </motion.div>
      )}

      {/* Content */}
      <motion.div layout className="p-6 pt-4 flex flex-col gap-5">
        <motion.div layout>
          <motion.h2 layout className={`${actionLevel ? 'text-xl' : 'text-2xl'} font-semibold text-[#16181D] tracking-tight mb-1.5 leading-snug`}>
            {selectedIssue.heading || `${displayLabel} Facility`}
          </motion.h2>

          {!actionLevel && isFacilityPanel && selectedIssue.subtitle && (
            <p className="text-xs text-[#4B5059] mb-2">{selectedIssue.subtitle}</p>
          )}

          {!actionLevel && selectedIssue.source === 'oaq' && selectedIssue.aqi != null && (
            <div className="my-2 p-3 rounded-xl bg-[#F6F5F2] border border-[#DCD9D2] flex items-center gap-3">
              <span
                className="px-2.5 py-1.5 rounded-lg text-base font-bold leading-none tabular-nums shrink-0"
                style={{ backgroundColor: selectedIssue.aqiColor || '#f2cf4a', color: selectedIssue.aqiInk || '#2b2200' }}
              >
                {selectedIssue.aqi}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#16181D]">
                  {selectedIssue.aqiBand}
                  {selectedIssue.aqiLead ? <span className="text-[#4B5059] font-normal"> · Lead: {selectedIssue.aqiLead}</span> : null}
                </p>
                {selectedIssue.aqiAdvice && (
                  <p className="text-[11px] text-[#4B5059] leading-snug mt-0.5">{selectedIssue.aqiAdvice}</p>
                )}
              </div>
            </div>
          )}

          {/* Location Block — only shown before action level is selected */}
          {!actionLevel && locationLine && (
            <div className="flex flex-col gap-0.5 mb-2">
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#4B5059] mt-0.5 shrink-0" />
                <span className="text-xs text-[#4B5059] leading-snug">{locationLine}</span>
              </div>
              {wardLine && (
                <span className="text-[10px] text-[#4B5059] font-medium ml-5">{wardLine}</span>
              )}
            </div>
          )}

          {/* Facility panels show the dataset description under "About this dataset" instead */}
          {(actionLevel || !isFacilityPanel) && (
            <motion.p layout className="text-sm text-[#4B5059] leading-relaxed">
              {actionLevel
                ? 'Resolution mode active.'
                : selectedIssue.description || `A ${displayLabel.toLowerCase()} data point from verified civic datasets.`
              }
            </motion.p>
          )}
        </motion.div>

        <AnimatePresence mode="wait">
          {!actionLevel && (
            <motion.div 
              key="initial-state"
              initial={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, overflow: 'hidden', marginTop: -24 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Metadata Grid — citizen summary first, full details on demand */}
              <div className="flex flex-col gap-4 mb-8">
                {isFacilityPanel ? (
                  <>
                    {statFields.length > 0 && (
                      <div className={`grid gap-3 ${statFields.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                        {statFields.slice(0, showFullDetails ? statFields.length : 2).map(f => (
                          <div
                            key={f.key}
                            title={f.description || f.label}
                            className="flex flex-col gap-1 p-4 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2]"
                          >
                            <span className="text-xl font-semibold text-[#16181D] leading-none">
                              {formatNumber(f.value)}
                              {f.unit && <span className="text-xs font-medium text-[#4B5059] ml-1">{f.unit}</span>}
                            </span>
                            <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase truncate">{f.label}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {detailFields.length > 0 && (
                      <div className="flex flex-col p-4 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2]">
                        <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase mb-1">
                          {showFullDetails ? 'Details' : 'At a glance'}
                        </span>
                        {(showFullDetails ? visibleDetails : detailFields.slice(0, 3)).map((f, i, arr) => (
                          <div
                            key={f.key}
                            className={`flex flex-col gap-0.5 py-2.5 ${i < arr.length - 1 ? 'border-b border-[#E8E5DE]' : ''}`}
                          >
                            <span className="flex items-center gap-1 text-[11px] text-[#4B5059] leading-snug">
                              {f.label}
                              {f.description && (
                                <span title={f.description} className="cursor-help">
                                  <Info className="w-3 h-3 text-[#4B5059]" />
                                </span>
                              )}
                            </span>
                            <span className="text-sm text-[#16181D] leading-snug break-words">
                              {f.numeric ? formatNumber(f.value) : f.value}
                              {f.unit && <span className="text-[#4B5059] ml-1">{f.unit}</span>}
                            </span>
                          </div>
                        ))}
                        {!showFullDetails && (detailFields.length > 3 || statFields.length > 2) && (
                          <button
                            type="button"
                            onClick={() => setShowFullDetails(true)}
                            className="mt-2 min-h-[40px] text-xs font-semibold text-[#16181D] bg-[#F1EFEA] border border-[#DCD9D2] hover:bg-[#E8E5DE] rounded-lg px-3 text-left transition-colors"
                          >
                            See all details
                          </button>
                        )}
                        {showFullDetails && detailFields.length > MAX_DETAILS_COLLAPSED && (
                          <button
                            onClick={() => setShowAllFields(!showAllFields)}
                            className="mt-2 text-xs font-medium text-[#4B5059] hover:text-[#16181D] text-left"
                          >
                            {showAllFields ? 'Show less' : `Show all ${detailFields.length} details`}
                          </button>
                        )}
                        {showFullDetails && (
                          <button
                            type="button"
                            onClick={() => { setShowFullDetails(false); setShowAllFields(false); }}
                            className="mt-1 text-xs font-medium text-[#4B5059] hover:text-[#33363C] text-left"
                          >
                            Back to summary
                          </button>
                        )}
                      </div>
                    )}

                    {selectedIssue.date && (
                      <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#F1EFEA] border border-[#DCD9D2]">
                        <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase">Data last updated</span>
                        <span className="text-sm font-medium text-[#16181D]">{selectedIssue.date}</span>
                      </div>
                    )}
                  </>
                ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1 p-4 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2]">
                    <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase">Date</span>
                    <span className="text-sm font-medium text-[#16181D]">{selectedIssue.date || 'On Record'}</span>
                  </div>
                  <div className="flex flex-col gap-1 p-4 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2]">
                    <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase">Status</span>
                    <span className={`text-sm font-bold ${
                      selectedIssue.threatLevel === 'Critical' ? 'text-red-400' :
                      selectedIssue.threatLevel === 'High' ? 'text-orange-400' :
                      selectedIssue.threatLevel === 'Moderate' ? 'text-yellow-400' : 
                      selectedIssue.threatLevel === 'Action' ? 'text-emerald-400' : 'text-emerald-400'
                    }`}>
                      {(!selectedIssue.threatLevel || selectedIssue.threatLevel === 'Low') ? 'Active Facility' : 
                       selectedIssue.threatLevel === 'Action' ? 'Verified Action' : selectedIssue.threatLevel}
                    </span>
                  </div>
                </div>
                )}

                {/* Coordinates + Partner Source */}
                <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F1EFEA] border border-[#DCD9D2]">
                  <MapPin className="w-3.5 h-3.5 text-[#4B5059] shrink-0" />
                  <span className="text-[11px] font-mono text-[#4B5059]">
                    {(selectedIssue.lat || 0).toFixed(5)}, {(selectedIssue.lng || 0).toFixed(5)}
                  </span>
                  {partner && (
                    <span className="ml-auto text-[10px] font-bold text-[#4B5059] uppercase tracking-widest">{partner}</span>
                  )}
                </div>

                {isFacilityPanel && datasetInfo && (datasetInfo.title || datasetInfo.description) && (
                  <div className="rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2] overflow-hidden">
                    <button
                      onClick={() => setAboutOpen(!aboutOpen)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      <span className="flex flex-col min-w-0">
                        <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase">About this dataset</span>
                        <span className="text-xs text-[#33363C] truncate">
                          {[datasetInfo.title, partner].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-[#4B5059] shrink-0 transition-transform ${aboutOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {aboutOpen && datasetInfo.description && (
                      <p className="px-4 pb-4 text-xs text-[#4B5059] leading-relaxed">{datasetInfo.description}</p>
                    )}
                  </div>
                )}
              </div>

              {selectedIssue.type === 'Action' ? (
                /* --- CLEAN CIVIC ACTION DETAILS (Source Data Only — No LLM) --- */
                <div className="flex flex-col gap-4">
                  <h3 className="text-[11px] font-bold text-[#4B5059] uppercase tracking-widest">Civic Action Details</h3>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Classification Badge — ASSET / CHALLENGE / MOMENTUM */}
                    {(() => {
                      const cls = meta?.['Classification'] || 'CHALLENGE';
                      const cfgMap = {
                        ASSET:     { label: 'ASSET',     color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/25', spot: 'bg-emerald-500' },
                        MOMENTUM:  { label: 'MOMENTUM',  color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/25',    spot: 'bg-blue-500' },
                        CHALLENGE: { label: 'CHALLENGE', color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/25',  spot: 'bg-amber-500' },
                      };
                      const cfg = cfgMap[cls] || cfgMap.CHALLENGE;
                      return (
                        <div className={`col-span-1 p-4 rounded-2xl border flex flex-col gap-1.5 relative overflow-hidden ${cfg.bg}`}>
                          <div className={`absolute top-0 right-0 w-12 h-12 rounded-bl-full opacity-20 ${cfg.spot}`} />
                          <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase z-10">Classification</span>
                          <span className={`text-sm font-black z-10 tracking-wide ${cfg.color}`}>{cfg.label}</span>
                        </div>
                      );
                    })()}

                    {/* Action Type */}
                    <div className="col-span-1 p-4 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2] flex flex-col gap-1.5">
                      <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase">Action Type</span>
                      <span className="text-xs font-semibold text-[#16181D] leading-snug">{meta?.['Action Type'] || '—'}</span>
                    </div>
                  </div>

                  {/* Action Detail Rows */}
                  <div className="flex flex-col gap-0 p-4 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2]">
                    <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase mb-2">Action Details</span>
                    <div className="flex items-center justify-between py-2 border-b border-[#E8E5DE]">
                      <span className="text-xs text-[#4B5059]">Civic Domain</span>
                      <span className="text-xs font-semibold text-[#16181D]">{meta?.['Action Category'] || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <span className="text-xs text-[#4B5059]">Hours Invested</span>
                      <span className="text-xs font-black text-emerald-400">
                        {meta?.['Hours Invested'] ? `${meta['Hours Invested']} hr${meta['Hours Invested'] !== 1 ? 's' : ''}` : '< 1 hr'}
                      </span>
                    </div>
                  </div>

                  {wardHelpButton}
                  {communityNearbyButton}
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2] text-[#4B5059] text-sm font-semibold cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Endorse & validate
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059] ml-1">
                        Coming soon
                      </span>
                    </button>
                    <p className="text-[11px] text-[#4B5059] text-center leading-relaxed">
                      Community endorsement isn’t live yet — placeholder for a future release.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {wardHelpButton}
                  {communityNearbyButton}
                </div>
              )}
            </motion.div>
          )}

          {/* Action Completed & Flex Engine */}
          {actionCompleted && (
            <motion.div
              key="success-state"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, type: 'spring', bounce: 0.4 }}
              className="flex flex-col gap-6"
            >
              {/* Golden XP Reward Banner */}
              <div className="relative overflow-hidden flex flex-col items-center text-center gap-2 p-8 rounded-3xl bg-gradient-to-b from-[#F1EFEA] to-white border border-[#DCD9D2] shadow-2xl">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(250,204,21,0.1),transparent_70%)]" />
                <motion.div 
                  initial={{ y: 50, scale: 0 }}
                  animate={{ y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.1 }}
                  className="w-16 h-16 rounded-full bg-gradient-to-tr from-yellow-500 to-yellow-200 flex items-center justify-center mb-2 shadow-[0_0_30px_rgba(234,179,8,0.4)] border-2 border-yellow-100"
                >
                  <Check className="w-8 h-8 text-yellow-900" strokeWidth={3} />
                </motion.div>
                <h4 className="text-xl font-bold text-[#16181D] tracking-tight relative z-10">Issue Resolved</h4>
                <p className="text-sm text-[#4B5059] relative z-10">
                  Thanks — your update is recorded.
                </p>
              </div>

              {/* Flex Preview Canvas */}
              <div className="flex flex-col gap-4">
                <h3 className="text-[11px] font-bold text-[#4B5059] uppercase tracking-widest px-2">Your Impact Certificate</h3>
                
                {/* Certificate DOM to be captured */}
                <div 
                  ref={certificateRef}
                  className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden shadow-2xl bg-[#F6F5F2] border border-[#DCD9D2] flex flex-col"
                >
                  <div
                    className="relative h-[45%] w-full"
                    style={
                      hasImage
                        ? undefined
                        : { background: `radial-gradient(ellipse at 50% 0%, ${issueColor}35 0%, #09090b 75%)` }
                    }
                  >
                    {hasImage && (
                      <img
                        src={`${selectedIssue.img}?t=${Date.now()}`}
                        crossOrigin="anonymous"
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover opacity-60"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-[#16181D]/10 via-[#F1EFEA]/80 to-[#F6F5F2]" />
                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <div className="w-8 h-8 rounded bg-white flex items-center justify-center font-black text-[#16181D] text-xs">SD</div>
                      <span className="text-[#16181D] font-bold text-xs tracking-widest uppercase shadow-black/50 drop-shadow-md">SamaajData</span>
                    </div>
                  </div>
                  
                  <div className="relative flex-1 p-6 flex flex-col justify-between -mt-6 z-10">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-500/15 border border-emerald-500/25 mb-3">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-[10px] font-black text-emerald-400 tracking-wider">ACTION RECORDED</span>
                      </div>
                      <h5 className="text-2xl font-black text-[#16181D] leading-tight mb-2 tracking-tight">
                        {selectedIssue.type} Resolved
                      </h5>
                      <p className="text-sm text-[#4B5059] leading-relaxed line-clamp-2">
                        "{selectedIssue.heading}"
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-y-4 gap-x-2 mt-6">
                      <div>
                        <div className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest mb-1">Agent</div>
                        <div className="text-sm font-bold text-[#16181D] flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shadow-[0_0_10px_rgba(16,185,129,0.4)]">
                            <CheckCircle2 className="w-3 h-3 text-[#16181D]" />
                          </div>
                          Civic Ninja
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest mb-1">Date</div>
                        <div className="text-sm font-bold text-[#16181D]">{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                      </div>
                      <div className="col-span-2">
                        <div className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest mb-1">Coordinates</div>
                        <div className="text-xs font-mono text-[#33363C] flex items-center gap-1.5 bg-[#F1EFEA] p-2.5 rounded-lg border border-[#DCD9D2]">
                          <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                          {selectedIssue.lat.toFixed(6)}, {selectedIssue.lng.toFixed(6)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-2">
                  <button 
                    onClick={handleShare}
                    disabled={isGenerating}
                    className="w-full h-14 rounded-2xl bg-[#16181D] text-white font-bold text-sm shadow-md hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:scale-100"
                  >
                    {isGenerating ? (
                      <span className="animate-pulse flex items-center gap-2">
                        Generating Certificate...
                      </span>
                    ) : (
                      <>
                        <Share2 className="w-5 h-5" /> Share Impact Certificate
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
