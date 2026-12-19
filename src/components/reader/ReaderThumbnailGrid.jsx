import React, { useEffect, useRef } from 'react';
import { Lock, Bookmark, X } from 'lucide-react';

function PdfThumbCanvas({ pageNumber, pdfEngine }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!pdfEngine || !canvasRef.current) return;
    pdfEngine.renderPageToCanvas(pageNumber, canvasRef.current, 150).catch(() => {});
  }, [pdfEngine, pageNumber]);

  return <canvas ref={canvasRef} className="bn-r-thumb-canvas" />;
}

export function ReaderThumbnailGrid({
  open,
  pagesIndex = [],
  pagesByNum,
  bookmarksByPage,
  currentPage,
  sourceType,
  pdfEngine,
  hasAccess,
  onSelectPage,
  onClose,
}) {
  if (!open) return null;

  return (
    <div
      className="bn-r-thumb-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Page thumbnails grid"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bn-r-thumb-drawer">
        <header className="bn-r-thumb-head">
          <div>
            <h3>Page Overview</h3>
            <span>
              {pagesIndex.length} total pages
              {!hasAccess ? ' · Free preview pages shown' : ''}
            </span>
          </div>
          <button
            type="button"
            className="bn-r-icon-close"
            onClick={onClose}
            aria-label="Close thumbnail grid"
          >
            <X size={18} />
          </button>
        </header>

        <div className="bn-r-thumb-grid">
          {pagesIndex.map((entry) => {
            const pNum = entry.page_number;
            const isActive = pNum === currentPage;
            const isLocked = Boolean(entry.locked);
            const pageData = pagesByNum.get(pNum);
            const bm = (bookmarksByPage.get(pNum) || [])[0];
            const snippet = (pageData?.paragraphs || [])[0] || entry.chapter_title || '';

            return (
              <button
                key={pNum}
                type="button"
                className={`bn-r-thumb-card ${isActive ? 'is-active' : ''} ${
                  isLocked ? 'is-locked' : ''
                }`}
                onClick={() => {
                  onClose?.();
                  onSelectPage?.(pNum);
                }}
              >
                <div
                  className={`bn-r-thumb-preview ${
                    isLocked ? 'is-limited-thumb' : ''
                  }`}
                >
                  {bm && (
                    <span
                      className="bn-r-thumb-bm"
                      style={{
                        color:
                          bm.color === 'blue'
                            ? '#2f6fed'
                            : bm.color === 'green'
                            ? '#2a8f58'
                            : '#c83e37',
                      }}
                    >
                      <Bookmark size={14} fill="currentColor" />
                    </span>
                  )}

                  {isLocked ? (
                    <div className="bn-r-thumb-lock">
                      <strong>Limited preview</strong>
                      <span>Some pages are omitted.</span>
                    </div>
                  ) : sourceType === 'pdf' && pdfEngine ? (
                    <PdfThumbCanvas pageNumber={pNum} pdfEngine={pdfEngine} />
                  ) : (
                    <div className="bn-r-thumb-paper">
                      <strong>{entry.chapter_title || `Page ${pNum}`}</strong>
                      <p>{snippet}</p>
                    </div>
                  )}
                </div>

                <div className="bn-r-thumb-foot">
                  <span>Page {pNum}</span>
                  {isLocked && <Lock size={12} />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
