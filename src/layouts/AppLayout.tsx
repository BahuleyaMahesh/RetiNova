import { Menu, RotateCcw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Sidebar } from '../components/Sidebar';
import type { NavSection } from '../types/analysis';

interface AppLayoutProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  hasUploadedImage: boolean;
  hasAnalysisResult: boolean;
  uploadedFilename?: string;
  onResetSession?: () => void;
  children: ReactNode;
}

const SECTION_TITLES: Record<NavSection, string> = {
  upload: 'Image Upload',
  analysis: 'Image Analysis',
  graphs: 'Measurements & Graphs',
  report: 'Report',
};

export function AppLayout({
  activeSection,
  onSelectSection,
  hasUploadedImage,
  hasAnalysisResult,
  uploadedFilename,
  onResetSession,
  children,
}: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F6F5] text-[#1A2420]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        hasUploadedImage={hasUploadedImage}
        hasAnalysisResult={hasAnalysisResult}
        uploadedFilename={uploadedFilename}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-[264px]">
        {/* Mobile compact header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#DFE5E2] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#1A2420] hover:bg-[#F4F6F5]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-bold tracking-tight text-[#0F2E22] whitespace-nowrap">
            RETINOVA · {SECTION_TITLES[activeSection]}
          </span>
          {hasUploadedImage && onResetSession ? (
            <button
              type="button"
              onClick={onResetSession}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#46544E] hover:bg-[#F4F6F5]"
              aria-label="Clear image and reset session"
              title="Remove image"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          ) : (
            <span className="w-10" aria-hidden="true" />
          )}
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
