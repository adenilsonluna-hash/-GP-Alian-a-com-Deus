import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ADMIN_PIN,
  buildPublicShareCalendarUrl,
  createDefaultAdminSecurity,
  hashAdminPin,
  isForcedPublicCalendarUrl,
  verifyAdminPin,
} from './adminAuth';

describe('adminAuth', () => {
  it('verifies default admin PIN and updated hashed PIN accurately', async () => {
    const defaultCfg = createDefaultAdminSecurity();
    assert.equal(defaultCfg.isDefaultPin, true);
    assert.equal(await verifyAdminPin(DEFAULT_ADMIN_PIN, defaultCfg), true);
    assert.equal(await verifyAdminPin('9999', defaultCfg), false);

    const newHash = await hashAdminPin('482910');
    const updatedCfg = {
      ...defaultCfg,
      pinHash: newHash,
      isDefaultPin: false,
    };
    assert.equal(await verifyAdminPin('482910', updatedCfg), true);
    assert.equal(await verifyAdminPin(DEFAULT_ADMIN_PIN, updatedCfg), false);
  });

  it('builds and detects public read-only calendar share links', () => {
    const shareUrl = buildPublicShareCalendarUrl('https://gp-alianca.app/', '/');
    assert.equal(shareUrl, 'https://gp-alianca.app/?modo=calendario');

    assert.equal(isForcedPublicCalendarUrl('?modo=calendario'), true);
    assert.equal(isForcedPublicCalendarUrl('?view=public'), true);
    assert.equal(isForcedPublicCalendarUrl(''), false);
  });
});
