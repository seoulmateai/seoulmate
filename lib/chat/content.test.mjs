import assert from "node:assert/strict";
import { test } from "node:test";

import { parseMessageContent, serializeParts } from "./content.ts";

test("빈 줄로 단락을 나누고 *...* 단락은 묘사로 본다", () => {
  assert.deepEqual(parseMessageContent("*그는 고개를 돌렸다.*\n\n왔어?\n\n오늘 좀 늦었네."), [
    { kind: "NARRATION", text: "그는 고개를 돌렸다." },
    { kind: "DIALOGUE", text: "왔어?" },
    { kind: "DIALOGUE", text: "오늘 좀 늦었네." },
  ]);
});

test("별표 없는 기존 메시지는 대사 하나", () => {
  assert.deepEqual(parseMessageContent("안녕\n반가워"), [{ kind: "DIALOGUE", text: "안녕\n반가워" }]);
});

test("사용자가 빈 줄 없이 묘사와 대사를 섞어 써도 줄 단위로 나눈다", () => {
  assert.deepEqual(parseMessageContent("*손을 흔든다*\n안녕!"), [
    { kind: "NARRATION", text: "손을 흔든다" },
    { kind: "DIALOGUE", text: "안녕!" },
  ]);
});

test("한 줄 안에 섞인 *...*도 줄글로, 나머지는 말풍선으로 나눈다", () => {
  assert.deepEqual(parseMessageContent("*웃으며* 안녕 *손을 흔든다*"), [
    { kind: "NARRATION", text: "웃으며" },
    { kind: "DIALOGUE", text: "안녕" },
    { kind: "NARRATION", text: "손을 흔든다" },
  ]);
});

test("통째로 따옴표인 대사는 따옴표를 떼고, 덩어리마다 말풍선 하나", () => {
  assert.deepEqual(parseMessageContent('*웃으며* "안녕"'), [
    { kind: "NARRATION", text: "웃으며" },
    { kind: "DIALOGUE", text: "안녕" },
  ]);
  assert.deepEqual(parseMessageContent('"안녕" “반가워”'), [
    { kind: "DIALOGUE", text: "안녕" },
    { kind: "DIALOGUE", text: "반가워" },
  ]);
});

test("문장 중간의 따옴표는 그대로 둔다", () => {
  assert.deepEqual(parseMessageContent('그가 "괜찮아"라고 했어'), [
    { kind: "DIALOGUE", text: '그가 "괜찮아"라고 했어' },
  ]);
});

test("닫히지 않은 별표는 대사로 남긴다", () => {
  assert.deepEqual(parseMessageContent("*웃으며 안녕"), [{ kind: "DIALOGUE", text: "*웃으며 안녕" }]);
});

test("빈 줄 없이 이어진 줄은 경계의 같은 종류끼리 합친다", () => {
  assert.deepEqual(parseMessageContent('"안녕"\n반가워 *손을 흔든다*\n*웃는다*'), [
    { kind: "DIALOGUE", text: "안녕\n반가워" },
    { kind: "NARRATION", text: "손을 흔든다 웃는다" },
  ]);
});

test("serializeParts 결과는 parseMessageContent로 그대로 되돌아온다", () => {
  const content = serializeParts([
    { kind: "NARRATION", text: "He *stops*\nwriting." },
    { kind: "NARRATION", text: "   " },
    { kind: "DIALOGUE", text: "Well.\n\n\nThat's new." },
  ]);
  assert.equal(content, "*He stops writing.*\n\nWell.\nThat's new.");
  assert.deepEqual(parseMessageContent(content), [
    { kind: "NARRATION", text: "He stops writing." },
    { kind: "DIALOGUE", text: "Well.\nThat's new." },
  ]);
});

test("묘사 안의 빈 줄은 묘사 단락 여러 개로 저장된다", () => {
  const content = serializeParts([
    { kind: "NARRATION", text: "그는 잔을 내려놓는다.\n\n  \n창밖으로 비가\n내리기 시작한다." },
    { kind: "DIALOGUE", text: "우산 있어?" },
  ]);
  assert.equal(content, "*그는 잔을 내려놓는다.*\n\n*창밖으로 비가 내리기 시작한다.*\n\n우산 있어?");
  assert.deepEqual(parseMessageContent(content), [
    { kind: "NARRATION", text: "그는 잔을 내려놓는다." },
    { kind: "NARRATION", text: "창밖으로 비가 내리기 시작한다." },
    { kind: "DIALOGUE", text: "우산 있어?" },
  ]);
});
