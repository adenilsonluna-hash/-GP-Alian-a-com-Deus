import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AttendanceMap } from '../types/calendar';
import { stripRoletaLedgersFromAttendance } from './roletaStorage';

describe('stripRoletaLedgersFromAttendance', () => {
  it('clears roletaLedger from all meetings while preserving presence, guests, and lock state', () => {
    const attendance: AttendanceMap = {
      'evt-1': {
        eventId: 'evt-1',
        presentCoupleIds: ['c1', 'c2'],
        coupleStatuses: { c1: 'present', c2: 'absent' },
        guests: [{ id: 'g1', name: 'Visitante A', broughtByGroup: 'GP', attended: true }],
        visitorsCount: 1,
        completed: true,
        locked: true,
        roletaLedger: {
          'r1__t1__c1': {
            idempotencyKey: 'r1__t1__c1',
            roundId: 'r1',
            roundTitle: 'Rodada 1',
            turnId: 't1',
            coupleId: 'c1',
            points: 10,
            reason: 'Acerto',
            createdAt: '2027-01-08T20:00:00.000Z',
          },
        },
      },
      'evt-2': {
        eventId: 'evt-2',
        presentCoupleIds: ['c1'],
        visitorsCount: 0,
        completed: false,
      },
    };

    const cleaned = stripRoletaLedgersFromAttendance(attendance);
    assert.equal(cleaned['evt-1'].roletaLedger, undefined);
    assert.deepEqual(cleaned['evt-1'].presentCoupleIds, ['c1', 'c2']);
    assert.equal(cleaned['evt-1'].locked, true);
    assert.equal(cleaned['evt-1'].guests?.length, 1);
    assert.deepEqual(cleaned['evt-2'].presentCoupleIds, ['c1']);
  });
});
