import assert from "node:assert/strict";
import test from "node:test";
import { CITATION_TITLE, prepareAnswerCitations } from "../src/features/chat/answerCitations.ts";
import { sourceBadge, sourceFavicon, sourceKey, uniqueSources } from "../src/features/chat/sourceUtils.ts";

const badgeCount = (text) => text.split(CITATION_TITLE).length - 1;

test("the first citation per document gets a badge across paragraphs and fragments", () => {
  const text = "[첫 공지](https://ziggle.gistory.me/notice/1#first)\n\n[다시 확인](https://ziggle.gistory.me/notice/1#second)\n\n[학교](https://gist.ac.kr/)";
  const result = prepareAnswerCitations(text, [
    { type: "url", url: "https://ziggle.gistory.me/notice/1", title: "공지 제목" },
    { type: "url", url: "https://ziggle.gistory.me/notice/1#first" },
  ]);
  assert.equal(badgeCount(result.markdown), 2);
  assert.match(result.markdown, /\[Ziggle\]/);
  assert.match(result.markdown, /\[gist.ac.kr\]/);
  assert.doesNotMatch(result.markdown, /첫 공지|다시 확인|학교|#second/);
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0].title, "공지 제목");
});

test("web badges use their domain and favicon lookup stays on the source origin", () => {
  assert.deepEqual(sourceBadge({ type: "url", url: "https://www.gist.ac.kr/academic?year=2026" }), { label: "gist.ac.kr", icon: "globe" });
  assert.equal(sourceFavicon("https://www.gist.ac.kr/academic?year=2026#schedule"), "https://www.gist.ac.kr/favicon.ico");
  assert.equal(sourceFavicon("javascript:alert(1)"), null);
  assert.equal(sourceFavicon("invalid"), null);
  assert.deepEqual(sourceBadge({ type: "url", url: "https://ziggle.gistory.me/notice/1" }), { label: "Ziggle", icon: "ziggle" });
  assert.deepEqual(sourceBadge({ type: "url", url: "https://example.com/guide.pdf" }), { label: "문서", icon: "link" });
});

test("code, unused definitions and unsafe URLs do not become references", () => {
  const text = '`[코드](https://code.test/)`\n\n```md\n[코드 블록](https://block.test/)\n```\n\n[미사용]: https://unused.test/\n\n[메일](mailto:info@example.com)\n\n[위험](javascript:alert(1))';
  const result = prepareAnswerCitations(text, []);
  assert.equal(result.markdown, text);
  assert.deepEqual(result.sources, []);
});

test("reference links keep titles in the footer and remove repeated inline citations", () => {
  const text = '[**신청 안내**][guide]\n\n[다시 읽기][GUIDE]\n\n[guide]: https://example.com/guide.pdf';
  const result = prepareAnswerCitations(text, []);
  assert.match(result.markdown, /\[문서\]/);
  assert.doesNotMatch(result.markdown, /신청 안내|다시 읽기/);
  assert.equal(badgeCount(result.markdown), 1);
  assert.equal(result.sources.length, 1);
  assert.equal(result.sources[0].title, "신청 안내");
});

test("multiple Ziggle notices show only their first badge, with all titles retained in references", () => {
  const titles = ["🎄 미리메리크리스마스 포스터 공개 🎄", "🎄 미리메리크리스마스 카드뉴스 공개 🎄", "라디오 사연 모집"];
  const citations = titles.map((title, index) => `[${title}](https://ziggle.gistory.me/notice/${index})`);
  const text = `행사 안내입니다. ${citations.join(" ")}\n\n조명 이벤트입니다. ${citations[0]}\n\n행사 요소입니다. ${citations[1]} ${citations[1]}\n\n사연 모집입니다. ${citations[2]}`;
  const result = prepareAnswerCitations(text, []);
  assert.equal(badgeCount(result.markdown), 3);
  assert.equal((result.markdown.match(/https:\/\/ziggle/g) ?? []).length, 3);
  for (const title of titles) assert.ok(!result.markdown.includes(title));
  assert.deepEqual(result.sources.map((source) => source.title), titles);
  assert.ok(result.markdown.includes("조명 이벤트입니다."));
  assert.ok(result.markdown.includes("행사 요소입니다."));
});

test("autolinks and tables work, but linked images are preserved", () => {
  const text = 'https://example.com/a\n\n| 항목 | 자료 |\n| --- | --- |\n| 신청 | [웹](https://example.com/b) |\n\n[![포스터](https://example.com/poster.png)](https://example.com/c)';
  const result = prepareAnswerCitations(text, []);
  assert.equal(badgeCount(result.markdown), 2);
  assert.equal(result.sources.length, 3);
  assert.ok(result.markdown.includes('[![포스터](https://example.com/poster.png)](https://example.com/c)'));
});

test("streaming recalculation is deterministic and API-only sources stay in the footer", () => {
  const sources = [{ type: "url", url: "https://example.com/only-in-api", title: "검색 자료" }];
  const prefix = '[학교](https://example.com/school)';
  assert.deepEqual(prepareAnswerCitations(prefix, sources), prepareAnswerCitations(prefix, sources));
  const result = prepareAnswerCitations(prefix + '\n\n[학교 다시](https://example.com/school)', sources);
  assert.equal(badgeCount(result.markdown), 1);
  assert.equal(result.sources.length, 2);
  assert.equal(prepareAnswerCitations('링크가 없는 본문', sources).markdown, '링크가 없는 본문');
});

test("deduplication preserves distinct query URLs and enriches missing titles", () => {
  assert.equal(sourceKey('javascript:alert(1)'), null);
  const result = uniqueSources([
    { type: 'url', url: 'https://example.com/?id=1#top' },
    { type: 'url', url: 'https://example.com/?id=1', title: '첫 자료' },
    { type: 'url', url: 'https://example.com/?id=2', title: '다른 자료' },
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].title, '첫 자료');
});

test("authenticated document paths stay relative and deduplicate without a resource-center prefix", () => {
  const url = '/api/v1/widget/messages/resources/documents/abc';
  const result = prepareAnswerCitations(`[문서](${url}) 그리고 [다시](${url}#page=2)`, [{ type: 'url', kind: 'document', url, title: '학사 안내' }]);
  assert.equal(badgeCount(result.markdown), 1);
  assert.match(result.markdown, /\[문서\]/);
  assert.equal(result.sources.length, 1);
  assert.equal(sourceKey(url + '#page=2'), url);
  assert.equal(sourceKey('/api/v1/widget/messages/resources/../../sessions'), null);
  assert.equal(sourceKey('//attacker.example/file'), null);
  assert.equal(sourceFavicon(url), null);
});
