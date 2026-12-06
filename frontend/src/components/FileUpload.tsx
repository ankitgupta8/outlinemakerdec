import { useRef, useState, useCallback } from 'react';

interface FileUploadProps {
  onUpload: (file: File) => void;
  onDriveUrl?: (url: string) => void;
  isUploaded: boolean;
  filename?: string | null;
  pageCount?: number;
  compact?: boolean;
}

export default function FileUpload({
  onUpload,
  onDriveUrl,
  isUploaded,
  filename,
  pageCount,
  compact = false,
}: FileUploadProps) {
  const [dragOver, setDragOver] = useState(false);
  const [driveUrl, setDriveUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file && file.type === 'application/pdf') {
        onUpload(file);
      }
    },
    [onUpload]
  );

  const handleClick = () => inputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
  };

  if (isUploaded && filename) {
    return (
      <div className="upload-success">
        <div className="upload-success-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <div className="upload-success-info">
          <div className="upload-success-name">{filename}</div>
          <div className="upload-success-meta">
            {pageCount} pages · Ready for outline editing
          </div>
        </div>
        <button className="btn btn-sm" onClick={handleClick} title="Upload different file">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </svg>
          Replace
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </div>
    );
  }

  return (
    <div className="upload-container" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        style={compact ? { minHeight: '120px', padding: '24px' } : undefined}
      >
        <svg className="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <div className="upload-text">
          {compact ? 'Upload PDF' : 'Drop your PDF here or click to browse'}
        </div>
        {!compact && <div className="upload-subtext">Supports any PDF file</div>}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </div>
      
      {onDriveUrl && !compact && (
        <div className="drive-upload-section" style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            className="text-input"
            style={{ flex: 1, padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '6px', background: 'var(--bg-layer)', color: 'var(--text-main)', fontSize: '0.9rem' }}
            placeholder="Or paste Google Drive link here..."
            value={driveUrl}
            onChange={(e) => setDriveUrl(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && driveUrl.trim()) {
                onDriveUrl(driveUrl.trim());
                setDriveUrl('');
              }
            }}
          />
          <button 
            className="btn btn-primary"
            onClick={(e) => {
              e.stopPropagation();
              if (driveUrl.trim()) {
                onDriveUrl(driveUrl.trim());
                setDriveUrl('');
              }
            }}
            disabled={!driveUrl.trim()}
          >
            Import
          </button>
        </div>
      )}
    </div>
  );
}
