import "server-only";

import { S3Client } from "@aws-sdk/client-s3";

// R2 S3 API 클라이언트 (채팅 이미지 비공개 버킷 + 캐릭터 이미지 공개 버킷 공용).
// API 토큰에 두 버킷 모두 Object Read & Write 권한이 있어야 한다.
let client: S3Client | null = null;
export function getR2Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY is not set");
  }
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    // R2는 SDK 기본 체크섬 헤더를 일부 지원하지 않음
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}
