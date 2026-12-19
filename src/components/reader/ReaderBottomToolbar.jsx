import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Square,
  Columns2,
  LayoutGrid,
  Volume2,
  Play,
  Pause,
  Square as StopIcon,
  ZoomOut,
  ZoomIn,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Globe,
  Gauge,
  X,
} from 'lucide-react';
import {
  TTS_ACCENT_OPTIONS,
  getVoicesForAccent,
  resolveTtsAccentOption,
} from '../../utils/readerDocumentLoaders';

const VOICE_SPEED_PRESETS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

function formatRateLabel(rate) {
  const num = Number(rate || 1);
  return `${Number(num.toFixed(2))}x`;
}

export function ReaderBottomToolbar({
  controlsVisible = true,
  currentPage,
  totalPages,
  sliderMaxPages,
  hasAccess,
  previewLimit,
  activeLeafIndex = 0,
  maxLeafIndex = 0,
  isFrontCover = false,
  isBackCover = false,
  showingGateSpread = false,
  viewMode,
  onChangeViewMode,
  thumbnailOpen,
  onToggleThumbnails,
  zoomScale,
  onZoomOut,
  onZoomIn,
  onResetZoom,
  isFullscreen,
  onToggleFullscreen,
  onPrevPage,
  onNextPage,
  onJumpToPage,
  ttsState = {
    supported: true,
    status: 'idle', // 'idle' | 'playing' | 'paused'
    rate: 1.0,
    accent: 'auto',
    voiceUri: '',
    voices: [],
    activeVoiceLabel: '',
    hasText: true,
  },
  onPlayAudio,
  onPauseAudio,
  onResumeAudio,
  onStopAudio,
  onChangeTtsRate,
  onChangeTtsAccent,
  onChangeTtsVoiceUri,
}) {
  const [pageInputOpen, setPageInputOpen] = useState(false);
  const [pageInputVal, setPageInputVal] = useState(String(currentPage));
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const audioClusterRef = useRef(null);

  useEffect(() => {
    if (!controlsVisible) {
      setVoiceMenuOpen(false);
      setPageInputOpen(false);
    }
  }, [controlsVisible]);

  useEffect(() => {
    if (!voiceMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (audioClusterRef.current && !audioClusterRef.current.contains(e.target)) {
        setVoiceMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setVoiceMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [voiceMenuOpen]);

  const ttsRate = Math.min(2.0, Math.max(0.5, Number(ttsState.rate || 1.0)));
  const ttsAccent = ttsState.accent || 'auto';
  const accentMeta = resolveTtsAccentOption(ttsAccent);
  const voicesForAccent = getVoicesForAccent(ttsState.voices || [], ttsAccent);
  const dropdownVoices =
    voicesForAccent.length > 0 ? voicesForAccent : ttsState.voices || [];

  const stepRate = (delta) => {
    const next = Math.min(
      2.0,
      Math.max(0.5, Math.round((ttsRate + delta) * 100) / 100)
    );
    onChangeTtsRate?.(next);
  };

  const handleJumpSubmit = (e) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInputVal, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      onJumpToPage?.(parsed);
    }
    setPageInputOpen(false);
  };

  return (
    <footer
      className="bn-r-bottom-bar"
      aria-label="Reading controls toolbar"
      aria-hidden={!controlsVisible}
    >
      {/* Left Group: Prev / Next + Page Counter / Go To Page */}
      <div className="bn-r-tb-group">
        <button
          type="button"
          className="bn-r-tb-btn"
          disabled={activeLeafIndex <= 0}
          onClick={onPrevPage}
          title="Previous Page (Left Arrow)"
          aria-label="Previous Page"
        >
          <ChevronLeft size={17} />
        </button>

        <button
          type="button"
          className="bn-r-tb-btn"
          disabled={maxLeafIndex > 0 && activeLeafIndex >= maxLeafIndex}
          onClick={onNextPage}
          title="Next Page (Right Arrow)"
          aria-label="Next Page"
        >
          <ChevronRight size={17} />
        </button>

        {pageInputOpen ? (
          <form className="bn-r-page-jump-form" onSubmit={handleJumpSubmit}>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={pageInputVal}
              autoFocus
              onChange={(e) => setPageInputVal(e.target.value)}
              onBlur={() => setPageInputOpen(false)}
              aria-label="Go to page number"
            />
            <span>/ {totalPages}</span>
          </form>
        ) : (
          <button
            type="button"
            className="bn-r-page-pill"
            onClick={() => {
              setPageInputVal(String(currentPage));
              setPageInputOpen(true);
            }}
            title="Click to jump to a specific page"
          >
            {isFrontCover ? (
              <>
                <strong>Cover</strong>
                <span>· {totalPages}p</span>
              </>
            ) : isBackCover ? (
              <>
                <strong>Back Cover</strong>
                <span>· {totalPages}p</span>
              </>
            ) : showingGateSpread ? (
              <>
                <strong>Preview</strong>
                <span>· {previewLimit}/{totalPages}</span>
              </>
            ) : (
              <>
                <strong>{currentPage}</strong>
                <span>/ {totalPages}</span>
                {!hasAccess && (
                  <small title={`First ${previewLimit} pages free in preview`}>
                    · {previewLimit} free
                  </small>
                )}
              </>
            )}
          </button>
        )}
      </div>

      {/* Center Group: Reading Progress Slider */}
      <div className="bn-r-tb-slider-wrap">
        <input
          type="range"
          min={1}
          max={Math.max(1, sliderMaxPages || totalPages)}
          value={Math.min(currentPage, Math.max(1, sliderMaxPages || totalPages))}
          onChange={(e) => onJumpToPage?.(Number(e.target.value))}
          aria-label="Reading progress slider"
          className="bn-r-progress-slider"
        />
      </div>

      {/* Right Group: Views, Thumbnail Grid, Read Aloud Audio, Zoom, Fullscreen */}
      <div className="bn-r-tb-group">
        <button
          type="button"
          className={`bn-r-tb-btn ${viewMode === 'single' ? 'is-active' : ''}`}
          onClick={() => onChangeViewMode?.('single')}
          title="Single Page View"
          aria-label="Single Page View"
        >
          <Square size={15} />
        </button>

        <button
          type="button"
          className={`bn-r-tb-btn ${viewMode === 'double' ? 'is-active' : ''}`}
          onClick={() => onChangeViewMode?.('double')}
          title="Double Page View"
          aria-label="Double Page View"
        >
          <Columns2 size={16} />
        </button>

        <button
          type="button"
          className={`bn-r-tb-btn ${thumbnailOpen ? 'is-active' : ''}`}
          onClick={onToggleThumbnails}
          title="Thumbnail / Grid View"
          aria-label="Thumbnail Grid View"
        >
          <LayoutGrid size={16} />
        </button>

        <span className="bn-r-tb-divider" aria-hidden="true" />

        {/* Read Aloud & Reading Voice Speed / Accent Controls */}
        <div
          className="bn-r-audio-cluster"
          ref={audioClusterRef}
          aria-label="Read Aloud and Reading Voice controls"
        >
          {ttsState.status === 'idle' && (
            <button
              type="button"
              className="bn-r-tb-btn"
              disabled={!ttsState.supported}
              onClick={onPlayAudio}
              title={ttsState.supported ? 'Read Aloud (Play)' : 'Speech synthesis unsupported'}
              aria-label="Read Aloud Play"
            >
              <Volume2 size={16} />
            </button>
          )}
          {ttsState.status === 'playing' && (
            <>
              <button
                type="button"
                className="bn-r-tb-btn is-active"
                onClick={onPauseAudio}
                title="Pause Read Aloud"
                aria-label="Pause Read Aloud"
              >
                <Pause size={15} />
              </button>
              <button
                type="button"
                className="bn-r-tb-btn"
                onClick={onStopAudio}
                title="Stop Read Aloud"
                aria-label="Stop Read Aloud"
              >
                <StopIcon size={14} />
              </button>
            </>
          )}
          {ttsState.status === 'paused' && (
            <>
              <button
                type="button"
                className="bn-r-tb-btn is-active"
                onClick={onResumeAudio}
                title="Resume Read Aloud"
                aria-label="Resume Read Aloud"
              >
                <Play size={15} />
              </button>
              <button
                type="button"
                className="bn-r-tb-btn"
                onClick={onStopAudio}
                title="Stop Read Aloud"
                aria-label="Stop Read Aloud"
              >
                <StopIcon size={14} />
              </button>
            </>
          )}

          {/* Inline Slow Down / Speed & Accent Pill / Fast Up */}
          <div className="bn-r-voice-inline">
            <button
              type="button"
              className="bn-r-tb-btn bn-r-tb-btn--xs"
              disabled={!ttsState.supported || ttsRate <= 0.5}
              onClick={() => stepRate(-0.25)}
              title="Slow down reading voice"
              aria-label="Slow down reading voice"
            >
              <Minus size={13} />
            </button>

            <button
              type="button"
              className={`bn-r-voice-pill ${voiceMenuOpen ? 'is-active' : ''}`}
              disabled={!ttsState.supported}
              onClick={() => setVoiceMenuOpen((open) => !open)}
              title="Reading Voice speed & accents"
              aria-label="Reading Voice speed and accent settings"
              aria-expanded={voiceMenuOpen}
            >
              <span>{formatRateLabel(ttsRate)}</span>
              <span className="bn-r-voice-pill__dot" aria-hidden="true">
                ·
              </span>
              <span>{accentMeta.shortLabel}</span>
            </button>

            <button
              type="button"
              className="bn-r-tb-btn bn-r-tb-btn--xs"
              disabled={!ttsState.supported || ttsRate >= 2.0}
              onClick={() => stepRate(0.25)}
              title="Speed up reading voice"
              aria-label="Speed up reading voice"
            >
              <Plus size={13} />
            </button>
          </div>

          {voiceMenuOpen && (
            <div
              className="bn-r-voice-popover"
              role="dialog"
              aria-label="Reading voice speed and accent settings"
            >
              <div className="bn-r-voice-pop__head">
                <strong>Reading Voice</strong>
                <button
                  type="button"
                  className="bn-r-icon-close"
                  onClick={() => setVoiceMenuOpen(false)}
                  aria-label="Close voice settings"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Voice Speed Controls */}
              <div className="bn-r-voice-section">
                <div className="bn-r-voice-section__head">
                  <span>
                    <Gauge size={13} aria-hidden="true" />
                    Voice Speed
                  </span>
                  <strong>{formatRateLabel(ttsRate)}</strong>
                </div>

                <div className="bn-r-voice-slider-row">
                  <button
                    type="button"
                    className="bn-r-voice-step-btn"
                    disabled={ttsRate <= 0.5}
                    onClick={() => stepRate(-0.25)}
                    aria-label="Slow down voice"
                    title="Slow down"
                  >
                    Slow
                  </button>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.05"
                    value={ttsRate}
                    onChange={(e) => onChangeTtsRate?.(Number(e.target.value))}
                    aria-label="Reading voice speed slider"
                  />
                  <button
                    type="button"
                    className="bn-r-voice-step-btn"
                    disabled={ttsRate >= 2.0}
                    onClick={() => stepRate(0.25)}
                    aria-label="Fast up voice"
                    title="Fast up"
                  >
                    Fast
                  </button>
                </div>

                <div className="bn-r-voice-presets">
                  {VOICE_SPEED_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`bn-r-voice-chip ${
                        Math.abs(ttsRate - preset) < 0.03 ? 'is-active' : ''
                      }`}
                      onClick={() => onChangeTtsRate?.(preset)}
                    >
                      {formatRateLabel(preset)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Accent Controls */}
              <div className="bn-r-voice-section">
                <div className="bn-r-voice-section__head">
                  <span>
                    <Globe size={13} aria-hidden="true" />
                    Voice Accent
                  </span>
                  <strong>{accentMeta.label}</strong>
                </div>

                <div className="bn-r-voice-accents">
                  {TTS_ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`bn-r-voice-chip ${
                        ttsAccent === opt.id ? 'is-active' : ''
                      }`}
                      onClick={() => onChangeTtsAccent?.(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {dropdownVoices.length > 0 && (
                  <div className="bn-r-voice-select-wrap">
                    <label htmlFor="bn-r-voice-select">Voice Model</label>
                    <select
                      id="bn-r-voice-select"
                      value={ttsState.voiceUri || ''}
                      onChange={(e) => onChangeTtsVoiceUri?.(e.target.value)}
                    >
                      <option value="">
                        Auto-match {accentMeta.shortLabel} voice
                      </option>
                      {dropdownVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {ttsState.activeVoiceLabel && (
                  <p className="bn-r-voice-active-note">
                    Active: {ttsState.activeVoiceLabel}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <span className="bn-r-tb-divider" aria-hidden="true" />

        <button
          type="button"
          className="bn-r-tb-btn"
          disabled={zoomScale <= 60}
          onClick={onZoomOut}
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          <ZoomOut size={16} />
        </button>

        <button
          type="button"
          className="bn-r-zoom-label"
          onClick={onResetZoom}
          title="Click to reset zoom to 100%"
          aria-label={`Current zoom ${zoomScale}%, click to reset to 100%`}
        >
          {zoomScale}%
        </button>

        <button
          type="button"
          className="bn-r-tb-btn"
          disabled={zoomScale >= 160}
          onClick={onZoomIn}
          title="Zoom In"
          aria-label="Zoom In"
        >
          <ZoomIn size={16} />
        </button>

        <button
          type="button"
          className="bn-r-tb-btn"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          aria-label={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
        >
          {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
    </footer>
  );
}
