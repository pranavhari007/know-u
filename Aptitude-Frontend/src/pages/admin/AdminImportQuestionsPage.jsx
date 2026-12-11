import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { ErrorBanner } from '../../components/ui/StateViews';
import {
  confirmImportQuestions,
  downloadCsvTemplateFile,
  downloadImportErrorReport,
  downloadImportTemplate,
  getQuestionTypeLabel,
  previewImportQuestions,
} from '../../api/questionBankApi';

const ALLOWED_EXTENSIONS = ['.xlsx', '.csv'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileExtension(filename = '') {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

const ROW_STATUS_BADGE = {
  valid: { tone: 'teal', label: 'Valid' },
  invalid: { tone: 'rose', label: 'Invalid' },
  duplicate: { tone: 'amber', label: 'Duplicate' },
  sample: { tone: 'slate', label: 'Sample' },
};

export default function AdminImportQuestionsPage() {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [uploadProgress, setUploadProgress] = useState(0);
  const [stage, setStage] = useState('idle'); // idle | uploading | preview | importing | summary

  const [previewData, setPreviewData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [rowFilter, setRowFilter] = useState('all'); // all | valid | invalid

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [downloadingErrors, setDownloadingErrors] = useState(false);
  const [templateNotice, setTemplateNotice] = useState('');
  const [error, setError] = useState('');

  const handleSelectFile = (file) => {
    setError('');
    setTemplateNotice('');
    if (!file) return;

    const ext = getFileExtension(file.name);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError('Unsupported file type. Please upload an .xlsx or .csv file.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError('File exceeds the 5 MB upload limit. Please split it into smaller batches.');
      return;
    }

    setSelectedFile(file);
    setPreviewData(null);
    setSummaryData(null);
    setUploadProgress(0);
    setStage('idle');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleSelectFile(file);
  };

  const handleDownloadExcelTemplate = async () => {
    setDownloadingTemplate(true);
    setError('');
    setTemplateNotice('');
    try {
      const outcome = await downloadImportTemplate();
      if (outcome.source === 'csv-fallback') {
        setTemplateNotice(
          'Backend .xlsx template endpoint was unavailable; downloaded a compatible CSV template instead.'
        );
      } else {
        setTemplateNotice(`Downloaded Excel template: ${outcome.filename}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to download Excel import template.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleValidateUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select an .xlsx or .csv file first.');
      return;
    }

    setError('');
    setUploadProgress(0);
    setStage('uploading');

    try {
      const result = await previewImportQuestions(selectedFile, {
        onProgress: (pct) => setUploadProgress(pct),
      });
      setPreviewData(result);
      setRowFilter(result.errorCount > 0 && result.validCount === 0 ? 'invalid' : 'all');
      setStage('preview');
    } catch (err) {
      setStage('idle');
      setUploadProgress(0);
      setError(err.message || 'Failed to upload and validate the selected file.');
    }
  };

  const handleConfirmImport = async () => {
    if (!previewData?.batchId) return;
    setError('');
    setStage('importing');

    try {
      const result = await confirmImportQuestions({
        batchId: previewData.batchId,
      });
      setConfirmOpen(false);
      setSummaryData(result);
      setStage('summary');
    } catch (err) {
      setConfirmOpen(false);
      setStage('preview');
      setError(err.message || 'Failed to commit validated questions.');
    }
  };

  const handleDownloadErrorReport = async (batchId, errorsList) => {
    setDownloadingErrors(true);
    setError('');
    try {
      await downloadImportErrorReport(batchId, errorsList);
    } catch (err) {
      setError(err.message || 'Failed to download error report CSV.');
    } finally {
      setDownloadingErrors(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewData(null);
    setSummaryData(null);
    setUploadProgress(0);
    setRowFilter('all');
    setError('');
    setTemplateNotice('');
    setStage('idle');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const filteredPreviewRows = useMemo(() => {
    if (!previewData?.rows) return [];
    if (rowFilter === 'valid') return previewData.rows.filter((r) => r.status === 'valid');
    if (rowFilter === 'invalid') {
      return previewData.rows.filter((r) => r.status === 'invalid' || r.status === 'duplicate');
    }
    return previewData.rows;
  }, [previewData, rowFilter]);

  const isBusy = stage === 'uploading' || stage === 'importing';

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <Link to="/admin/questions" className="inline-flex items-center gap-1 hover:text-slate-900">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Question Bank
            </Link>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Import Questions (Excel &amp; CSV)</h2>
          <p className="text-sm text-slate-600">
            Upload .xlsx or .csv question sheets for server-side parsing, row-level validation, and
            confirmed batch import.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadExcelTemplate}
            disabled={downloadingTemplate || isBusy}
          >
            <Download className="w-4 h-4" />
            {downloadingTemplate ? 'Downloading...' : 'Download Excel Template'}
          </Button>
          <Button variant="ghost" size="sm" onClick={downloadCsvTemplateFile} disabled={isBusy}>
            <Download className="w-4 h-4" /> CSV Template
          </Button>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { key: 'upload', label: '1. Upload File', active: stage === 'idle' || stage === 'uploading' },
          {
            key: 'preview',
            label: '2. Review & Confirm',
            active: stage === 'preview' || stage === 'importing',
          },
          { key: 'summary', label: '3. Import Summary', active: stage === 'summary' },
        ].map((step) => (
          <div
            key={step.key}
            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold text-center transition-colors ${
              step.active
                ? 'bg-blue-50 border-blue-300 text-blue-800'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            {step.label}
          </div>
        ))}
      </div>

      {templateNotice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs sm:text-sm text-blue-900">
          <div className="flex items-start gap-2">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-600" />
            <span>{templateNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setTemplateNotice('')}
            aria-label="Dismiss notice"
            className="text-blue-700 hover:text-blue-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ErrorBanner message={error} />

      {/* Stage 1: Upload Card */}
      {stage !== 'summary' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Upload Question Sheet</h3>
              <p className="text-xs text-slate-500">
                Supported formats: <strong>.xlsx</strong> and <strong>.csv</strong> (max 5 MB, up to
                1,000 rows). Parsing and validation are handled securely on the backend.
              </p>
            </div>
            {selectedFile && !isBusy && (
              <Button variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </Button>
            )}
          </div>

          <form onSubmit={handleValidateUpload} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              className={`relative rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
                dragActive
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
              }`}
            >
              <input
                ref={fileInputRef}
                id="question-import-file"
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                disabled={isBusy}
                onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
                className="sr-only"
              />

              <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6" />
              </div>

              <div className="mt-3 space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Drag and drop your Excel (.xlsx) or CSV file here
                </p>
                <p className="text-xs text-slate-500">
                  Use the Excel template headers: questionText, category, topic, difficulty,
                  questionType, optionA–optionD, correctAnswer, explanation, marks, negativeMarks,
                  company
                </p>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="question-import-file"
                  className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 shadow-xs transition-colors ${
                    isBusy ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-4 h-4" /> Choose File (.xlsx / .csv)
                </label>
              </div>
            </div>

            {selectedFile && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{selectedFile.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatFileSize(selectedFile.size)} · Format:{' '}
                      <span className="uppercase font-medium">
                        {getFileExtension(selectedFile.name).replace('.', '')}
                      </span>
                    </p>
                  </div>
                </div>

                {!isBusy && (
                  <Button type="submit" size="sm">
                    <Upload className="w-4 h-4" />
                    {previewData ? 'Re-validate File' : 'Upload & Preview'}
                  </Button>
                )}
              </div>
            )}

            {/* Upload Progress Bar */}
            {isBusy && (
              <div className="space-y-2 p-4 rounded-xl bg-blue-50/70 border border-blue-200">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                  <span>
                    {stage === 'uploading'
                      ? uploadProgress < 100
                        ? 'Uploading file to server...'
                        : 'Validating rows on server...'
                      : 'Committing validated questions to Question Bank...'}
                  </span>
                  {stage === 'uploading' && (
                    <span className="font-mono-metric">{uploadProgress}%</span>
                  )}
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={stage === 'uploading' ? uploadProgress : 100}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full h-2.5 rounded-full bg-blue-100 overflow-hidden"
                >
                  <div
                    className={`h-full bg-blue-700 transition-all duration-200 ${
                      stage === 'importing' ? 'animate-pulse' : ''
                    }`}
                    style={{ width: `${stage === 'uploading' ? uploadProgress : 100}%` }}
                  />
                </div>
              </div>
            )}
          </form>
        </Card>
      )}

      {/* Stage 2: Preview & Row-Level Validation Errors */}
      {stage === 'preview' && previewData && (
        <div className="space-y-5">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Import Validation Preview</h3>
                <p className="text-xs text-slate-500">
                  Review valid, duplicate, and invalid rows below before confirming import.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="slate">Total Rows: {previewData.totalRows}</Badge>
                <Badge tone="teal">Valid: {previewData.validCount}</Badge>
                <Badge tone={previewData.invalidCount > 0 ? 'rose' : 'slate'}>
                  Invalid: {previewData.invalidCount}
                </Badge>
                {previewData.duplicateCount > 0 && (
                  <Badge tone="amber">Duplicates: {previewData.duplicateCount}</Badge>
                )}
              </div>
            </div>

            {/* Filter tabs + Download Error Report */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                {[
                  { key: 'all', label: `All Rows (${previewData.rows.length})` },
                  {
                    key: 'valid',
                    label: `Valid (${previewData.rows.filter((r) => r.status === 'valid').length})`,
                  },
                  {
                    key: 'invalid',
                    label: `Issues (${
                      previewData.rows.filter(
                        (r) => r.status === 'invalid' || r.status === 'duplicate'
                      ).length
                    })`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setRowFilter(tab.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      rowFilter === tab.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {previewData.errors.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={downloadingErrors}
                  onClick={() =>
                    handleDownloadErrorReport(previewData.batchId, previewData.errors)
                  }
                >
                  <Download className="w-4 h-4" />
                  {downloadingErrors ? 'Downloading...' : 'Download Error Report (CSV)'}
                </Button>
              )}
            </div>

            {/* Preview Table */}
            {filteredPreviewRows.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Row #</th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                      <th className="px-3.5 py-2.5 min-w-[240px]">Row / Question Preview</th>
                      <th className="px-3.5 py-2.5 whitespace-nowrap">Type / Difficulty</th>
                      <th className="px-3.5 py-2.5 min-w-[220px]">Validation Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPreviewRows.map((row, idx) => {
                      const badgeMeta = ROW_STATUS_BADGE[row.status] || ROW_STATUS_BADGE.valid;
                      return (
                        <tr
                          key={`${row.rowNumber}-${idx}`}
                          className={row.status === 'invalid' ? 'bg-rose-50/40' : 'bg-white'}
                        >
                          <td className="px-3.5 py-2.5 font-mono-metric text-xs text-slate-600">
                            #{row.rowNumber}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <Badge tone={badgeMeta.tone}>{badgeMeta.label}</Badge>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-800">
                            <p className="line-clamp-2 font-medium">{row.questionText}</p>
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap text-xs text-slate-600">
                            {row.status === 'valid' && row.questionType ? (
                              <span className="capitalize">
                                {getQuestionTypeLabel(row.questionType)} · {row.difficulty}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-xs text-rose-700">
                            {row.error || <span className="text-slate-400">No errors</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-4 text-center">
                No rows in this filter view.
              </p>
            )}

            {/* Row-level errors callout */}
            {previewData.errors.length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-900">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Row-Level Validation Issues ({previewData.errors.length})</span>
                </div>
                <ul className="max-h-48 overflow-y-auto space-y-1 text-xs text-rose-800">
                  {previewData.errors.map((err, i) => (
                    <li key={`${err.row}-${i}`} className="flex items-start gap-2">
                      <span className="font-mono-metric font-semibold shrink-0">Row {err.row}:</span>
                      <span>
                        <strong className="font-semibold">{err.field}</strong> — {err.message}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Admin Confirmation Bar */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-600">
                {previewData.validCount > 0 ? (
                  previewData.skippedCount > 0 ? (
                    <span>
                      <strong>{previewData.validCount}</strong> valid question(s) are ready to import.{' '}
                      <strong>{previewData.skippedCount}</strong> row(s) with issues/duplicates/sample
                      markers will be skipped.
                    </span>
                  ) : (
                    <span>
                      All <strong>{previewData.validCount}</strong> row(s) passed validation and are
                      ready to import.
                    </span>
                  )
                ) : (
                  <span className="text-rose-700 font-medium">
                    No valid rows found. Please fix the errors in your file and re-upload.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="secondary" size="sm" onClick={handleReset}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={previewData.validCount === 0}
                  onClick={() => setConfirmOpen(true)}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm &amp; Import ({previewData.validCount})
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Stage 3: Import Summary */}
      {stage === 'summary' && summaryData && (
        <Card className="space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-2xl bg-teal-50 text-teal-600 border border-teal-200 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Import Completed</h3>
              <p className="text-sm text-slate-600">
                Your question batch has been processed and committed to the Question Bank.
              </p>
              {summaryData.batchId && (
                <p className="mt-1 text-xs font-mono-metric text-slate-500">
                  Batch ID: {summaryData.batchId}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Rows
              </p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-slate-900">
                {summaryData.totalRows}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Imported
              </p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-teal-900">
                {summaryData.insertedCount}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Valid Rows
              </p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-blue-900">
                {summaryData.validCount}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                Skipped / Errors
              </p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-rose-900">
                {summaryData.skippedCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              {summaryData.errors.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={downloadingErrors}
                  onClick={() =>
                    handleDownloadErrorReport(summaryData.batchId, summaryData.errors)
                  }
                >
                  <Download className="w-4 h-4" />
                  {downloadingErrors ? 'Downloading...' : 'Download Error Report (CSV)'}
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="secondary" size="sm" onClick={handleReset}>
                Import Another File
              </Button>
              <Link to="/admin/questions">
                <Button size="sm">View Question Bank →</Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* Confirm Import Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmImport}
        variant="primary"
        title="Confirm Question Bank Import"
        message={`You are about to import ${previewData?.validCount ?? 0} validated question(s) into the live Question Bank.`}
        details={
          previewData?.skippedCount > 0
            ? `${previewData.skippedCount} row(s) with validation errors, duplicates, or sample markers will be skipped. You can download the CSV error report to fix and re-import them later.`
            : `Source file: ${selectedFile?.name || 'Uploaded sheet'}`
        }
        confirmLabel={`Import ${previewData?.validCount ?? 0} Questions`}
        loading={stage === 'importing'}
      />
    </div>
  );
}
