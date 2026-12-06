import { useState } from 'react';

interface PageNumberingProps {
  fileId: string | null;
  onAddPageNumbers: (position: string) => void;
  isLoading: boolean;
}

const POSITIONS = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-right', label: 'Bottom Right' },
];

export default function PageNumbering({
  fileId,
  onAddPageNumbers,
  isLoading,
}: PageNumberingProps) {
  const [position, setPosition] = useState('bottom-right');

  return (
    <div className="tool-section">
      <div className="tool-section-header">
        <div className="tool-section-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 4h16v16H4z" />
            <path d="M9 9h6" />
            <path d="M9 13h6" />
            <path d="M9 17h3" />
          </svg>
        </div>
        <div>
          <div className="tool-section-title">Page Numbering</div>
          <div className="tool-section-desc">
            Add "page N" labels (font size 36) to every page
          </div>
        </div>
      </div>

      <div className="tool-section-controls">
        <label className="tool-label">
          Position:
          <select
            className="model-select"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            disabled={isLoading || !fileId}
          >
            {POSITIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <button
          className="btn btn-primary"
          onClick={() => onAddPageNumbers(position)}
          disabled={!fileId || isLoading}
        >
          {isLoading ? (
            <>
              <span
                className="loading-spinner"
                style={{ width: 14, height: 14, borderWidth: 2, margin: 0 }}
              />
              Processing...
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              Download Numbered PDF
            </>
          )}
        </button>
      </div>
    </div>
  );
}
