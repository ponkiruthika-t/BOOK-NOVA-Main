import React, { useState } from 'react';
import {
  Search,
  Bookmark,
  SlidersHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ChevronUp,
  ChevronDown,
  Trash2,
  Edit3,
  Check,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  AlertCircle,
  Loader2,
  Plus,
} from 'lucide-react';

const SIDEBAR_TABS = [
  { key: 'search', label: 'Search Inside Book', icon: Search },
  { key: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { key: 'visual', label: 'Visual Adjustments', icon: SlidersHorizontal },
];

const BOOKMARK_COLORS = [
  { id: 'red', label: 'Red', hex: '#c83e37' },
  { id: 'blue', label: 'Blue', hex: '#2f6fed' },
  { id: 'green', label: 'Green', hex: '#2a8f58' },
];

export function ReaderSidebar({
  book,
  currentPage,
  totalPages,
  hasAccess,
  previewLimit,
  activeTool,
  onSelectTool,
  railCollapsed,
  onToggleRailCollapse,
  // Search props
  searchQuery,
  onChangeSearchQuery,
  searchResults = [],
  activeResultIdx = 0,
  onSelectSearchResult,
  onStepSearchResult,
  onClearSearch,
  searchBusy = false,
  scannedNoText = false,
  sourceType = 'chapters',
  // Bookmarks props
  bookmarks = [],
  onAddBookmark,
  onEditBookmark,
  onDeleteBookmark,
  onJumpToPage,
  bookmarkSaving = false,
  // Visual settings props
  prefs,
  onUpdatePrefs,
  onResetVisuals,
}) {
  const [newBmColor, setNewBmColor] = useState('red');
  const [newBmNote, setNewBmNote] = useState('');
  const [editingBmId, setEditingBmId] = useState(null);
  const [editBmNote, setEditBmNote] = useState('');
  const [editBmColor, setEditBmColor] = useState('red');

  const handleSaveBookmark = async (e) => {
    e.preventDefault();
    const ok = await onAddBookmark?.({
      page_number: currentPage,
      color: newBmColor,
      note: newBmNote.trim(),
    });
    if (ok !== false) {
      setNewBmNote('');
    }
  };

  return (
    <aside
      className={`bn-r-sidebar ${railCollapsed ? 'is-collapsed' : ''}`}
      aria-label="Reading tools sidebar"
    >
      {/* Leftmost Dark Charcoal Icon Rail */}
      <div className="bn-r-rail">
        <button
          type="button"
          className="bn-r-rail-btn bn-r-rail-toggle"
          onClick={onToggleRailCollapse}
          title={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {railCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>

        {!railCollapsed && (
          <div className="bn-r-rail-list" role="tablist" aria-orientation="vertical">
            {SIDEBAR_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTool === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`bn-r-rail-btn ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectTool?.(isSelected ? null : tab.key)}
                  title={tab.label}
                  aria-label={tab.label}
                >
                  <Icon size={18} strokeWidth={1.85} />
                  {tab.key === 'bookmarks' && bookmarks.length > 0 && (
                    <span className="bn-r-rail-count">{bookmarks.length}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Contextual Settings Panel */}
      {!railCollapsed && activeTool && (
        <div className="bn-r-panel" role="region" aria-label={activeTool}>
          <div className="bn-r-panel__head">
            <h2>
              {SIDEBAR_TABS.find((t) => t.key === activeTool)?.label || 'Tools'}
            </h2>
            <button
              type="button"
              className="bn-r-icon-close"
              onClick={() => onSelectTool?.(null)}
              aria-label="Close panel"
            >
              <X size={16} />
            </button>
          </div>

          <div className="bn-r-panel__body">
            {/* 1. SEARCH INSIDE BOOK */}
            {activeTool === 'search' && (
              <div className="bn-r-stack">
                <div className="bn-r-search-box">
                  <Search size={15} className="bn-r-search-icon" />
                  <input
                    type="search"
                    placeholder="Search words or phrases..."
                    value={searchQuery}
                    onChange={(e) => onChangeSearchQuery?.(e.target.value)}
                    aria-label="Search inside book"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="bn-r-clear-btn"
                      onClick={onClearSearch}
                      aria-label="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {sourceType === 'external' || sourceType === 'none' ? (
                  <p className="bn-r-muted">
                    Search inside book requires locally indexed chapters, EPUB text, or PDF text.
                  </p>
                ) : searchBusy ? (
                  <div className="bn-r-note-box">
                    <Loader2 size={15} className="bn-chk-spinner" />
                    <span>Indexing actual manuscript pages for search...</span>
                  </div>
                ) : scannedNoText ? (
                  <div className="bn-r-note-box is-warn">
                    <AlertCircle size={15} />
                    <span>
                      This scanned PDF has no selectable embedded text layer. Search requires OCR text extraction.
                    </span>
                  </div>
                ) : searchQuery.trim() ? (
                  <>
                    <div className="bn-r-search-meta">
                      <span>
                        {searchResults.length === 0
                          ? 'No matching passages found'
                          : `${searchResults.length} page match${
                              searchResults.length === 1 ? '' : 'es'
                            }`}
                      </span>
                      {searchResults.length > 0 && (
                        <div className="bn-r-search-nav">
                          <span>
                            {activeResultIdx + 1}/{searchResults.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => onStepSearchResult?.(-1)}
                            aria-label="Previous search result"
                          >
                            <ChevronUp size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStepSearchResult?.(1)}
                            aria-label="Next search result"
                          >
                            <ChevronDown size={15} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="bn-r-results-list">
                      {searchResults.map((res, idx) => (
                        <button
                          key={`${res.pageNumber}-${idx}`}
                          type="button"
                          className={`bn-r-result-item ${
                            idx === activeResultIdx ? 'is-active' : ''
                          }`}
                          onClick={() => onSelectSearchResult?.(res, idx)}
                        >
                          <div className="bn-r-result-top">
                            <strong>Page {res.pageNumber}</strong>
                            <span>
                              {res.matchCount} hit{res.matchCount > 1 ? 's' : ''}
                            </span>
                          </div>
                          <p>{res.snippet}</p>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="bn-r-muted">
                    Search across all {hasAccess ? totalPages : previewLimit} available pages of{' '}
                    <strong>{book.title}</strong>. Matching phrases highlight directly on the book pages.
                  </p>
                )}
              </div>
            )}

            {/* 2. BOOKMARKS */}
            {activeTool === 'bookmarks' && (
              <div className="bn-r-stack">
                <form className="bn-r-bm-form" onSubmit={handleSaveBookmark}>
                  <div className="bn-r-bm-head">
                    <span>Save Current Page ({currentPage})</span>
                    <div className="bn-r-bm-colors">
                      {BOOKMARK_COLORS.map((clr) => (
                        <button
                          key={clr.id}
                          type="button"
                          className={`bn-r-color-dot ${
                            newBmColor === clr.id ? 'is-selected' : ''
                          }`}
                          style={{ backgroundColor: clr.hex }}
                          onClick={() => setNewBmColor(clr.id)}
                          aria-label={`${clr.label} bookmark color`}
                          title={clr.label}
                        />
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Optional reading note for this page..."
                    value={newBmNote}
                    onChange={(e) => setNewBmNote(e.target.value)}
                  />

                  <button
                    type="submit"
                    className="bn-r-primary-btn"
                    disabled={bookmarkSaving}
                  >
                    <Plus size={14} />
                    <span>{bookmarkSaving ? 'Saving...' : 'Add Bookmark'}</span>
                  </button>
                </form>

                <div className="bn-r-bm-list">
                  {bookmarks.length === 0 ? (
                    <p className="bn-r-muted">
                      No bookmarks saved for this book yet. Click Add Bookmark above to save Page{' '}
                      {currentPage}.
                    </p>
                  ) : (
                    bookmarks.map((bm) => {
                      const isEditing = editingBmId === bm.id;
                      const dotColor =
                        BOOKMARK_COLORS.find((c) => c.id === bm.color)?.hex || '#c83e37';
                      return (
                        <div key={bm.id} className="bn-r-bm-card">
                          <div className="bn-r-bm-card__top">
                            <button
                              type="button"
                              className="bn-r-bm-jump"
                              onClick={() => onJumpToPage?.(bm.page_number)}
                            >
                              <span
                                className="bn-r-bm-flag"
                                style={{ backgroundColor: dotColor }}
                              />
                              <strong>Page {bm.page_number}</strong>
                            </button>

                            <div className="bn-r-bm-actions">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBmId(bm.id);
                                  setEditBmNote(bm.note || '');
                                  setEditBmColor(bm.color || 'red');
                                }}
                                aria-label="Edit bookmark"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBookmark?.(bm.id)}
                                aria-label="Delete bookmark"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="bn-r-bm-edit">
                              <div className="bn-r-bm-colors">
                                {BOOKMARK_COLORS.map((clr) => (
                                  <button
                                    key={clr.id}
                                    type="button"
                                    className={`bn-r-color-dot ${
                                      editBmColor === clr.id ? 'is-selected' : ''
                                    }`}
                                    style={{ backgroundColor: clr.hex }}
                                    onClick={() => setEditBmColor(clr.id)}
                                    aria-label={`Set ${clr.label}`}
                                  />
                                ))}
                              </div>
                              <textarea
                                rows={2}
                                value={editBmNote}
                                onChange={(e) => setEditBmNote(e.target.value)}
                              />
                              <div className="bn-r-bm-edit-btns">
                                <button
                                  type="button"
                                  className="bn-r-ghost-btn"
                                  onClick={() => setEditingBmId(null)}
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  className="bn-r-primary-btn"
                                  onClick={async () => {
                                    await onEditBookmark?.(bm.id, {
                                      note: editBmNote.trim(),
                                      color: editBmColor,
                                    });
                                    setEditingBmId(null);
                                  }}
                                >
                                  <Check size={13} />
                                  <span>Save</span>
                                </button>
                              </div>
                            </div>
                          ) : bm.note ? (
                            <p className="bn-r-bm-note">{bm.note}</p>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* 3. VISUAL ADJUSTMENTS */}
            {activeTool === 'visual' && prefs && (
              <div className="bn-r-stack">
                {/* Brightness */}
                <div className="bn-r-ctrl-card">
                  <label className="bn-r-switch-row">
                    <span>Brightness</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.brightness_enabled)}
                      onChange={(e) =>
                        onUpdatePrefs?.({ brightness_enabled: e.target.checked })
                      }
                    />
                  </label>
                  <div className="bn-r-slider-row">
                    <input
                      type="range"
                      min="50"
                      max="150"
                      value={prefs.brightness_level}
                      disabled={!prefs.brightness_enabled}
                      onChange={(e) =>
                        onUpdatePrefs?.({
                          brightness_enabled: true,
                          brightness_level: Number(e.target.value),
                        })
                      }
                      aria-label="Brightness level"
                    />
                    <span>{prefs.brightness_level}%</span>
                  </div>
                </div>

                {/* Contrast */}
                <div className="bn-r-ctrl-card">
                  <label className="bn-r-switch-row">
                    <span>Contrast</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.contrast_enabled)}
                      onChange={(e) =>
                        onUpdatePrefs?.({ contrast_enabled: e.target.checked })
                      }
                    />
                  </label>
                  <div className="bn-r-slider-row">
                    <input
                      type="range"
                      min="50"
                      max="170"
                      value={prefs.contrast_level}
                      disabled={!prefs.contrast_enabled}
                      onChange={(e) =>
                        onUpdatePrefs?.({
                          contrast_enabled: true,
                          contrast_level: Number(e.target.value),
                        })
                      }
                      aria-label="Contrast level"
                    />
                    <span>{prefs.contrast_level}%</span>
                  </div>
                </div>

                {/* Invert Colors / Dark Mode */}
                <div className="bn-r-ctrl-card">
                  <label className="bn-r-switch-row">
                    <span>Invert Colors (Dark Mode)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.invert_colors)}
                      onChange={(e) =>
                        onUpdatePrefs?.({ invert_colors: e.target.checked })
                      }
                    />
                  </label>
                </div>

                {/* Grayscale */}
                <div className="bn-r-ctrl-card">
                  <label className="bn-r-switch-row">
                    <span>Convert to Grayscale</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.grayscale)}
                      onChange={(e) =>
                        onUpdatePrefs?.({ grayscale: e.target.checked })
                      }
                    />
                  </label>
                </div>

                {/* Zoom */}
                <div className="bn-r-ctrl-card">
                  <div className="bn-r-switch-row" style={{ marginBottom: 8 }}>
                    <span>Page Zoom</span>
                    <strong>{prefs.zoom_scale}%</strong>
                  </div>
                  <div className="bn-r-zoom-row">
                    <button
                      type="button"
                      className="bn-r-ghost-btn"
                      onClick={() =>
                        onUpdatePrefs?.({
                          zoom_scale: Math.max(60, prefs.zoom_scale - 10),
                        })
                      }
                      aria-label="Zoom out"
                    >
                      <ZoomOut size={14} />
                      <span>Zoom Out</span>
                    </button>
                    <button
                      type="button"
                      className="bn-r-ghost-btn"
                      onClick={() => onUpdatePrefs?.({ zoom_scale: 100 })}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      className="bn-r-ghost-btn"
                      onClick={() =>
                        onUpdatePrefs?.({
                          zoom_scale: Math.min(160, prefs.zoom_scale + 10),
                        })
                      }
                      aria-label="Zoom in"
                    >
                      <ZoomIn size={14} />
                      <span>Zoom In</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="bn-r-reset-all-btn"
                  onClick={onResetVisuals}
                >
                  <RotateCcw size={14} />
                  <span>Reset All Adjustments</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
