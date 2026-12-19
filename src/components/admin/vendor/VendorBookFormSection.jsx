import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Image as ImageIcon,
  FileText,
  Trash2,
  Send,
  Save,
  CheckCircle2,
  X,
} from 'lucide-react';
import { BOOKS, formatINR } from '../../../data/books';
import { AdminSelectMenu } from '../AdminShared';

const EMPTY_FORM = {
  id: null,
  bookId: '',
  title: '',
  author: '',
  category: 'Literary Fiction',
  isbn: '',
  publisher: '',
  publicationYear: 2026,
  language: 'English',
  description: '',
  format: 'Both',
  coverImage: '',
  backCoverImage: '',
  additionalImages: [],
  originalPrice: '',
  sellingPrice: '',
  discountPrice: '',
  availableStock: 25,
  stockStatus: 'In Stock',
  digitalFile: null,
};

export function VendorBookFormSection({
  vendor,
  categories = [],
  editingSubmission = null,
  onClearEditing,
  onSaveDraft,
  onSubmitApproval,
}) {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingAsset, setUploadingAsset] = useState('');

  useEffect(() => {
    if (editingSubmission) {
      setForm({
        id: editingSubmission.id || null,
        bookId: editingSubmission.bookId || '',
        title: editingSubmission.title || '',
        author: editingSubmission.author || '',
        category: editingSubmission.category || categories[0]?.name || 'Literary Fiction',
        isbn: editingSubmission.isbn || '',
        publisher: editingSubmission.publisher || vendor?.storeName || '',
        publicationYear: editingSubmission.publicationYear || 2026,
        language: editingSubmission.language || 'English',
        description: editingSubmission.description || '',
        format: editingSubmission.format || 'Both',
        coverImage: editingSubmission.coverImage || '',
        backCoverImage: editingSubmission.backCoverImage || '',
        additionalImages: editingSubmission.additionalImages || [],
        originalPrice: editingSubmission.originalPrice ?? '',
        sellingPrice: editingSubmission.sellingPrice ?? '',
        discountPrice: editingSubmission.discountPrice ?? '',
        availableStock: editingSubmission.availableStock ?? 20,
        stockStatus: editingSubmission.stockStatus || 'In Stock',
        digitalFile: editingSubmission.digitalFile || null,
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        publisher: vendor?.storeName || '',
        category: categories[0]?.name || 'Literary Fiction',
      });
    }
  }, [editingSubmission, vendor?.storeName, categories]);

  const simulateProgress = (label, onDone) => {
    setUploadingAsset(label);
    setUploadProgress(25);
    const t1 = window.setTimeout(() => setUploadProgress(70), 140);
    const t2 = window.setTimeout(() => {
      setUploadProgress(100);
      onDone();
      window.setTimeout(() => {
        setUploadProgress(0);
        setUploadingAsset('');
      }, 450);
    }, 320);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  };

  const handleCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        simulateProgress(`Uploading cover: ${file.name}`, () => {
          setForm((p) => ({ ...p, coverImage: reader.result }));
          setErrors((er) => ({ ...er, coverImage: '' }));
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBackCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        simulateProgress(`Uploading back cover: ${file.name}`, () => {
          setForm((p) => ({ ...p, backCoverImage: reader.result }));
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAdditionalImages = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          simulateProgress(`Adding gallery plate: ${file.name}`, () => {
            setForm((p) => ({
              ...p,
              additionalImages: [...p.additionalImages, reader.result].slice(0, 6),
            }));
          });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDigitalUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const lowerName = file.name.toLowerCase();
    const mimeType =
      file.type ||
      (lowerName.endsWith('.epub') ? 'application/epub+zip' : 'application/pdf');
    const objectUrl = URL.createObjectURL(file);

    const finalizeAttachment = (dataUrl = '') => {
      simulateProgress(`Attaching digital manuscript: ${file.name}`, () => {
        setForm((p) => ({
          ...p,
          digitalFile: {
            name: file.name,
            size: sizeLabel,
            type: mimeType,
            kind: lowerName.endsWith('.epub') ? 'epub' : 'pdf',
            url: dataUrl || objectUrl,
            status: 'Uploaded & Verified',
            excerpt: form.description || `Digital manuscript uploaded (${file.name}).`,
          },
        }));
      });
    };

    if (file.size <= 12 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        finalizeAttachment(typeof reader.result === 'string' ? reader.result : objectUrl);
      };
      reader.onerror = () => finalizeAttachment(objectUrl);
      reader.readAsDataURL(file);
    } else {
      finalizeAttachment(objectUrl);
    }
  };

  const validateForSubmit = (isDraft) => {
    const nextErr = {};
    if (!form.title.trim()) nextErr.title = 'Book title is required.';
    if (!isDraft) {
      if (!form.author.trim()) nextErr.author = 'Author name is required.';
      if (!form.isbn.trim()) nextErr.isbn = 'ISBN is required.';
      if (!form.description.trim()) nextErr.description = 'Description is required.';
      if (!form.coverImage) nextErr.coverImage = 'Please upload or select a cover image.';
      if (!Number(form.sellingPrice) || Number(form.sellingPrice) <= 0) {
        nextErr.sellingPrice = 'Enter a valid selling price.';
      }
    }
    setErrors(nextErr);
    return Object.keys(nextErr).length === 0;
  };

  const handleAction = (mode) => {
    if (!validateForSubmit(mode === 'draft')) return;
    const stockNum = Number(form.availableStock || 0);
    const derivedStockStatus =
      stockNum <= 0 ? 'Out of Stock' : stockNum <= 10 ? 'Low Stock' : 'In Stock';

    const payload = {
      ...form,
      originalPrice: Number(form.originalPrice || form.sellingPrice || 499),
      sellingPrice: Number(form.sellingPrice || 499),
      discountPrice: Number(form.discountPrice || form.sellingPrice || 499),
      availableStock: stockNum,
      stockStatus: form.stockStatus || derivedStockStatus,
    };

    if (mode === 'draft') {
      onSaveDraft?.(payload);
    } else {
      onSubmitApproval?.(payload);
    }
    onClearEditing?.();
    navigate('/vendor/submissions');
  };

  return (
    <div className="ad-center-wrap">
      {form.id && (
        <div
          className="ad-panel ad-panel--compact"
          style={{ marginBottom: '0.9rem', backgroundColor: 'var(--ad-surface-alt)' }}
        >
          <strong style={{ fontSize: '0.86rem' }}>Editing Submission · {form.title}</strong>
        </div>
      )}

      {uploadingAsset && (
        <div className="ad-panel" style={{ padding: '0.85rem 1.1rem', backgroundColor: 'var(--ad-pista)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
            <strong>{uploadingAsset}</strong>
            <span>{uploadProgress}%</span>
          </div>
          <div className="ad-hbar-track">
            <div
              className="ad-hbar-fill"
              style={{ width: `${uploadProgress}%`, backgroundColor: 'var(--ad-accent)' }}
            />
          </div>
        </div>
      )}

      <div className="ad-bookform-grid">
        {/* Column 1: Core Book Details & Pricing */}
        <div className="ad-bookform-stack">
          <section className="ad-panel ad-bookform-card" style={{ marginBottom: 0 }}>
            <div className="ad-bookform-card__head">
              <h2>Book Details</h2>
            </div>

            <div className="ad-form-grid">
              <div className="ad-field ad-field--full">
                <label>Book Title *</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Shadows Along the Malabar Coast"
                />
                {errors.title && <small className="ad-field-err">{errors.title}</small>}
              </div>

              <div className="ad-field">
                <label>Author Name *</label>
                <input
                  value={form.author}
                  onChange={(e) => setForm((p) => ({ ...p, author: e.target.value }))}
                  placeholder="Ananya Krishnan"
                />
                {errors.author && <small className="ad-field-err">{errors.author}</small>}
              </div>

              <div className="ad-field">
                <label>Category</label>
                <AdminSelectMenu
                  label="Select category"
                  fullWidth
                  value={form.category}
                  options={categories.map((c) => ({ value: c.name, label: c.name }))}
                  onChange={(val) => setForm((p) => ({ ...p, category: val }))}
                />
              </div>

              <div className="ad-field">
                <label>ISBN *</label>
                <input
                  value={form.isbn}
                  onChange={(e) => setForm((p) => ({ ...p, isbn: e.target.value }))}
                  placeholder="978-81-94820-62-4"
                />
                {errors.isbn && <small className="ad-field-err">{errors.isbn}</small>}
              </div>

              <div className="ad-field">
                <label>Publisher</label>
                <input
                  value={form.publisher}
                  onChange={(e) => setForm((p) => ({ ...p, publisher: e.target.value }))}
                  placeholder="Publisher imprint"
                />
              </div>

              <div className="ad-field">
                <label>Publication Year</label>
                <input
                  type="number"
                  value={form.publicationYear}
                  onChange={(e) => setForm((p) => ({ ...p, publicationYear: e.target.value }))}
                />
              </div>

              <div className="ad-field">
                <label>Language</label>
                <AdminSelectMenu
                  label="Select language"
                  fullWidth
                  value={form.language}
                  options={[
                    { value: 'English', label: 'English' },
                    { value: 'English (Illustrated)', label: 'English (Illustrated)' },
                  ]}
                  onChange={(val) => setForm((p) => ({ ...p, language: val }))}
                />
              </div>

              <div className="ad-field ad-field--full">
                <label>Book Format</label>
                <AdminSelectMenu
                  label="Select book format"
                  fullWidth
                  value={form.format}
                  options={[
                    { value: 'Physical', label: 'Physical Hardcover Only' },
                    { value: 'Digital', label: 'Digital Edition Only' },
                    { value: 'Both', label: 'Both (Physical Delivery + Digital Access)' },
                  ]}
                  onChange={(val) => setForm((p) => ({ ...p, format: val }))}
                />
              </div>

              <div className="ad-field ad-field--full">
                <label>Book Description *</label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Write a concise editorial synopsis..."
                />
                {errors.description && (
                  <small className="ad-field-err">{errors.description}</small>
                )}
              </div>
            </div>
          </section>

          <section className="ad-panel ad-bookform-card" style={{ marginBottom: 0 }}>
            <div className="ad-bookform-card__head">
              <h2>Pricing &amp; Inventory</h2>
            </div>

            <div className="ad-form-grid">
              <div className="ad-field">
                <label>Original Price (MRP ₹)</label>
                <input
                  type="number"
                  value={form.originalPrice}
                  onChange={(e) => setForm((p) => ({ ...p, originalPrice: e.target.value }))}
                  placeholder="699"
                />
              </div>
              <div className="ad-field">
                <label>Selling Price (₹) *</label>
                <input
                  type="number"
                  value={form.sellingPrice}
                  onChange={(e) => setForm((p) => ({ ...p, sellingPrice: e.target.value }))}
                  placeholder="549"
                />
                {errors.sellingPrice && (
                  <small className="ad-field-err">{errors.sellingPrice}</small>
                )}
              </div>
              <div className="ad-field">
                <label>Discount Price (₹)</label>
                <input
                  type="number"
                  value={form.discountPrice}
                  onChange={(e) => setForm((p) => ({ ...p, discountPrice: e.target.value }))}
                  placeholder="Optional offer price"
                />
              </div>
              <div className="ad-field">
                <label>Available Stock</label>
                <input
                  type="number"
                  value={form.availableStock}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setForm((p) => ({
                      ...p,
                      availableStock: val,
                      stockStatus:
                        val <= 0 ? 'Out of Stock' : val <= 10 ? 'Low Stock' : 'In Stock',
                    }));
                  }}
                />
              </div>
              <div className="ad-field ad-field--full">
                <label>Stock Status</label>
                <AdminSelectMenu
                  label="Select stock status"
                  fullWidth
                  value={form.stockStatus}
                  options={[
                    { value: 'In Stock', label: 'In Stock' },
                    { value: 'Low Stock', label: 'Low Stock' },
                    { value: 'Out of Stock', label: 'Out of Stock' },
                  ]}
                  onChange={(val) => setForm((p) => ({ ...p, stockStatus: val }))}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Column 2: Cover Artwork + Additional Gallery + Digital Manuscript */}
        <div className="ad-bookform-stack">
          <section className="ad-panel ad-bookform-card" style={{ marginBottom: 0 }}>
            <div className="ad-bookform-card__head">
              <h2>Cover Artwork &amp; Gallery</h2>
            </div>

            <div className="ad-field" style={{ marginBottom: '1rem' }}>
              <label>Primary Cover Image *</label>
              <div className="ad-cover-upload-row">
                {form.coverImage ? (
                  <div className="ad-cover-preview-wrap">
                    <img
                      src={form.coverImage}
                      alt="Cover preview"
                      className="ad-cover-preview-img"
                    />
                    <button
                      type="button"
                      className="ad-cover-remove-dot"
                      onClick={() => setForm((p) => ({ ...p, coverImage: '' }))}
                      aria-label="Remove cover image"
                      title="Remove cover"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <div className="ad-cover-placeholder">
                    <ImageIcon size={24} />
                    <span>No Cover</span>
                  </div>
                )}

                <div className="ad-cover-upload-actions">
                  <label className="ad-btn ad-btn--pista" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    <span>{form.coverImage ? 'Replace Cover Image' : 'Upload Book Cover'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleCoverUpload}
                    />
                  </label>
                  <button
                    type="button"
                    className="ad-btn ad-btn--sm ad-btn--ghost"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        coverImage: BOOKS[Math.floor(Math.random() * 5)].coverImage,
                      }))
                    }
                  >
                    Use Sample Cover
                  </button>
                </div>
              </div>
              {errors.coverImage && (
                <small className="ad-field-err">{errors.coverImage}</small>
              )}
            </div>

            <div className="ad-field" style={{ marginBottom: '1rem' }}>
              <label>Back Cover Image (Optional)</label>
              <div className="ad-upload-inline-box">
                {form.backCoverImage && (
                  <img
                    src={form.backCoverImage}
                    alt="Back cover preview"
                    className="ad-back-thumb"
                  />
                )}
                <div className="ad-actions-cell" style={{ flexWrap: 'wrap' }}>
                  <label className="ad-btn ad-btn--sm ad-btn--ghost" style={{ cursor: 'pointer' }}>
                    <Upload size={13} />
                    <span>{form.backCoverImage ? 'Replace Back Cover' : 'Upload Back Cover'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleBackCoverUpload}
                    />
                  </label>
                  {form.backCoverImage && (
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--ghost"
                      onClick={() => setForm((p) => ({ ...p, backCoverImage: '' }))}
                      title="Remove back cover"
                      aria-label="Remove back cover"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="ad-field">
              <label>Additional Gallery Images</label>
              <label className="ad-upload-dropzone">
                <Upload size={15} />
                <span>Add spine or interior spread photos (up to 6)</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={handleAdditionalImages}
                />
              </label>

              {form.additionalImages.length > 0 && (
                <div className="ad-gallery-grid">
                  {form.additionalImages.map((imgUrl, idx) => (
                    <div key={idx} className="ad-gallery-thumb">
                      <img src={imgUrl} alt={`Gallery ${idx + 1}`} />
                      <button
                        type="button"
                        className="ad-cover-remove-dot"
                        aria-label={`Remove gallery image ${idx + 1}`}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            additionalImages: p.additionalImages.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="ad-panel ad-bookform-card" style={{ marginBottom: 0 }}>
            <div className="ad-bookform-card__head">
              <h2>Digital Edition (PDF / ePub)</h2>
            </div>

            <label className="ad-upload-dropzone">
              <FileText size={16} />
              <span>
                {form.digitalFile
                  ? 'Replace PDF / Digital Book File'
                  : 'Upload PDF or ePub Book File'}
              </span>
              <input
                type="file"
                accept=".pdf,.epub,application/pdf"
                hidden
                onChange={handleDigitalUpload}
              />
            </label>

            {form.digitalFile && (
              <div className="ad-activity-item is-unread" style={{ marginTop: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} style={{ color: 'var(--ad-success)', flexShrink: 0 }} />
                  <div>
                    <strong>{form.digitalFile.name}</strong>
                    <p>
                      {form.digitalFile.size} · {form.digitalFile.status}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="ad-btn ad-btn--icon-sm ad-btn--ghost"
                  onClick={() => setForm((p) => ({ ...p, digitalFile: null }))}
                  aria-label="Remove digital file"
                  title="Remove file"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Polished Bottom Action Bar */}
      <div className="ad-panel ad-bookform-footer">
        <div className="ad-bookform-footer__meta">
          {form.sellingPrice ? (
            <span className="ad-badge ad-badge--success">
              Storefront Price: {formatINR(form.sellingPrice)}
            </span>
          ) : (
            <span>Complete required (*) fields to submit for approval</span>
          )}
        </div>
        <div className="ad-head-actions">
          <button
            type="button"
            className="ad-btn ad-btn--ghost"
            onClick={() => {
              onClearEditing?.();
              navigate('/vendor/submissions');
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--pista"
            onClick={() => handleAction('draft')}
          >
            <Save size={14} />
            <span>Save as Draft</span>
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            onClick={() => handleAction('submit')}
          >
            <Send size={14} />
            <span>Submit for Approval</span>
          </button>
        </div>
      </div>
    </div>
  );
}
