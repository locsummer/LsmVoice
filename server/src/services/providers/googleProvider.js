import { BaseProvider } from './baseProvider.js';
import fs from 'fs';

/**
 * Provider Google TTS Tiếng Việt (miễn phí, ổn định cao, không cần API key)
 * Cung cấp chất giọng nữ tiếng Việt chuẩn Google (khác biệt hoàn toàn với Hoài My & Nam Minh)
 * và đóng vai trò fallback giọng tiếng Việt THẬT khi Edge TTS bị giới hạn 429.
 */
export class GoogleProvider extends BaseProvider {
  constructor() {
    super('google');
  }

  getVoices() {
    return [];
  }

  async checkAvailability() {
    return {
      available: true,
      message: 'Google Vietnamese TTS khả dụng (giọng tiếng Việt tự nhiên, độ ổn định cao)',
    };
  }

  /**
   * Tách văn bản thành các đoạn <= 180 ký tự theo dấu câu để gọi Google TTS mượt mà
   */
  splitIntoShortSegments(text, maxLen = 175) {
    const cleaned = (text || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];
    if (cleaned.length <= maxLen) return [cleaned];

    const sentences = cleaned.split(/(?<=[.!?;:,\n])\s+/);
    const segments = [];
    let current = '';

    for (const sentence of sentences) {
      if ((current + ' ' + sentence).trim().length <= maxLen) {
        current = (current + ' ' + sentence).trim();
      } else {
        if (current) segments.push(current);
        if (sentence.length <= maxLen) {
          current = sentence;
        } else {
          // Cắt theo từ nếu câu quá dài không có dấu câu
          const words = sentence.split(' ');
          current = '';
          for (const w of words) {
            if ((current + ' ' + w).trim().length <= maxLen) {
              current = (current + ' ' + w).trim();
            } else {
              if (current) segments.push(current);
              current = w.substring(0, maxLen);
            }
          }
        }
      }
    }
    if (current) segments.push(current);
    return segments;
  }

  /**
   * Gọi Google Translate TTS lấy buffer MP3 cho 1 đoạn ngắn
   */
  async fetchSegmentMp3(segmentText, speed = 1.0) {
    const ttsspeed = speed < 0.85 ? 0.8 : 1;
    const endpoints = [
      `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&ttsspeed=${ttsspeed}&q=${encodeURIComponent(segmentText)}`,
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=gtx&ttsspeed=${ttsspeed}&q=${encodeURIComponent(segmentText)}`,
    ];

    let lastErr = null;
    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: 'https://translate.google.com/',
          },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const ab = await res.arrayBuffer();
        if (ab.byteLength < 200) {
          throw new Error('Empty audio payload');
        }
        return Buffer.from(ab);
      } catch (err) {
        lastErr = err;
      }
    }
    throw new Error(`Google TTS thất bại: ${lastErr?.message || 'Lỗi mạng'}`);
  }

  /**
   * Tổng hợp văn bản tiếng Việt sang MP3 thật
   */
  async synthesize({ text, speed = 1.0, outputFile }) {
    if (!text || !text.trim()) {
      throw new Error('Nội dung văn bản chuyển đổi không được để trống.');
    }

    const segments = this.splitIntoShortSegments(text, 175);
    const buffers = [];

    for (const seg of segments) {
      const buf = await this.fetchSegmentMp3(seg, speed);
      buffers.push(buf);
    }

    const finalBuffer = Buffer.concat(buffers);
    await fs.promises.writeFile(outputFile, finalBuffer);

    // Google TTS trả MP3 ~32kbps (~4000 bytes/sec)
    const duration = Math.max(1, Math.round((finalBuffer.length / 4000) * 10) / 10);

    return {
      audioPath: outputFile,
      duration,
      format: 'mp3',
      sizeBytes: finalBuffer.length,
    };
  }
}

export default GoogleProvider;
