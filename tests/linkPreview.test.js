import assert from 'node:assert/strict';
import test from 'node:test';
import { linkPreviewInfo } from '../src/lib/linkPreview.ts';

test('preview keeps destination context and loads favicon only from the source origin', () => {
  assert.deepEqual(linkPreviewInfo('https://www.gist.ac.kr:8443/notice/123?year=2026#details'), {
    hostname: 'gist.ac.kr',
    displayUrl: 'www.gist.ac.kr:8443/notice/123?year=2026#details',
    faviconUrl: 'https://www.gist.ac.kr:8443/favicon.ico',
  });
});

test('authenticated files, credentials and non-web links never receive external previews', () => {
  for (const href of [undefined, '', '/api/v1/widget/messages/resources/doc.pdf', '//example.com', '#section',
    'mailto:help@example.com', 'javascript:alert(1)', 'data:text/html,test', 'https://user:secret@example.com', 'not a url']) {
    assert.equal(linkPreviewInfo(href), null);
  }
});
