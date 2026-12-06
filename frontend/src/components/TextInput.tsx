import type { AIModel } from '../types';

interface TextInputProps {
  text: string;
  onTextChange: (text: string) => void;
  onParseWithAI: () => void;
  onParseCSV: () => void;
  models: AIModel[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  isLoading: boolean;
  disabled: boolean;
}

export default function TextInput({
  text,
  onTextChange,
  onParseWithAI,
  onParseCSV,
  models,
  selectedModel,
  onModelChange,
  isLoading,
  disabled,
}: TextInputProps) {
  return (
    <div className="text-input-section">
      <div className="text-input-label">
        <span className="text-input-label-text">Table of Contents Text</span>
        {text.trim().length > 0 && (
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {text.trim().split('\n').length} lines
          </span>
        )}
      </div>

      <textarea
        className="text-input-textarea"
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={`Paste your table of contents text here...

Example formats:

CSV (level,page,title):
1,1,Introduction
2,3,Background
2,7,Literature Review
1,12,Methodology

Or plain text:
Chapter 1: Introduction ........... 1
  1.1 Background .................. 3
  1.2 Literature Review ........... 7
Chapter 2: Methodology ............ 12`}
        disabled={disabled}
        spellCheck={false}
      />

      <div className="text-input-actions">
        <button
          className="btn btn-primary"
          onClick={onParseWithAI}
          disabled={!text.trim() || isLoading || disabled}
        >
          {isLoading ? (
            <>
              <span className="loading-spinner" style={{ width: 14, height: 14, borderWidth: 2, margin: 0 }} />
              Parsing...
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2a4 4 0 014 4c0 1.95-1.4 3.57-3.25 3.92L12 22l-.75-12.08A4.001 4.001 0 0112 2z" />
                <path d="M9 6.12C7.36 7 6.15 8.64 6.15 10.5c0 1.94.98 3.65 2.47 4.67" />
                <path d="M15 6.12c1.64.88 2.85 2.52 2.85 4.38 0 1.94-.98 3.65-2.47 4.67" />
              </svg>
              Parse with AI
            </>
          )}
        </button>

        <button
          className="btn"
          onClick={onParseCSV}
          disabled={!text.trim() || isLoading || disabled}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <line x1="3" y1="9" x2="21" y2="9" />
            <line x1="3" y1="15" x2="21" y2="15" />
            <line x1="9" y1="3" x2="9" y2="21" />
          </svg>
          Parse CSV
        </button>

        <button
          className="btn"
          onClick={async () => {
            await navigator.clipboard.writeText(`You are a system that parses table of contents text into structured bookmark data.

Given the text of a book's table of contents, extract each entry and output it as CSV with these columns (in this exact order):
level,page,title

Rules:
- level: 1 for chapters/parts/major sections, 2 for sections, 3 for subsections, 4 for sub-subsections
- page: the page number as an integer
- title: the full title text (no quotes unless the title itself contains commas)
- Output ONLY the CSV rows, no headers, no explanations, no markdown formatting
- Each row on its own line
- If a chapter has no explicit page number, use the page of its first section
- Maintain the order as it appears in the text
- If there are Roman numeral pages (i, ii, iii...), convert them to their integer equivalents

Example output:
1,1,Introduction
2,1,Background
2,5,Related Work
1,10,Methodology
2,10,Data Collection
2,15,Analysis Framework`);
            const { showToast } = await import('./Toast');
            showToast('System prompt copied to clipboard!', 'success');
          }}
          disabled={disabled}
          title="Copy the system prompt to use with your own AI"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          Copy Prompt
        </button>

        <select
          className="model-select"
          value={selectedModel}
          onChange={(e) => onModelChange(e.target.value)}
          disabled={isLoading}
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
