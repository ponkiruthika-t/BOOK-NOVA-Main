import React, { useEffect, useRef, useState } from 'react';
import { Lock, BookOpen } from 'lucide-react';
import { splitSearchMatches } from '../../utils/readerDocumentLoaders';

const BOOKMARK_COLOR_HEX = {
  red: '#c83e37',
  blue: '#2f6fed',
  green: '#2a8f58',
};

function PdfCanvasView({ pageNumber, pdfEngine, renderWidth = 440 }) {
  const canvasRef = useRef(null);
  const [rendering, setRendering] = useState(true);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!pdfEngine || !canvasRef.current) return undefined;
    setRendering(true);
    setRenderError(false);

    pdfEngine
      .renderPageToCanvas(pageNumber, canvasRef.current, renderWidth)
      .then(() => {
        if (active) setRendering(false);
      })
      .catch(() => {
        if (active) {
          setRendering(false);
          setRenderError(true);
        }
      });

    return () => {
      active = false;
    };
  }, [pdfEngine, pageNumber, renderWidth]);

  return (
    <div className="bn-book-pdf-wrap">
      {rendering && (
        <div className="bn-book-pdf-loading">Rendering page {pageNumber}...</div>
      )}
      {renderError ? (
        <div className="bn-book-pdf-loading">
          Unable to render PDF page {pageNumber}.
        </div>
      ) : (
        <canvas ref={canvasRef} className="bn-book-pdf-canvas" />
      )}
    </div>
  );
}

/**
 * Physical Book Leaf rendered inside React PageFlip (HTMLFlipBook).
 * Renders authentic physical-book leaves:
 * - Closed Front Cover (with right-side page thickness edges & "Click to Open")
 * - Inside Publication / Contents Page
 * - Formal Printed Title Page
 * - Genuine Printed Book Pages (full-bleed PDF scans OR printed serif prose)
 * - Muted Dark-Grey "Limited preview" Omitted Pages (matching Screenshot 4)
 * - Back Cover (with left-side page thickness edges)
 */
export const BookSpreadPage = React.memo(
  React.forwardRef(function BookSpreadPage(
    {
      leafType = 'page', // 'cover-front' | 'inside-publication' | 'title-page' | 'page' | 'limited-preview' | 'flyleaf' | 'cover-back'
      pageData,
      leafIndex,
      viewMode = 'double',
      book,
      readerMeta = {},
      sourceType,
      pdfEngine,
      renderWidth,
      bookmarks = [],
      searchQuery = '',
      activeMatchPage = null,
      visualFilterStyle = {},
      isInvertMode = false,
      onClickPageSide,
      onOpenCover,
      onToggleQuickBookmark,
      onJumpToPage,
      onUnlockBook,
      hasAccess = false,
      previewLimit = 2,
      chapterNavItems = [],
      coverFallbackPdfPage = 1,
    },
    ref
  ) {
    // Under HTMLFlipBook with showCover=true:
    // leafIndex 0 = hard Front Cover
    // odd leafIndex (1,3,5...) = Left page of spread
    // even leafIndex (2,4,6...) = Right page of spread (until back cover)
    const isLeftSpreadPage = leafIndex > 0 && leafIndex % 2 === 1;
    const sideClass =
      leafType === 'cover-front'
        ? 'is-front-cover-leaf'
        : leafType === 'cover-back'
        ? 'is-back-cover-leaf'
        : isLeftSpreadPage
        ? 'is-left-page'
        : 'is-right-page';

    const coverImageUrl = readerMeta.cover_image || book.coverImage || '';
    const backCoverImageUrl =
      readerMeta.back_cover_image || book.backCoverImage || book.back_cover_image || '';
    const publisherLabel = readerMeta.publisher || book.publisher || 'BookNova Press';
    const editionLabel = readerMeta.edition || book.edition || '';
    const yearLabel = readerMeta.year || book.year || '';
    const isbnLabel = readerMeta.isbn || book.isbn || '';
    const copyrightText = readerMeta.front_matter?.copyright_text || '';
    const insideNote = readerMeta.front_matter?.inside_note || '';
    const descriptionText = readerMeta.description || book.description || '';

    const handleSurfaceClick = (e) => {
      if (e.target.closest('button, a, input, .bn-page-bookmark-ribbon')) return;
      const selText = window.getSelection?.()?.toString()?.trim();
      if (selText) return;
      if (leafType === 'cover-front') {
        onOpenCover?.();
        return;
      }
      if (viewMode === 'single') {
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        onClickPageSide?.(leafIndex, relX < rect.width * 0.36 ? 'prev' : 'next');
        return;
      }
      onClickPageSide?.(leafIndex, isLeftSpreadPage ? 'prev' : 'next');
    };

    // 1. CLOSED FRONT COVER (Tall Portrait Hardcover Proportions)
    if (leafType === 'cover-front') {
      return (
        <div
          ref={ref}
          className={`bn-physical-leaf ${sideClass} ${
            isInvertMode ? 'is-inverted-paper' : ''
          }`}
          data-density="hard"
          onClick={handleSurfaceClick}
          role="button"
          tabIndex={0}
          aria-label={`Open book: ${book.title}`}
        >
          <div className="bn-cover-unit">
            <div className="bn-cover-shell" style={visualFilterStyle}>
              <div className="bn-cover-hinge-shadow" aria-hidden="true" />
              {coverImageUrl ? (
                <img
                  src={coverImageUrl}
                  alt={`${book.title} front cover`}
                  className="bn-cover-artwork"
                  referrerPolicy="no-referrer"
                />
              ) : sourceType === 'pdf' && pdfEngine ? (
                <div className="bn-cover-pdf-wrap">
                  <PdfCanvasView
                    pageNumber={coverFallbackPdfPage}
                    pdfEngine={pdfEngine}
                    renderWidth={renderWidth}
                  />
                </div>
              ) : (
                <div className="bn-cover-fallback-plate">
                  <span className="bn-cover-fallback-author">{book.author}</span>
                  <h2 className="bn-cover-fallback-title">{book.title}</h2>
                  <span className="bn-cover-fallback-pub">{publisherLabel}</span>
                </div>
              )}

              <button
                type="button"
                className="bn-click-to-open-pill"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCover?.();
                }}
              >
                <BookOpen size={14} />
                <span>Click to Open</span>
              </button>
            </div>
            {/* Right-side stacked paper edges showing realistic book thickness */}
            <div className="bn-cover-edge-stack is-right" aria-hidden="true" />
          </div>
        </div>
      );
    }

    // 2. CLOSED BACK COVER
    if (leafType === 'cover-back') {
      return (
        <div
          ref={ref}
          className={`bn-physical-leaf ${sideClass} ${
            isInvertMode ? 'is-inverted-paper' : ''
          }`}
          data-density="hard"
          onClick={handleSurfaceClick}
        >
          <div className="bn-cover-unit">
            {/* Left-side stacked paper edges matching Back Cover */}
            <div className="bn-cover-edge-stack is-left" aria-hidden="true" />
            <div className="bn-back-cover-shell" style={visualFilterStyle}>
            {backCoverImageUrl ? (
              <img
                src={backCoverImageUrl}
                alt={`${book.title} back cover`}
                className="bn-cover-artwork"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="bn-back-cover-editorial"
                style={{
                  background: `linear-gradient(165deg, ${
                    book.palette?.bgTop || '#173226'
                  } 0%, ${book.palette?.bgBottom || '#0e2118'} 100%)`,
                }}
              >
                <div className="bn-back-cover-top">
                  {coverImageUrl && (
                    <img
                      src={coverImageUrl}
                      alt=""
                      className="bn-back-cover-thumb"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div>
                    <span className="bn-back-cover-kicker">{book.category || editionLabel}</span>
                    <h3>{book.title}</h3>
                    <p className="bn-back-cover-by">by {book.author}</p>
                  </div>
                </div>

                <p className="bn-back-cover-blurb">{descriptionText}</p>

                <div className="bn-back-cover-bottom">
                  <div className="bn-back-cover-imprint">
                    <strong>{publisherLabel}</strong>
                    {editionLabel && <span>{editionLabel}</span>}
                  </div>
                  {isbnLabel && (
                    <div className="bn-back-cover-isbn-box">
                      <span>ISBN {isbnLabel}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      );
    }

    // 3. RESTRICTED / LIMITED PREVIEW LEAF (Matches Screenshot 3 Reference)
    if (leafType === 'limited-preview') {
      return (
        <div
          ref={ref}
          className={`bn-physical-leaf ${sideClass} is-limited-preview-leaf`}
          data-density="soft"
          onClick={handleSurfaceClick}
        >
          <div className="bn-limited-paper">
            <div className="bn-limited-top">
              <h3 className="bn-limited-heading">Limited preview</h3>
              <p className="bn-limited-sub">Some pages are omitted.</p>
            </div>

            <button
              type="button"
              className="bn-limited-center-box"
              onClick={(e) => {
                e.stopPropagation();
                onUnlockBook?.(book);
              }}
              title="Purchase or unlock full edition"
            >
              <span>
                Use your account or purchase this book
                <br />
                to gain access to all pages.
              </span>
            </button>

            <div className="bn-limited-foot">
              <button
                type="button"
                className="bn-limited-back-link"
                onClick={(e) => {
                  e.stopPropagation();
                  onJumpToPage?.(previewLimit);
                }}
              >
                Return to Page {previewLimit}
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 4. CLEAN INSIDE FLYLEAF / ENDPAPER (only used for even parity before Back Cover)
    if (leafType === 'flyleaf') {
      return (
        <div
          ref={ref}
          className={`bn-physical-leaf ${sideClass} ${
            isInvertMode ? 'is-inverted-paper' : ''
          }`}
          data-density="soft"
          onClick={handleSurfaceClick}
        >
          <div className="bn-physical-leaf__paper is-flyleaf" style={visualFilterStyle} />
        </div>
      );
    }

    // 5. INSIDE PUBLICATION INFO + CONTENTS FOLIO (Screenshot 2 & 3 Left Page)
    if (leafType === 'inside-publication') {
      return (
        <div
          ref={ref}
          className={`bn-physical-leaf ${sideClass} ${
            isInvertMode ? 'is-inverted-paper' : ''
          }`}
          data-density="soft"
          onClick={handleSurfaceClick}
        >
          <div className="bn-physical-leaf__paper is-frontmatter" style={visualFilterStyle}>
            <div className="bn-frontmatter-wrap">
              {insideNote && (
                <p className="bn-frontmatter-note">{insideNote}</p>
              )}

              {chapterNavItems.length > 0 && (
                <div className="bn-frontmatter-contents">
                  <h4>Contents</h4>
                  <ul>
                    {chapterNavItems.map((ch) => {
                      const locked = !hasAccess && ch.pageNumber > previewLimit;
                      return (
                        <li key={`${ch.title}-${ch.pageNumber}`}>
                          <button
                            type="button"
                            className={`bn-fm-ch-btn ${locked ? 'is-locked' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToPage?.(ch.pageNumber);
                            }}
                          >
                            <span>{ch.title}</span>
                            <small>
                              {locked ? <Lock size={11} /> : `p. ${ch.pageNumber}`}
                            </small>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="bn-frontmatter-colophon-box">
                <strong>{book.title}</strong>
                <span>By {book.author}</span>
                <span>
                  Published by {publisherLabel}
                  {yearLabel ? ` (${yearLabel})` : ''}
                </span>
                {editionLabel && <span>{editionLabel}</span>}
                {isbnLabel && <span>ISBN-13: {isbnLabel}</span>}
                {copyrightText && <p className="bn-fm-copy">{copyrightText}</p>}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 6. FORMAL TITLE PAGE (Screenshot 3 Right Page)
    if (leafType === 'title-page') {
      return (
        <div
          ref={ref}
          className={`bn-physical-leaf ${sideClass} ${
            isInvertMode ? 'is-inverted-paper' : ''
          }`}
          data-density="soft"
          onClick={handleSurfaceClick}
        >
          <div className="bn-physical-leaf__paper is-title-folio" style={visualFilterStyle}>
            <div className="bn-title-folio">
              <span className="bn-title-folio__author">{book.author}</span>
              <h2 className="bn-title-folio__title">{book.title}</h2>
              {book.category && (
                <span className="bn-title-folio__edition">
                  {editionLabel || book.category}
                </span>
              )}
              <div className="bn-title-folio__imprint">
                <strong>{publisherLabel}</strong>
                {yearLabel && <span>{yearLabel}</span>}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 7. ACTUAL PRINTED BOOK PAGE (Original Scanned PDF OR Printed Serif Prose)
    const pageNum = pageData?.page_number || leafIndex;
    const paragraphs = pageData?.paragraphs || [];
    const showChapterHeading = Boolean(pageData?.chapter_title && pageData?.isChapterStart);
    const primaryBookmark = bookmarks[0] || null;
    const isSearchHighlighted =
      Boolean(searchQuery.trim()) && pageNum === activeMatchPage;
    const isPdfPage = sourceType === 'pdf' && pdfEngine;

    return (
      <div
        ref={ref}
        className={`bn-physical-leaf ${sideClass} ${
          isPdfPage ? 'is-pdf-leaf' : ''
        } ${isInvertMode ? 'is-inverted-paper' : ''} ${
          isSearchHighlighted ? 'is-search-active' : ''
        }`}
        data-density="soft"
        onClick={handleSurfaceClick}
      >
        {primaryBookmark && (
          <button
            type="button"
            className="bn-page-bookmark-ribbon"
            style={{
              backgroundColor:
                BOOKMARK_COLOR_HEX[primaryBookmark.color] || BOOKMARK_COLOR_HEX.red,
            }}
            title={
              primaryBookmark.note
                ? `Bookmark (Page ${pageNum}): ${primaryBookmark.note}`
                : `Bookmarked Page ${pageNum}`
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleQuickBookmark?.(pageNum);
            }}
          />
        )}

        <div
          className={`bn-physical-leaf__paper ${isPdfPage ? 'is-pdf-paper' : ''}`}
          style={visualFilterStyle}
        >
          {isPdfPage ? (
            /* Preserve exact original PDF scans & formatting edge-to-edge without adding synthetic headers */
            <PdfCanvasView
              pageNumber={pageNum}
              pdfEngine={pdfEngine}
              renderWidth={renderWidth}
            />
          ) : (
            <>
              <header className="bn-physical-leaf__header">
                {isLeftSpreadPage ? (
                  <>
                    <span className="bn-physical-leaf__page-num is-left">{pageNum}</span>
                    <span className="bn-physical-leaf__running-meta">{book.author}</span>
                    <span aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span aria-hidden="true" />
                    <span className="bn-physical-leaf__running-title">{book.title}</span>
                    <span className="bn-physical-leaf__page-num is-right">{pageNum}</span>
                  </>
                )}
              </header>

              <div className="bn-physical-leaf__content">
                <div className="bn-physical-prose">
                  {showChapterHeading && (
                    <h2 className="bn-physical-chapter-title">
                      {pageData.chapter_title}
                    </h2>
                  )}
                  {paragraphs.length === 0 ? (
                    <p className="bn-physical-empty-page">
                      Page {pageNum} contains no readable text content.
                    </p>
                  ) : (
                    paragraphs.map((para, pIdx) => {
                      const fragments = splitSearchMatches(para, searchQuery);
                      return (
                        <p
                          key={`${pageNum}-${pIdx}`}
                          className={
                            showChapterHeading && pIdx === 0
                              ? 'bn-physical-para is-opening'
                              : 'bn-physical-para'
                          }
                        >
                          {fragments.map((frag, fIdx) =>
                            frag.match ? (
                              <mark key={fIdx} className="bn-reader-highlight">
                                {frag.text}
                              </mark>
                            ) : (
                              <React.Fragment key={fIdx}>{frag.text}</React.Fragment>
                            )
                          )}
                        </p>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  })
);
