import React from 'react';
import { BrandLogo } from './BrandLogo/BrandLogo';
import '../styles/Sections.css';

/**
 * Editorial Footer supporting cross-page navigation.
 */
export function Footer({ onNavigate }) {
  return (
    <footer className="bn-footer">
      <div className="bn-container bn-footer__inner">
        <div className="bn-footer__brand">
          <BrandLogo
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              onNavigate?.('home');
            }}
          />
          <p className="bn-footer__note">
            A curated digital bookstore crafted for unhurried discovery and timeless editions.
          </p>
        </div>

        <div className="bn-footer__cols">
          <div className="bn-footer__col">
            <h4>Explore</h4>
            <a
              href="#explore"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('explore');
              }}
            >
              Explore Books
            </a>
            <a
              href="#book-corner"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('home', 'book-corner');
              }}
            >
              Book Corner
            </a>
            <a
              href="#categories"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('home', 'categories');
              }}
            >
              Categories
            </a>
            <a
              href="#arrivals"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('home', 'arrivals');
              }}
            >
              New Arrivals
            </a>
          </div>

          <div className="bn-footer__col">
            <h4>Account &amp; Reading</h4>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('home', 'features');
              }}
            >
              Why BookNova
            </a>
            <a
              href="#login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('login');
              }}
            >
              Log in
            </a>
            <a
              href="#signup"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('signup');
              }}
            >
              Sign Up
            </a>
            <a
              href="/admin/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate?.('admin');
              }}
            >
              Admin Portal
            </a>
          </div>
        </div>
      </div>

      <div className="bn-container bn-footer__bottom">
        <span>© {new Date().getFullYear()} BOOKNOVA. Curated Digital Press.</span>
        <span>Crafted with React, Vite &amp; Framer Motion</span>
      </div>
    </footer>
  );
}
