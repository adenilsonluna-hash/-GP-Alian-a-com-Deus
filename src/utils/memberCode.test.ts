import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureCoupleRegistrationCodes,
  formatCoupleCodesSummary,
  formatRegistrationCode,
  getCoupleSpouseCodes,
  getDisplayRegistrationCode,
  getNextRegistrationCode,
  getNextSpouseRegistrationCodes,
  sanitizeNumericCodeInput,
  sortCouplesByRegistrationCode,
  splitCoupleSpouseNames,
  validateRegistrationCode,
} from './memberCode';
import { GroupCouple } from '../types/calendar';

test('sanitizeNumericCodeInput strips non-digits and clamps to max 12 digits', () => {
  assert.equal(sanitizeNumericCodeInput('GP-04a'), '04');
  assert.equal(sanitizeNumericCodeInput('abc'), '');
  assert.equal(sanitizeNumericCodeInput('12345678901234'), '123456789012');
});

test('formatRegistrationCode zero-pads positive numbers to 3 digits for defaults', () => {
  assert.equal(formatRegistrationCode('1'), '001');
  assert.equal(formatRegistrationCode(9), '009');
  assert.equal(formatRegistrationCode('42'), '042');
  assert.equal(formatRegistrationCode('125'), '125');
  assert.equal(formatRegistrationCode('1024'), '1024');
  assert.equal(formatRegistrationCode('000'), '');
  assert.equal(formatRegistrationCode('abc'), '');
});

test('getDisplayRegistrationCode preserves user-typed numeric code verbatim', () => {
  assert.equal(getDisplayRegistrationCode('5', 1), '5');
  assert.equal(getDisplayRegistrationCode('0042', 1), '0042');
  assert.equal(getDisplayRegistrationCode('', 3), '003');
});

test('splitCoupleSpouseNames splits legacy combined names cleanly', () => {
  assert.deepEqual(splitCoupleSpouseNames('Carlos e Ana'), {
    spouse1Name: 'Carlos',
    spouse2Name: 'Ana',
  });
  assert.deepEqual(splitCoupleSpouseNames('João Pedro & Maria Clara'), {
    spouse1Name: 'João Pedro',
    spouse2Name: 'Maria Clara',
  });
  assert.deepEqual(splitCoupleSpouseNames('Carlos'), {
    spouse1Name: 'Carlos',
    spouse2Name: '',
  });
});

test('getNextRegistrationCode and getNextSpouseRegistrationCodes scan all spouse codes', () => {
  assert.equal(getNextRegistrationCode([]), '001');
  assert.deepEqual(getNextSpouseRegistrationCodes([]), ['001', '002']);

  const couples: Pick<GroupCouple, 'registrationCode' | 'spouse1' | 'spouse2'>[] = [
    {
      registrationCode: '001',
      spouse1: { name: 'Carlos', registrationCode: '001' },
      spouse2: { name: 'Ana', registrationCode: '002' },
    },
    {
      registrationCode: '003',
      spouse1: { name: 'Marcos', registrationCode: '003' },
      spouse2: { name: 'Débora', registrationCode: '004' },
    },
  ];
  assert.equal(getNextRegistrationCode(couples), '005');
  assert.deepEqual(getNextSpouseRegistrationCodes(couples), ['005', '006']);
  assert.equal(getNextRegistrationCode([{ registrationCode: '099' }]), '100');
});

test('ensureCoupleRegistrationCodes assigns individual sequential codes to each spouse (001/002, 003/004) and never codes familyMembers', () => {
  const legacyCouples: GroupCouple[] = [
    {
      id: 'c1',
      names: 'Carlos e Ana',
      active: true,
      familyMembers: [
        {
          id: 'f1',
          name: 'Lucas',
          relationship: 'Filho(a)',
          birthDate: '12/10/2018',
          showBirthdayInCalendar: true,
        },
      ],
    },
    {
      id: 'c2',
      names: 'Marcos e Débora',
      active: true,
    },
  ];

  const normalized = ensureCoupleRegistrationCodes(legacyCouples);

  assert.equal(normalized[0].spouse1?.name, 'Carlos');
  assert.equal(normalized[0].spouse1?.registrationCode, '001');
  assert.equal(normalized[0].spouse2?.name, 'Ana');
  assert.equal(normalized[0].spouse2?.registrationCode, '002');
  assert.equal(normalized[0].registrationCode, '001');

  assert.equal(normalized[1].spouse1?.name, 'Marcos');
  assert.equal(normalized[1].spouse1?.registrationCode, '003');
  assert.equal(normalized[1].spouse2?.name, 'Débora');
  assert.equal(normalized[1].spouse2?.registrationCode, '004');
  assert.equal(normalized[1].registrationCode, '003');

  // Family members must never receive registration codes
  assert.equal('registrationCode' in (normalized[0].familyMembers?.[0] ?? {}), false);
});

test('ensureCoupleRegistrationCodes preserves user-edited codes verbatim and only backfills missing ones', () => {
  const couples: GroupCouple[] = [
    {
      id: 'c1',
      names: 'Casal A',
      active: true,
      registrationCode: '005',
      spouse1: { name: 'Esposo A', registrationCode: '005' },
      spouse2: { name: 'Esposa A', registrationCode: '006' },
    },
    {
      id: 'c2',
      names: 'Casal B',
      active: true,
      spouse1: { name: 'Esposo B' },
      spouse2: { name: 'Esposa B' },
    },
    {
      id: 'c3',
      names: 'Casal C',
      active: true,
      registrationCode: '005',
      spouse1: { name: 'Esposo C', registrationCode: '005' },
    },
    {
      id: 'c4',
      names: 'Casal D',
      active: true,
      registrationCode: '2',
      spouse1: { name: 'Esposo D', registrationCode: '2' },
    },
  ];

  const normalized = ensureCoupleRegistrationCodes(couples);
  assert.deepEqual(
    normalized.map((c) => c.registrationCode),
    ['005', '001', '005', '2']
  );
  assert.equal(normalized[0].spouse2?.registrationCode, '006');
  assert.equal(normalized[1].spouse1?.registrationCode, '001');
  assert.equal(normalized[1].spouse2?.registrationCode, '003');
  assert.equal(normalized[3].spouse1?.registrationCode, '2');
});

test('getCoupleSpouseCodes and formatCoupleCodesSummary return linked spouse codes', () => {
  const couple: GroupCouple = {
    id: 'c1',
    names: 'Carlos e Ana',
    active: true,
    registrationCode: '001',
    spouse1: { name: 'Carlos', registrationCode: '001' },
    spouse2: { name: 'Ana', registrationCode: '002' },
  };
  assert.deepEqual(getCoupleSpouseCodes(couple), { spouse1Code: '001', spouse2Code: '002' });
  assert.equal(formatCoupleCodesSummary(couple), '001 · 002');

  const single: GroupCouple = {
    id: 'c2',
    names: 'Roberto',
    active: true,
    registrationCode: '007',
    spouse1: { name: 'Roberto', registrationCode: '007' },
  };
  assert.deepEqual(getCoupleSpouseCodes(single), { spouse1Code: '007', spouse2Code: '' });
  assert.equal(formatCoupleCodesSummary(single), '007');
});

test('validateRegistrationCode checks cross-spouse duplicates and same-form partner duplicates without blocking', () => {
  const existing = [
    {
      id: 'c1',
      names: 'Carlos e Ana',
      registrationCode: '001',
      spouse1: { name: 'Carlos', registrationCode: '001' },
      spouse2: { name: 'Ana', registrationCode: '002' },
    },
    {
      id: 'c2',
      names: 'Marcos e Débora',
      registrationCode: '003',
      spouse1: { name: 'Marcos', registrationCode: '003' },
      spouse2: { name: 'Débora', registrationCode: '004' },
    },
  ];

  const empty = validateRegistrationCode('', existing);
  assert.equal(empty.valid, false);

  const customFree = validateRegistrationCode('45', existing);
  assert.equal(customFree.valid, true);
  assert.equal(customFree.formatted, '45');
  assert.equal(customFree.duplicateCoupleName, undefined);

  const zeroPadded = validateRegistrationCode('0045', existing);
  assert.equal(zeroPadded.valid, true);
  assert.equal(zeroPadded.formatted, '0045');

  // Matches spouse 1 of another couple
  const dupSpouse1 = validateRegistrationCode('001', existing, 'c2', 'spouse1');
  assert.equal(dupSpouse1.valid, true);
  assert.equal(dupSpouse1.duplicateCoupleName, 'Carlos');

  // Matches spouse 2 of another couple
  const dupSpouse2 = validateRegistrationCode('002', existing, 'c2', 'spouse2');
  assert.equal(dupSpouse2.valid, true);
  assert.equal(dupSpouse2.duplicateCoupleName, 'Ana');

  // Matches partner code in the same form
  const dupPartner = validateRegistrationCode('017', existing, null, 'spouse2', '017');
  assert.equal(dupPartner.valid, true);
  assert.equal(dupPartner.duplicateCoupleName, 'outro cônjuge neste cadastro');

  // Same slot on the same couple being edited should NOT warn
  const selfEdit = validateRegistrationCode('003', existing, 'c2', 'spouse1', '004');
  assert.equal(selfEdit.valid, true);
  assert.equal(selfEdit.duplicateCoupleName, undefined);
});

test('sortCouplesByRegistrationCode automatically orders couples numerically by lowest spouse code', () => {
  const unsorted: GroupCouple[] = [
    {
      id: 'c10',
      names: 'Tiago e Sara',
      active: true,
      registrationCode: '010',
      spouse1: { name: 'Tiago', registrationCode: '010' },
      spouse2: { name: 'Sara', registrationCode: '011' },
    },
    {
      id: 'c3',
      names: 'Rafael e Juliana',
      active: true,
      registrationCode: '003',
      spouse1: { name: 'Rafael', registrationCode: '003' },
      spouse2: { name: 'Juliana', registrationCode: '004' },
    },
    { id: 'c0', names: 'Sem Código', active: true },
    {
      id: 'c1',
      names: 'Carlos e Ana',
      active: true,
      registrationCode: '001',
      spouse1: { name: 'Carlos', registrationCode: '001' },
      spouse2: { name: 'Ana', registrationCode: '002' },
    },
    {
      id: 'c5',
      names: 'Lucas e Beatriz',
      active: true,
      registrationCode: '5',
      spouse1: { name: 'Lucas', registrationCode: '5' },
      spouse2: { name: 'Beatriz', registrationCode: '6' },
    },
    {
      id: 'c2',
      names: 'Marcos e Débora',
      active: true,
      registrationCode: '009',
      spouse1: { name: 'Marcos', registrationCode: '009' },
      spouse2: { name: 'Débora', registrationCode: '002' },
    },
  ];

  const sorted = sortCouplesByRegistrationCode(unsorted);
  assert.deepEqual(
    sorted.map((c) => c.id),
    ['c1', 'c2', 'c3', 'c5', 'c10', 'c0']
  );
  // Original array must not be mutated
  assert.equal(unsorted[0].id, 'c10');
});

test('sortCouplesByRegistrationCode breaks ties deterministically by raw code then couple name', () => {
  const tied: GroupCouple[] = [
    { id: 'b', names: 'Paulo e Rita', active: true, registrationCode: '002' },
    { id: 'a', names: 'André e Patrícia', active: true, registrationCode: '002' },
    { id: 'c', names: 'Bruno e Carla', active: true, registrationCode: '001' },
  ];

  const sorted = sortCouplesByRegistrationCode(tied);
  assert.deepEqual(
    sorted.map((c) => c.id),
    ['c', 'a', 'b']
  );
});
