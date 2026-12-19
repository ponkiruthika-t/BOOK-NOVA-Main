import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import dashboardHeroBooks from '../../assets/dashboard-hero-books.jpg';

/**
 * Hero welcome card matching BookNova's forest/pista palette with studio books artwork.
 */
export function DashboardHeroBanner({
  badgeLeft,
  headline,
  ctaLabel,
  onCtaClick,
  heroImage = dashboardHeroBooks,
  heroAlt = 'Curated hardcover books editorial showcase',
}) {
  return (
    <section className="ad-hero-card">
      <div className="ad-hero-card__art-wrap" aria-hidden="true">
        <img src={heroImage} alt={heroAlt} className="ad-hero-card__art" />
      </div>

      <div className="ad-hero-card__content">
        {badgeLeft && (
          <div className="ad-hero-card__badges">
            <span className="ad-hero-chip ad-hero-chip--white">{badgeLeft}</span>
          </div>
        )}

        <h1 className="ad-hero-card__title">{headline}</h1>

        {ctaLabel && (
          <div className="ad-hero-card__actions">
            <button
              type="button"
              className="ad-hero-cta"
              onClick={onCtaClick}
            >
              <span>{ctaLabel}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Clean executive KPI tile supporting optional circular progress gauge & pista highlight mode.
 */
export function DashboardKpiTile({
  label,
  value,
  subtext,
  badge,
  badgeTone = 'mint', // 'mint' | 'dark' | 'amber'
  ringPercent,
  icon: Icon,
  highlight = false,
  onClick,
}) {
  const Tag = onClick ? 'button' : 'div';
  const clampedRing = Math.max(0, Math.min(100, Number(ringPercent || 0)));
  const r = 19;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (clampedRing / 100) * circ;

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`ad-tile-card ${highlight ? 'ad-tile-card--mint' : ''} ${
        onClick ? 'is-clickable' : ''
      }`}
    >
      <div className="ad-tile-card__main">
        <div className="ad-tile-card__top">
          <span className="ad-tile-card__label">{label}</span>
          {badge && badgeTone !== 'dark' && (
            <span className={`ad-tile-pill ad-tile-pill--${badgeTone}`}>{badge}</span>
          )}
          {Icon && !badge && (
            <span className="ad-tile-icon" aria-hidden="true">
              <Icon size={15} strokeWidth={2} />
            </span>
          )}
        </div>

        <div className="ad-tile-card__bottom">
          <div className="ad-tile-card__value">{value}</div>
          {badge && badgeTone === 'dark' ? (
            <span className="ad-tile-pill ad-tile-pill--dark">{badge}</span>
          ) : (
            subtext && <span className="ad-tile-card__sub">{subtext}</span>
          )}
        </div>
      </div>

      {typeof ringPercent === 'number' && (
        <div className="ad-ring-gauge" aria-label={`${clampedRing}%`}>
          <svg viewBox="0 0 48 48" className="ad-ring-gauge__svg">
            <circle className="ad-ring-gauge__track" cx="24" cy="24" r={r} />
            <circle
              className="ad-ring-gauge__fill"
              cx="24"
              cy="24"
              r={r}
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="ad-ring-gauge__text">{clampedRing}%</span>
        </div>
      )}
    </Tag>
  );
}

export const formatYAxisTick = (val, valueType) => {
  const n = Number(val || 0);
  if (valueType === 'currency') {
    if (n === 0) return '₹0';
    if (n >= 100000) {
      const lakhs = n / 100000;
      return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
    }
    if (n >= 1000) {
      const k = n / 1000;
      return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
    }
    return `₹${n}`;
  }
  if (n >= 1000) {
    const k = n / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${n}`;
};

export function computeYAxisScale(rawMax, valueType) {
  const safeRaw = Math.max(0, Number(rawMax || 0));
  if (safeRaw === 0) {
    const axisMax = valueType === 'currency' ? 10000 : 4;
    const step = axisMax / 4;
    return {
      axisMax,
      ticks: [4, 3, 2, 1, 0].map((m) => ({
        value: m * step,
        label: formatYAxisTick(m * step, valueType),
      })),
    };
  }

  if (valueType !== 'currency' && safeRaw <= 5) {
    const steps = Math.max(2, Math.ceil(safeRaw));
    const ticks = [];
    for (let v = steps; v >= 0; v -= 1) {
      ticks.push({ value: v, label: formatYAxisTick(v, valueType) });
    }
    return { axisMax: steps, ticks };
  }

  const roughStep = safeRaw / 4;
  const mag = 10 ** Math.floor(Math.log10(roughStep));
  const norm = roughStep / mag;
  const niceBases = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const niceNorm = niceBases.find((b) => b >= norm) || 10;
  const step = niceNorm * mag;
  const axisMax = step * 4;
  const ticks = [4, 3, 2, 1, 0].map((m) => ({
    value: m * step,
    label: formatYAxisTick(m * step, valueType),
  }));
  return { axisMax, ticks };
}

/**
 * Vertical bar chart with scaled Y-axis ticks, gridlines, and X-axis baseline.
 */
export function DashboardPillBarChart({
  title,
  subtitle,
  series = [],
  periods = [],
  activePeriod,
  onPeriodChange,
  onBarClick,
  valueType = 'count', // 'currency' | 'count'
  yAxisLabel,
  xAxisLabel,
}) {
  const [hoveredKey, setHoveredKey] = useState(null);
  const rawMax = Math.max(0, ...series.map((d) => Number(d.value || 0)));
  const { axisMax, ticks } = computeYAxisScale(rawMax, valueType);
  const tickCount = Math.max(2, ticks.length);

  return (
    <section className="ad-panel ad-panel--compact ad-chart-panel">
      <div className="ad-chart-panel__head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="ad-chart-panel__sub">{subtitle}</p>}
        </div>

        {periods.length > 0 && (
          <div className="ad-seg-pills" role="tablist" aria-label={title}>
            {periods.map((p) => (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={activePeriod === p.key}
                className={`ad-seg-pill ${activePeriod === p.key ? 'is-active' : ''}`}
                onClick={() => onPeriodChange?.(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ad-xy-chart">
        {yAxisLabel && <div className="ad-xy-y-title">{yAxisLabel}</div>}

        <div className="ad-xy-grid">
          {/* Y-Axis Labels */}
          <div className="ad-y-axis" aria-hidden="true">
            {ticks.map((t, idx) => (
              <span
                key={t.value}
                className="ad-y-tick"
                style={{ top: `${(idx / (tickCount - 1)) * 100}%` }}
              >
                {t.label}
              </span>
            ))}
          </div>

          {/* Plot Canvas + Bars + X-Axis */}
          <div className="ad-xy-plot-col">
            <div className="ad-xy-plot">
              {ticks.map((t, idx) => (
                <span
                  key={t.value}
                  className={`ad-xy-gridline ${idx === tickCount - 1 ? 'is-zero' : ''}`}
                  style={{ top: `${(idx / (tickCount - 1)) * 100}%` }}
                  aria-hidden="true"
                />
              ))}

              <div className="ad-xy-bars">
                {series.map((item) => {
                  const val = Number(item.value || 0);
                  const pct = Math.min(100, Math.max(0, (val / Math.max(1, axisMax)) * 100));
                  const isPeak = val > 0 && val === rawMax;
                  const Tag = onBarClick ? 'button' : 'div';
                  return (
                    <Tag
                      key={item.key}
                      type={onBarClick ? 'button' : undefined}
                      className={`ad-xy-bar-col ${isPeak ? 'is-peak' : ''} ${
                        onBarClick ? 'is-clickable' : ''
                      }`}
                      onClick={onBarClick ? () => onBarClick(item) : undefined}
                      onMouseEnter={() => setHoveredKey(item.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                    >
                      <div className="ad-xy-bar-slot">
                        <div
                          className={`ad-xy-bar-fill ${isPeak ? 'is-peak' : ''} ${
                            hoveredKey === item.key ? 'is-hovered' : ''
                          } ${val === 0 ? 'is-zero' : ''}`}
                          style={{ height: val === 0 ? '3px' : `${Math.max(4, pct)}%` }}
                        >
                          <span className="ad-xy-bar-val">{item.displayValue ?? val}</span>
                        </div>
                      </div>
                    </Tag>
                  );
                })}
              </div>
            </div>

            {/* X-Axis Labels */}
            <div className="ad-x-axis">
              {series.map((item) => (
                <span key={item.key} className="ad-x-tick" title={item.label}>
                  {item.label}
                </span>
              ))}
            </div>

            {xAxisLabel && <div className="ad-x-axis-title">{xAxisLabel}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
