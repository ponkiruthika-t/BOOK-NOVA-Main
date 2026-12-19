import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import HTMLFlipBook from 'react-pageflip';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Package,
  AlertCircle,
  ExternalLink,
  Loader2,
  BookX,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { hasMockAuthSession } from '../services/tokenStorage';
import {
  fetchBookReaderContent,
  saveBookReadingProgress,
  createBookBookmark,
  updateBookBookmark,
  deleteBookBookmark,
  saveReaderPreferences,
  isStoreBackendReady,
} from '../services/storeApi';
import {
  DEFAULT_READER_PREFS,
  readLocalPreferences,
  writeLocalPreferences,
  readLocalBookmarks,
  writeLocalBookmarks,
  paginateChapters,
  buildFallbackChaptersForBook,
  extractEpubPages,
  loadPdfReaderEngine,
  searchAuthorizedPages,
  resolveSpeechVoice,
  resolveTtsAccentOption,
  splitTextIntoSpeechChunks,
  getBookFallbackBinding,
  sampleCoverBindingPalette,
} from '../utils/readerDocumentLoaders';
import { downloadBookEdition } from '../utils/downloadEdition';
import { BookSpreadPage } from './reader/BookSpreadPage';
import { ReaderSidebar } from './reader/ReaderSidebar';
import { ReaderBottomToolbar } from './reader/ReaderBottomToolbar';
import { ReaderThumbnailGrid } from './reader/ReaderThumbnailGrid';
import '../styles/ReaderPage.css';

/**
 * Full-Screen Realistic Physical Book Digital Reader
 * Visual sequence matches physical book reading:
 * 1. Closed Front Cover centered on dark desk with page thickness edges & "Click to Open"
 * 2. Smooth 3D hardcover opening animation into two-page spread
 * 3. Inside Publication Info & Contents + Formal Title Page (chapters/EPUB) or native scanned PDF sheets
 * 4. Original printed book pages (edge-to-edge PDF scans OR serif book typography)
 * 5. Muted dark-grey "Limited preview / Some pages are omitted." spread for locked premium books
 * 6. Closed Back Cover centered with left page stack for unlocked / free editions
 */
export function ReaderPage({
  book,
  initialChapter = 0,
  initialPage = null,
  user = null,
  onBack,
  onAddToBag,
  onBuyNow,
  onProgressUpdated,
}) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const flipBookRef = useRef(null);
  const prefSyncTimerRef = useRef(null);
  const closeExitTimerRef = useRef(null);
  const activeLeafRef = useRef(0);

  const [readerData, setReaderData] = useState(null);
  const [epubMeta, setEpubMeta] = useState({});
  const [sourceType, setSourceType] = useState('chapters'); // 'pdf' | 'epub' | 'chapters' | 'external' | 'none'
  const [pages, setPages] = useState([]);
  const [pagesIndex, setPagesIndex] = useState([]);
  const [pdfEngine, setPdfEngine] = useState(null);
  const [scannedNoText, setScannedNoText] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [currentPageNum, setCurrentPageNum] = useState(1);
  const [flipStartIndex, setFlipStartIndex] = useState(0);
  const [activeLeafIndex, setActiveLeafIndex] = useState(0);
  const [cradleOffsetMode, setCradleOffsetMode] = useState('front'); // 'front' | 'open' | 'back'
  const [showingGateSpread, setShowingGateSpread] = useState(false);

  // Layout & Responsive Book Dimensions
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [stageDims, setStageDims] = useState({ width: 960, height: 660 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Left Collapsible Charcoal Sidebar, Overlay HUD Controls & Active Tool Panel
  const [controlsVisible, setControlsVisible] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const [thumbnailOpen, setThumbnailOpen] = useState(false);

  // Bookmarks & Persisted Reader Preferences
  const [bookmarks, setBookmarks] = useState([]);
  const [bookmarkSaving, setBookmarkSaving] = useState(false);
  const [prefs, setPrefs] = useState(() => ({
    ...readLocalPreferences(user),
    zoom_scale: 100,
  }));
  const [bindingColors, setBindingColors] = useState(() =>
    getBookFallbackBinding(book, null)
  );

  // Search Inside Book State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeResultIdx, setActiveResultIdx] = useState(0);

  // Read Aloud SpeechSynthesis State (speed + regional accents)
  const ttsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';
  const [ttsStatus, setTtsStatus] = useState('idle'); // 'idle' | 'playing' | 'paused'
  const [availableVoices, setAvailableVoices] = useState([]);
  const ttsSessionRef = useRef(0);
  const ttsChunksRef = useRef([]);
  const ttsChunkIdxRef = useRef(0);
  const ttsStatusRef = useRef('idle');
  ttsStatusRef.current = ttsStatus;

  const hasAccess = Boolean(readerData?.has_access || readerData?.is_free);
  const previewLimit = readerData?.preview_limit || 2;
  const totalPages = readerData?.total_pages || Math.max(1, pages.length);
  const canDownload = Boolean(readerData?.can_download);
  const externalUrl = readerData?.external_reading_url || book?.externalReadingUrl || '';
  const effectiveViewMode = isMobileViewport ? 'single' : prefs.view_mode || 'double';

  activeLeafRef.current = activeLeafIndex;

  // Responsive viewport listener + ResizeObserver for realistic open book proportions
  useEffect(() => {
    const onResize = () => {
      setIsMobileViewport(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 120 && height > 120) {
          setStageDims({ width, height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load installed browser SpeechSynthesis voices & keep in sync on async load
  useEffect(() => {
    if (!ttsSupported) return undefined;
    const synth = window.speechSynthesis;
    const syncVoices = () => {
      try {
        const list = synth.getVoices?.() || [];
        if (list.length > 0) setAvailableVoices(list);
      } catch {
        // Ignore unavailable voices error
      }
    };
    syncVoices();
    synth.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', syncVoices);
      ttsSessionRef.current += 1;
      synth.cancel();
    };
  }, [ttsSupported]);

  // Load book metadata, real content source (PDF / EPUB / Chapters / External), bookmarks & prefs
  const loadBookContent = useCallback(async () => {
    if (!book?.id) return;
    setLoading(true);
    setLoadError('');
    setScannedNoText(false);
    setShowingGateSpread(false);
    setEpubMeta({});
    setSearchQuery('');
    setActiveResultIdx(0);

    let activePdfEngine = null;

    const computeResumeTarget = (
      resolvedHasAccess,
      resolvedPreviewLimit,
      resolvedTotal,
      idxList,
      lastSavedPage
    ) => {
      if (initialPage && initialPage > 1) {
        if (resolvedHasAccess || initialPage <= resolvedPreviewLimit) {
          return {
            openDirectly: true,
            pageNum: Math.min(initialPage, Math.max(1, resolvedTotal)),
          };
        }
        return { openDirectly: true, pageNum: resolvedPreviewLimit || 1 };
      }
      if (initialChapter > 0 && Array.isArray(idxList)) {
        const chEntry = idxList.find((p) => p.chapter_index === initialChapter);
        if (chEntry) {
          return {
            openDirectly: true,
            pageNum:
              resolvedHasAccess || !chEntry.locked
                ? chEntry.page_number
                : resolvedPreviewLimit || 1,
          };
        }
      }
      if (resolvedHasAccess && lastSavedPage > 1) {
        return {
          openDirectly: true,
          pageNum: Math.min(lastSavedPage, Math.max(1, resolvedTotal)),
        };
      }
      return { openDirectly: false, pageNum: 1 };
    };

    try {
      let data = null;
      if (isStoreBackendReady()) {
        try {
          data = await fetchBookReaderContent(book.id);
        } catch (err) {
          if (!hasMockAuthSession() && err?.response?.status !== 404) {
            throw err;
          }
        }
      }

      if (data) {
        setReaderData(data);

        if (user && Array.isArray(data.bookmarks)) {
          setBookmarks(data.bookmarks);
          writeLocalBookmarks(user, book.id, data.bookmarks);
        } else {
          setBookmarks(readLocalBookmarks(user, book.id));
        }

        if (user && data.preferences) {
          const localPrefs = readLocalPreferences(user);
          const mergedPrefs = {
            ...DEFAULT_READER_PREFS,
            ...localPrefs,
            ...data.preferences,
            zoom_scale: 100,
          };
          setPrefs(mergedPrefs);
          writeLocalPreferences(user, mergedPrefs);
        } else {
          const fallbackPrefs = {
            ...readLocalPreferences(user),
            zoom_scale: 100,
          };
          setPrefs(fallbackPrefs);
        }

        const resolvedType = data.source_type || 'chapters';
        setSourceType(resolvedType);
        const resolvedAccess = Boolean(data.has_access || data.is_free);

        if (resolvedType === 'pdf' && data.pdf_url) {
          activePdfEngine = await loadPdfReaderEngine(data.pdf_url);
          setPdfEngine(activePdfEngine);
          const visibleList =
            data.pages_index?.slice(
              0,
              resolvedAccess ? data.total_pages : data.preview_limit
            ) || [];
          setPages(visibleList);
          setPagesIndex(data.pages_index || []);

          const resume = computeResumeTarget(
            resolvedAccess,
            data.preview_limit,
            data.total_pages,
            data.pages_index,
            data.reading_progress?.last_page
          );
          setCurrentPageNum(resume.pageNum);
          // For PDF books: leaf 0 = cover-front, leaf p = page p
          const targetLeaf = resume.openDirectly ? resume.pageNum : 0;
          setFlipStartIndex(targetLeaf);
          setActiveLeafIndex(targetLeaf);
          setCradleOffsetMode(targetLeaf === 0 ? 'front' : 'open');

          setSearchBusy(true);
          activePdfEngine
            .extractSearchIndexPages(
              resolvedAccess ? data.total_pages : data.preview_limit
            )
            .then(({ pages: textPages, hasSelectableText }) => {
              setPages(textPages);
              setScannedNoText(!hasSelectableText);
            })
            .catch(() => {
              setScannedNoText(true);
            })
            .finally(() => setSearchBusy(false));
        } else if (resolvedType === 'epub' && resolvedAccess && data.epub_url) {
          setPdfEngine(null);
          const epubResult = await extractEpubPages(data.epub_url);
          const epubPages = Array.isArray(epubResult)
            ? epubResult
            : epubResult?.pages || [];
          setEpubMeta((!Array.isArray(epubResult) && epubResult?.meta) || {});

          const finalPages = epubPages.length > 0 ? epubPages : data.pages || [];
          const idxList = finalPages.map((pg) => ({
            page_number: pg.page_number,
            chapter_index: pg.chapter_index,
            chapter_title: pg.chapter_title,
            locked: false,
          }));
          setPages(finalPages);
          setPagesIndex(idxList);
          setReaderData((prev) => ({
            ...prev,
            total_pages: Math.max(prev?.total_pages || 1, finalPages.length),
          }));

          const resume = computeResumeTarget(
            true,
            data.preview_limit,
            finalPages.length || data.total_pages,
            idxList,
            data.reading_progress?.last_page
          );
          setCurrentPageNum(resume.pageNum);
          // For EPUB/chapter books: leaf 0 = cover-front, 1 = inside-publication, 2 = title-page, 2+p = page p
          const targetLeaf = resume.openDirectly ? resume.pageNum + 2 : 0;
          setFlipStartIndex(targetLeaf);
          setActiveLeafIndex(targetLeaf);
          setCradleOffsetMode(targetLeaf === 0 ? 'front' : 'open');
        } else if (resolvedType === 'external' && data.external_reading_url) {
          setPdfEngine(null);
          setPages([]);
          setPagesIndex([]);
          setCurrentPageNum(1);
          setFlipStartIndex(0);
          setActiveLeafIndex(0);
          setCradleOffsetMode('front');
        } else {
          setPdfEngine(null);
          let visible = Array.isArray(data.pages) ? data.pages : [];
          let nextIdxList = Array.isArray(data.pages_index) ? data.pages_index : [];
          let nextTotal = data.total_pages || visible.length;

          if (visible.length === 0) {
            const fallbackChapters =
              Array.isArray(book.chapters) && book.chapters.length > 0
                ? book.chapters
                : buildFallbackChaptersForBook(book);
            const chPages = paginateChapters(fallbackChapters);
            visible = chPages;
            nextIdxList = chPages.map((pg) => ({
              page_number: pg.page_number,
              chapter_index: pg.chapter_index,
              chapter_title: pg.chapter_title,
              locked: false,
            }));
            nextTotal = chPages.length;
            setSourceType('chapters');
            setReaderData((prev) => ({
              ...prev,
              source_type: 'chapters',
              total_pages: chPages.length,
              preview_limit: prev?.preview_limit || Math.min(2, chPages.length),
              pages_index: nextIdxList,
            }));
          }

          setPages(visible);
          setPagesIndex(nextIdxList);

          const resolvedPreviewLimit =
            data.preview_limit || Math.min(2, nextTotal || 2);
          const resume = computeResumeTarget(
            resolvedAccess,
            resolvedPreviewLimit,
            nextTotal,
            nextIdxList,
            data.reading_progress?.last_page
          );
          setCurrentPageNum(resume.pageNum);
          const targetLeaf = resume.openDirectly ? resume.pageNum + 2 : 0;
          setFlipStartIndex(targetLeaf);
          setActiveLeafIndex(targetLeaf);
          setCradleOffsetMode(targetLeaf === 0 ? 'front' : 'open');
        }
      } else {
        // Fallback specifically for newly published frontend vendor books not stored in SQLite
        setBookmarks(readLocalBookmarks(user, book.id));
        setPrefs(readLocalPreferences(user));

        if (book.pdfUrl) {
          setSourceType('pdf');
          activePdfEngine = await loadPdfReaderEngine(book.pdfUrl);
          setPdfEngine(activePdfEngine);
          const numPages = activePdfEngine.numPages;
          const idxList = Array.from({ length: numPages }, (_, i) => ({
            page_number: i + 1,
            chapter_index: 0,
            chapter_title: `Page ${i + 1}`,
            locked: false,
          }));
          setPagesIndex(idxList);
          setReaderData({
            book_slug: book.id,
            title: book.title,
            author: book.author,
            price: book.price,
            has_access: true,
            is_free: false,
            can_download: false,
            cover_image: book.coverImage || '',
            back_cover_image: book.backCoverImage || '',
            publisher: book.publisher || '',
            isbn: book.isbn || '',
            year: book.year || '',
            edition: book.edition || '',
            description: book.description || '',
            preview_limit: Math.min(2, numPages),
            total_pages: numPages,
            pages_index: idxList,
          });
          const resume = computeResumeTarget(true, numPages, numPages, idxList, 1);
          setCurrentPageNum(resume.pageNum);
          const targetLeaf = resume.openDirectly ? resume.pageNum : 0;
          setFlipStartIndex(targetLeaf);
          setActiveLeafIndex(targetLeaf);
          setCradleOffsetMode(targetLeaf === 0 ? 'front' : 'open');

          setSearchBusy(true);
          activePdfEngine
            .extractSearchIndexPages(numPages)
            .then(({ pages: textPages, hasSelectableText }) => {
              setPages(textPages);
              setScannedNoText(!hasSelectableText);
            })
            .finally(() => setSearchBusy(false));
        } else if (book.epubUrl) {
          setSourceType('epub');
          setPdfEngine(null);
          const epubResult = await extractEpubPages(book.epubUrl);
          const epubPages = Array.isArray(epubResult)
            ? epubResult
            : epubResult?.pages || [];
          setEpubMeta((!Array.isArray(epubResult) && epubResult?.meta) || {});

          const idxList = epubPages.map((pg) => ({
            page_number: pg.page_number,
            chapter_index: pg.chapter_index,
            chapter_title: pg.chapter_title,
            locked: false,
          }));
          setPages(epubPages);
          setPagesIndex(idxList);
          setReaderData({
            book_slug: book.id,
            title: book.title,
            author: book.author,
            price: book.price,
            has_access: true,
            is_free: false,
            cover_image: book.coverImage || '',
            back_cover_image: book.backCoverImage || '',
            publisher: book.publisher || '',
            isbn: book.isbn || '',
            year: book.year || '',
            edition: book.edition || '',
            description: book.description || '',
            preview_limit: Math.min(2, epubPages.length),
            total_pages: epubPages.length,
            pages_index: idxList,
          });
          const resume = computeResumeTarget(
            true,
            epubPages.length,
            epubPages.length,
            idxList,
            1
          );
          setCurrentPageNum(resume.pageNum);
          const targetLeaf = resume.openDirectly ? resume.pageNum + 2 : 0;
          setFlipStartIndex(targetLeaf);
          setActiveLeafIndex(targetLeaf);
          setCradleOffsetMode(targetLeaf === 0 ? 'front' : 'open');
        } else if (book.externalReadingUrl) {
          setSourceType('external');
          setPdfEngine(null);
          setPages([]);
          setPagesIndex([]);
          setReaderData({
            book_slug: book.id,
            title: book.title,
            author: book.author,
            price: book.price,
            has_access: true,
            external_reading_url: book.externalReadingUrl,
            total_pages: 1,
            preview_limit: 1,
          });
        } else {
          const effectiveChapters =
            Array.isArray(book.chapters) && book.chapters.length > 0
              ? book.chapters
              : buildFallbackChaptersForBook(book);
          setSourceType('chapters');
          setPdfEngine(null);
          const chPages = paginateChapters(effectiveChapters);
          const idxList = chPages.map((pg) => ({
            page_number: pg.page_number,
            chapter_index: pg.chapter_index,
            chapter_title: pg.chapter_title,
            locked: false,
          }));
          setPages(chPages);
          setPagesIndex(idxList);
          setReaderData({
            book_slug: book.id,
            title: book.title,
            author: book.author,
            price: book.price,
            has_access: true,
            is_free: false,
            cover_image: book.coverImage || '',
            back_cover_image: book.backCoverImage || '',
            publisher: book.publisher || '',
            isbn: book.isbn || '',
            year: book.year || '',
            edition: book.edition || '',
            description: book.description || '',
            preview_limit: Math.min(2, chPages.length),
            total_pages: chPages.length,
            pages_index: idxList,
          });
          const resume = computeResumeTarget(
            true,
            chPages.length,
            chPages.length,
            idxList,
            1
          );
          setCurrentPageNum(resume.pageNum);
          const targetLeaf = resume.openDirectly ? resume.pageNum + 2 : 0;
          setFlipStartIndex(targetLeaf);
          setActiveLeafIndex(targetLeaf);
          setCradleOffsetMode(targetLeaf === 0 ? 'front' : 'open');
        }
      }
    } catch (err) {
      setLoadError(
        err?.response?.data?.detail ||
          err?.message ||
          'Unable to load this digital book edition right now.'
      );
    } finally {
      setLoading(false);
    }

    return () => {
      activePdfEngine?.destroy?.();
    };
  }, [book, initialChapter, initialPage, user]);

  useEffect(() => {
    let cleanup = null;
    loadBookContent().then((fn) => {
      cleanup = fn;
    });
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [loadBookContent]);

  // Merged edition metadata for inside-publication, title page, and back cover
  const readerMeta = useMemo(
    () => ({
      cover_image: readerData?.cover_image || book?.coverImage || '',
      back_cover_image:
        readerData?.back_cover_image ||
        book?.backCoverImage ||
        book?.back_cover_image ||
        '',
      publisher:
        readerData?.publisher ||
        epubMeta?.publisher ||
        book?.publisher ||
        'BookNova Press',
      isbn: readerData?.isbn || epubMeta?.identifier || book?.isbn || '',
      year: readerData?.year || epubMeta?.date?.slice(0, 4) || book?.year || '',
      edition: readerData?.edition || book?.edition || '',
      language:
        readerData?.language || epubMeta?.language || book?.language || 'English',
      description: readerData?.description || book?.description || '',
      front_matter: {
        ...(readerData?.front_matter || {}),
        copyright_text:
          readerData?.front_matter?.copyright_text || epubMeta?.rights || '',
      },
    }),
    [readerData, epubMeta, book]
  );

  useEffect(() => {
    const fallback = getBookFallbackBinding(book, readerMeta);
    setBindingColors(fallback);
    let active = true;
    const activeCover = readerMeta?.cover_image || book?.coverImage || '';
    if (activeCover) {
      sampleCoverBindingPalette(activeCover, fallback).then((sampled) => {
        if (active && sampled) {
          setBindingColors(sampled);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [book, readerMeta]);

  useEffect(() => () => {
    window.clearTimeout(closeExitTimerRef.current);
  }, []);

  // Persist reading progress ONLY when user owns verified entitlement & book is open on a reading leaf
  useEffect(() => {
    if (
      !hasAccess ||
      !book?.id ||
      !user ||
      showingGateSpread ||
      cradleOffsetMode === 'front'
    ) {
      return undefined;
    }
    if (!isStoreBackendReady() || hasMockAuthSession()) return undefined;
    const timer = window.setTimeout(() => {
      saveBookReadingProgress(book.id, currentPageNum)
        .then((saved) => {
          if (saved) onProgressUpdated?.(book.id, saved);
        })
        .catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    hasAccess,
    book?.id,
    user,
    currentPageNum,
    showingGateSpread,
    cradleOffsetMode,
    onProgressUpdated,
  ]);

  // Map authorized page numbers cleanly
  const pagesWithChapterMarkers = useMemo(() => {
    let lastChapterIdx = -1;
    return pages.map((pg) => {
      const isChapterStart = pg.chapter_index !== lastChapterIdx;
      lastChapterIdx = pg.chapter_index;
      return { ...pg, isChapterStart };
    });
  }, [pages]);

  const pagesByNum = useMemo(() => {
    const map = new Map();
    pagesWithChapterMarkers.forEach((p) => map.set(p.page_number, p));
    return map;
  }, [pagesWithChapterMarkers]);

  // Unique Chapter Contents list for inside-publication page
  const chapterNavItems = useMemo(() => {
    const seen = new Set();
    const items = [];
    const sourceList = pagesIndex.length > 0 ? pagesIndex : pagesWithChapterMarkers;
    sourceList.forEach((entry) => {
      const chIdx = entry.chapter_index ?? 0;
      const title = entry.chapter_title;
      if (title && !seen.has(chIdx) && sourceType !== 'pdf') {
        seen.add(chIdx);
        items.push({
          title,
          pageNumber: entry.page_number,
        });
      }
    });
    return items.slice(0, 12);
  }, [pagesIndex, pagesWithChapterMarkers, sourceType]);

  const bookmarksByPage = useMemo(() => {
    const map = new Map();
    bookmarks.forEach((bm) => {
      const arr = map.get(bm.page_number) || [];
      arr.push(bm);
      map.set(bm.page_number, arr);
    });
    return map;
  }, [bookmarks]);

  // Search results computed live across entire authorized manuscript text
  const searchResults = useMemo(
    () => searchAuthorizedPages(pagesWithChapterMarkers, searchQuery),
    [pagesWithChapterMarkers, searchQuery]
  );

  const activeSearchMatchPage =
    searchResults[activeResultIdx]?.pageNumber || null;

  /**
   * Build ordered physical leaves matching the 5 reference screenshots:
   * - Leaf 0: Closed Front Cover (hardcover)
   * - Non-PDF: Leaf 1 Inside Publication/Contents (L) + Leaf 2 Formal Title Page (R)
   * - Content Pages: 1..unlockedCount
   * - Premium Unpurchased (!hasAccess && totalPages > previewLimit): Muted dark-grey "Limited preview" spread
   * - Unlocked / Free: Even interior alignment (if double mode) + Closed Back Cover (hardcover)
   */
  const { bookLeaves, pageNumToLeafIndex } = useMemo(() => {
    const leaves = [];
    const pageMap = new Map();

    // 0: Closed Front Cover
    leaves.push({
      type: 'cover-front',
      pageNumber: 0,
    });

    if (sourceType !== 'pdf') {
      leaves.push({
        type: 'inside-publication',
        pageNumber: 1,
      });
      leaves.push({
        type: 'title-page',
        pageNumber: 1,
      });
    }

    const unlockedCount = hasAccess
      ? totalPages
      : Math.min(previewLimit, pagesWithChapterMarkers.length || previewLimit);

    for (let p = 1; p <= unlockedCount; p += 1) {
      const data = pagesByNum.get(p) || {
        page_number: p,
        chapter_index: 0,
        chapter_title: `Page ${p}`,
        paragraphs: [],
      };
      pageMap.set(p, leaves.length);
      leaves.push({
        type: 'page',
        pageNumber: p,
        pageData: data,
      });
    }

    // Count interior leaves (excluding leaf 0 Front Cover)
    const interiorCount = leaves.length - 1;

    if (!hasAccess && totalPages > previewLimit) {
      if (effectiveViewMode === 'double') {
        // Fill current spread if interiorCount is odd, otherwise render full 2-page Screenshot 4 spread
        const countToAppend = interiorCount % 2 === 1 ? 1 : 2;
        for (let i = 0; i < countToAppend; i += 1) {
          leaves.push({
            type: 'limited-preview',
            pageNumber: previewLimit + 1,
          });
        }
      } else {
        leaves.push({
          type: 'limited-preview',
          pageNumber: previewLimit + 1,
        });
      }
      // Tapping the right limited-preview page closes the book onto its back cover
      leaves.push({
        type: 'cover-back',
        pageNumber: previewLimit,
      });
    } else if (unlockedCount > 0) {
      // For unlocked/free editions in double spread mode, ensure even interior count
      // so the closing Back Cover lands alone on its left page and centers cleanly
      if (effectiveViewMode === 'double' && interiorCount % 2 === 1) {
        leaves.push({
          type: 'flyleaf',
          pageNumber: unlockedCount,
        });
      }
      leaves.push({
        type: 'cover-back',
        pageNumber: unlockedCount,
      });
    }

    return { bookLeaves: leaves, pageNumToLeafIndex: pageMap };
  }, [
    sourceType,
    hasAccess,
    totalPages,
    previewLimit,
    pagesWithChapterMarkers.length,
    pagesByNum,
    effectiveViewMode,
  ]);

  // Compute portrait paperback/hardcover spread geometry matching reference captures
  const bookGeometry = useMemo(() => {
    const padW = effectiveViewMode === 'single' ? 28 : 42;
    const availW = Math.max(250, Math.floor(stageDims.width) - padW);
    const availH = Math.max(360, Math.floor(stageDims.height * 0.94));

    if (effectiveViewMode === 'single') {
      const targetSingleW = Math.min(availW, Math.round(availH * 0.72));
      return {
        pageWidth: Math.max(240, targetSingleW),
        pageHeight: availH,
      };
    }

    const maxHalfW = Math.floor(availW / 2);
    const pageWidth = Math.max(240, Math.min(maxHalfW, Math.round(availH * 0.69)));
    const pageHeight = Math.min(availH, Math.round((pageWidth / 0.69) + 2));
    return { pageWidth, pageHeight };
  }, [stageDims, effectiveViewMode]);

  // Keep cradle centering synchronized cleanly for Front Cover / Open Spread / Back Cover
  const syncCradleForLeaf = useCallback(
    (leafIdx) => {
      const leaf = bookLeaves[leafIdx];
      if (!leaf || leaf.type === 'cover-front' || leafIdx === 0) {
        setCradleOffsetMode('front');
      } else if (
        leaf.type === 'cover-back' &&
        leafIdx === bookLeaves.length - 1
      ) {
        setCradleOffsetMode('back');
      } else {
        setCradleOffsetMode('open');
      }
    },
    [bookLeaves]
  );

  // Visual filter CSS applied cleanly to the actual paper / PDF canvas surfaces
  const visualFilterStyle = useMemo(() => {
    const filters = [];
    if (prefs.brightness_enabled) {
      filters.push(`brightness(${prefs.brightness_level || 100}%)`);
    }
    if (prefs.contrast_enabled) {
      filters.push(`contrast(${prefs.contrast_level || 100}%)`);
    }
    if (prefs.grayscale) {
      filters.push('grayscale(1)');
    }
    if (prefs.invert_colors) {
      filters.push('invert(0.92) hue-rotate(180deg)');
    }
    return filters.length > 0 ? { filter: filters.join(' ') } : undefined;
  }, [prefs]);

  const stopSpeechImmediate = useCallback(() => {
    ttsSessionRef.current += 1;
    ttsChunksRef.current = [];
    ttsChunkIdxRef.current = 0;
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setTtsStatus('idle');
  }, [ttsSupported]);

  const handleStopAudio = useCallback(() => {
    stopSpeechImmediate();
  }, [stopSpeechImmediate]);

  // Navigate directly to a specific content page number (1..totalPages)
  const goToPage = useCallback(
    async (targetPage) => {
      if (targetPage < 1) return;

      stopSpeechImmediate();

      if (!hasAccess && targetPage > previewLimit) {
        if (isStoreBackendReady() && !hasMockAuthSession()) {
          try {
            await fetchBookReaderContent(book.id, targetPage);
          } catch {
            // Expected 403 preview enforcement response
          }
        }
        const gateIndex = bookLeaves.findIndex(
          (l) => l.type === 'limited-preview'
        );
        if (gateIndex >= 0) {
          setShowingGateSpread(true);
          syncCradleForLeaf(gateIndex);
          const flipApi = flipBookRef.current?.pageFlip?.();
          if (flipApi) {
            flipApi.turnToPage(gateIndex);
            setActiveLeafIndex(gateIndex);
          } else {
            setFlipStartIndex(gateIndex);
            setActiveLeafIndex(gateIndex);
          }
        }
        return;
      }

      const clamped = Math.min(targetPage, Math.max(1, totalPages));
      const leafIdx = pageNumToLeafIndex.get(clamped) ?? 1;
      setShowingGateSpread(false);
      setCurrentPageNum(clamped);
      setActiveLeafIndex(leafIdx);
      syncCradleForLeaf(leafIdx);

      const flipApi = flipBookRef.current?.pageFlip?.();
      if (flipApi && typeof flipApi.getCurrentPageIndex === 'function') {
        const curIdx = flipApi.getCurrentPageIndex();
        if (curIdx !== leafIdx) {
          flipApi.turnToPage(leafIdx);
        }
      } else {
        setFlipStartIndex(leafIdx);
      }
    },
    [
      book?.id,
      bookLeaves,
      hasAccess,
      previewLimit,
      totalPages,
      pageNumToLeafIndex,
      syncCradleForLeaf,
      stopSpeechImmediate,
    ]
  );

  // Open from Closed Front Cover with smooth 3D hardcover rotation + centered unfolding
  const handleOpenCover = useCallback(() => {
    stopSpeechImmediate();
    setShowingGateSpread(false);
    setCradleOffsetMode('open');
    const flipApi = flipBookRef.current?.pageFlip?.();
    if (flipApi) {
      flipApi.flipNext('top');
    } else {
      setFlipStartIndex(1);
      setActiveLeafIndex(1);
    }
  }, [stopSpeechImmediate]);

  // Close book smoothly back to Closed Front Cover
  const handleJumpToFrontCover = useCallback(() => {
    stopSpeechImmediate();
    setShowingGateSpread(false);
    setCradleOffsetMode('front');
    const flipApi = flipBookRef.current?.pageFlip?.();
    if (flipApi) {
      const curIdx = flipApi.getCurrentPageIndex?.() ?? activeLeafRef.current;
      if (curIdx <= 0) {
        setCurrentPageNum(1);
        setActiveLeafIndex(0);
        return;
      }
      const threshold = effectiveViewMode === 'double' ? 2 : 1;
      if (curIdx > threshold) {
        flipApi.turnToPage(1);
        window.requestAnimationFrame(() => {
          flipApi.flipPrev('top');
        });
      } else {
        flipApi.flipPrev('top');
      }
      return;
    }
    setCurrentPageNum(1);
    setActiveLeafIndex(0);
    setFlipStartIndex(0);
  }, [effectiveViewMode, stopSpeechImmediate]);

  // Animate book closing onto cover before returning to store/details
  const handleCloseBookAndExit = useCallback(() => {
    handleStopAudio();
    setControlsVisible(false);
    setActiveTool(null);
    setThumbnailOpen(false);
    window.clearTimeout(closeExitTimerRef.current);

    if (activeLeafRef.current <= 0) {
      onBack?.();
      return;
    }

    handleJumpToFrontCover();
    closeExitTimerRef.current = window.setTimeout(() => {
      onBack?.();
    }, 460);
  }, [handleStopAudio, handleJumpToFrontCover, onBack]);

  const handleFlipEvent = useCallback(
    (e) => {
      const idx = e?.data ?? 0;
      const leaf = bookLeaves[idx];
      stopSpeechImmediate();
      setActiveLeafIndex(idx);
      syncCradleForLeaf(idx);
      if (!leaf) return;

      if (leaf.type === 'limited-preview') {
        setShowingGateSpread(true);
        return;
      }
      setShowingGateSpread(false);
      if (leaf.type === 'cover-front') {
        setCurrentPageNum(1);
      } else if (leaf.pageNumber >= 1) {
        setCurrentPageNum(leaf.pageNumber);
      }
    },
    [bookLeaves, syncCradleForLeaf, stopSpeechImmediate]
  );

  // Predict smooth cradle shift immediately before flip starts so there is zero post-flip jump
  const prepareCradleForDirection = useCallback(
    (direction) => {
      const cur = activeLeafRef.current;
      const lastIdx = bookLeaves.length - 1;
      if (direction === 'next') {
        if (cur === 0) {
          setCradleOffsetMode('open');
        } else if (
          (effectiveViewMode === 'single' ? cur + 1 >= lastIdx : cur + 2 >= lastIdx) &&
          bookLeaves[lastIdx]?.type === 'cover-back'
        ) {
          setCradleOffsetMode('back');
        }
      } else if (direction === 'prev') {
        if (cur <= (effectiveViewMode === 'single' ? 1 : 2)) {
          setCradleOffsetMode('front');
        } else {
          setCradleOffsetMode('open');
        }
      }
    },
    [effectiveViewMode, bookLeaves]
  );

  const handleStepFlip = useCallback(
    (direction) => {
      const flipApi = flipBookRef.current?.pageFlip?.();
      stopSpeechImmediate();
      prepareCradleForDirection(direction);
      if (flipApi) {
        if (direction === 'next') flipApi.flipNext('top');
        else flipApi.flipPrev('top');
        return;
      }
      if (direction === 'next') goToPage(currentPageNum + 1);
      else goToPage(currentPageNum - 1);
    },
    [prepareCradleForDirection, goToPage, currentPageNum, stopSpeechImmediate]
  );

  const handleClickPageSide = useCallback(
    (_leafIndex, direction) => {
      handleStepFlip(direction);
    },
    [handleStepFlip]
  );

  // Keyboard arrow navigation & Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleStepFlip('next');
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handleStepFlip('prev');
      } else if (e.key === 'Escape') {
        if (thumbnailOpen) {
          setThumbnailOpen(false);
        } else if (activeTool) {
          setActiveTool(null);
        } else if (controlsVisible) {
          setControlsVisible(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStepFlip, thumbnailOpen, activeTool, controlsVisible]);

  // Save Visual Preferences (immediate local + debounced Django API sync)
  const updatePrefs = useCallback(
    (patch) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        writeLocalPreferences(user, next);
        if (user && isStoreBackendReady() && !hasMockAuthSession()) {
          window.clearTimeout(prefSyncTimerRef.current);
          prefSyncTimerRef.current = window.setTimeout(() => {
            saveReaderPreferences(next).catch(() => {});
          }, 300);
        }
        return next;
      });
    },
    [user]
  );

  const resetVisuals = useCallback(() => {
    updatePrefs({
      brightness_enabled: false,
      brightness_level: 100,
      contrast_enabled: false,
      contrast_level: 100,
      invert_colors: false,
      grayscale: false,
      zoom_scale: 100,
    });
  }, [updatePrefs]);

  // Bookmarks CRUD
  const handleAddBookmark = async (payload) => {
    setBookmarkSaving(true);
    try {
      if (user && isStoreBackendReady() && !hasMockAuthSession()) {
        const saved = await createBookBookmark(book.id, payload);
        if (saved) {
          setBookmarks((prev) => {
            const next = [...prev, saved].sort(
              (a, b) => a.page_number - b.page_number
            );
            writeLocalBookmarks(user, book.id, next);
            return next;
          });
          return true;
        }
      } else {
        const localBm = {
          id: `local-${Date.now()}`,
          page_number: payload.page_number,
          color: payload.color || 'red',
          note: payload.note || '',
          created_at: new Date().toISOString(),
        };
        setBookmarks((prev) => {
          const next = [...prev, localBm].sort(
            (a, b) => a.page_number - b.page_number
          );
          writeLocalBookmarks(user, book.id, next);
          return next;
        });
        return true;
      }
    } finally {
      setBookmarkSaving(false);
    }
    return false;
  };

  const handleEditBookmark = async (bookmarkId, patch) => {
    if (
      user &&
      isStoreBackendReady() &&
      !hasMockAuthSession() &&
      !String(bookmarkId).startsWith('local-')
    ) {
      const updated = await updateBookBookmark(book.id, bookmarkId, patch);
      if (updated) {
        setBookmarks((prev) => {
          const next = prev.map((b) => (b.id === bookmarkId ? updated : b));
          writeLocalBookmarks(user, book.id, next);
          return next;
        });
      }
      return;
    }
    setBookmarks((prev) => {
      const next = prev.map((b) =>
        b.id === bookmarkId ? { ...b, ...patch } : b
      );
      writeLocalBookmarks(user, book.id, next);
      return next;
    });
  };

  const handleDeleteBookmark = async (bookmarkId) => {
    if (
      user &&
      isStoreBackendReady() &&
      !hasMockAuthSession() &&
      !String(bookmarkId).startsWith('local-')
    ) {
      await deleteBookBookmark(book.id, bookmarkId);
    }
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== bookmarkId);
      writeLocalBookmarks(user, book.id, next);
      return next;
    });
  };

  // Search Navigation
  const handleSelectSearchResult = (res, idx) => {
    setActiveResultIdx(idx);
    goToPage(res.pageNumber);
  };

  const handleStepSearchResult = (delta) => {
    if (searchResults.length === 0) return;
    const nextIdx =
      (activeResultIdx + delta + searchResults.length) % searchResults.length;
    setActiveResultIdx(nextIdx);
    goToPage(searchResults[nextIdx].pageNumber);
  };

  // Current visible spread text for Read Aloud
  const currentSpreadText = useMemo(() => {
    const firstPg = pagesByNum.get(currentPageNum);
    const secondPg =
      effectiveViewMode === 'double' ? pagesByNum.get(currentPageNum + 1) : null;
    return [
      ...(firstPg?.paragraphs || []),
      ...(secondPg?.paragraphs || []),
    ]
      .join(' ')
      .trim();
  }, [pagesByNum, currentPageNum, effectiveViewMode]);

  const ttsRate = Math.min(2.0, Math.max(0.5, Number(prefs.tts_rate || 1.0)));
  const ttsAccent = prefs.tts_accent || 'auto';
  const ttsVoiceUri = prefs.tts_voice_uri || '';

  const resolvedTtsVoice = useMemo(
    () => resolveSpeechVoice(availableVoices, ttsAccent, ttsVoiceUri),
    [availableVoices, ttsAccent, ttsVoiceUri]
  );

  const activeVoiceLabel = useMemo(() => {
    const opt = resolveTtsAccentOption(ttsAccent);
    if (resolvedTtsVoice) {
      return `${resolvedTtsVoice.name} (${resolvedTtsVoice.lang})`;
    }
    return opt.id === 'auto' ? 'System Default' : `${opt.label} fallback`;
  }, [resolvedTtsVoice, ttsAccent]);

  const speakChunkAt = useCallback(
    (chunks, index, sessionId, rateVal, accentId, voiceUriVal) => {
      if (!ttsSupported || ttsSessionRef.current !== sessionId) return;
      if (!chunks || index >= chunks.length) {
        ttsChunkIdxRef.current = 0;
        setTtsStatus('idle');
        return;
      }

      ttsChunkIdxRef.current = index;
      const utter = new window.SpeechSynthesisUtterance(chunks[index]);
      const opt = resolveTtsAccentOption(accentId);
      const voiceObj = resolveSpeechVoice(availableVoices, accentId, voiceUriVal);

      if (voiceObj) {
        utter.voice = voiceObj;
        utter.lang = voiceObj.lang || opt.lang || 'en-US';
      } else {
        utter.lang = opt.lang || 'en-US';
      }
      utter.rate = Math.min(2.0, Math.max(0.5, Number(rateVal || 1.0)));

      utter.onend = () => {
        if (ttsSessionRef.current !== sessionId) return;
        speakChunkAt(chunks, index + 1, sessionId, rateVal, accentId, voiceUriVal);
      };
      utter.onerror = () => {
        if (ttsSessionRef.current !== sessionId) return;
        setTtsStatus('idle');
      };

      window.speechSynthesis.speak(utter);
    },
    [ttsSupported, availableVoices]
  );

  // Read Aloud SpeechSynthesis controls
  const handlePlayAudio = () => {
    if (!ttsSupported) return;
    const chunks = splitTextIntoSpeechChunks(currentSpreadText);
    if (chunks.length === 0) return;

    ttsSessionRef.current += 1;
    const sessionId = ttsSessionRef.current;
    ttsChunksRef.current = chunks;
    ttsChunkIdxRef.current = 0;
    window.speechSynthesis.cancel();
    setTtsStatus('playing');
    speakChunkAt(chunks, 0, sessionId, ttsRate, ttsAccent, ttsVoiceUri);
  };

  const handlePauseAudio = () => {
    if (!ttsSupported) return;
    window.speechSynthesis.pause();
    setTtsStatus('paused');
  };

  const handleResumeAudio = () => {
    if (!ttsSupported) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setTtsStatus('playing');
    } else if (ttsChunksRef.current.length > 0) {
      ttsSessionRef.current += 1;
      const sessionId = ttsSessionRef.current;
      window.speechSynthesis.cancel();
      setTtsStatus('playing');
      speakChunkAt(
        ttsChunksRef.current,
        ttsChunkIdxRef.current,
        sessionId,
        ttsRate,
        ttsAccent,
        ttsVoiceUri
      );
    }
  };

  const restartActiveAudioWithVoice = (nextRate, nextAccent, nextVoiceUri) => {
    if (!ttsSupported || ttsStatusRef.current !== 'playing') return;
    const chunks = ttsChunksRef.current;
    if (!chunks || chunks.length === 0) return;
    ttsSessionRef.current += 1;
    const sessionId = ttsSessionRef.current;
    window.speechSynthesis.cancel();
    speakChunkAt(
      chunks,
      ttsChunkIdxRef.current,
      sessionId,
      nextRate,
      nextAccent,
      nextVoiceUri
    );
  };

  const handleChangeTtsRate = (nextRateVal) => {
    const clamped = Math.min(
      2.0,
      Math.max(0.5, Math.round(Number(nextRateVal || 1.0) * 100) / 100)
    );
    updatePrefs({ tts_rate: clamped });
    restartActiveAudioWithVoice(clamped, ttsAccent, ttsVoiceUri);
  };

  const handleChangeTtsAccent = (nextAccentId) => {
    updatePrefs({ tts_accent: nextAccentId, tts_voice_uri: '' });
    restartActiveAudioWithVoice(ttsRate, nextAccentId, '');
  };

  const handleChangeTtsVoiceUri = (nextVoiceUriVal) => {
    updatePrefs({ tts_voice_uri: nextVoiceUriVal });
    restartActiveAudioWithVoice(ttsRate, ttsAccent, nextVoiceUriVal);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  if (!book) return null;

  const isFrontCoverActive = bookLeaves[activeLeafIndex]?.type === 'cover-front';
  const isBackCoverActive = bookLeaves[activeLeafIndex]?.type === 'cover-back';

  const zoomScaleFactor = (prefs.zoom_scale || 100) / 100;
  const closedBookScale =
    cradleOffsetMode === 'front' || cradleOffsetMode === 'back'
      ? isMobileViewport
        ? 0.97
        : 1
      : 1;
  const effectiveScale = closedBookScale * zoomScaleFactor;
  const closedCoverVisualW = bookGeometry.pageWidth;

  // Compute physical cradle transform:
  // Closed spine-aligned cover centers cleanly at ~95% tall portrait height before expanding 100vw x 100dvh when opened
  let cradleTranslateX = 0;
  if (effectiveViewMode === 'double' && !isMobileViewport) {
    if (cradleOffsetMode === 'front') {
      cradleTranslateX = -Math.round((closedCoverVisualW / 2) * effectiveScale);
    } else if (cradleOffsetMode === 'back') {
      cradleTranslateX = Math.round((closedCoverVisualW / 2) * effectiveScale);
    }
  }
  const cradleTransform = `translateX(${cradleTranslateX}px) scale(${effectiveScale})`;

  const progressRatio =
    totalPages > 1 ? Math.min(1, Math.max(0, (currentPageNum - 1) / (totalPages - 1))) : 0;

  return (
    <div
      ref={containerRef}
      className={`bn-r-desk ${controlsVisible ? 'is-controls-visible' : ''} ${
        prefs.invert_colors ? 'is-inverted-desk' : ''
      }`}
      data-view-mode={effectiveViewMode}
    >
      {/* Floating minimal controls when border chrome is hidden */}
      {!controlsVisible && (
        <div className="bn-r-float-hud">
          <button
            type="button"
            className="bn-r-float-back-btn"
            onClick={handleCloseBookAndExit}
            aria-label="Back"
            title="Close book & back"
          >
            <ArrowLeft size={16} />
          </button>

          <button
            type="button"
            className="bn-r-float-options-btn"
            onClick={() => setControlsVisible(true)}
            aria-label="Open reading options"
            aria-expanded={controlsVisible}
            title="Show reading options & toolbar"
          >
            <SlidersHorizontal size={14} />
            <span>Options</span>
          </button>
        </div>
      )}

      {/* Minimal Top Floating Bar Inside Reader */}
      <header className="bn-r-topbar" aria-hidden={!controlsVisible}>
        <div className="bn-r-topbar__left">
          <button
            type="button"
            className="bn-r-back-btn"
            onClick={handleCloseBookAndExit}
            aria-label="Exit digital book reader"
            title="Close book & back"
          >
            <ArrowLeft size={17} />
          </button>
          <div className="bn-r-topbar__title-wrap">
            <strong>{book.title}</strong>
            <span>{book.author}</span>
          </div>
        </div>

        <div className="bn-r-topbar__right">
          {!loading && bookLeaves.length > 0 && !isFrontCoverActive && (
            <button
              type="button"
              className="bn-r-top-cover-btn"
              onClick={handleJumpToFrontCover}
              title="Close Book to Cover"
            >
              <BookOpen size={13} />
              <span>Close Book</span>
            </button>
          )}
          {!hasAccess && (
            <button
              type="button"
              className="bn-r-top-buy-btn"
              onClick={() => (onBuyNow ? onBuyNow(book) : onAddToBag?.(book))}
            >
              <Package size={14} />
              <span>Buy Full Edition</span>
            </button>
          )}
          {hasAccess && canDownload && (
            <button
              type="button"
              className="bn-r-top-dl-btn"
              onClick={() => downloadBookEdition(book)}
            >
              <Download size={14} />
              <span>Download</span>
            </button>
          )}
          <button
            type="button"
            className="bn-r-top-hide-btn"
            onClick={() => {
              setControlsVisible(false);
              setActiveTool(null);
            }}
            aria-label="Hide reading options"
            title="Hide toolbar & borders"
          >
            <X size={14} />
            <span>Hide</span>
          </button>
        </div>
      </header>

      {/* Main Split Area: Left Charcoal Icon Sidebar + Panel + Centered Physical Book */}
      <div className="bn-r-workspace">
        <ReaderSidebar
          book={book}
          currentPage={currentPageNum}
          totalPages={totalPages}
          hasAccess={hasAccess}
          previewLimit={previewLimit}
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          railCollapsed={railCollapsed}
          onToggleRailCollapse={() => setRailCollapsed((p) => !p)}
          searchQuery={searchQuery}
          onChangeSearchQuery={(q) => {
            setSearchQuery(q);
            setActiveResultIdx(0);
          }}
          searchResults={searchResults}
          activeResultIdx={activeResultIdx}
          onSelectSearchResult={handleSelectSearchResult}
          onStepSearchResult={handleStepSearchResult}
          onClearSearch={() => {
            setSearchQuery('');
            setActiveResultIdx(0);
          }}
          searchBusy={searchBusy}
          scannedNoText={scannedNoText}
          sourceType={sourceType}
          bookmarks={bookmarks}
          onAddBookmark={handleAddBookmark}
          onEditBookmark={handleEditBookmark}
          onDeleteBookmark={handleDeleteBookmark}
          onJumpToPage={goToPage}
          bookmarkSaving={bookmarkSaving}
          prefs={prefs}
          onUpdatePrefs={updatePrefs}
          onResetVisuals={resetVisuals}
        />

        {/* Centered Physical Book Reading Desk */}
        <main className="bn-r-stage" ref={stageRef}>
          {loading ? (
            <div className="bn-r-status-card">
              <Loader2 size={26} className="bn-chk-spinner" />
              <p>Opening book edition...</p>
            </div>
          ) : loadError ? (
            <div className="bn-r-status-card is-error">
              <AlertCircle size={26} />
              <h3>Unable to Load Book</h3>
              <p>{loadError}</p>
              <button
                type="button"
                className="bn-r-primary-btn"
                onClick={loadBookContent}
              >
                Retry Loading
              </button>
            </div>
          ) : sourceType === 'external' ? (
            <div className="bn-r-external-card">
              <div className="bn-r-external-head">
                <div>
                  <strong>External Reading Edition</strong>
                  <span>{externalUrl}</span>
                </div>
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bn-r-primary-btn"
                >
                  <ExternalLink size={14} />
                  <span>Open Reading Source</span>
                </a>
              </div>
              <iframe
                src={externalUrl}
                title={`${book.title} external reader`}
                className="bn-r-external-frame"
                sandbox="allow-same-origin allow-scripts allow-popups"
              />
            </div>
          ) : sourceType === 'none' || bookLeaves.length === 0 ? (
            <div className="bn-r-status-card">
              <BookX size={28} />
              <h3>Digital Reading Content Unavailable</h3>
              <p>
                No digital manuscript file (PDF/EPUB) or full-text chapters are attached to this edition yet.
              </p>
              {!hasAccess && (
                <button
                  type="button"
                  className="bn-r-primary-btn"
                  onClick={() => (onBuyNow ? onBuyNow(book) : onAddToBag?.(book))}
                >
                  <Package size={15} />
                  <span>Order Physical Hardcover</span>
                </button>
              )}
            </div>
          ) : (
            <div
              className={`bn-r-zoom-viewport ${
                zoomScaleFactor > 1 ? 'is-zoomed' : ''
              }`}
            >
              <div
                className={`bn-r-book-cradle is-cradle-${cradleOffsetMode}`}
                style={{ transform: cradleTransform }}
              >
                <div
                  className={`bn-r-open-book-frame ${
                    effectiveViewMode === 'single' ? 'is-single' : 'is-double'
                  } is-mode-${cradleOffsetMode} ${
                    prefs.invert_colors ? 'is-inverted-shell' : ''
                  }`}
                  style={{
                    '--stack-left': `${4 + Math.round(progressRatio * 8)}px`,
                    '--stack-right': `${12 - Math.round(progressRatio * 7)}px`,
                    '--leaf-h': `${bookGeometry.pageHeight}px`,
                    '--book-cover-base': bindingColors.base,
                    '--book-cover-deep': bindingColors.deep,
                  }}
                >
                  {cradleOffsetMode === 'open' && (
                    <>
                      {effectiveViewMode === 'double' ? (
                        <>
                          <div className="bn-open-edge-stack is-right" aria-hidden="true" />
                          <div className="bn-r-central-spine" aria-hidden="true" />
                        </>
                      ) : (
                        <div className="bn-open-edge-stack is-single-right" aria-hidden="true" />
                      )}
                    </>
                  )}

                  <HTMLFlipBook
                    key={`${book.id}-${sourceType}-${effectiveViewMode}-${bookLeaves.length}-${hasAccess ? 'full' : 'prev'}-${bookGeometry.pageWidth}x${bookGeometry.pageHeight}`}
                    ref={flipBookRef}
                    width={bookGeometry.pageWidth}
                    height={bookGeometry.pageHeight}
                    size="fixed"
                    minWidth={240}
                    maxWidth={2400}
                    minHeight={320}
                    maxHeight={2400}
                    startPage={Math.min(
                      Math.max(0, activeLeafIndex || flipStartIndex),
                      Math.max(0, bookLeaves.length - 1)
                    )}
                    drawShadow
                    flippingTime={420}
                    usePortrait={effectiveViewMode === 'single'}
                    startZIndex={0}
                    autoSize={false}
                    maxShadowOpacity={0.34}
                    showCover
                    mobileScrollSupport
                    clickEventForward
                    useMouseEvents
                    swipeDistance={24}
                    showPageCorners
                    disableFlipByClick
                    onFlip={handleFlipEvent}
                    className="bn-r-flipbook"
                    style={{ margin: '0 auto' }}
                  >
                    {bookLeaves.map((leaf, idx) => (
                      <BookSpreadPage
                        key={`leaf-${idx}-${leaf.type}-${leaf.pageNumber}`}
                        leafType={leaf.type}
                        pageData={leaf.pageData}
                        leafIndex={idx}
                        viewMode={effectiveViewMode}
                        book={book}
                        readerMeta={readerMeta}
                        sourceType={sourceType}
                        pdfEngine={pdfEngine}
                        renderWidth={Math.round(
                          bookGeometry.pageWidth * Math.max(1, zoomScaleFactor)
                        )}
                        bookmarks={
                          leaf.type === 'page'
                            ? bookmarksByPage.get(leaf.pageNumber) || []
                            : []
                        }
                        searchQuery={searchQuery}
                        activeMatchPage={activeSearchMatchPage}
                        visualFilterStyle={visualFilterStyle}
                        isInvertMode={Boolean(prefs.invert_colors)}
                        onClickPageSide={handleClickPageSide}
                        onOpenCover={handleOpenCover}
                        onToggleQuickBookmark={(pgNum) => {
                          if (pgNum) setCurrentPageNum(pgNum);
                          setControlsVisible(true);
                          setActiveTool('bookmarks');
                        }}
                        onJumpToPage={goToPage}
                        onUnlockBook={onBuyNow || onAddToBag}
                        hasAccess={hasAccess}
                        previewLimit={previewLimit}
                        chapterNavItems={chapterNavItems}
                        coverFallbackPdfPage={1}
                      />
                    ))}
                  </HTMLFlipBook>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Bottom Reading Toolbar */}
      <ReaderBottomToolbar
        controlsVisible={controlsVisible}
        currentPage={currentPageNum}
        totalPages={totalPages}
        sliderMaxPages={
          hasAccess
            ? totalPages
            : previewLimit + (totalPages > previewLimit ? 1 : 0)
        }
        hasAccess={hasAccess}
        previewLimit={previewLimit}
        activeLeafIndex={activeLeafIndex}
        maxLeafIndex={Math.max(0, bookLeaves.length - 1)}
        isFrontCover={isFrontCoverActive}
        isBackCover={isBackCoverActive}
        showingGateSpread={showingGateSpread}
        viewMode={effectiveViewMode}
        onChangeViewMode={(mode) => updatePrefs({ view_mode: mode })}
        thumbnailOpen={thumbnailOpen}
        onToggleThumbnails={() => setThumbnailOpen((p) => !p)}
        zoomScale={prefs.zoom_scale}
        onZoomOut={() =>
          updatePrefs({ zoom_scale: Math.max(60, prefs.zoom_scale - 10) })
        }
        onZoomIn={() =>
          updatePrefs({ zoom_scale: Math.min(160, prefs.zoom_scale + 10) })
        }
        onResetZoom={() => updatePrefs({ zoom_scale: 100 })}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onPrevPage={() => handleStepFlip('prev')}
        onNextPage={() => handleStepFlip('next')}
        onJumpToPage={goToPage}
        ttsState={{
          supported: ttsSupported,
          status: ttsStatus,
          rate: ttsRate,
          accent: ttsAccent,
          voiceUri: ttsVoiceUri,
          voices: availableVoices,
          activeVoiceLabel,
          hasText: Boolean(currentSpreadText),
        }}
        onPlayAudio={handlePlayAudio}
        onPauseAudio={handlePauseAudio}
        onResumeAudio={handleResumeAudio}
        onStopAudio={handleStopAudio}
        onChangeTtsRate={handleChangeTtsRate}
        onChangeTtsAccent={handleChangeTtsAccent}
        onChangeTtsVoiceUri={handleChangeTtsVoiceUri}
      />

      {/* Page Thumbnails Grid View Modal */}
      <ReaderThumbnailGrid
        open={thumbnailOpen}
        pagesIndex={pagesIndex}
        pagesByNum={pagesByNum}
        bookmarksByPage={bookmarksByPage}
        currentPage={currentPageNum}
        sourceType={sourceType}
        pdfEngine={pdfEngine}
        hasAccess={hasAccess}
        onSelectPage={goToPage}
        onClose={() => setThumbnailOpen(false)}
      />
    </div>
  );
}
