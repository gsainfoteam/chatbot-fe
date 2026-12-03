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
  assert.equal(generationProgressText(snapshot.steps), '답변을 준비하고 있어요');
  assert.equal(step('research', 'research', 'running', '자료를 찾고 있어요'), '조금 더 생각하고 있어요');
  assert.equal(step('docs', 'search_documents', 'running', '문서 검색'), '문서를 찾고 있어요');
  // Updating the aggregate research step must not hide an active search.
  assert.equal(step('research', 'research', 'running', '자료 조사'), '문서를 찾고 있어요');
  assert.equal(step('docs', 'search_documents', 'done', '문서 검색 완료'), '조금 더 생각하고 있어요');
  assert.equal(step('docs-2', 'search_documents', 'running', '추가 검색'), '문서를 찾고 있어요');
  assert.equal(step('docs-2', 'search_documents', 'failed', '검색 실패'), '조금 더 생각하고 있어요');
  assert.equal(step('research', 'research', 'done', '자료 14개를 모았어요'), '답변을 정리하고 있어요');
  assert.equal(snapshot.steps[0].label, '자료 14개를 모았어요');
});

test('detailed SSE labels and thoughts stay out of the progress header for every tool', () => {
  const details = { status: 'running', label: "'2027 전공 선언 신청 방법' 관련 공지를 찾고 있어요", thought: '신청 기간과 절차를 확인할게요' };
  const expected = {
    search_documents: '문서를 찾고 있어요',
    search_notices: '관련 공지를 찾고 있어요',
    get_notice: '공지 내용을 확인하고 있어요',
    search_web: '웹에서 자료를 찾고 있어요',
    future_tool: '필요한 정보를 확인하고 있어요',
  };
  for (const [kind, text] of Object.entries(expected)) {
    const step = { ...details, kind };
    const before = structuredClone(step);
    assert.equal(generationProgressText([step]), text);
    assert.deepEqual(step, before); // Detailed copy remains available to the list.
    assert.equal(generationProgressText([{ ...step, label: '' }]), text);
  }
});

test('parallel work has a stable summary regardless of event order or aggregate completion', () => {
  const docs = { kind: 'search_documents', status: 'running' };
  const notice = { kind: 'get_notice', status: 'running' };
  const research = { kind: 'research', status: 'done' };
  assert.equal(generationProgressText([docs, notice]), '자료를 살펴보고 있어요');
  assert.equal(generationProgressText([notice, docs, research]), '자료를 살펴보고 있어요');
  assert.equal(generationProgressText([docs, { ...docs }]), '문서를 찾고 있어요');
  assert.equal(generationProgressText([docs, { ...notice, status: 'done' }, research]), '문서를 찾고 있어요');
  assert.equal(generationProgressText([{ ...docs, status: 'done' }, { ...notice, status: 'failed' }, research]), '답변을 정리하고 있어요');
});

test('failed and stopped steps do not surface stale running labels', () => {
  for (const status of ['failed', 'stopped', 'cancelled']) {
    assert.equal(generationProgressText([{ kind: 'get_notice', status, label: '공지를 읽고 있어요' }]), '조금 더 생각하고 있어요');
  }
  assert.equal(generationProgressText([{ kind: 'research', status: 'completed' }]), '답변을 정리하고 있어요');
});
