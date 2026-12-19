import React, { useState, useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { BookCarousel } from './BookCarousel';
import { Button } from './Button/Button';
import '../styles/Hero.css';

/**
 * BOOKNOVA Hero Section.
 * Automatically opens with a 3D hardcover book stack that flows smoothly—with
 * zero blank lag—into continuous horizontal rotation across the featured editions.
 */
export function Hero({ books, ready = true, onExploreBooks, onStartReading, onReadBook }) {
  const featuredList = books.filter((book) => book.featured);
  const featuredBooks = featuredList.length > 0 ? featuredList : books.slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(1);
  const [phase, setPhase] = useState('stack'); // 'stack' -> 'separating' -> 'carousel'

  useEffect(() => {
    if (!ready) return undefined;
    const t1 = window.setTimeout(() => setPhase('separating'), 40);
    const t2 = window.setTimeout(() => setPhase('carousel'), 460);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready]);

  return (
    <section id="hero-home" className="bn-hero-stage">
      <div className="bn-container bn-hero-stage__inner">
        <div className="bn-hero-stage__header">
          <h1 className="bn-heading bn-hero-stage__title">
            Every Book Opens a <em>New Universe.</em>
          </h1>
          <p className="bn-hero-stage__subtitle">
            Discover stories, explore ideas and find your next favourite read.
          </p>
          <div className="bn-hero-stage__cta">
            <Button
              variant="primary"
              size="md"
              icon={ArrowRight}
              onClick={onExploreBooks}
            >
              Explore Books
            </Button>
          </div>
        </div>

        <div className="bn-hero-stage__canvas">
          <BookCarousel
            books={featuredBooks}
            phase={phase}
            activeIndex={activeIndex}
            onSelectIndex={setActiveIndex}
            onStartReading={onStartReading}
            onReadBook={onReadBook}
          />
        </div>
      </div>
    </section>
  );
}
