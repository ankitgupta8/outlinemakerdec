import { useState } from 'react';
import type { SplitPart } from '../api';

interface PdfSplitterProps {
  fileId: string | null;
  pageCount: number;
  onSplit: (interval: number) => void;
  onSplitBySize: (maxSizeMb: number) => void;
  onDownloadPart: (filename: string) => void;
  splitParts: SplitPart[];
  isSplitting: boolean;
  downloadingPart: string | null;
}

const INTERVAL_PRESETS = [50, 100, 150, 200, 300, 500];
const SIZE_PRESETS = [2, 5, 10, 15, 20, 50];

export default function PdfSplitter({
  fileId,
  pageCount,
  onSplit,
  onSplitBySize,
  onDownloadPart,
  splitParts,
  isSplitting,
  downloadingPart,
}: PdfSplitterProps) {
  const [mode, setMode] = useState<'pages' | 'size'>('pages');

  // Pages mode state
  const [interval, setInterval] = useState(100);
  const [customInterval, setCustomInterval] = useState('');
  const [useCustomInterval, setUseCustomInterval] = useState(false);

  // Size mode state
  const [maxSize, setMaxSize] = useState(10);
  const [customSize, setCustomSize] = useState('');
  const [useCustomSize, setUseCustomSize] = useState(false);

  const effectiveInterval = useCustomInterval
    ? parseInt(customInterval) || 100
    : interval;

  const effectiveSize = useCustomSize
    ? parseFloat(customSize) || 10
    : maxSize;

  const estimatedParts = Math.ceil(pageCount / effectiveInterval);

  return (
    <div className="tool-section">
      <div className="tool-section-header">
        <div className="tool-section-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="3" width="8" height="18" rx="1" />
            <rect x="14" y="3" width="8" height="18" rx="1" />
          </svg>
        </div>
        <div>
          <div className="tool-section-title">PDF Splitter</div>
          <div className="tool-section-desc">
            Split into chunks by pages or file size
            {pageCount > 0 && (
              <span style={{ color: 'var(--text-accent)' }}>
                {' '}({pageCount} pages total)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="tool-section-controls">
        <div className="split-mode-toggle" style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
          <button
            className={`btn btn-sm ${mode === 'pages' ? 'btn-active' : ''}`}
            onClick={() => setMode('pages')}
            disabled={isSplitting}
          >
            By Pages
          </button>
          <button
             className={`btn btn-sm ${mode === 'size' ? 'btn-active' : ''}`}
             onClick={() => setMode('size')}
             disabled={isSplitting}
          >
            By File Size (Approx)
          </button>
        </div>

        {mode === 'pages' ? (
          <label className="tool-label">
            Pages per chunk:
            <div className="split-interval-group">
              {INTERVAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  className={`btn btn-sm ${
                    !useCustomInterval && interval === preset ? 'btn-active' : ''
                  }`}
                  onClick={() => {
                    setUseCustomInterval(false);
                    setInterval(preset);
                  }}
                  disabled={isSplitting}
                >
                  {preset}
                </button>
              ))}
              <input
                className="split-custom-input"
                type="number"
                min={1}
                placeholder="Custom"
                value={customInterval}
                onChange={(e) => {
                  setCustomInterval(e.target.value);
                  setUseCustomInterval(true);
                }}
                onFocus={() => setUseCustomInterval(true)}
                disabled={isSplitting}
              />
            </div>
          </label>
        ) : (
          <label className="tool-label">
            Max size per chunk (MB):
            <div className="split-interval-group">
              {SIZE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  className={`btn btn-sm ${
                    !useCustomSize && maxSize === preset ? 'btn-active' : ''
                  }`}
                  onClick={() => {
                    setUseCustomSize(false);
                    setMaxSize(preset);
                  }}
                  disabled={isSplitting}
                >
                  {preset}
                </button>
              ))}
              <input
                className="split-custom-input"
                type="number"
                min={0.1}
                step={0.1}
                placeholder="Custom"
                value={customSize}
                onChange={(e) => {
                  setCustomSize(e.target.value);
                  setUseCustomSize(true);
                }}
                onFocus={() => setUseCustomSize(true)}
                disabled={isSplitting}
              />
            </div>
          </label>
        )}

        {mode === 'pages' && pageCount > 0 && (
          <div className="split-estimate">
            Will produce ~{estimatedParts} file{estimatedParts !== 1 ? 's' : ''}
          </div>
        )}

        <button
          className="btn btn-primary"
          onClick={() => {
             if (mode === 'pages') onSplit(effectiveInterval);
             else onSplitBySize(effectiveSize);
          }}
          disabled={!fileId || isSplitting || (mode === 'pages' ? effectiveInterval < 1 : effectiveSize <= 0)}
        >
          {isSplitting ? (
            <>
              <span
                className="loading-spinner"
                style={{ width: 14, height: 14, borderWidth: 2, margin: 0 }}
              />
              Splitting...
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="3" width="8" height="18" rx="1" />
                <rect x="14" y="3" width="8" height="18" rx="1" />
              </svg>
              Split PDF
            </>
          )}
        </button>
      </div>

      {/* Split results — download buttons */}
      {splitParts.length > 0 && (
        <div className="split-results">
          <div className="split-results-header">
            <span>{splitParts.length} parts ready for download</span>
          </div>
          <div className="split-parts-list">
            {splitParts.map((part) => (
              <button
                key={part.part}
                className="split-part-btn"
                onClick={() => onDownloadPart(part.filename)}
                disabled={downloadingPart === part.filename}
              >
                <div className="split-part-info">
                  <span className="split-part-number">Part {part.part}</span>
                  <span className="split-part-range">
                    Pages {part.start}–{part.end}
                  </span>
                </div>
                <div className="split-part-action">
                  {downloadingPart === part.filename ? (
                    <span
                      className="loading-spinner"
                      style={{ width: 12, height: 12, borderWidth: 2, margin: 0 }}
                    />
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                    </svg>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
