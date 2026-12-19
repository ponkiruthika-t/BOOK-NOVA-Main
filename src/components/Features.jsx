import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Button } from './Button/Button';
import '../styles/Sections.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

const PILLARS = [
  {
    number: '01',
    title: 'Curated Editions Only',
    detail:
      'Every volume in BOOKNOVA is hand-selected for literary depth, artistic direction, and enduring craftsmanship.',
  },
  {
    number: '02',
    title: 'Calm Reading Sanctuary',
    detail:
      'Distraction-free serif typesetting, customizable warmth, and instant cross-device chapter bookmarks.',
  },
  {
    number: '03',
    title: 'Instant Archival Ownership',
    detail:
      'Build a private digital shelf you truly keep—always formatted cleanly, never crowded by clutter.',
  },
];

/**
 * Why BookNova and Final Call to Action sections.
 */
export function Features({ featuredBook, onStartReading, onReadBook, onExploreBooks }) {
  return (
    <>
      <section id="features" className="bn-section">
        <div className="bn-container">
          <motion.div
            className="bn-section__head"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
          >
            <div>
              <h2 className="bn-heading bn-section__title">Why BookNova</h2>
            </div>
        
          </motion.div>

          <div className="bn-pillars-grid">
            {PILLARS.map((item, idx) => (
              <motion.article
                key={item.number}
                className="bn-pillar-card"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.08,
                  ease: EDITORIAL_EASE,
                }}
              >
                <span className="bn-pillar-card__num">{item.number}</span>
                <h3 className="bn-heading bn-pillar-card__title">{item.title}</h3>
                <p className="bn-pillar-card__desc">{item.detail}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="bn-cta-section">
        <div className="bn-container">
          <motion.div
            className="bn-cta-box"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7, ease: EDITORIAL_EASE }}
          >
            <h2 className="bn-heading bn-cta-box__title">
              Begin Your Next Chapter in Quiet Luxury.
            </h2>
            <p className="bn-cta-box__subtitle">
              Explore our curated digital editions or pull a book from the Book Corner shelf.
            </p>
            <div className="bn-cta-box__actions">
              <Button
                variant="primary"
                size="lg"
                icon={ArrowRight}
                onClick={onExploreBooks}
              >
                Explore Books
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => (onReadBook || onStartReading)?.(featuredBook)}
              >
                Start Reading Now
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
    </>
  );
}
