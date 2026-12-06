/** A single bookmark/outline entry */
export interface Bookmark {
  id: string;
  title: string;
  page: number;
  level: number;
}

/** Response from PDF upload */
export interface UploadResponse {
  file_id: string;
  filename: string;
  page_count: number;
}

/** Response from TOC text parsing */
export interface ParseTextResponse {
  bookmarks: Omit<Bookmark, 'id'>[];
}

/** AI model configuration */
export interface AIModel {
  id: string;
  name: string;
}

/** App state for the current session */
export interface AppState {
  fileId: string | null;
  filename: string | null;
  pageCount: number;
  bookmarks: Bookmark[];
  pageOffset: number;
  isLoading: boolean;
  loadingMessage: string;
}
