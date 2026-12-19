import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  Search,
  SlidersHorizontal,
  UserSearch,
  RotateCcw,
  ArrowUpDown,
  ChevronDown,
  Check,
  X,
} from 'lucide-react';
import { BookCover } from './BookCover/BookCover';
import { PriceOffer } from './PriceOffer';
import { StarRating } from './StarRating';
import '../styles/ExplorePage.css';

const SORT_OPTIONS = [
  { id: 'rating', label: 'Top Rated' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'newest', label: 'Newest Editions' },
];

const COST_FILTERS = [
  { id: 'under-400', label: 'Under ₹400' },
  { id: '400-500', label: '₹400 – ₹500' },
  { id: 'above-500', label: 'Above ₹500' },
  { id: 'discount-25', label: '25% OFF & above' },
];

const GENRE_FILTERS = [
  { id: 'literary-fiction', label: 'Literary Fiction', matches: ['Literary Fiction'] },
  { id: 'architecture-travel', label: 'Architecture & Travel', matches: ['Architecture & Travel'] },
  { id: 'essays-memoir', label: 'Essays & Memoir', matches: ['Essays & Memoir'] },
  { id: 'history-mystery', label: 'History & Mystery', matches: ['History', 'Mystery', 'History & Mystery'] },
  { id: 'art-design', label: 'Art & Design', matches: ['Art & Design', 'Design & Craft'] },
  { id: 'philosophy-science', label: 'Philosophy & Science', matches: ['Philosophy', 'Science'] },
  { id: 'romance-selfhelp', label: 'Romance & Self-Help', matches: ['Romance', 'Self-Help'] },
];

const EDITION_TYPE_FILTERS = [
  {
    id: 'collector',
    label: 'Collector Editions',
    matches: ['Collector Edition', 'Signed Collector Edition', 'Collector Mystery', 'Imperial Edition'],
  },
  {
    id: 'linen-cloth',
    label: 'Cloth & Linen Bindings',
    matches: ['Clothbound Digital', 'Linen Edition', 'Classic Linen Edition'],
  },
  {
    id: 'signature',
    label: 'Seasonal & Signature',
    matches: ['Emerald Edition', 'Terracotta Edition', 'Midnight Edition', 'Plum & Gold Edition', 'Winter Edition'],
  },
  {
    id: 'study-practice',
    label: 'Study & Handbook',
    matches: ['Illustrated Study', 'Studio Handbook', 'Mindful Practice'],
  },
];

const STATUS_FILTERS = [
  { id: 'trending', label: 'Trending Now' },
  { id: 'new-release', label: 'New Releases (2026)' },
  { id: 'staff-pick', label: 'Staff Picks' },
];

const FORMAT_FILTERS = [
  { id: 'Digital eBook · PDF', label: 'Digital eBook · PDF', matches: ['Digital eBook · PDF'] },
  { id: 'Instant Download', label: 'Instant Download', matches: ['Instant Download'] },
  {
    id: 'Shopping · Print Copy',
    label: 'Shopping · Print Copy',
    matches: ['Shopping · Print Copy', 'Hardcover · Print Copy'],
  },
  { id: 'Read Online', label: 'Read Online', matches: ['Read Online'] },
];

const EMPTY_FILTERS = {
  costs: [],
  categories: [],
  types: [],
  statuses: [],
  formats: [],
  authors: [],
  minPages: '',
  maxPages: '',
  yearFrom: '',
  yearTo: '',
};

function toggleArrayItem(arr, value) {
  return arr.includes(value)
    ? arr.filter((item) => item !== value)
    : [...arr, value];
}

function ExploreBookThumb({ book }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (book.coverImage && !imgFailed) {
    return (
      <img
        src={book.coverImage}
        alt={`${book.title} cover`}
        className="bn-explore-card__photo"
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div className="bn-explore-card__artwork-stage">
      <BookCover book={book} size="sm" showPages={false} />
    </div>
  );
}

/**
 * Editorial Explore Books Page:
 * Left filter panel stays collapsed until the green Filters button is clicked,
 * and opens smoothly with Cost, Genres, Types, Release Status, Format, Pages,
 * Release Year, and Authors filters.
 */
export function ExplorePage({
  books,
  wishlistIds = [],
  onAddToBag,
  onToggleWishlist,
  onStartReading,
}) {
  const [collectionScope, setCollectionScope] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [authorQuery, setAuthorQuery] = useState('');
  const [sortBy, setSortBy] = useState('rating');
  const [sortOpen, setSortOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sortRef = useRef(null);

  useEffect(() => {
    if (!sortOpen) return;

    const handlePointerDown = (event) => {
      if (sortRef.current && !sortRef.current.contains(event.target)) {
        setSortOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSortOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sortOpen]);

  const uniqueAuthors = useMemo(() => {
    const counts = new Map();
    books.forEach((b) => {
      counts.set(b.author, (counts.get(b.author) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [books]);

  const visibleAuthors = useMemo(() => {
    const q = authorQuery.trim().toLowerCase();
    if (!q) return uniqueAuthors;
    return uniqueAuthors.filter((a) => a.name.toLowerCase().includes(q));
  }, [uniqueAuthors, authorQuery]);

  const trendingCount = useMemo(
    () => books.filter((b) => b.isTrending).length,
    [books]
  );

  const filteredBooks = useMemo(() => {
    const mainQ = searchQuery.trim().toLowerCase();
    const authQ = authorQuery.trim().toLowerCase();
    const minP = filters.minPages !== '' ? Number(filters.minPages) : null;
    const maxP = filters.maxPages !== '' ? Number(filters.maxPages) : null;
    const yrFrom = filters.yearFrom !== '' ? Number(filters.yearFrom) : null;
    const yrTo = filters.yearTo !== '' ? Number(filters.yearTo) : null;

    const list = books.filter((book) => {
      if (collectionScope === 'trending' && !book.isTrending) return false;

      if (mainQ) {
        const matchMain =
          book.title.toLowerCase().includes(mainQ) ||
          book.author.toLowerCase().includes(mainQ) ||
          book.category.toLowerCase().includes(mainQ);
        if (!matchMain) return false;
      }

      if (authQ && filters.authors.length === 0) {
        if (!book.author.toLowerCase().includes(authQ)) return false;
      }

      if (filters.authors.length > 0 && !filters.authors.includes(book.author)) {
        return false;
      }

      if (filters.costs.length > 0) {
        const costMatch = filters.costs.some((costId) => {
          if (costId === 'under-400') return book.price < 400;
          if (costId === '400-500') return book.price >= 400 && book.price <= 500;
          if (costId === 'above-500') return book.price > 500;
          if (costId === 'discount-25') return (book.discountPercent || 0) >= 25;
          return true;
        });
        if (!costMatch) return false;
      }

      if (filters.categories.length > 0) {
        const catMatch = filters.categories.some((catId) => {
          const def = GENRE_FILTERS.find((c) => c.id === catId);
          return def ? def.matches.includes(book.category) : false;
        });
        if (!catMatch) return false;
      }

      if (filters.types.length > 0) {
        const typeMatch = filters.types.some((typeId) => {
          const def = EDITION_TYPE_FILTERS.find((t) => t.id === typeId);
          return def ? def.matches.includes(book.edition) : false;
        });
        if (!typeMatch) return false;
      }

      if (filters.statuses.length > 0) {
        const statusMatch = filters.statuses.some((st) => {
          if (st === 'trending') return Boolean(book.isTrending);
          if (st === 'new-release') return Boolean(book.isNew || book.year >= 2026);
          if (st === 'staff-pick') return Boolean(book.isStaffPick);
          return true;
        });
        if (!statusMatch) return false;
      }

      if (filters.formats.length > 0) {
        const formatMatch = filters.formats.some((fmtId) => {
          const def = FORMAT_FILTERS.find((f) => f.id === fmtId);
          const candidateFormats = def ? def.matches : [fmtId];
          return candidateFormats.some((f) => book.formats?.includes(f));
        });
        if (!formatMatch) return false;
      }

      if (minP !== null && !Number.isNaN(minP) && book.pages < minP) return false;
      if (maxP !== null && !Number.isNaN(maxP) && book.pages > maxP) return false;
      if (yrFrom !== null && !Number.isNaN(yrFrom) && book.year < yrFrom) return false;
      if (yrTo !== null && !Number.isNaN(yrTo) && book.year > yrTo) return false;

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    if (sortBy === 'newest') sorted.sort((a, b) => b.year - a.year);
    return sorted;
  }, [books, collectionScope, searchQuery, authorQuery, sortBy, filters]);

  const activeFilterCount =
    filters.costs.length +
    filters.categories.length +
    filters.types.length +
    filters.statuses.length +
    filters.formats.length +
    filters.authors.length +
    (authorQuery.trim() ? 1 : 0) +
    (filters.minPages !== '' || filters.maxPages !== '' ? 1 : 0) +
    (filters.yearFrom !== '' || filters.yearTo !== '' ? 1 : 0);

  const handleResetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setAuthorQuery('');
    setSearchQuery('');
    setCollectionScope('all');
    setSortBy('rating');
  };

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.id === sortBy)?.label || 'Top Rated';

  return (
    <div className={`bn-explore-shell ${filtersOpen ? '' : 'is-filters-collapsed'}`}>
      {/* Left Filters Panel (Revealed ONLY after clicking Filters, glides smoothly) */}
      <div
        className={`bn-explore-sidebar-slot ${filtersOpen ? 'is-open' : ''}`}
        aria-hidden={!filtersOpen}
      >
        <aside className="bn-explore-sidebar" aria-label="Book filters">
          <div className="bn-sidebar-filter-head">
            <div className="bn-sidebar-filter-title-wrap">
              <SlidersHorizontal size={15} />
              <h2 className="bn-sidebar-filter-heading">Advanced Filters</h2>
              {activeFilterCount > 0 && (
                <span className="bn-sidebar-active-pill">{activeFilterCount}</span>
              )}
            </div>

            <button
              type="button"
              className="bn-sidebar-close-btn"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters panel"
            >
              <X size={15} />
            </button>
          </div>

          {/* 1. COST */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">COST</h3>
            <div className="bn-filter-list">
              {COST_FILTERS.map((opt) => {
                const checked = filters.costs.includes(opt.id);
                return (
                  <label key={opt.id} className="bn-filter-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setFilters((prev) => ({
                          ...prev,
                          costs: toggleArrayItem(prev.costs, opt.id),
                        }))
                      }
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 2. GENRES */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">GENRES</h3>
            <div className="bn-filter-list">
              {GENRE_FILTERS.map((cat) => {
                const checked = filters.categories.includes(cat.id);
                return (
                  <label key={cat.id} className="bn-filter-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setFilters((prev) => ({
                          ...prev,
                          categories: toggleArrayItem(prev.categories, cat.id),
                        }))
                      }
                    />
                    <span>{cat.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. TYPES (EDITION TYPES) */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">TYPES</h3>
            <div className="bn-filter-list">
              {EDITION_TYPE_FILTERS.map((tp) => {
                const checked = filters.types.includes(tp.id);
                return (
                  <label key={tp.id} className="bn-filter-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setFilters((prev) => ({
                          ...prev,
                          types: toggleArrayItem(prev.types, tp.id),
                        }))
                      }
                    />
                    <span>{tp.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 4. RELEASE STATUS */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">RELEASE STATUS</h3>
            <div className="bn-filter-list">
              {STATUS_FILTERS.map((st) => {
                const checked = filters.statuses.includes(st.id);
                return (
                  <label key={st.id} className="bn-filter-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setFilters((prev) => ({
                          ...prev,
                          statuses: toggleArrayItem(prev.statuses, st.id),
                        }))
                      }
                    />
                    <span>{st.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 5. FORMAT */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">FORMAT</h3>
            <div className="bn-filter-list">
              {FORMAT_FILTERS.map((fmt) => {
                const checked = filters.formats.includes(fmt.id);
                return (
                  <label key={fmt.id} className="bn-filter-check">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setFilters((prev) => ({
                          ...prev,
                          formats: toggleArrayItem(prev.formats, fmt.id),
                        }))
                      }
                    />
                    <span>{fmt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 6. PAGES RANGE */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">PAGES</h3>
            <div className="bn-range-row">
              <input
                type="number"
                min={100}
                max={600}
                className="bn-range-input"
                placeholder="Min"
                value={filters.minPages}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, minPages: e.target.value }))
                }
                aria-label="Minimum page count"
              />
              <span className="bn-range-sep" aria-hidden="true">
                –
              </span>
              <input
                type="number"
                min={100}
                max={600}
                className="bn-range-input"
                placeholder="Max"
                value={filters.maxPages}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, maxPages: e.target.value }))
                }
                aria-label="Maximum page count"
              />
            </div>
          </div>

          {/* 7. RELEASE YEAR RANGE */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">RELEASE YEAR</h3>
            <div className="bn-range-row">
              <input
                type="number"
                min={2020}
                max={2030}
                className="bn-range-input"
                placeholder="From"
                value={filters.yearFrom}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, yearFrom: e.target.value }))
                }
                aria-label="Release year from"
              />
              <span className="bn-range-sep" aria-hidden="true">
                –
              </span>
              <input
                type="number"
                min={2020}
                max={2030}
                className="bn-range-input"
                placeholder="To"
                value={filters.yearTo}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, yearTo: e.target.value }))
                }
                aria-label="Release year to"
              />
            </div>
          </div>

          {/* 8. AUTHORS */}
          <div className="bn-sidebar-group">
            <h3 className="bn-filter-col__title">AUTHORS</h3>
            <div className="bn-author-search-wrap">
              <UserSearch size={14} className="bn-author-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="bn-author-search-input"
                placeholder="Search author name..."
                value={authorQuery}
                onChange={(e) => setAuthorQuery(e.target.value)}
                aria-label="Filter by author name"
              />
            </div>

            <div className="bn-author-scroll-list">
              {visibleAuthors.length === 0 ? (
                <p className="bn-author-empty">No matching author.</p>
              ) : (
                visibleAuthors.map((authorObj) => {
                  const checked = filters.authors.includes(authorObj.name);
                  return (
                    <label key={authorObj.name} className="bn-filter-check">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            authors: toggleArrayItem(prev.authors, authorObj.name),
                          }))
                        }
                      />
                      <span className="bn-filter-check__text">{authorObj.name}</span>
                      <span className="bn-filter-check__count">{authorObj.count}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Panel Footer Actions */}
          <div className="bn-sidebar-footer">
            <button
              type="button"
              className="bn-sidebar-clear-btn"
              onClick={handleResetFilters}
            >
              <RotateCcw size={13} />
              <span>Reset Filters</span>
            </button>

            <button
              type="button"
              className="bn-sidebar-apply-btn"
              onClick={() => setFiltersOpen(false)}
            >
              <Check size={14} />
              <span>Update</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Main Explore Content */}
      <div className="bn-explore-main">
        <div className="bn-explore-header">
          <div className="bn-explore-toolbar">
            <div className="bn-explore-scope-pills" role="group" aria-label="Quick collections">
              <button
                type="button"
                className={`bn-scope-pill ${collectionScope === 'all' ? 'is-active' : ''}`}
                onClick={() => setCollectionScope('all')}
              >
                <span>All</span>
                <span className="bn-scope-pill__count">{books.length}</span>
              </button>

              <button
                type="button"
                className={`bn-scope-pill ${collectionScope === 'trending' ? 'is-active' : ''}`}
                onClick={() =>
                  setCollectionScope((prev) => (prev === 'trending' ? 'all' : 'trending'))
                }
              >
                <TrendingUp size={14} strokeWidth={2} />
                <span>Trending</span>
                <span className="bn-scope-pill__count">{trendingCount}</span>
              </button>

              <span className="bn-explore-result-meta">
                Showing {filteredBooks.length} of {books.length} editions
              </span>
            </div>

            <div className="bn-explore-tools-right">
              <div className="bn-explore-search-box">
                <Search size={15} className="bn-explore-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="bn-explore-search-input"
                  placeholder="Search title, author..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search title or author"
                />
              </div>

              {/* Luxury Editorial Sort Dropdown */}
              <div className="bn-sort-dropdown" ref={sortRef}>
                <button
                  type="button"
                  className={`bn-sort-trigger ${sortOpen ? 'is-open' : ''}`}
                  onClick={() => setSortOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={sortOpen}
                >
                  <ArrowUpDown size={14} className="bn-sort-icon" aria-hidden="true" />
                  <span>{activeSortLabel}</span>
                  <ChevronDown
                    size={14}
                    className={`bn-sort-chevron ${sortOpen ? 'is-rotated' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {sortOpen && (
                    <motion.div
                      className="bn-sort-menu"
                      role="listbox"
                      aria-label="Sort editions"
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 5, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="bn-sort-menu__head">Sort Editions</div>
                      {SORT_OPTIONS.map((opt) => {
                        const isSelected = sortBy === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={`bn-sort-option ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => {
                              setSortBy(opt.id);
                              setSortOpen(false);
                            }}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={14} aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                type="button"
                className={`bn-filters-toggle-btn ${filtersOpen ? 'is-open' : ''}`}
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
              >
                <SlidersHorizontal size={14} strokeWidth={2} />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="bn-filters-badge">{activeFilterCount}</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Catalog Grid */}
        {filteredBooks.length === 0 ? (
          <div className="bn-explore-empty">
            <p>No editions match your selected filters or author search.</p>
            <button
              type="button"
              className="bn-filter-update-btn"
              onClick={handleResetFilters}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="bn-explore-grid">
            {filteredBooks.map((book) => {
              const saved = wishlistIds.includes(book.id);
              return (
                <article key={book.id} className="bn-explore-card">
                  <div
                    className="bn-explore-card__media"
                    onClick={() => onStartReading?.(book)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onStartReading?.(book);
                      }
                    }}
                    aria-label={`Open ${book.title}`}
                  >
                    {book.isTrending && (
                      <span className="bn-explore-card__trending">Trending</span>
                    )}
                    <ExploreBookThumb book={book} />
                  </div>

                  <div className="bn-explore-card__info">
                    <h2
                      className="bn-explore-card__title"
                      title={book.title}
                      onClick={() => onStartReading?.(book)}
                    >
                      {book.title}
                    </h2>
                    <p className="bn-explore-card__author" title={book.author}>
                      {book.author}
                    </p>

                    <div className="bn-explore-card__price-row">
                      <PriceOffer
                        price={book.price}
                        originalPrice={book.originalPrice}
                        discountPercent={book.discountPercent}
                        compact
                      />
                    </div>

                    <div
                      className="bn-explore-card__rating-row"
                      title={`${book.rating.toFixed(1)} out of 5 · ${(
                        book.ratingsCount || 1240
                      ).toLocaleString()} ratings · ${(
                        book.reviewsCount || 318
                      ).toLocaleString()} reviews`}
                    >
                      <span className="bn-explore-rating-pill">
                        <span className="bn-explore-rating-score">
                          {book.rating.toFixed(1)}
                        </span>
                        <StarRating rating={book.rating} size={12} showValue={false} />
                      </span>
                      <span className="bn-explore-rating-count">
                        ({(book.ratingsCount || 1240).toLocaleString()} ratings)
                      </span>
                    </div>

                    <div className="bn-explore-card__actions">
                      <button
                        type="button"
                        className="bn-explore-btn bn-explore-btn--primary"
                        onClick={() => onAddToBag?.(book)}
                      >
                        Add to Bag
                      </button>
                      <button
                        type="button"
                        className={`bn-explore-btn bn-explore-btn--outline ${
                          saved ? 'is-saved' : ''
                        }`}
                        onClick={() => onToggleWishlist?.(book)}
                      >
                        {saved ? 'Saved' : 'Save'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
