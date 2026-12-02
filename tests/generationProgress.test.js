import assert from 'node:assert/strict';
import test from 'node:test';
import { applyGenerationEvent } from '../src/api/generationProtocol.ts';
import { generationProgressText } from '../src/features/chat/generationProgress.ts';

test('SSE tool updates drive preparation, search, thinking and repeated search', () => {
  let snapshot = { generationId: 'job', status: 'running', steps: [], lastEventId: 0 };
  const step = (id, kind, status, label) => {
    snapshot = applyGenerationEvent(snapshot, { id: snapshot.lastEventId + 1, type: 'step',
      data: { generationId: 'job', step: { id, kind, status, label } } });
    return generationProgressText(snapshot.steps);
  };
  assert.equal(generationProgressText(snapshot.steps), '답변 준비 중');
  assert.equal(step('research', 'research', 'running', '자료를 찾고 있어요'), '조금 더 생각 중');
  assert.equal(step('docs', 'search_documents', 'running', '문서 검색'), '파일 찾는 중');
  // Updating the aggregate research step must not hide an active search.
  assert.equal(step('research', 'research', 'running', '자료 조사'), '파일 찾는 중');
  assert.equal(step('docs', 'search_documents', 'done', '문서 검색 완료'), '조금 더 생각 중');
  assert.equal(step('docs-2', 'search_documents', 'running', '추가 검색'), '파일 찾는 중');
  assert.equal(step('docs-2', 'search_documents', 'failed', '검색 실패'), '조금 더 생각 중');
  assert.equal(step('research', 'research', 'done', '자료 14개를 모았어요'), '조금 더 생각 중');
  assert.equal(snapshot.steps[0].label, '자료 14개를 모았어요');
});

test('notice, web and unknown tools preserve SSE wording and concurrent work remains visible', () => {
  const docs = { kind: 'search_documents', status: 'running', label: '문서 검색' };
  for (const kind of ['search_notices', 'get_notice', 'search_web', 'future_tool']) {
    const tool = { kind, status: 'running', label: '공식 자료를 확인하고 있어요' };
    const steps = [docs, tool];
    assert.equal(generationProgressText(steps), tool.label);
    assert.equal(generationProgressText([docs, { ...tool, status: 'done' }]), '파일 찾는 중');
    assert.equal(steps[1], tool);
  }
  assert.equal(generationProgressText([{ kind: 'future_tool', status: 'running', label: ' ' }]), '자료를 찾는 중');
});
