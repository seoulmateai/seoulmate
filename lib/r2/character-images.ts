import "server-only";

import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";

import { getR2Client } from "./client";

// 캐릭터 이미지 공개 버킷 (NEXT_PUBLIC_R2_PUBLIC_URL로 서빙). 버킷 이름은 비밀값이 아니라 상수로 둔다.
// 키: characters/{characterId}/avatar-{timestamp}.webp
//  - 교체할 때마다 파일명이 바뀌므로 CDN·next/image 캐시가 옛 사진을 보여주지 않는다.
const BUCKET = "seoulmate";

/** 저장할 아바타 최대 가로 폭 (원본이 더 작으면 그대로) */
const AVATAR_MAX_WIDTH = 1080;

export type ProcessedAvatar = { webp: Buffer; blurDataURL: string };

/** 업로드 원본 → 리사이즈한 webp + blur placeholder. 이미지가 아니면 sharp가 throw */
export async function processAvatar(input: Buffer): Promise<ProcessedAvatar> {
  // rotate(): EXIF 방향대로 회전 (휴대폰 사진이 눕지 않게)
  const base = sharp(input, { limitInputPixels: 50_000_000 }).rotate();

  const [webp, blur] = await Promise.all([
    base
      .clone()
      .resize({ width: AVATAR_MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer(),
    // scripts/blur.mjs와 동일: 카드 비율(4:5)·object-top
    base.clone().resize(8, 10, { fit: "cover", position: "top" }).webp({ quality: 50 }).toBuffer(),
  ]);

  return { webp, blurDataURL: `data:image/webp;base64,${blur.toString("base64")}` };
}

/** 업로드 후 characters.avatar_path에 넣을 키를 반환 */
export async function putCharacterAvatar(characterId: string, webp: Buffer) {
  const key = `characters/${characterId}/avatar-${Date.now()}.webp`;
  await getR2Client().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: webp,
      ContentType: "image/webp",
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return key;
}

export async function deleteCharacterImage(key: string) {
  await getR2Client().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}
