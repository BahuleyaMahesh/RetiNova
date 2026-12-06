import { BarChart3, Eye, FileText, Lock, ScanEye, Upload, X } from 'lucide-react';
import type { NavSection } from '../types/analysis';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  hasUploadedImage: boolean;
  hasAnalysisResult: boolean;
  uploadedFilename?: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: ReadonlyArray<{
  id: NavSection;
  label: string;
  icon: typeof Upload;
  step: string;
}> = [
  { id: 'upload', label: 'Image Upload', icon: Upload, step: '01' },
  { id: 'analysis', label: 'Image Analysis', icon: ScanEye, step: '02' },
  { id: 'graphs', label: 'Measurements & Graphs', icon: BarChart3, step: '03' },
  { id: 'report', label: 'Report', icon: FileText, step: '04' },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  hasUploadedImage,
  hasAnalysisResult,
  uploadedFilename,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F2E22] text-white">
      {/* Brand Header */}
      <div className="flex items-start justify-between border-b border-white/10 px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/25 ring-1 ring-emerald-400/30">
            <Eye className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg font-bold tracking-tight text-white">
              RETINOVA
            </div>
            <p className="text-xs leading-snug text-emerald-100/75">
              Retinal Image Analysis Platform
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-emerald-100/75 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Navigation — strictly 4 sections */}
      <nav className="flex-1 px-3 py-5" aria-label="Primary navigation">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const isReady =
              item.id === 'upload' ? true : hasAnalysisResult;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#1A4735] text-white'
                      : 'text-emerald-100/80 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-emerald-300'
                        : 'text-emerald-200/60 group-hover:text-emerald-200'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                  <span
                    className={`ml-auto font-mono text-[11px] tabular-nums ${
                      isActive
                        ? 'text-emerald-300'
                        : isReady
                        ? 'text-emerald-200/50'
                        : 'text-emerald-200/25'
                    }`}
                  >
                    {item.step}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Current Session File Context (quiet inline metadata) */}
        {hasUploadedImage && uploadedFilename && (
          <div className="mt-8 border-t border-white/10 px-3 pt-5">
            <p className="text-[11px] font-medium text-emerald-200/60">Active Session Image</p>
            <p
              className="mt-1 truncate font-mono text-xs text-white/90"
              title={uploadedFilename}
            >
              {uploadedFilename}
            </p>
            <p className="mt-1 text-[11px] text-emerald-200/65">
              {hasAnalysisResult ? 'Analysed · Results ready' : 'Loaded · Awaiting analysis'}
            </p>
          </div>
        )}
      </nav>

      {/* Local Privacy Statement */}
      <div className="border-t border-white/10 px-6 py-4">
        <div className="flex items-start gap-2.5 text-[11px] leading-relaxed text-emerald-100/70">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80" aria-hidden="true" />
          <p>
            Processed strictly locally in your browser. No images are transmitted, stored, or shared.
          </p>
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-emerald-200/50">
          Quantitative research tool only. Not for clinical diagnosis.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-[264px] shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over backdrop & drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/45 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
