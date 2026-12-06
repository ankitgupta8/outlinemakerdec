import { useCallback } from 'react';
import type { Bookmark } from '../types';

interface BookmarkEditorProps {
  bookmarks: Bookmark[];
  onBookmarksChange: (bookmarks: Bookmark[]) => void;
}

export default function BookmarkEditor({
  bookmarks,
  onBookmarksChange,
}: BookmarkEditorProps) {
  const updateBookmark = useCallback(
    (id: string, field: keyof Bookmark, value: string | number) => {
      onBookmarksChange(
        bookmarks.map((bm) =>
          bm.id === id ? { ...bm, [field]: value } : bm
        )
      );
    },
    [bookmarks, onBookmarksChange]
  );

  const deleteBookmark = useCallback(
    (id: string) => {
      onBookmarksChange(bookmarks.filter((bm) => bm.id !== id));
    },
    [bookmarks, onBookmarksChange]
  );

  const moveBookmark = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const index = bookmarks.findIndex((bm) => bm.id === id);
      if (index === -1) return;
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= bookmarks.length) return;

      const newBookmarks = [...bookmarks];
      [newBookmarks[index], newBookmarks[newIndex]] = [
        newBookmarks[newIndex],
        newBookmarks[index],
      ];
      onBookmarksChange(newBookmarks);
    },
    [bookmarks, onBookmarksChange]
  );

  const changeLevel = useCallback(
    (id: string, delta: number) => {
      const bm = bookmarks.find((b) => b.id === id);
      if (!bm) return;
      const newLevel = Math.max(1, Math.min(6, bm.level + delta));
      updateBookmark(id, 'level', newLevel);
    },
    [bookmarks, updateBookmark]
  );

  const addBookmark = useCallback(() => {
    const newBookmark: Bookmark = {
      id: crypto.randomUUID(),
      title: 'New Bookmark',
      page: 1,
      level: 1,
    };
    onBookmarksChange([...bookmarks, newBookmark]);
  }, [bookmarks, onBookmarksChange]);

  if (bookmarks.length === 0) {
    return (
      <div className="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
          <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
        </svg>
        <div className="empty-state-title">No bookmarks yet</div>
        <div className="empty-state-text">
          Paste your table of contents text on the left and click "Parse with AI" or "Parse CSV" to generate bookmarks.
        </div>
        <button
          className="btn"
          style={{ marginTop: '16px' }}
          onClick={addBookmark}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add manually
        </button>
      </div>
    );
  }

  return (
    <>
      <ul className="bookmark-list">
        {bookmarks.map((bm, index) => (
          <li
            key={bm.id}
            className="bookmark-item"
            style={{ paddingLeft: `${(bm.level - 1) * 24 + 12}px` }}
          >
            {/* Level indicator dots */}
            <div className="bookmark-level-indicator" title={`Level ${bm.level}`}>
              {Array.from({ length: Math.min(bm.level, 4) }).map((_, i) => (
                <span
                  key={i}
                  className={`bookmark-level-dot ${i === bm.level - 1 ? 'active' : ''}`}
                  style={{
                    background:
                      bm.level === 1
                        ? 'var(--accent-violet)'
                        : bm.level === 2
                        ? 'var(--accent-cyan)'
                        : bm.level === 3
                        ? 'var(--color-warning)'
                        : 'var(--text-muted)',
                  }}
                />
              ))}
            </div>

            {/* Level controls */}
            <button
              className="bookmark-level-btn"
              onClick={() => changeLevel(bm.id, -1)}
              disabled={bm.level <= 1}
              title="Decrease level (outdent)"
            >
              ←
            </button>
            <button
              className="bookmark-level-btn"
              onClick={() => changeLevel(bm.id, 1)}
              disabled={bm.level >= 6}
              title="Increase level (indent)"
            >
              →
            </button>

            {/* Title */}
            <input
              className="bookmark-title-input"
              type="text"
              value={bm.title}
              onChange={(e) => updateBookmark(bm.id, 'title', e.target.value)}
              placeholder="Bookmark title"
            />

            {/* Page number */}
            <input
              className="bookmark-page-input"
              type="number"
              min={1}
              value={bm.page}
              onChange={(e) =>
                updateBookmark(bm.id, 'page', parseInt(e.target.value) || 1)
              }
              title="Page number"
            />

            {/* Actions (visible on hover) */}
            <div className="bookmark-actions">
              <button
                className="bookmark-move-btn"
                onClick={() => moveBookmark(bm.id, 'up')}
                disabled={index === 0}
                title="Move up"
              >
                ↑
              </button>
              <button
                className="bookmark-move-btn"
                onClick={() => moveBookmark(bm.id, 'down')}
                disabled={index === bookmarks.length - 1}
                title="Move down"
              >
                ↓
              </button>
              <button
                className="bookmark-delete-btn"
                onClick={() => deleteBookmark(bm.id)}
                title="Delete bookmark"
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="add-bookmark-row" onClick={addBookmark}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        Add bookmark
      </div>
    </>
  );
}
