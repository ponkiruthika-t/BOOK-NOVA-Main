import React, { useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import { DEFAULT_PLATFORM_SETTINGS } from '../../../data/adminSampleData';

const SETTING_SECTIONS = [
  { key: 'general', label: 'General Configuration' },
  { key: 'commission', label: 'Vendor Commission' },
  { key: 'policies', label: 'Business Policies' },
  { key: 'payment', label: 'Payment Configuration' },
  { key: 'notifications', label: 'Notification Settings' },
  { key: 'security', label: 'Security Settings' },
  { key: 'account', label: 'Account Settings' },
];

export function AdminSettingsSection({
  settings,
  onSaveSettings,
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState('general');
  const [draft, setDraft] = useState(() => settings || DEFAULT_PLATFORM_SETTINGS);

  const updateField = (section, field, value) => {
    setDraft((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSaveSettings?.(draft);
    onShowToast?.('Platform settings saved locally.');
  };

  const handleCancelReset = () => {
    setDraft(settings || DEFAULT_PLATFORM_SETTINGS);
    onShowToast?.('Unsaved changes discarded.');
  };

  return (
    <div className="ad-center-wrap">
      <div className="ad-tabs" style={{ justifyContent: 'center', marginBottom: '1.1rem' }}>
        {SETTING_SECTIONS.map((sec) => (
          <button
            key={sec.key}
            type="button"
            className={`ad-tab ${activeTab === sec.key ? 'is-active' : ''}`}
            onClick={() => setActiveTab(sec.key)}
          >
            {sec.label}
          </button>
        ))}
      </div>

      <section className="ad-panel">
        <form onSubmit={handleSave}>
          {activeTab === 'general' && (
            <div className="ad-form-grid">
              <div className="ad-field">
                <label>Platform Name</label>
                <input
                  value={draft.general.platformName}
                  onChange={(e) => updateField('general', 'platformName', e.target.value)}
                />
              </div>
              <div className="ad-field">
                <label>Support Concierge Email</label>
                <input
                  type="email"
                  value={draft.general.supportEmail}
                  onChange={(e) => updateField('general', 'supportEmail', e.target.value)}
                />
              </div>
              <div className="ad-field">
                <label>Support Phone</label>
                <input
                  value={draft.general.supportPhone}
                  onChange={(e) => updateField('general', 'supportPhone', e.target.value)}
                />
              </div>
              <div className="ad-field">
                <label>Free Online Preview Limit (Pages)</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={draft.general.freePreviewPages}
                  onChange={(e) =>
                    updateField('general', 'freePreviewPages', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field ad-field--full">
                <label className="ad-switch-row">
                  <span>Storefront Maintenance Mode (Preview Toggle)</span>
                  <input
                    type="checkbox"
                    checked={draft.general.maintenanceMode}
                    onChange={(e) =>
                      updateField('general', 'maintenanceMode', e.target.checked)
                    }
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'commission' && (
            <div className="ad-form-grid">
              <div className="ad-field">
                <label>Default Marketplace Commission (%)</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={draft.commission.defaultCommissionRate}
                  onChange={(e) =>
                    updateField('commission', 'defaultCommissionRate', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field">
                <label>High-Volume Tier Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={draft.commission.highVolumeRate}
                  onChange={(e) =>
                    updateField('commission', 'highVolumeRate', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Payout Cycle (Days)</label>
                <input
                  type="number"
                  value={draft.commission.payoutCycleDays}
                  onChange={(e) =>
                    updateField('commission', 'payoutCycleDays', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Minimum Settlement Threshold (₹)</label>
                <input
                  type="number"
                  value={draft.commission.minPayoutThreshold}
                  onChange={(e) =>
                    updateField('commission', 'minPayoutThreshold', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field ad-field--full">
                <label className="ad-switch-row">
                  <span>Auto-Approve Verified Book Listings</span>
                  <input
                    type="checkbox"
                    checked={draft.commission.autoApproveVerifiedListings}
                    onChange={(e) =>
                      updateField(
                        'commission',
                        'autoApproveVerifiedListings',
                        e.target.checked
                      )
                    }
                  />
                </label>
              </div>
              <div className="ad-field ad-field--full">
                <label className="ad-switch-row">
                  <span>Require Super Admin Approval for Vendor Price Changes on Published Books</span>
                  <input
                    type="checkbox"
                    checked={draft.commission.requirePriceApprovalForPublished !== false}
                    onChange={(e) =>
                      updateField(
                        'commission',
                        'requirePriceApprovalForPublished',
                        e.target.checked
                      )
                    }
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'policies' && (
            <div className="ad-form-grid">
              <div className="ad-field">
                <label>Physical Return &amp; Refund Window (Days)</label>
                <input
                  type="number"
                  value={draft.policies.returnWindowDays}
                  onChange={(e) =>
                    updateField('policies', 'returnWindowDays', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Standard Shipping Fee (₹)</label>
                <input
                  type="number"
                  value={draft.policies.shippingFlatFee}
                  onChange={(e) =>
                    updateField('policies', 'shippingFlatFee', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Free Shipping Minimum Order (₹)</label>
                <input
                  type="number"
                  value={draft.policies.freeShippingThreshold}
                  onChange={(e) =>
                    updateField('policies', 'freeShippingThreshold', Number(e.target.value))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Vendor Dispatch SLA Target (Hours)</label>
                <input
                  type="number"
                  value={draft.policies.slaDispatchHours}
                  onChange={(e) =>
                    updateField('policies', 'slaDispatchHours', Number(e.target.value))
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'payment' && (
            <div className="ad-form-grid">
              <label className="ad-switch-row">
                <span>Enable UPI Apps (GPay / PhonePe / Paytm / BHIM)</span>
                <input
                  type="checkbox"
                  checked={draft.payment.enableUPI}
                  onChange={(e) => updateField('payment', 'enableUPI', e.target.checked)}
                />
              </label>
              <label className="ad-switch-row">
                <span>Enable Credit &amp; Debit Cards</span>
                <input
                  type="checkbox"
                  checked={draft.payment.enableCards}
                  onChange={(e) => updateField('payment', 'enableCards', e.target.checked)}
                />
              </label>
              <div className="ad-field ad-field--full">
                <label>Vendor Settlement Mode Label</label>
                <input
                  value={draft.payment.settlementMode}
                  onChange={(e) =>
                    updateField('payment', 'settlementMode', e.target.value)
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="ad-form-grid">
              <label className="ad-switch-row">
                <span>Alert on New Vendor Registration</span>
                <input
                  type="checkbox"
                  checked={draft.notifications.emailOnNewVendor}
                  onChange={(e) =>
                    updateField('notifications', 'emailOnNewVendor', e.target.checked)
                  }
                />
              </label>
              <label className="ad-switch-row">
                <span>Alert on Customer Refund Request</span>
                <input
                  type="checkbox"
                  checked={draft.notifications.emailOnRefundRequest}
                  onChange={(e) =>
                    updateField('notifications', 'emailOnRefundRequest', e.target.checked)
                  }
                />
              </label>
              <label className="ad-switch-row">
                <span>Alert on Low Stock Books</span>
                <input
                  type="checkbox"
                  checked={draft.notifications.emailOnLowStock}
                  onChange={(e) =>
                    updateField('notifications', 'emailOnLowStock', e.target.checked)
                  }
                />
              </label>
              <label className="ad-switch-row">
                <span>Daily Revenue Digest Summary</span>
                <input
                  type="checkbox"
                  checked={draft.notifications.dailyDigestSummary}
                  onChange={(e) =>
                    updateField('notifications', 'dailyDigestSummary', e.target.checked)
                  }
                />
              </label>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="ad-form-grid">
              <label className="ad-switch-row">
                <span>Require 2FA Verification for Super Admins</span>
                <input
                  type="checkbox"
                  checked={draft.security.enforceTwoFactorAdmin}
                  onChange={(e) =>
                    updateField('security', 'enforceTwoFactorAdmin', e.target.checked)
                  }
                />
              </label>
              <div className="ad-field">
                <label>Portal Session Idle Timeout (Minutes)</label>
                <input
                  type="number"
                  value={draft.security.sessionTimeoutMinutes}
                  onChange={(e) =>
                    updateField('security', 'sessionTimeoutMinutes', Number(e.target.value))
                  }
                />
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="ad-form-grid">
              <div className="ad-field">
                <label>Default Marketplace Locale</label>
                <input
                  value={draft.account.defaultLocale}
                  onChange={(e) =>
                    updateField('account', 'defaultLocale', e.target.value)
                  }
                />
              </div>
              <div className="ad-field">
                <label>Timezone</label>
                <input
                  value={draft.account.timezone}
                  onChange={(e) => updateField('account', 'timezone', e.target.value)}
                />
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: '1.25rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--ad-border)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.65rem',
            }}
          >
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={handleCancelReset}
            >
              <RotateCcw size={14} />
              <span>Cancel</span>
            </button>
            <button type="submit" className="ad-btn ad-btn--primary">
              <Save size={14} />
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
