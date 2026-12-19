import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Bot } from 'lucide-react';
import { StarRating } from './StarRating';
import { PriceOffer } from './PriceOffer';
import '../styles/BookNovaAI.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

const EMOTION_CHIPS = [
  { label: 'Calm & Overwhelmed', prompt: 'I feel overwhelmed and anxious, I need something calm.' },
  { label: 'Lonely or Heartache', prompt: 'I am feeling lonely and carrying heartache tonight.' },
  { label: 'Nostalgic & Reflective', prompt: 'I feel nostalgic and reflective today.' },
  { label: 'Curious & Wonder-Filled', prompt: 'I feel curious and want wonder and deep ideas.' },
  { label: 'Seeking Inspiration', prompt: 'I need inspiration, courage, and uplifting stories.' },
  { label: 'Restless & Need Focus', prompt: 'I feel restless and want gentle focus or mystery.' },
];

const EMOTION_SYNONYMS = {
  calm: ['calm', 'peace', 'peaceful', 'quiet', 'still', 'relax', 'sleep', 'gentle', 'slow'],
  anxious: ['anxious', 'anxiety', 'stress', 'stressed', 'overwhelmed', 'worried', 'burnout', 'burned out', 'exhausted', 'tired'],
  lonely: ['lonely', 'alone', 'isolated', 'miss', 'missing', 'empty', 'sad', 'down', 'cry', 'grief'],
  heartache: ['heartache', 'heartbroken', 'breakup', 'love', 'romantic', 'romance', 'tender'],
  nostalgic: ['nostalgic', 'nostalgia', 'memories', 'past', 'reflective', 'reflect', 'melancholic', 'bittersweet'],
  curious: ['curious', 'wonder', 'stars', 'space', 'mystery', 'learn', 'science', 'deep', 'explore'],
  inspired: ['inspired', 'inspiration', 'motivated', 'motivate', 'brave', 'courage', 'hope', 'hopeful', 'happy', 'uplift'],
  focused: ['focused', 'focus', 'creative', 'restless', 'bored', 'cozy', 'rain', 'winter'],
};

function recommendBooksByEmotion(input, books) {
  const lower = input.toLowerCase();
  const matchedMoodKeys = new Set();

  Object.entries(EMOTION_SYNONYMS).forEach(([moodKey, words]) => {
    if (words.some((w) => lower.includes(w))) {
      matchedMoodKeys.add(moodKey);
    }
  });

  // Fallback mapping when user types unique phrasing
  if (matchedMoodKeys.size === 0) {
    if (lower.includes('happy') || lower.includes('joy') || lower.includes('bright')) {
      matchedMoodKeys.add('warm');
      matchedMoodKeys.add('inspired');
    } else {
      matchedMoodKeys.add('calm');
      matchedMoodKeys.add('curious');
    }
  }

  const scored = books.map((book) => {
    let score = 0;
    (book.moods || []).forEach((m) => {
      if (matchedMoodKeys.has(m)) score += 3;
      if (lower.includes(m)) score += 2;
    });
    if (lower.includes(book.category.toLowerCase())) score += 2;
    score += book.rating * 0.1;
    return { book, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const picks = scored.slice(0, 2).map((item) => item.book);

  let reply = 'Here are thoughtful reads chosen to match how you are feeling right now:';
  if (matchedMoodKeys.has('anxious') || matchedMoodKeys.has('calm')) {
    reply =
      'Take a slow breath. These calming, unhurried editions are chosen to quiet mental noise and steady your evening:';
  } else if (matchedMoodKeys.has('lonely') || matchedMoodKeys.has('heartache')) {
    reply =
      'When evenings feel heavy or solitary, gentle warmth helps most. These stories offer quiet companionship and comfort:';
  } else if (matchedMoodKeys.has('curious') || matchedMoodKeys.has('wonder')) {
    reply =
      'For a curious mind ready to wander beyond ordinary horizons, these volumes open vast ideas and discovery:';
  } else if (matchedMoodKeys.has('inspired')) {
    reply =
      'To spark fresh momentum, courage, and quiet hope, begin with these inspiring editions:';
  } else if (matchedMoodKeys.has('nostalgic')) {
    reply =
      'For reflective, memory-rich afternoons, these luminous books linger warmly on quiet beauty:';
  } else if (matchedMoodKeys.has('focused')) {
    reply =
      'To settle restless thoughts into absorbing clarity or cozy intrigue, try these picks:';
  }

  return { reply, picks };
}

/**
 * Integrated Novie Emotion & Mood AI Book Assistant.
 * Understands reader emotions and suggests tailored books with instant Read / Add actions.
 */
export function BookNovaAI({ open, books, onClose, onStartReading, onReadBook, onAddToBag }) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am Novie. Tell me how you are feeling today—calm, overwhelmed, curious, nostalgic, lonely, or seeking inspiration—and I will suggest books matched to your mood.',
      books: [],
    },
  ]);
  const [input, setInput] = useState('');
  const threadRef = useRef(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendEmotionQuery = (text) => {
    const clean = text.trim();
    if (!clean) return;

    const { reply, picks } = recommendBooksByEmotion(clean, books);

    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', text: clean },
      {
        id: `ai-${Date.now() + 1}`,
        role: 'assistant',
        text: reply,
        books: picks,
      },
    ]);
    setInput('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendEmotionQuery(input);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="bn-ai-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.aside
            className="bn-ai-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Novie Mood Assistant"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="bn-ai-panel__head">
              <div className="bn-ai-panel__brand">
                <span className="bn-ai-avatar" aria-hidden="true">
                  <Bot size={20} strokeWidth={1.8} />
                </span>
                <div>
                  <h2 className="bn-heading bn-ai-panel__title">Novie</h2>
                  <p className="bn-ai-panel__sub">
                    Your mood &amp; emotion book companion
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="bn-drawer__close"
                onClick={onClose}
                aria-label="Close Novie"
              >
                <X size={18} />
              </button>
            </header>

            <div className="bn-ai-chips">
              {EMOTION_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  className="bn-ai-chip"
                  onClick={() => sendEmotionQuery(chip.prompt)}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div ref={threadRef} className="bn-ai-thread">
              {messages.map((msg) => (
                <div key={msg.id} className={`bn-ai-msg is-${msg.role}`}>
                  <p className="bn-ai-msg__text">{msg.text}</p>

                  {msg.books && msg.books.length > 0 && (
                    <div className="bn-ai-picks">
                      {msg.books.map((book) => (
                        <div key={book.id} className="bn-ai-book-card">
                          <div className="bn-ai-book-card__head">
                            <strong>{book.title}</strong>
                            <PriceOffer
                              price={book.price}
                              originalPrice={book.originalPrice}
                              discountPercent={book.discountPercent}
                              compact
                            />
                          </div>
                          <span className="bn-ai-book-card__author">
                            By {book.author} · <StarRating rating={book.rating} size={12} />
                          </span>
                          <p className="bn-ai-book-card__reason">
                            {book.emotionalReason}
                          </p>
                          <div className="bn-ai-book-card__actions">
                            <button
                              type="button"
                              className="bn-explore-btn bn-explore-btn--primary"
                              onClick={() => {
                                (onReadBook || onStartReading)?.(book);
                                onClose?.();
                              }}
                            >
                              Read Full Book
                            </button>
                            <button
                              type="button"
                              className="bn-explore-btn bn-explore-btn--outline"
                              onClick={() => onAddToBag?.(book)}
                            >
                              Add to Bag
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form className="bn-ai-input-bar" onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Share how you feel right now..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label="Describe your current feeling or mood"
              />
              <button
                type="submit"
                className="bn-ai-send-btn"
                aria-label="Ask Novie"
              >
                <Send size={16} />
              </button>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
