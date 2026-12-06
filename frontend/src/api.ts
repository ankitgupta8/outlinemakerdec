import type { ParseTextResponse, Bookmark, AIModel } from './types';

const API_BASE = '/api';

/** Get a pre-signed URL to upload directly to Backblaze B2 */
export async function getUploadUrl(): Promise<{ uploadUrl: string; fileId: string }> {
  const res = await fetch(`${API_BASE}/presigned-url`);
  if (!res.ok) {
    throw new Error('Failed to get upload URL');
  }
  return res.json();
}

/** Upload a file directly to the provided pre-signed URL */
export async function uploadToB2(url: string, file: File): Promise<void> {
  const res = await fetch(url, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': 'application/pdf',
    },
  });

  if (!res.ok) {
    throw new Error('Failed to upload file to storage');
  }
}

/** Get existing outlines and page count from an uploaded PDF */
export async function getExistingOutlines(fileId: string): Promise<{ outlines: Omit<Bookmark, 'id'>[], page_count: number }> {
  const res = await fetch(`${API_BASE}/outlines/${fileId}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to get outlines' }));
    throw new Error(err.detail || 'Failed to get outlines');
  }
  return res.json();
}

/** Upload a PDF from a Google Drive URL directly to backend */
export async function uploadFromDriveUrl(url: string): Promise<{ file_id: string, filename: string, page_count: number, outlines: Omit<Bookmark, 'id'>[] }> {
  const res = await fetch(`${API_BASE}/upload-drive`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to upload from Google Drive' }));
    throw new Error(err.detail || 'Failed to upload from Google Drive');
  }
  return res.json();
}

/** Parse TOC text using AI */
export async function parseTextWithAI(text: string, model: string): Promise<ParseTextResponse> {
  const res = await fetch(`${API_BASE}/parse-text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'AI parsing failed' }));
    throw new Error(err.detail || 'AI parsing failed');
  }
  return res.json();
}

/** Parse CSV text directly (no AI) */
export async function parseCsvText(text: string): Promise<ParseTextResponse> {
  const res = await fetch(`${API_BASE}/parse-csv`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'CSV parsing failed' }));
    throw new Error(err.detail || 'CSV parsing failed');
  }
  return res.json();
}

/** Generate PDF with outlines and get download URL */
export async function generatePdf(
  fileId: string,
  bookmarks: Bookmark[],
  pageOffset: number
): Promise<{ downloadUrl: string }> {
  const res = await fetch(`${API_BASE}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      file_id: fileId,
      bookmarks: bookmarks.map((b) => ({
        title: b.title,
        page: b.page,
        level: b.level,
      })),
      page_offset: pageOffset,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'PDF generation failed' }));
    throw new Error(err.detail || 'PDF generation failed');
  }
  return res.json();
}

export async function getModels(): Promise<AIModel[]> {
  const res = await fetch(`${API_BASE}/models`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.models;
}

export async function getSystemPrompt(): Promise<string> {
  const res = await fetch(`${API_BASE}/system-prompt`);
  if (!res.ok) return '';
  const data = await res.json();
  return data.prompt || '';
}

/** Add page numbers to a PDF and get download URL */
export async function addPageNumbers(fileId: string, position: string): Promise<{ downloadUrl: string }> {
  const res = await fetch(`${API_BASE}/page-numbers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, position }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Page numbering failed' }));
    throw new Error(err.detail || 'Page numbering failed');
  }
  return res.json();
}

export interface SplitPart {
  part: number;
  start: number;
  end: number;
  filename: string;
}

export interface SplitResponse {
  parts: SplitPart[];
  total_pages: number;
}

export async function splitPdf(fileId: string, interval: number): Promise<SplitResponse> {
  const res = await fetch(`${API_BASE}/split`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, interval }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Split failed' }));
    throw new Error(err.detail || 'Split failed');
  }
  return res.json();
}

export async function splitPdfBySize(fileId: string, maxSizeMb: number): Promise<SplitResponse> {
  const res = await fetch(`${API_BASE}/split-by-size`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, max_size_mb: maxSizeMb }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Split by size failed' }));
    throw new Error(err.detail || 'Split by size failed');
  }
  return res.json();
}

/** Get download URL for a specific split PDF file */
export async function getSplitFileUrl(fileId: string): Promise<{ downloadUrl: string }> {
  const res = await fetch(`${API_BASE}/download-split/${encodeURIComponent(fileId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Download failed' }));
    throw new Error(err.detail || 'Download failed');
  }
  return res.json();
}

/** Delete ALL files from cloud storage */
export async function cleanupAllFiles(): Promise<{ deleted: number }> {
  const res = await fetch(`${API_BASE}/cleanup-all`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Cleanup failed' }));
    throw new Error(err.detail || 'Cleanup failed');
  }
  return res.json();
}
