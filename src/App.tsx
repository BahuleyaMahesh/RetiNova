/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRetinalAnalysis } from './hooks/useRetinalAnalysis';
import { AppLayout } from './layouts/AppLayout';
import { ImageAnalysisPage } from './pages/ImageAnalysisPage';
import { ImageUploadPage } from './pages/ImageUploadPage';
import { MeasurementsGraphsPage } from './pages/MeasurementsGraphsPage';
import { ReportPage } from './pages/ReportPage';

export default function App() {
  const {
    activeSection,
    setActiveSection,
    uploadedImage,
    isLoadingFile,
    isProcessing,
    uploadError,
    processingError,
    stages,
    analysisResult,
    handleSelectFile,
    handleRemoveImage,
    handleStartAnalysis,
    handleResetAnalysis,
    clearErrors,
  } = useRetinalAnalysis();

  return (
    <AppLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      hasUploadedImage={Boolean(uploadedImage)}
      hasAnalysisResult={Boolean(analysisResult)}
      uploadedFilename={uploadedImage?.filename}
      onResetSession={handleRemoveImage}
    >
      {activeSection === 'upload' && (
        <ImageUploadPage
          uploadedImage={uploadedImage}
          isLoadingFile={isLoadingFile}
          isProcessing={isProcessing}
          uploadError={uploadError}
          processingError={processingError}
          stages={stages}
          analysisResult={analysisResult}
          onSelectFile={handleSelectFile}
          onRemoveImage={handleRemoveImage}
          onStartAnalysis={() => handleStartAnalysis(true)}
          onResetAnalysis={handleResetAnalysis}
          onGoToAnalysis={() => setActiveSection('analysis')}
          onClearErrors={clearErrors}
        />
      )}

      {activeSection === 'analysis' && (
        <ImageAnalysisPage
          hasUploadedImage={Boolean(uploadedImage)}
          isProcessing={isProcessing}
          result={analysisResult}
          onGoToUpload={() => setActiveSection('upload')}
          onGoToGraphs={() => setActiveSection('graphs')}
          onGoToReport={() => setActiveSection('report')}
          onStartAnalysis={() => handleStartAnalysis(false)}
          onResetAnalysis={handleResetAnalysis}
        />
      )}

      {activeSection === 'graphs' && (
        <MeasurementsGraphsPage
          hasUploadedImage={Boolean(uploadedImage)}
          isProcessing={isProcessing}
          result={analysisResult}
          onGoToUpload={() => setActiveSection('upload')}
          onGoToReport={() => setActiveSection('report')}
          onStartAnalysis={() => handleStartAnalysis(false)}
        />
      )}

      {activeSection === 'report' && (
        <ReportPage
          hasUploadedImage={Boolean(uploadedImage)}
          isProcessing={isProcessing}
          result={analysisResult}
          onGoToUpload={() => setActiveSection('upload')}
          onStartAnalysis={() => handleStartAnalysis(false)}
        />
      )}
    </AppLayout>
  );
}
