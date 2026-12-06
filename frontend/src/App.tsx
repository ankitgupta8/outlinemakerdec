import { useState, useEffect, useCallback } from 'react';
import FileUpload from './components/FileUpload';
import TextInput from './components/TextInput';
import BookmarkEditor from './components/BookmarkEditor';
import PageNumbering from './components/PageNumbering';
import PdfSplitter from './components/PdfSplitter';
import ToastContainer, { showToast } from './components/Toast';
import type { Bookmark, AIModel } from './types';
import * as api from './api';
import type { SplitPart } from './api';

export default function App() {
  // File state
  const [fileId, setFileId] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState(0);

  // Bookmarks
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [pageOffset, setPageOffset] = useState(0);

  // Text input
  const [tocText, setTocText] = useState('');

  // AI models
  const [models, setModels] = useState<AIModel[]>([
    { id: 'kimi', name: 'Kimi K2' },
    { id: 'deepseek', name: 'DeepSeek V3.2' },
    { id: 'glm', name: 'GLM 4.7' },
    { id: 'minimax', name: 'MiniMax M2.5' },
  ]);
  const [selectedModel, setSelectedModel] = useState('kimi');

  // Loading states
  const [isUploading, setIsUploading] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isNumbering, setIsNumbering] = useState(false);
  const [isSplitting, setIsSplitting] = useState(false);
  const [downloadingPart, setDownloadingPart] = useState<string | null>(null);

  // Split state
  const [splitParts, setSplitParts] = useState<SplitPart[]>([]);

  // Fetch models on mount
  useEffect(() => {
    api.getModels().then((m) => {
      if (m.length > 0) setModels(m);
    }).catch(() => {});
  }, []);

  // Handle PDF upload
  const handleUpload = useCallback(async (file: File) => {
    setIsUploading(true);
    try {
      showToast('Getting secure upload URL...', 'info');
      const { uploadUrl, fileId } = await api.getUploadUrl();
      
      showToast('Uploading file directly to storage...', 'info');
      await api.uploadToB2(uploadUrl, file);
      
      setFileId(fileId);
      setFilename(file.name);
      
      // Get outlines and page count from backend
      showToast('Analyzing PDF...', 'info');
      const { outlines, page_count } = await api.getExistingOutlines(fileId);
      setPageCount(page_count);
      
      showToast(`Uploaded "${file.name}" (${page_count} pages)`, 'success');

      if (outlines && outlines.length > 0) {
        const importedBookmarks = outlines.map((o) => ({
          id: crypto.randomUUID(),
          title: o.title,
          page: o.page,
          level: o.level,
        }));
        setBookmarks(importedBookmarks);
        showToast(`Found ${outlines.length} existing bookmarks`, 'info');
      } else {
        setBookmarks([]);
      }
    } catch (err: any) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setIsUploading(false);
    }
  }, []);

  // Handle Google Drive link import
  const handleDriveUpload = useCallback(async (url: string) => {
    setIsUploading(true);
    try {
      showToast('Downloading from Google Drive...', 'info');
      const data = await api.uploadFromDriveUrl(url);
      
      setFileId(data.file_id);
      setFilename(data.filename);
      setPageCount(data.page_count);
      
      showToast(`Imported "${data.filename}" (${data.page_count} pages)`, 'success');

      if (data.outlines && data.outlines.length > 0) {
        const importedBookmarks = data.outlines.map((o) => ({
          id: crypto.randomUUID(),
          title: o.title,
          page: o.page,
          level: o.level,
        }));
        setBookmarks(importedBookmarks);
        showToast(`Found ${data.outlines.length} existing bookmarks`, 'info');
      } else {
        setBookmarks([]);
      }
    } catch (err: any) {
      showToast(err.message || 'Import failed', 'error');
    } finally {
      setIsUploading(false);
    }
  }, []);

  // Parse with AI
  const handleParseAI = useCallback(async () => {
    setIsParsing(true);
    try {
      const res = await api.parseTextWithAI(tocText, selectedModel);
      const parsed = res.bookmarks.map((bm) => ({
        id: crypto.randomUUID(),
        ...bm,
      }));
      setBookmarks(parsed);
      showToast(`Parsed ${parsed.length} bookmarks with AI`, 'success');
    } catch (err: any) {
      showToast(err.message || 'AI parsing failed', 'error');
    } finally {
      setIsParsing(false);
    }
  }, [tocText, selectedModel]);

  // Parse CSV directly
  const handleParseCSV = useCallback(async () => {
    setIsParsing(true);
    try {
      const res = await api.parseCsvText(tocText);
      const parsed = res.bookmarks.map((bm) => ({
        id: crypto.randomUUID(),
        ...bm,
      }));
      setBookmarks(parsed);
      showToast(`Parsed ${parsed.length} bookmarks from CSV`, 'success');
    } catch (err: any) {
      showToast(err.message || 'CSV parsing failed', 'error');
    } finally {
      setIsParsing(false);
    }
  }, [tocText]);

  // Generate PDF
  const handleGenerate = useCallback(async () => {
    if (!fileId) {
      showToast('Please upload a PDF first', 'warning');
      return;
    }
    if (bookmarks.length === 0) {
      showToast('No bookmarks to add', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      showToast('Processing PDF on server...', 'info');
      const { downloadUrl } = await api.generatePdf(fileId, bookmarks, pageOffset);
      
      window.location.assign(downloadUrl);
      
      showToast('PDF generated and downloading!', 'success');
    } catch (err: any) {
      showToast(err.message || 'PDF generation failed', 'error');
    } finally {
      setIsGenerating(false);
    }
  }, [fileId, bookmarks, pageOffset]);

  // Clear all bookmarks
  const handleClear = useCallback(() => {
    setBookmarks([]);
    showToast('Bookmarks cleared', 'info');
  }, []);

  // Delete all files from cloud storage
  const handleCleanupCloud = useCallback(async () => {
    if (!window.confirm('Are you sure you want to delete ALL files from cloud storage? This cannot be undone.')) {
      return;
    }
    setIsUploading(true);
    try {
      const { deleted } = await api.cleanupAllFiles();
      showToast(`Deleted ${deleted} files from cloud storage`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Cloud cleanup failed', 'error');
    } finally {
      setIsUploading(false);
    }
  }, []);

  // Add page numbers
  const handleAddPageNumbers = useCallback(async (position: string) => {
    if (!fileId) return;
    setIsNumbering(true);
    try {
      showToast('Processing PDF on server...', 'info');
      const { downloadUrl } = await api.addPageNumbers(fileId, position);
      
      window.location.assign(downloadUrl);
      
      showToast('Page-numbered PDF downloading!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Page numbering failed', 'error');
    } finally {
      setIsNumbering(false);
    }
  }, [fileId]);

  // Split PDF
  const handleSplit = useCallback(async (interval: number) => {
    if (!fileId) return;
    setIsSplitting(true);
    setSplitParts([]);
    try {
      const res = await api.splitPdf(fileId, interval);
      setSplitParts(res.parts);
      showToast(`Split into ${res.parts.length} parts`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Split failed', 'error');
    } finally {
      setIsSplitting(false);
    }
  }, [fileId]);

  // Split PDF by size
  const handleSplitBySize = useCallback(async (maxSizeMb: number) => {
    if (!fileId) return;
    setIsSplitting(true);
    setSplitParts([]);
    try {
      const res = await api.splitPdfBySize(fileId, maxSizeMb);
      setSplitParts(res.parts);
      showToast(`Split into ${res.parts.length} parts based on size`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Split by size failed', 'error');
    } finally {
      setIsSplitting(false);
    }
  }, [fileId]);

  // Download a split part
  const handleDownloadPart = useCallback(async (filename: string) => {
    if (!fileId) return;
    setDownloadingPart(filename);
    try {
      // In B2 refactor, filename is the B2 object ID
      const { downloadUrl } = await api.getSplitFileUrl(filename);
      window.location.assign(downloadUrl);
    } catch (err: any) {
      showToast(err.message || 'Download failed', 'error');
    } finally {
      setDownloadingPart(null);
    }
  }, [fileId]);

  // If no file uploaded, show welcome hero
  if (!fileId) {
    return (
      <div className="app-container">
        {/* Loading overlay */}
        {isUploading && (
          <div className="loading-overlay">
            <div className="loading-card">
              <div className="loading-spinner" />
              <div className="loading-text">Uploading PDF...</div>
              <div className="loading-subtext">Analyzing document structure</div>
            </div>
          </div>
        )}

        <div className="welcome-hero">
          <h1>PDF Outline Maker</h1>
          <p>
            Add professional bookmarks and outlines to your PDF documents.
            Upload a PDF, paste your table of contents, and generate a perfectly outlined document.
          </p>
          <div className="welcome-upload-zone">
            <FileUpload
              onUpload={handleUpload}
              onDriveUrl={handleDriveUpload}
              isUploaded={false}
            />
          </div>
          <div className="welcome-actions">
            <button
              className="btn btn-danger"
              onClick={() => handleCleanupCloud()}
            >
              Delete All Cloud Files
            </button>
          </div>
        </div>

        <ToastContainer />
      </div>
    );
  }

  // Main workspace layout
  return (
    <div className="app-container">
      {/* Loading overlays */}
      {isUploading && (
        <div className="loading-overlay">
          <div className="loading-card">
            <div className="loading-spinner" />
            <div className="loading-text">Uploading PDF...</div>
            <div className="loading-subtext">Analyzing document structure</div>
          </div>
        </div>
      )}
      {isGenerating && (
        <div className="loading-overlay">
          <div className="loading-card">
            <div className="loading-spinner" />
            <div className="loading-text">Generating PDF...</div>
            <div className="loading-subtext">Adding {bookmarks.length} bookmarks with PDFtk</div>
          </div>
        </div>
      )}

      {/* ─── Toolbar ─── */}
      <header className="toolbar">
        <div className="toolbar-left">
          <div className="toolbar-logo">
            <svg viewBox="0 0 24 24" fill="none" stroke="url(#logoGrad)" strokeWidth="2">
              <defs>
                <linearGradient id="logoGrad" x1="0" y1="0" x2="24" y2="24">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>
              <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
            </svg>
            PDF Outline Maker
          </div>

          {filename && (
            <div className="toolbar-file-info">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span className="toolbar-file-name">{filename}</span>
              <span className="toolbar-page-count">{pageCount}p</span>
            </div>
          )}
        </div>

        <div className="toolbar-right">
          <FileUpload
            onUpload={handleUpload}
            onDriveUrl={handleDriveUpload}
            isUploaded={!!fileId}
            filename={filename}
            pageCount={pageCount}
            compact
          />
          <button
            className="btn btn-success"
            onClick={handleGenerate}
            disabled={!fileId || bookmarks.length === 0 || isGenerating}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
            </svg>
            Generate PDF
          </button>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <div className="main-content">
        {/* Left Panel — Input */}
        <div className="panel panel-left">
          <div className="panel-header">
            <span className="panel-title">Input</span>
          </div>
          <div className="panel-body">
            <TextInput
              text={tocText}
              onTextChange={setTocText}
              onParseWithAI={handleParseAI}
              onParseCSV={handleParseCSV}
              models={models}
              selectedModel={selectedModel}
              onModelChange={setSelectedModel}
              isLoading={isParsing}
              disabled={false}
            />

            {/* Page Offset */}
            <div className="offset-section">
              <label>
                <span>Page offset:</span>
                <input
                  className="offset-input"
                  type="number"
                  value={pageOffset}
                  onChange={(e) => setPageOffset(parseInt(e.target.value) || 0)}
                />
              </label>
              <div className="offset-help">
                Offset is added to every bookmark page number. Use this when the PDF's page 1 doesn't match the book's page 1
                (e.g., front matter, cover pages). Positive values shift forward, negative values shift backward.
              </div>
            </div>

            {/* Page Numbering Tool */}
            <PageNumbering
              fileId={fileId}
              onAddPageNumbers={handleAddPageNumbers}
              isLoading={isNumbering}
            />

            {/* PDF Splitter Tool */}
            <PdfSplitter
              fileId={fileId}
              pageCount={pageCount}
              onSplit={handleSplit}
              onSplitBySize={handleSplitBySize}
              onDownloadPart={handleDownloadPart}
              splitParts={splitParts}
              isSplitting={isSplitting}
              downloadingPart={downloadingPart}
            />
          </div>
        </div>

        {/* Right Panel — Bookmark Editor */}
        <div className="panel panel-right">
          <div className="panel-header">
            <span className="panel-title">
              Bookmarks
              {bookmarks.length > 0 && (
                <span className="badge" style={{ marginLeft: '8px' }}>
                  {bookmarks.length}
                </span>
              )}
            </span>
            {bookmarks.length > 0 && (
              <button className="btn btn-sm btn-danger" onClick={handleClear}>
                Clear all
              </button>
            )}
          </div>
          <div className="panel-body">
            <BookmarkEditor
              bookmarks={bookmarks}
              onBookmarksChange={setBookmarks}
            />
          </div>
        </div>
      </div>

      <ToastContainer />
    </div>
  );
}
