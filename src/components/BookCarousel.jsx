import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BookCover } from './BookCover/BookCover';
import { BookStack, getStackTransforms } from './BookStack';
import { Button } from './Button/Button';
import { StarRating } from './StarRating';
import { PriceOffer } from './PriceOffer';
import '../styles/BookCarousel.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];
const AUTO_ADVANCE_MS = 2300;

/**
 * Signed circular offset so books wrap seamlessly around center index 0.
 */
function getCircularOffset(index, activeIndex, total) {
  let diff = index - activeIndex;
  const half = Math.floor(total / 2);
  if (diff > half) diff -= total;
  if (diff < -half) diff += total;
  return diff;
}

/**
 * Unified 3D Stack -> Seamless Horizontal Book Carousel.
 * Displays updated modern sans book details under rotation and Read Full Book redirect.
 */
export function BookCarousel({
  books,
  phase,
  activeIndex,
  onSelectIndex,
  onStartReading,
  onReadBook,
}) {
  const [isPaused, setIsPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (phase !== 'carousel' || isPaused || books.length <= 1) return undefined;

    const timer = window.setInterval(() => {
      onSelectIndex((prev) => (prev + 1) % books.length);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [phase, isPaused, books.length, onSelectIndex]);

  const activeBook = books[activeIndex] || books[0];
  const stepSpacing =
    viewportWidth < 480
      ? 148
      : viewportWidth < 640
      ? 176
      : viewportWidth < 1024
      ? 245
      : 302;
  const stackSpread =
    viewportWidth < 480
      ? 105
      : viewportWidth < 640
      ? 130
      : viewportWidth < 1024
      ? 195
      : 240;

  const isCarousel = phase === 'carousel';

  const goPrev = () => {
    onSelectIndex((prev) => (prev - 1 + books.length) % books.length);
  };

  const goNext = () => {
    onSelectIndex((prev) => (prev + 1) % books.length);
  };

  return (
    <div id="hero-stage" className="bn-carousel">
      <motion.div
        className="bn-carousel__aura"
        animate={{
          background: `radial-gradient(circle, ${activeBook.palette.glow} 0%, rgba(197, 162, 103, 0.14) 48%, transparent 74%)`,
        }}
        transition={{ duration: 0.8, ease: EDITORIAL_EASE }}
        aria-hidden="true"
      />

      <motion.div
        className="bn-carousel__stage"
        onPanEnd={(_, info) => {
          if (!isCarousel) return;
          if (info.offset.x < -50) goNext();
          if (info.offset.x > 50) goPrev();
        }}
      >
        <BookStack visible={phase === 'stack'} />

        <div className="bn-carousel__track">
          {books.map((book, index) => {
            const offset = getCircularOffset(index, activeIndex, books.length);
            const absOffset = Math.abs(offset);
            const isCenter = offset === 0;
            const isVisible = !isCarousel || absOffset <= 2;

            const targetPose = !isCarousel
              ? getStackTransforms(offset, index, books.length, phase, stackSpread)
              : {
                  x: offset * stepSpacing,
                  y: isCenter ? 4 : absOffset === 1 ? 18 : 30,
                  z: isCenter ? 40 : (2 - absOffset) * 16,
                  rotateX: 0,
                  rotateY: offset * -16,
                  rotateZ: 0,
                  scale: isCenter ? 1.06 : absOffset === 1 ? 0.84 : 0.7,
                  opacity: !isVisible
                    ? 0
                    : isCenter
                    ? 1
                    : absOffset === 1
                    ? 0.92
                    : 0.56,
                };

            const zIndex = !isCarousel
              ? phase === 'stack'
                ? books.length - index + 10
                : 30 - absOffset * 6
              : 30 - absOffset * 8;

            return (
              <motion.div
                key={book.id}
                className={`bn-carousel__slide ${isCenter ? 'is-center' : ''}`}
                style={{
                  zIndex,
                  pointerEvents: isVisible ? 'auto' : 'none',
                }}
                initial={{
                  x: offset * 10,
                  y: index * -10 + 10,
                  z: (books.length - index) * 20,
                  rotateX: 44,
                  rotateY: -18,
                  rotateZ: -8 + index * 3.5,
                  scale: 0.88,
                  opacity: 0.85,
                }}
                animate={targetPose}
                whileHover={
                  isCarousel
                    ? isCenter
                      ? { y: -4, scale: 1.09 }
                      : {
                          y: targetPose.y - 6,
                          opacity: Math.min(1, targetPose.opacity + 0.1),
                        }
                    : undefined
                }
                transition={{
                  duration: phase === 'stack' ? 0.7 : 0.65,
                  delay: phase === 'stack' ? index * 0.04 : 0,
                  ease: EDITORIAL_EASE,
                }}
                onMouseEnter={() => {
                  if (isCarousel && isCenter) setIsPaused(true);
                }}
                onMouseLeave={() => {
                  if (isCarousel && isCenter) setIsPaused(false);
                }}
                onClick={() => {
                  if (!isCarousel) return;
                  if (isCenter) {
                    onStartReading?.(book);
                  } else {
                    onSelectIndex(index);
                  }
                }}
              >
                <BookCover
                  book={book}
                  size="lg"
                  active={isCarousel ? isCenter : index === 0}
                  showPages
                  showPrice={isCarousel && isCenter}
                />
              </motion.div>
            );
          })}
        </div>

        <motion.button
          type="button"
          className="bn-carousel__arrow bn-carousel__arrow--prev"
          onClick={goPrev}
          aria-label="Previous featured book"
          animate={{ opacity: isCarousel ? 1 : 0 }}
          transition={{ duration: 0.35 }}
          style={{ pointerEvents: isCarousel ? 'auto' : 'none' }}
        >
          <ChevronLeft size={20} strokeWidth={1.65} />
        </motion.button>

        <motion.button
          type="button"
          className="bn-carousel__arrow bn-carousel__arrow--next"
          onClick={goNext}
          aria-label="Next featured book"
          animate={{ opacity: isCarousel ? 1 : 0 }}
          transition={{ duration: 0.35 }}
          style={{ pointerEvents: isCarousel ? 'auto' : 'none' }}
        >
          <ChevronRight size={20} strokeWidth={1.65} />
        </motion.button>
      </motion.div>

      <motion.div
        className="bn-carousel__controls"
        animate={{ opacity: isCarousel ? 1 : 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="bn-carousel__dots" role="tablist" aria-label="Featured books">
          {books.map((book, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={book.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Select ${book.title}`}
                className={`bn-carousel__dot ${active ? 'is-active' : ''}`}
                onClick={() => onSelectIndex(idx)}
              >
                {active && !isPaused && isCarousel && (
                  <motion.span
                    key={`progress-${activeIndex}`}
                    className="bn-carousel__dot-progress"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: AUTO_ADVANCE_MS / 1000, ease: 'linear' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="bn-carousel__autoplay"
          onClick={() => setIsPaused((prev) => !prev)}
        >
          {isPaused ? 'Resume' : 'Pause'}
        </button>
      </motion.div>

      {/* Updated sleek modern typography spotlight panel without Acquire Edition button */}
      <motion.div
        className="bn-carousel__spotlight"
        animate={{ opacity: isCarousel ? 1 : 0.35, y: isCarousel ? 0 : 8 }}
        transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeBook.id}
            className="bn-spotlight-card"
            style={{
              borderColor: activeBook.palette.accent,
            }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
          >
            <div className="bn-spotlight-card__info">
              <div className="bn-spotlight-card__meta">
                <span>{activeBook.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeBook.readTime}</span>
                <span aria-hidden="true">·</span>
                <PriceOffer
                  price={activeBook.price}
                  originalPrice={activeBook.originalPrice}
                  discountPercent={activeBook.discountPercent}
                  offerLabel={activeBook.offerLabel}
                  compact
                />
                <span aria-hidden="true">·</span>
                <StarRating rating={activeBook.rating} size={13} />
              </div>

              <h2 className="bn-spotlight-card__title">{activeBook.title}</h2>
              <p className="bn-spotlight-card__author">By {activeBook.author}</p>
              <p className="bn-spotlight-card__desc">{activeBook.description}</p>
            </div>

            <div className="bn-spotlight-card__actions">
              <Button
                variant="primary"
                size="md"
                onClick={() => (onReadBook || onStartReading)?.(activeBook)}
              >
                Read Full Book
              </Button>
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
