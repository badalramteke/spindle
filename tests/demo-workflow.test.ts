import { describe, expect, it } from 'vitest';
import {
  DEMO_ACCOUNTS,
  findDemoSupplierByName,
  isDemoAccountEmail,
  resolveDemoFactoryEmail,
} from '@/lib/auth/demoAccounts';
import { computeLifecycleStage, getOrderMiniProgressMeta } from '@/lib/workflow/stageTracker';

describe('lib/auth/demoAccounts', () => {
  it('exposes the 5 selectable seeded Hingna MIDC demo roles', () => {
    expect(DEMO_ACCOUNTS.map((a) => a.id)).toEqual([
      'factory',
      'dealer',
      'workshop',
      'admin',
      'pending_dealer',
    ]);
  });

  it('recognizes only seeded demo emails and never real signups', () => {
    expect(isDemoAccountEmail('procurement@vidarbhagears.in')).toBe(true);
    expect(isDemoAccountEmail('ADMIN@SPINDLE-MIDC.IN')).toBe(true);
    expect(isDemoAccountEmail('desk@centralindiahydraulics.in')).toBe(true);
    expect(isDemoAccountEmail('realuser@company.in')).toBe(false);
    expect(isDemoAccountEmail('someone@example.com')).toBe(false);
    expect(isDemoAccountEmail(null)).toBe(false);
  });

  it('maps supplier and factory names to matching seeded demo accounts', () => {
    expect(findDemoSupplierByName('Shree Ganesh Motor Rewinding & Spares').id).toBe('workshop');
    expect(findDemoSupplierByName('Central India Hydraulics & Pneumatics').id).toBe(
      'pending_dealer'
    );
    expect(findDemoSupplierByName('Mahalaxmi Bearing & Mill Store').id).toBe('dealer');

    expect(resolveDemoFactoryEmail('Vidarbha Precision Gears')).toBe(
      'procurement@vidarbhagears.in'
    );
    expect(resolveDemoFactoryEmail('Nagpur Auto Ancillaries Pvt Ltd')).toBe(
      'maintenance@nagpurauto.in'
    );
    expect(resolveDemoFactoryEmail('Deccan Agro Implements')).toBe('stores@deccanagro.in');
  });
});

describe('lib/workflow/stageTracker', () => {
  it('progresses cleanly across all 6 lifecycle stages', () => {
    const raise = computeLifecycleStage({});
    expect(raise.currentIndex).toBe(0);
    expect(raise.stages[0].state).toBe('active');
    expect(raise.percent).toBe(0);

    const waitingQuote = computeLifecycleStage({ requestStatus: 'open' });
    expect(waitingQuote.currentIndex).toBe(1);
    expect(waitingQuote.stages[0].state).toBe('done');
    expect(waitingQuote.stages[1].state).toBe('active');

    const compare = computeLifecycleStage({
      requestStatus: 'quotes_received',
      confirmedQuoteCount: 2,
    });
    expect(compare.currentIndex).toBe(2);
    expect(compare.stages[2].state).toBe('active');

    const reserved = computeLifecycleStage({ orderStatus: 'reserved' });
    expect(reserved.currentIndex).toBe(3);

    const delivered = computeLifecycleStage({
      orderStatus: 'delivered',
      deliveryStatus: 'delivered',
    });
    expect(delivered.currentIndex).toBe(4);
    expect(delivered.nextTitle).toContain('OTP');

    const awaitRating = computeLifecycleStage({
      orderStatus: 'receipt_confirmed',
      hasRating: false,
    });
    expect(awaitRating.currentIndex).toBe(5);
    expect(awaitRating.percent).toBe(92);

    const done = computeLifecycleStage({
      orderStatus: 'receipt_confirmed',
      hasRating: true,
    });
    expect(done.stages.every((s) => s.state === 'done')).toBe(true);
    expect(done.percent).toBe(100);
  });

  it('returns concise mini-progress labels for order cards', () => {
    expect(getOrderMiniProgressMeta('reserved').actionLabel).toBe('Book Porter');
    expect(getOrderMiniProgressMeta('delivered').actionLabel).toBe('Enter OTP');
    expect(getOrderMiniProgressMeta('receipt_confirmed').percent).toBe(100);
  });
});
