import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_IMAGE_ATTACHMENTS,
  MAX_IMAGE_BYTES,
  detectStaticImageMimeType,
  generateAttachmentId,
  imageValidationErrorMessage,
  validateImageBytes,
} from "../src/features/widget/imageAttachments.ts";

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

// 최소 정적 PNG (시그니처 + IHDR + IDAT)
function makePngBytes(chunks) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const out = [...sig];
  for (const [type, dataLen = 0] of chunks) {
    out.push(
      (dataLen >>> 24) & 0xff,
      (dataLen >>> 16) & 0xff,
      (dataLen >>> 8) & 0xff,
      dataLen & 0xff,
    );
    for (let i = 0; i < 4; i++) out.push(type.charCodeAt(i));
    for (let i = 0; i < dataLen; i++) out.push(0);
    // 4-byte CRC placeholder
    out.push(0, 0, 0, 0);
  }
  return new Uint8Array(out);
}

// 최소 WebP 컨테이너 (RIFF + size + WEBP + chunks)
function makeWebpBytes(chunks) {
  const body = [0x57, 0x45, 0x42, 0x50]; // WEBP
  for (const [fourcc, payload] of chunks) {
    for (let i = 0; i < 4; i++) body.push(fourcc.charCodeAt(i));
    const len = payload.length;
    body.push(len & 0xff, (len >>> 8) & 0xff, (len >>> 16) & 0xff, (len >>> 24) & 0xff);
    for (const b of payload) body.push(b);
    if (len % 2 === 1) body.push(0);
  }
  const riffSize = body.length;
  return new Uint8Array([
    0x52, 0x49, 0x46, 0x46,
    riffSize & 0xff, (riffSize >>> 8) & 0xff, (riffSize >>> 16) & 0xff, (riffSize >>> 24) & 0xff,
    ...body,
  ]);
}

test("정적 JPEG / PNG / WebP 매직 바이트를 정확히 판별한다", () => {
  assert.equal(detectStaticImageMimeType(JPEG_BYTES), "image/jpeg");

  const staticPng = makePngBytes([
    ["IHDR", 13],
    ["IDAT", 4],
    ["IEND", 0],
  ]);
  assert.equal(detectStaticImageMimeType(staticPng), "image/png");

  const staticWebpVp8 = makeWebpBytes([["VP8 ", [0, 0, 0, 0]]]);
  assert.equal(detectStaticImageMimeType(staticWebpVp8), "image/webp");

  const staticWebpVp8x = makeWebpBytes([
    ["VP8X", [0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0]], // alpha bit만 있고 animation bit(0x02)는 없음
  ]);
  assert.equal(detectStaticImageMimeType(staticWebpVp8x), "image/webp");
});

test("GIF, APNG, 애니메이션 WebP, 미지원 바이너리를 거부한다", () => {
  const gif = new TextEncoder().encode("GIF89a\x01\x00\x01\x00");
  assert.equal(detectStaticImageMimeType(gif), null);

  // APNG: IDAT 이전에 acTL 청크 존재
  const apng = makePngBytes([
    ["IHDR", 13],
    ["acTL", 8],
    ["IDAT", 4],
  ]);
  assert.equal(detectStaticImageMimeType(apng), null);

  // Animated WebP: VP8X animation bit (0x02)
  const animWebpFlag = makeWebpBytes([
    ["VP8X", [0x02, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ]);
  assert.equal(detectStaticImageMimeType(animWebpFlag), null);

  // Animated WebP: ANIM 청크
  const animWebpChunk = makeWebpBytes([
    ["VP8X", [0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
    ["ANIM", [0, 0, 0, 0, 0, 0]],
  ]);
  assert.equal(detectStaticImageMimeType(animWebpChunk), null);

  // 알 수 없는 바이트
  assert.equal(detectStaticImageMimeType(new Uint8Array([1, 2, 3, 4])), null);
});

test("validateImageBytes: 빈 파일, 10MiB 초과, 미지원 형식을 검증한다", () => {
  assert.deepEqual(validateImageBytes(new Uint8Array(0)), {
    mimeType: null,
    error: "empty",
  });
  assert.deepEqual(validateImageBytes(JPEG_BYTES), {
    mimeType: "image/jpeg",
    error: null,
  });
  const oversized = new Uint8Array(MAX_IMAGE_BYTES + 1);
  oversized.set(JPEG_BYTES, 0);
  assert.deepEqual(validateImageBytes(oversized), {
    mimeType: null,
    error: "tooLarge",
  });
  assert.deepEqual(validateImageBytes(new Uint8Array([0x47, 0x49, 0x46, 0x38])), {
    mimeType: null,
    error: "unsupportedFormat",
  });
});

test("첨부 ID는 UUID v4 형식이고 오류 안내 메시지는 상수 제한과 일치한다", () => {
  const id = generateAttachmentId();
  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  assert.ok(imageValidationErrorMessage("maxCount").includes(String(MAX_IMAGE_ATTACHMENTS)));
  assert.ok(imageValidationErrorMessage("tooLarge").includes("10MB"));
});
