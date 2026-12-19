import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  AlertTriangle,
  CheckCircle2,
  Search,
  Plus,
} from 'lucide-react';
import { formatINR } from '../../data/books';

/**
 * Score text fields against a search query:
 * 0 = exact match, 1 = prefix match, 2 = word-prefix match, 3 = substring, -1 = no match.
 */
export function rankSearchMatch(query, ...fields) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return 0;
  let best = -1;
  for (const raw of fields) {
    const text = String(raw ?? '').trim().toLowerCase();
    if (!text) continue;
    if (text === q) return 0;
    if (text.startsWith(q)) {
      best = best === -1 ? 1 : Math.min(best, 1);
    } else if (text.split(/[\s·\-_,/]+/).some((tok) => tok.startsWith(q))) {
      best = best === -1 ? 2 : Math.min(best, 2);
    } else if (text.includes(q)) {
      best = best === -1 ? 3 : Math.min(best, 3);
    }
  }
  return best;
}

/**
 * Download tabular rows directly in browser as UTF-8 CSV.
 */
export function exportRowsToCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob(['\ufeff' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Printable PDF export helper using dedicated formatted window print view.
 */
export function exportReportPDF(title, subtitle, summaryItems = [], headers = [], rows = []) {
  const w = window.open('', '_blank', 'width=960,height=720');
  if (!w) {
    window.print();
    return;
  }
  const summaryHtml = summaryItems
    .map(
      (s) =>
        `<div class="sum-card"><span>${s.label}</span><strong>${s.value}</strong></div>`
    )
    .join('');
  const theadHtml = headers.map((h) => `<th>${h}</th>`).join('');
  const tbodyHtml = rows
    .map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`)
    .join('');

  w.document.write(`<!doctype html>
<html>
<head>
  <title>BOOKNOVA · ${title}</title>
  <style>
    body { font-family: Inter, -apple-system, sans-serif; padding: 28px; color: #151b17; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #173226; padding-bottom: 12px; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 20px; color: #173226; }
    p { margin: 4px 0 0; font-size: 12px; color: #48524b; }
    .meta { font-size: 11px; color: #6c8072; }
    .sum-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
    .sum-card { border: 1px solid #d5e2d8; background: #f4f8f4; border-radius: 8px; padding: 10px 12px; }
    .sum-card span { display: block; font-size: 11px; color: #48524b; margin-bottom: 4px; }
    .sum-card strong { font-size: 15px; color: #173226; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #dfe7e0; padding: 8px 10px; text-align: left; }
    th { background: #0f3b26; color: #ffffff; font-weight: 600; }
    tr:nth-child(even) td { background: #fafcfa; }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <h1>BOOKNOVA — ${title}</h1>
      <p>${subtitle}</p>
    </div>
    <div class="meta">Generated: ${new Date().toLocaleString('en-IN')}</div>
  </div>
  ${summaryHtml ? `<div class="sum-grid">${summaryHtml}</div>` : ''}
  <table>
    <thead><tr>${theadHtml}</tr></thead>
    <tbody>${tbodyHtml}</tbody>
  </table>
</body>
</html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}

const BADGE_TONES = {
  active: 'success',
  approved: 'success',
  verified: 'success',
  paid: 'success',
  completed: 'success',
  delivered: 'success',
  published: 'success',
  settled: 'success',
  'in stock': 'success',
  pending: 'warning',
  pending_approval: 'warning',
  new_application: 'info',
  requested: 'warning',
  processing: 'warning',
  packed: 'info',
  shipped: 'info',
  'in transit': 'info',
  'out for delivery': 'gold',
  'document review': 'warning',
  'otp verified': 'info',
  upcoming: 'info',
  'low stock': 'warning',
  'ready for pickup': 'info',
  'binding & qc': 'warning',
  'awaiting confirmation': 'warning',
  'order placed': 'info',
  rejected: 'danger',
  suspended: 'danger',
  cancelled: 'danger',
  failed: 'danger',
  inactive: 'neutral',
  hidden: 'neutral',
  expired: 'neutral',
  refunded: 'gold',
  'out of stock': 'danger',
  'verification failed': 'danger',
  'cancelled before dispatch': 'danger',
  'returned to vendor': 'gold',
};

function formatStatusLabel(raw) {
  return String(raw || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AdminStatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const tone = BADGE_TONES[key] || 'neutral';
  return (
    <span className={`ad-badge ad-badge--${tone}`}>
      <span className="ad-badge__dot" aria-hidden="true" />
      <span>{label || formatStatusLabel(status)}</span>
    </span>
  );
}

export function AdminStatCard({
  icon: Icon,
  label,
  value,
  subtext,
  trend,
  tone = 'default',
  onClick,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`ad-stat-card ad-stat-card--${tone} ${onClick ? 'is-clickable' : ''}`}
    >
      <div className="ad-stat-card__top">
        <span className="ad-stat-card__label">{label}</span>
        {Icon && (
          <span className="ad-stat-card__icon" aria-hidden="true">
            <Icon size={17} strokeWidth={1.9} />
          </span>
        )}
      </div>
      <div className="ad-stat-card__value">{value}</div>
      {(subtext || trend) && (
        <div className="ad-stat-card__foot">
          {trend && <span className="ad-stat-card__trend">{trend}</span>}
          {subtext && <span className="ad-stat-card__sub">{subtext}</span>}
        </div>
      )}
    </Tag>
  );
}

export function AdminPagination({
  page,
  pageSize = 6,
  totalItems,
  onPageChange,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="ad-pagination">
      <span className="ad-pagination__info">
        Showing {start}–{end} of {totalItems} records
      </span>
      <div className="ad-pagination__controls">
        <button
          type="button"
          className="ad-icon-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="ad-pagination__page">
          Page {safePage} / {totalPages}
        </span>
        <button
          type="button"
          className="ad-icon-btn"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export function AdminModal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 680,
  footer,
  children,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="ad-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.();
          }}
        >
          <motion.div
            className="ad-modal-card"
            style={{ maxWidth }}
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="ad-modal-head">
              <div>
                <h3>{title}</h3>
                {subtitle && <p>{subtitle}</p>}
              </div>
              <button
                type="button"
                className="ad-icon-btn"
                onClick={onClose}
                aria-label="Close modal"
              >
                <X size={17} />
              </button>
            </div>
            <div className="ad-modal-body">{children}</div>
            {footer && <div className="ad-modal-foot">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm Action',
  tone = 'forest',
  requireReason = false,
  reasonPlaceholder = 'Enter reason or note (optional)...',
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  return (
    <AdminModal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth={460}
      footer={
        <>
          <button type="button" className="ad-btn ad-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`ad-btn ad-btn--${tone === 'danger' ? 'danger' : 'primary'}`}
            onClick={() => onConfirm?.(reason.trim())}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="ad-confirm-body">
        <span className={`ad-confirm-icon ad-confirm-icon--${tone}`}>
          {tone === 'danger' ? <AlertTriangle size={22} /> : <CheckCircle2 size={22} />}
        </span>
        <p className="ad-confirm-msg">{message}</p>
      </div>
      {requireReason && (
        <div className="ad-field" style={{ marginTop: '0.85rem' }}>
          <label>Reason / Remarks</label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={reasonPlaceholder}
          />
        </div>
      )}
    </AdminModal>
  );
}

/**
 * Interactive Grouped or Single Bar Chart (supports Light/Dark mode via CSS variables)
 */
export function AdminBarChart({
  data = [],
  labelKey = 'label',
  series = [{ key: 'value', label: 'Value', color: 'var(--ad-accent)' }],
  height = 220,
  formatter = formatINR,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxVal = Math.max(
    1,
    ...data.flatMap((row) => series.map((s) => Number(row[s.key] || 0)))
  );

  return (
    <div className="ad-chart-box">
      <div className="ad-chart-legend">
        {series.map((s) => (
          <span key={s.key} className="ad-chart-legend__item">
            <i style={{ backgroundColor: s.color }} />
            {s.label}
          </span>
        ))}
      </div>

      <div className="ad-bar-chart" style={{ height }}>
        {data.map((row, idx) => (
          <div
            key={row[labelKey]}
            className="ad-bar-chart__group"
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
          >
            {hoverIdx === idx && (
              <div className="ad-chart-tooltip">
                <strong>{row[labelKey]}</strong>
                {series.map((s) => (
                  <div key={s.key}>
                    <span>{s.label}:</span>{' '}
                    <b>{formatter ? formatter(row[s.key]) : row[s.key]}</b>
                  </div>
                ))}
              </div>
            )}
            <div className="ad-bar-chart__bars">
              {series.map((s) => {
                const raw = Number(row[s.key] || 0);
                const pct = Math.max(4, Math.round((raw / maxVal) * 100));
                return (
                  <motion.div
                    key={s.key}
                    className="ad-bar-chart__bar"
                    style={{ backgroundColor: s.color }}
                    initial={{ height: '0%' }}
                    animate={{ height: `${pct}%` }}
                    transition={{ duration: 0.45, delay: idx * 0.04 }}
                  />
                );
              })}
            </div>
            <span className="ad-bar-chart__label">{row[labelKey]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Interactive SVG Line & Area Chart for Revenue / Trend Analysis
 */
export function AdminLineAreaChart({
  data = [],
  labelKey = 'label',
  valueKey = 'platformRevenue',
  height = 210,
  formatter = formatINR,
}) {
  const [activeIdx, setActiveIdx] = useState(null);
  if (!data.length) return null;

  const width = 560;
  const padX = 24;
  const padY = 22;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const maxVal = Math.max(1, ...data.map((d) => Number(d[valueKey] || 0)));

  const points = data.map((d, i) => {
    const x = padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const val = Number(d[valueKey] || 0);
    const y = padY + innerH - (val / maxVal) * innerH;
    return { x, y, val, label: d[labelKey] };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath = `M ${points[0].x},${padY + innerH} L ${points
    .map((p) => `${p.x},${p.y}`)
    .join(' L ')} L ${points[points.length - 1].x},${padY + innerH} Z`;

  return (
    <div className="ad-line-chart-wrap">
      {activeIdx !== null && points[activeIdx] && (
        <div className="ad-line-chart-readout">
          <span>{points[activeIdx].label}:</span>{' '}
          <strong>
            {formatter ? formatter(points[activeIdx].val) : points[activeIdx].val}
          </strong>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="ad-line-chart-svg"
        role="img"
        aria-label="Trend analytics chart"
      >
        <defs>
          <linearGradient id="adGreenFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ad-accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--ad-accent)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = padY + innerH - step * innerH;
          return (
            <line
              key={step}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--ad-border)"
              strokeDasharray="3 4"
            />
          );
        })}

        <path d={areaPath} fill="url(#adGreenFill)" />
        <polyline
          fill="none"
          stroke="var(--ad-accent)"
          strokeWidth="2.8"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        {points.map((p, idx) => (
          <g
            key={p.label}
            className="ad-line-point"
            onMouseEnter={() => setActiveIdx(idx)}
            onMouseLeave={() => setActiveIdx(null)}
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={activeIdx === idx ? 6.5 : 4.2}
              fill="var(--ad-surface)"
              stroke="var(--ad-gold)"
              strokeWidth="2.5"
            />
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              fontSize="11"
              fill="var(--ad-text-muted)"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Clean Horizontal Progress Bars (for Vendor Performance & Categories)
 */
export function AdminHorizontalBars({ items = [], formatter = formatINR }) {
  const maxVal = Math.max(1, ...items.map((it) => Number(it.value || 0)));
  return (
    <div className="ad-hbar-list">
      {items.map((item) => {
        const pct = Math.min(100, Math.round((Number(item.value || 0) / maxVal) * 100));
        return (
          <div key={item.label} className="ad-hbar-item">
            <div className="ad-hbar-item__head">
              <span>{item.label}</span>
              <strong>
                {formatter ? formatter(item.value) : item.value}
                {item.sub ? <small> · {item.sub}</small> : null}
              </strong>
            </div>
            <div className="ad-hbar-track">
              <motion.div
                className="ad-hbar-fill"
                style={{ backgroundColor: item.color || 'var(--ad-accent)' }}
                initial={{ width: '0%' }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.45 }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Clean Segmented SVG Donut Chart
 */
export function AdminDonutChart({
  segments = [],
  centerLabel = 'Total',
  centerValue = '0',
}) {
  const total = Math.max(
    1,
    segments.reduce((sum, s) => sum + Number(s.value || 0), 0)
  );
  const r = 48;
  const c = 2 * Math.PI * r;
  let cumulative = 0;

  return (
    <div className="ad-donut-wrap">
      <div className="ad-donut-svg-box">
        <svg viewBox="0 0 130 130" width="136" height="136">
          <circle
            cx="65"
            cy="65"
            r={r}
            fill="none"
            stroke="var(--ad-pista)"
            strokeWidth="15"
          />
          {segments.map((seg) => {
            const val = Number(seg.value || 0);
            const dash = (val / total) * c;
            const offset = c - (cumulative / total) * c;
            cumulative += val;
            return (
              <circle
                key={seg.label}
                cx="65"
                cy="65"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="15"
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={offset}
                transform="rotate(-90 65 65)"
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="ad-donut-center">
          <strong>{centerValue}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>

      <div className="ad-donut-legend">
        {segments.map((seg) => (
          <div key={seg.label} className="ad-donut-legend__row">
            <span className="ad-donut-legend__left">
              <i style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <strong>{seg.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Shared BookNova Sage / Forest-Green Accessible Custom Select Dropdown
 */
export function AdminSelectMenu({
  value,
  options = [],
  onChange,
  icon: Icon,
  label,
  defaultVal,
  fullWidth = false,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeOpt = options.find((o) => o.value === value) || options[0];
  const isFiltered = defaultVal !== undefined && value !== defaultVal;

  return (
    <div
      className={`ad-filter-dd ${fullWidth ? 'ad-filter-dd--full' : ''}`}
      ref={wrapRef}
    >
      <button
        type="button"
        className={`ad-filter-dd__btn ${fullWidth ? 'ad-filter-dd__btn--form' : ''} ${
          open ? 'is-open' : ''
        } ${isFiltered ? 'is-filtered' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
      >
        <span className="ad-filter-dd__value-wrap">
          {Icon && (
            <Icon size={14} className="ad-filter-dd__icon" aria-hidden="true" />
          )}
          <span className="ad-filter-dd__label">{activeOpt?.label}</span>
        </span>
        <ChevronDown
          size={14}
          className={`ad-filter-dd__chev ${open ? 'is-rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className={`ad-filter-dd__menu ${
            fullWidth ? 'ad-filter-dd__menu--full' : ''
          }`}
          role="listbox"
          aria-label={label}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`ad-filter-dd__opt ${selected ? 'is-selected' : ''}`}
                onClick={() => {
                  onChange?.(opt.value);
                  setOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {selected && <Check size={13} className="ad-filter-dd__check" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Reusable Minimal Centered Directory Card (Search + Optional Filters/Add + Single-line '>' rows)
 * Mirrors the unified BookNova portal directory pattern across Vendor & Super Admin sections.
 */
export function AdminDirectoryCard({
  title,
  searchPlaceholder = 'Search...',
  searchValue = '',
  onSearchChange,
  filterControls = null,
  actionLabel = '',
  onAction = null,
  actionIcon: ActionIcon = Plus,
  actionDisabled = false,
  items = [],
  renderLabel = (item) => item?.name || item?.title || item?.bookName || String(item?.id || ''),
  getKey = (item, idx) => item?.id || idx,
  onItemClick,
  emptyText = 'No records match your search.',
  page = null,
  pageSize = 8,
  totalItems = null,
  onPageChange = null,
  maxWidth = 1020,
}) {
  const showToolbar =
    typeof onSearchChange === 'function' || Boolean(filterControls) || Boolean(actionLabel && onAction);

  return (
    <section
      className="ad-panel ad-dir-card"
      style={maxWidth ? { maxWidth } : undefined}
    >
      {title && <h2 className="ad-dir-card__title">{title}</h2>}

      {showToolbar && (
        <div className="ad-dir-card__toolbar">
          {typeof onSearchChange === 'function' && (
            <div className="ad-dir-search">
              <Search size={15} className="ad-dir-search__icon" aria-hidden="true" />
              <input
                type="search"
                className="ad-dir-search__input"
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label={searchPlaceholder}
              />
            </div>
          )}

          {filterControls}

          {actionLabel && onAction && (
            <button
              type="button"
              className="ad-btn ad-dir-add-btn"
              onClick={onAction}
              disabled={actionDisabled}
            >
              {ActionIcon && <ActionIcon size={14} />}
              <span>{actionLabel}</span>
            </button>
          )}
        </div>
      )}

      <div className="ad-dir-list">
        {items.length === 0 ? (
          <div className="ad-dir-empty">{emptyText}</div>
        ) : (
          items.map((item, idx) => (
            <button
              key={getKey(item, idx)}
              type="button"
              className="ad-dir-row"
              onClick={() => onItemClick?.(item)}
            >
              <span className="ad-dir-row__label">{renderLabel(item)}</span>
              <ChevronRight size={16} className="ad-dir-row__chev" aria-hidden="true" />
            </button>
          ))
        )}
      </div>

      {onPageChange && page !== null && totalItems !== null && totalItems > pageSize && (
        <AdminPagination
          page={page}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={onPageChange}
        />
      )}
    </section>
  );
}

/**
 * Extract the UPI ID attached to an order record or encoded inside paymentMethod (e.g. "UPI (handle@okaxis)").
 */
export function resolveOrderUpiId(order) {
  if (!order) return '';
  if (order.upiId) return String(order.upiId).trim();
  if (order.upi_id) return String(order.upi_id).trim();
  const match = String(order.paymentMethod || '').match(/\(([^)\s]+@[^)\s]+)\)/);
  return match ? match[1] : '';
}
