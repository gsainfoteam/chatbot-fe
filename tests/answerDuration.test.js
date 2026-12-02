import assert from 'node:assert/strict';
import test from 'node:test';
import { completedAnswerDuration, formatAnswerDuration } from '../src/features/chat/answerDuration.ts';

const completed = { status: 'completed', createdAt: '', finishedAt: null };

test('live completion measures the whole request, not just the first token', () => {
  assert.equal(completedAnswerDuration(completed, 1000, 13_500), 12_500);
  for (const status of ['queued', 'running', 'cancelling', 'failed', 'cancelled']) {
    assert.equal(completedAnswerDuration({ ...completed, status }, 1000, 13_500), undefined);
  }
});

test('recovered completion uses server elapsed time without counting offline time or clock skew', () => {
  const snapshot = { ...completed, createdAt: '2026-12-02T00:00:00Z', finishedAt: '2026-12-02T00:00:12.500Z' };
  assert.equal(completedAnswerDuration(snapshot, 1000, 86_400_000), 12_500);
  assert.equal(completedAnswerDuration(snapshot, undefined, 0), 12_500);
});

test('old records and invalid clocks never manufacture a duration', () => {
  assert.equal(completedAnswerDuration(completed, undefined, 1000), undefined);
  assert.equal(completedAnswerDuration(completed, 2000, 1000), undefined);
  assert.equal(completedAnswerDuration(completed, NaN, 1000), undefined);
  assert.equal(completedAnswerDuration({ ...completed, createdAt: 'invalid', finishedAt: 'invalid' }, 1000, 2000), 1000);
});

test('durations stay readable at subsecond and minute boundaries', () => {
  for (const [ms, label] of [[0, '1초 미만'], [999, '1초 미만'], [1000, '1초'], [59_999, '59초'], [60_000, '1분'], [61_500, '1분 1초'], [120_000, '2분']]) {
    assert.equal(formatAnswerDuration(ms), label);
  }
  for (const value of [undefined, NaN, Infinity, -1]) assert.equal(formatAnswerDuration(value), undefined);
});
