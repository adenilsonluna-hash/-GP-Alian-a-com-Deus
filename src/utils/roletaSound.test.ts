import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ROLETA_SOUND_PROFILE_ID,
  ROLETA_SOUND_PROFILES,
  computeEffectiveGain,
  getRoletaSoundProfile,
  listRoletaSoundProfiles,
  normalizeSoundVolume,
  playCelebrationFanfare,
  playCorrectCue,
  playRevealCue,
  playTimerUrgentTick,
  playWheelLand,
  playWheelTick,
  playWrongCue,
  previewRoletaSoundProfile,
} from './roletaSound';

test('provides exactly 10 unique loud sound profiles numbered 1 through 10', () => {
  const list = listRoletaSoundProfiles();
  assert.equal(list.length, 10);
  assert.equal(ROLETA_SOUND_PROFILES.length, 10);

  const ids = new Set(list.map((p) => p.id));
  assert.equal(ids.size, 10);

  const numbers = list.map((p) => p.number);
  assert.deepEqual(numbers, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  for (const profile of list) {
    assert.ok(profile.name.trim().length > 0, `profile ${profile.id} must have name`);
    assert.ok(profile.shortName.trim().length > 0, `profile ${profile.id} must have shortName`);
    assert.ok(profile.description.trim().length > 0, `profile ${profile.id} must have description`);
    assert.ok(profile.tick.length > 0, `profile ${profile.id} must define tick notes`);
    assert.ok(profile.land.length > 0, `profile ${profile.id} must define land notes`);
    assert.ok(profile.reveal.length > 0, `profile ${profile.id} must define reveal notes`);
    assert.ok(profile.correct.length > 0, `profile ${profile.id} must define correct notes`);
    assert.ok(profile.wrong.length > 0, `profile ${profile.id} must define wrong notes`);
    assert.ok(profile.urgent.length > 0, `profile ${profile.id} must define urgent notes`);
    assert.ok(profile.fanfare.length > 0, `profile ${profile.id} must define fanfare notes`);

    // Every profile's tick and land cues must use high output gain (>= 0.85) for loud playback
    assert.ok(
      profile.tick.some((n) => n.gain >= 0.85),
      `profile ${profile.id} tick should have high output gain`
    );
    assert.ok(
      profile.land.some((n) => n.gain >= 0.9),
      `profile ${profile.id} land should have high output gain`
    );
  }

  // Distinctness check: each profile's primary tick frequency or oscillator type should differ across the set
  const signatures = new Set(
    list.map((p) => `${p.tick[0].freq}-${p.tick[0].type}-${p.tickNoise?.filterFreq ?? 0}`)
  );
  assert.equal(signatures.size, 10, 'all 10 profiles must have distinct acoustic signatures');
});

test('getRoletaSoundProfile resolves all 10 IDs and falls back safely for unknown values', () => {
  for (const profile of ROLETA_SOUND_PROFILES) {
    assert.equal(getRoletaSoundProfile(profile.id).id, profile.id);
  }
  assert.equal(getRoletaSoundProfile(undefined).id, DEFAULT_ROLETA_SOUND_PROFILE_ID);
  assert.equal(getRoletaSoundProfile('inexistente').id, DEFAULT_ROLETA_SOUND_PROFILE_ID);
});

test('normalizeSoundVolume clamps to [0.2, 1] and defaults invalid values to 1', () => {
  assert.equal(normalizeSoundVolume(undefined), 1);
  assert.equal(normalizeSoundVolume(Number.NaN), 1);
  assert.equal(normalizeSoundVolume(Number.POSITIVE_INFINITY), 1);
  assert.equal(normalizeSoundVolume(0), 0.2);
  assert.equal(normalizeSoundVolume(-0.5), 0.2);
  assert.equal(normalizeSoundVolume(0.1), 0.2);
  assert.equal(normalizeSoundVolume(0.65), 0.65);
  assert.equal(normalizeSoundVolume(1), 1);
  assert.equal(normalizeSoundVolume(1.8), 1);
});

test('computeEffectiveGain respects silent mode, volume scaling, and bounds', () => {
  assert.equal(computeEffectiveGain(0.95, 1, true), 0);
  assert.equal(computeEffectiveGain(0.9, 1, false), 0.9);
  assert.ok(computeEffectiveGain(0.9, 1, false) >= 0.85);
  assert.equal(computeEffectiveGain(0.9, 0.5, false), 0.45);
  assert.equal(computeEffectiveGain(1.5, 1.5, false), 1);
  assert.equal(computeEffectiveGain(-0.2, 1, false), 0);
});

test('all audio playback helpers execute safely in non-browser Node environments', () => {
  for (const profile of ROLETA_SOUND_PROFILES) {
    assert.doesNotThrow(() => playWheelTick(false, profile.id, 1));
    assert.doesNotThrow(() => playWheelLand(false, profile.id, 1));
    assert.doesNotThrow(() => playRevealCue(false, profile.id, 0.8));
    assert.doesNotThrow(() => playCorrectCue(false, profile.id, 1));
    assert.doesNotThrow(() => playWrongCue(false, profile.id, 1));
    assert.doesNotThrow(() => playTimerUrgentTick(false, profile.id, 1));
    assert.doesNotThrow(() => playCelebrationFanfare(false, profile.id, 1));
    assert.doesNotThrow(() => previewRoletaSoundProfile(profile.id, 1));
    assert.doesNotThrow(() => playWheelTick(true, profile.id, 1));
  }
});
