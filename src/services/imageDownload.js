import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { ALLOWED_IMAGE_TYPES } from './imageTypes.js';

export class UnsupportedImageTypeError extends Error {}

export async function downloadImage(url) {
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('image_url 必须是 http/https 链接');
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`下载图片失败: ${response.status}`);
  }

  const contentType = (response.headers.get('content-type') || '').split(';')[0].trim();
  const ext = ALLOWED_IMAGE_TYPES[contentType];
  if (!ext) {
    throw new UnsupportedImageTypeError(`不支持的图片类型: ${contentType || '未知'}`);
  }

  const filename = `${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await response.arrayBuffer());

  await writeFile(path.join(process.cwd(), 'public', 'uploads', filename), buffer);

  return `/uploads/${filename}`;
}
