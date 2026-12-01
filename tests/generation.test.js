import assert from 'node:assert/strict';
import test from 'node:test';
import { createGenerationEventParser, applyGenerationEvent, GenerationHttpError, parseRetryAfter } from '../src/api/generationProtocol.ts';
import { runGenerationConnection, GenerationConnectionError } from '../src/features/chat/generationConnection.ts';
import { toAgentSteps } from '../src/features/chat/generationSteps.ts';

const snapshot = (patch = {}) => ({ generationId: 'job', clientRequestId: 'request', kind: 'chat', originalAnswerMessageId: null,
  status: 'running', userMessageId: 'user', answerMessageId: null, text: '', sources: [], steps: [], lastEventId: 0,
  error: null, createdAt: '', updatedAt: '', finishedAt: null, expiresAt: null, ...patch });
const event = (id, type, data = {}) => ({ id, type, data: { generationId: 'job', ...data } });
const http = (status, code = '', retry = 1000) => new GenerationHttpError(status, { code }, retry);

test('progress keeps first-seen tool order through updates and replay', () => {
  let s = snapshot();
  for (const [index, id] of ['research', 'documents', 'notices', 'documents'].entries()) {
    s = applyGenerationEvent(s, event(index + 1, 'step', { step: {
      id, kind: id, label: id, status: index === 3 ? 'done' : 'running',
    } }));
  }
  assert.deepEqual(s.steps.map((step) => step.id), ['research', 'documents', 'notices']);
  assert.equal(s.steps[1].status, 'done');
  assert.equal(applyGenerationEvent(s, event(4, 'step', { step: s.steps[1] })), s);
});

test('restored terminal progress settles running steps without changing completed tools or the snapshot', () => {
  const steps = [
    { id: 'research', kind: 'research', label: '자료를 찾고 있어요', status: 'running' },
    { id: 'documents', kind: 'search_documents', label: '문서 검색', status: 'done', resultCount: 0 },
    { id: 'web', kind: 'search_web', label: '웹 검색', status: 'running', thought: '공식 자료 확인' },
  ];
  for (const [generation, expected] of [['completed', 'done'], ['cancelled', 'stopped'], ['failed', 'failed']]) {
    const result = toAgentSteps(JSON.parse(JSON.stringify(steps)), generation);
    assert.deepEqual(result.map((step) => step.status), [expected, 'done', expected]);
    assert.equal(result[1].resultCount, 0);
    assert.equal(result[2].thought, '공식 자료 확인');
  }
  assert.equal(toAgentSteps(steps, 'completed')[0].label, '자료를 찾아봤어요');
  assert.deepEqual(toAgentSteps(steps, 'running'), steps);
  assert.equal(steps[0].status, 'running');
  assert.deepEqual(toAgentSteps(), []);
  assert.equal(toAgentSteps([{ ...steps[0], status: 'completed' }])[0].status, 'done');
});
function harness(patch = {}) {
  let request = { clientRequestId: 'request', kind: 'chat', question: '질문' };
  const applied = [], waits = [], calls = [];
  const api = {
    findGeneration: async () => snapshot(),
    getGeneration: async () => snapshot({ status: 'completed', answerMessageId: 'answer', text: '완성' }),
    submitGeneration: async () => { throw Error('Unexpected new generation'); },
    loadImages: undefined,
    cancelGeneration: async () => { calls.push('cancel'); return snapshot({ status: 'cancelled' }); },
    subscribeGeneration: async (_id, _after, _token, _signal, onEvent) => { onEvent(event(1, 'completed', { answerMessageId: 'answer' })); },
    ...patch,
  };
  const options = { api, token: 'same-session', signal: new AbortController().signal, currentToken: () => 'same-session',
    getRequest: () => request, saveRequest: (next) => { request = { ...request, ...next }; calls.push(['save', next]); },
    loadImages: async () => { calls.push('images'); return []; }, onSnapshot: (s) => applied.push(s), onStatus: () => {},
    wait: async (ms) => { waits.push(ms); },
  };
  return { options, applied, waits, calls, getRequest: () => request };
}

test('SSE parses UTF-8, CRLF boundaries, heartbeats and multiline JSON without accepting truncated events', () => {
  const received = [], parse = createGenerationEventParser((e) => received.push(e));
  const wire = ': heartbeat\r\n\r\nid: 1\r\nevent: content\r\ndata: {"generationId":"job",\r\ndata: "delta":"한글🔥"}\r\n\r\nid: 2\nevent: completed\ndata: {"generationId":"job","answerMessageId":"a"}';
  const decoder = new TextDecoder();
  for (const byte of new TextEncoder().encode(wire)) parse(decoder.decode(new Uint8Array([byte]), { stream: true }));
  assert.deepEqual(received, [event(1, 'content', { delta: '한글🔥' })]);
});

test('event reduction skips duplicates, upserts steps, replaces sources, refuses gaps and respects cancellation', () => {
  let s = applyGenerationEvent(snapshot(), event(1, 'content', { delta: '부분' }));
  assert.equal(applyGenerationEvent(s, event(1, 'content', { delta: '중복' })), s);
  assert.throws(() => applyGenerationEvent(s, event(3, 'content', { delta: '누락' })), /gap/);
  s = applyGenerationEvent(s, event(2, 'step', { step: { id: 'step', label: '검색', status: 'running' } }));
  s = applyGenerationEvent(s, event(3, 'step', { step: { id: 'step', label: '검색 완료', status: 'completed' } }));
  assert.equal(s.steps.length, 1);
  assert.equal(s.steps[0].status, 'completed');
  s = applyGenerationEvent(s, event(4, 'sources', { sources: [{ id: 'a' }] }));
  s = applyGenerationEvent(s, event(5, 'sources', { sources: [] }));
  assert.deepEqual(s.sources, []);
  s = applyGenerationEvent(s, event(6, 'status', { status: 'cancelling' }));
  s = applyGenerationEvent(s, event(7, 'content', { delta: '무시' }));
  s = applyGenerationEvent(s, event(8, 'cancelled'));
  assert.equal(s.text, '부분');
  assert.equal(applyGenerationEvent(s, event(9, 'completed', { answerMessageId: 'a' })), s);
});

test('lost POST response looks up the same request and never uploads or creates it twice', async () => {
  let accepted = false, posts = 0;
  const h = harness({ findGeneration: async () => { if (!accepted) throw http(404); return snapshot(); },
    submitGeneration: async (input) => { posts++; assert.equal(input.clientRequestId, 'request'); accepted = true; throw TypeError('network lost'); } });
  const result = await runGenerationConnection(h.options);
  assert.equal(result.status, 'completed');
  assert.equal(posts, 1);
  assert.equal(h.calls.filter((x) => x === 'images').length, 1);
  assert.equal(h.getRequest().generationId, 'job');
  assert.equal(h.getRequest().attempted, true);
});

test('EOF is not completion: snapshot replaces partial text and provides the next cursor', async () => {
  let reads = 0;
  const cursors = [];
  const h = harness({ findGeneration: async () => snapshot({ text: '저장', lastEventId: 4 }),
    getGeneration: async () => snapshot({ text: '저장된 답변', lastEventId: 7 }),
    subscribeGeneration: async (_id, after, _token, _signal, emit) => {
      cursors.push(after); if (++reads === 1) return;
      emit(event(7, 'content', { delta: '중복' }));
      emit(event(8, 'content', { delta: '입니다.' }));
      emit(event(9, 'completed', { answerMessageId: 'answer' }));
    } });
  const result = await runGenerationConnection(h.options);
  assert.deepEqual(cursors, [4, 7]);
  assert.equal(result.text, '저장된 답변입니다.');
});

test('expired events refresh the snapshot, while expired generation stops with IDs for history recovery', async () => {
  let reads = 0;
  const h = harness({ subscribeGeneration: async () => { reads++; throw http(410, 'EVENTS_EXPIRED'); } });
  const result = await runGenerationConnection(h.options);
  assert.equal(reads, 1);
  assert.equal(result.status, 'completed');
  assert.deepEqual(h.waits, [250]);
  const expired = harness({ findGeneration: async () => { throw http(410, 'GENERATION_EXPIRED'); } });
  await assert.rejects(runGenerationConnection(expired.options), { code: 'GENERATION_EXPIRED' });
});

test('429 obeys Retry-After and 503 keeps the same request identity', async () => {
  let count = 0;
  const h = harness({ findGeneration: async (id) => {
    assert.equal(id, 'request');
    if (++count === 1) throw http(429, '', 2300);
    if (count === 2) throw http(503, 'SERVER_DRAINING');
    return snapshot();
  } });
  await runGenerationConnection(h.options);
  assert.deepEqual(h.waits.slice(0, 3), [1000, 1000, 300]);
  assert.equal(h.calls.includes('images'), false);
  assert.equal(parseRetryAfter('3'), 3000);
  assert.equal(parseRetryAfter('Thu, 01 Jan 1970 00:00:04 GMT', 1000), 3000);
});

test('401, changed session, and ID conflict stop without a legacy request or renewed session', async () => {
  for (const [status, code] of [[401, ''], [409, 'IDEMPOTENCY_CONFLICT']]) {
    const h = harness({ findGeneration: async () => { throw http(status, code); } });
    await assert.rejects(runGenerationConnection(h.options), { code: status === 401 ? 'SESSION_EXPIRED' : code });
    assert.deepEqual(h.waits, []);
    assert.equal(h.calls.includes('images'), false);
  }
  const h = harness(); h.options.currentToken = () => 'another-session';
  await assert.rejects(runGenerationConnection(h.options), { code: 'SESSION_EXPIRED' });
});

test('explicit stop sends cancel and does not confuse cancelling with terminal cancelled', async () => {
  const h = harness({ cancelGeneration: async () => { h.calls.push('cancel'); return snapshot({ status: 'cancelling' }); },
    subscribeGeneration: async (_id, _cursor, _token, _signal, emit) => { emit(event(1, 'cancelled')); } });
  h.options.saveRequest({ generationId: 'job', cancelRequested: true });
  h.options.api.getGeneration = async () => snapshot();
  const result = await runGenerationConnection(h.options);
  assert.equal(result.status, 'cancelled');
  assert.equal(h.calls.filter((call) => call === 'cancel').length, 1);
});

test('cancel before acceptance does not create a job; accepted image recovery needs no local images', async () => {
  const h = harness({ findGeneration: async () => { throw http(404); } });
  h.options.saveRequest({ cancelRequested: true });
  await assert.rejects(runGenerationConnection(h.options), { code: 'CANCELLED_BEFORE_SUBMIT' });
  assert.equal(h.calls.includes('images'), false);
  const image = harness();
  image.options.loadImages = async () => { throw new GenerationConnectionError('MISSING_IMAGES'); };
  assert.equal((await runGenerationConnection(image.options)).status, 'completed');
});

test('missing originals never degrade into text-only submission and failed jobs never restart', async () => {
  const h = harness({ findGeneration: async () => { throw http(404); } });
  h.options.loadImages = async () => { throw new GenerationConnectionError('MISSING_IMAGES'); };
  await assert.rejects(runGenerationConnection(h.options), { code: 'MISSING_IMAGES' });
  assert.equal(h.getRequest().attempted, undefined);
  const failed = harness({ findGeneration: async () => snapshot({ status: 'failed', text: '부분 답변', error: { code: 'SERVER_INTERRUPTED', message: '' } }) });
  assert.equal((await runGenerationConnection(failed.options)).text, '부분 답변');
  assert.equal(failed.calls.includes('images'), false);
});

test('invalid streams pause after bounded retries instead of looping forever', async () => {
  let streams = 0;
  const h = harness({ getGeneration: async () => snapshot(), subscribeGeneration: async () => {
    streams++;
    createGenerationEventParser(() => {} )('id: 1\nevent: content\ndata: invalid json\n\n');
  } });
  await assert.rejects(runGenerationConnection(h.options), { code: 'INVALID_STREAM' });
  assert.equal(streams, 3);
});

test('stop during reconnect backoff interrupts the delay and cancels the accepted job', async () => {
  const h = harness({ getGeneration: async () => snapshot(), subscribeGeneration: async () => {} });
  h.options.wait = async () => { h.options.saveRequest({ cancelRequested: true }); };
  assert.equal((await runGenerationConnection(h.options)).status, 'cancelled');
  assert.equal(h.calls.filter(call => call === 'cancel').length, 1);
});

test('conversation scope survives POST retries without changing request identity', async () => {
  const conversationId = '31e5ca10-7a5b-44c7-9601-1ddd8bf7041e';
  const bodies = [];
  const h = harness({
    findGeneration: async () => { throw http(404); },
    submitGeneration: async (body) => {
      bodies.push(body);
      if (bodies.length === 1) throw TypeError('connection lost before acceptance');
      return snapshot();
    },
  });
  h.options.saveRequest({ conversationId });
  await runGenerationConnection(h.options);
  assert.equal(bodies.length, 2);
  assert.deepEqual(bodies[0], bodies[1]);
  assert.equal(bodies[1].conversationId, conversationId);
  assert.equal(bodies[1].clientRequestId, 'request');
});

test('legacy pending requests keep conversationId absent during submission', async () => {
  const h = harness({
    findGeneration: async () => { throw http(404); },
    submitGeneration: async (body) => {
      assert.equal(Object.hasOwn(body, 'conversationId'), false);
      return snapshot();
    },
  });
  await runGenerationConnection(h.options);
});


test('step updates preserve first-seen order and public details across replay', () => {
  let s = snapshot();
  s = applyGenerationEvent(s, event(1, 'step', { step: { id: 'research', kind: 'research', label: '조사 중', status: 'running' } }));
  s = applyGenerationEvent(s, event(2, 'step', { step: { id: 'a', kind: 'search_web', label: '웹 검색 중', status: 'running' } }));
  s = applyGenerationEvent(s, event(3, 'step', { step: { id: 'b', kind: 'search_notices', label: '공지 검색 중', status: 'running' } }));
  const done = event(4, 'step', { step: { id: 'a', kind: 'search_web', label: '웹 근거 없음', status: 'done', resultCount: 0, thought: '공식 안내를 확인해요' } });
  s = applyGenerationEvent(s, done);
  assert.deepEqual(s.steps.map((step) => step.id), ['research', 'a', 'b']);
  assert.equal(s.steps[1].resultCount, 0);
  assert.equal(s.steps[1].thought, '공식 안내를 확인해요');
  assert.equal(applyGenerationEvent(s, done), s);
});


test('paused connections stop pending progress without changing completed tools', () => {
  const steps = [
    { id: 'research', kind: 'research', label: '조사 중', status: 'running' },
    { id: 'done', kind: 'search_web', label: '검색 완료', status: 'done' },
  ];
  assert.deepEqual(toAgentSteps(steps, 'running', false).map(step => step.status), ['stopped', 'done']);
  assert.equal(toAgentSteps(steps, 'running', true)[0].status, 'running');
  assert.equal(steps[0].status, 'running');
});
