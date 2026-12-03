import { describe, expect, it } from 'vitest';
import {
  calculateMoneyPercentage,
  clampPercentage,
  parseSafeMoneyInput,
  subtractMoney,
  sumMoney,
} from './money';
import { STORAGE_KEY, storageService } from '../services/storageService';
import { financeService } from '../services/financeService';

describe('Money Precision & Persistence Utils', () => {
  it('parses valid safe positive COP integers and rejects floats or negatives', () => {
    expect(parseSafeMoneyInput('250000')).toBe(250000);
    expect(parseSafeMoneyInput('0')).toBeNull();
    expect(parseSafeMoneyInput('-5000')).toBeNull();
    expect(parseSafeMoneyInput('120.50')).toBeNull();
    expect(parseSafeMoneyInput('abc')).toBeNull();
  });

  it('computes exact integer sums, subtractions and percentages without float drift', () => {
    const income = sumMoney([1400000, 750000, 350000]);
    const expense = sumMoney([480000, 265000, 185000, 120000, 110000, 90000]);
    expect(income).toBe(2500000);
    expect(expense).toBe(1250000);
    expect(subtractMoney(income, expense)).toBe(1250000);
    expect(calculateMoneyPercentage(185000, 200000)).toBe(92.5);
    expect(clampPercentage(135)).toBe(100);
  });

  it('persists and recovers versioned state and handles corrupted storage gracefully', () => {
    localStorage.clear();
    const seeded = financeService.loadState();
    expect(seeded.transactions.length).toBeGreaterThan(0);

    const loaded = storageService.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.user.fullName).toBe('Alex Rivera');

    localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    expect(storageService.load()).toBeNull();
  });
});

