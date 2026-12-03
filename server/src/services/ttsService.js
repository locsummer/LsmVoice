import { PROVIDERS, VIETNAMESE_VOICES } from '../config/constants.js';
import EdgeProvider from './providers/edgeProvider.js';
import GoogleProvider from './providers/googleProvider.js';
import AzureProvider from './providers/azureProvider.js';
import FptProvider from './providers/fptProvider.js';
import ViettelProvider from './providers/viettelProvider.js';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import database from '../db/database.js';

class TtsService {
  constructor() {
    this.providers = {
      [PROVIDERS.EDGE]: new EdgeProvider(),
      [PROVIDERS.GOOGLE]: new GoogleProvider(),
      [PROVIDERS.AZURE]: new AzureProvider(),
      [PROVIDERS.FPT]: new FptProvider(),
      [PROVIDERS.VIETTEL]: new ViettelProvider(),
    };
    this.defaultProvider = process.env.DEFAULT_TTS_PROVIDER || PROVIDERS.EDGE;
  }

  /**
   * Lấy instance của provider theo tên
   */
  getProvider(providerName) {
    const key = (providerName || this.defaultProvider).toLowerCase();
    const provider = this.providers[key];
    if (!provider) {
      return this.providers[PROVIDERS.EDGE];
    }
    return provider;
  }

  /**
   * Lấy danh sách toàn bộ giọng đọc hoặc theo bộ lọc
   */
  getVoices({ provider, gender, region } = {}) {
    let voices = [...VIETNAMESE_VOICES];

    if (provider && provider !== 'all') {
      voices = voices.filter((v) => v.provider === provider);
    }
    if (gender && gender !== 'all') {
      voices = voices.filter((v) => v.gender === gender);
    }
    if (region && region !== 'all') {
      voices = voices.filter((v) => v.region === region);
    }

    return voices;
  }

  /**
   * Tìm thông tin một giọng đọc theo id
   */
  findVoiceById(voiceId) {
    return VIETNAMESE_VOICES.find((v) => v.id === voiceId) || null;
  }

  /**
   * Kiểm tra trạng thái sẵn sàng của các nhà cung cấp
   */
  async checkProvidersStatus() {
    const statuses = {};
    for (const [name, provider] of Object.entries(this.providers)) {
      try {
        statuses[name] = await provider.checkAvailability();
      } catch (err) {
        statuses[name] = { available: false, message: err.message };
      }
    }
    return statuses;
  }

  /**
   * Xác định provider thực tế và hồ sơ âm sắc riêng cho từng nhân vật.
   * - Nếu có API key chính thức (FPT, Viettel, Azure) -> dùng trực tiếp provider đó.
   * - Nếu chưa có API key (hoặc là giọng Edge/Google) -> dùng voiceProfile riêng biệt
   *   với sự kết hợp giữa Edge Neural (Hoài My / Nam Minh + basePitch/baseRate riêng)
   *   và Google Vietnamese TTS để MỌI nhân vật đều đọc tiếng Việt THẬT và có màu giọng riêng.
   */
  resolveExecutionConfig(voice, requestedSpeed = 1.0, requestedPitch = 0.0) {
    const hasFptKey = Boolean(process.env.FPT_AI_API_KEY);
    const hasViettelKey = Boolean(process.env.VIETTEL_AI_TOKEN);
    const hasAzureKey = Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);

    if (voice.provider === PROVIDERS.FPT && hasFptKey) {
      return {
        provider: this.providers[PROVIDERS.FPT],
        voiceId: voice.id,
        speed: requestedSpeed,
        pitch: requestedPitch,
        isFallback: false,
      };
    }

    if (voice.provider === PROVIDERS.VIETTEL && hasViettelKey) {
      return {
        provider: this.providers[PROVIDERS.VIETTEL],
        voiceId: voice.id,
        speed: requestedSpeed,
        pitch: requestedPitch,
        isFallback: false,
      };
    }

    if (voice.provider === PROVIDERS.AZURE && hasAzureKey) {
      return {
        provider: this.providers[PROVIDERS.AZURE],
        voiceId: voice.id,
        speed: requestedSpeed,
        pitch: requestedPitch,
        isFallback: false,
      };
    }

    // Sử dụng hồ sơ giọng nói riêng của từng nhân vật (Edge Neural / Google TTS thật)
    const profile = voice.voiceProfile || {
      engine: 'edge',
      baseVoice: voice.gender === 'male' ? 'vi-VN-NamMinhNeural' : 'vi-VN-HoaiMyNeural',
      basePitch: 0,
      baseRate: 1.0,
    };

    const effectiveSpeed = Math.min(2.0, Math.max(0.5, (Number(requestedSpeed) || 1.0) * (profile.baseRate || 1.0)));
    const effectivePitch = (Number(requestedPitch) || 0) + (profile.basePitch || 0);

    if (profile.engine === 'google') {
      return {
        provider: this.providers[PROVIDERS.GOOGLE],
        voiceId: profile.baseVoice,
        speed: effectiveSpeed,
        pitch: effectivePitch,
        isFallback: voice.provider !== PROVIDERS.EDGE && voice.provider !== PROVIDERS.GOOGLE,
      };
    }

    return {
      provider: this.providers[PROVIDERS.EDGE],
      voiceId: profile.baseVoice,
      speed: effectiveSpeed,
      pitch: effectivePitch,
      isFallback: voice.provider !== PROVIDERS.EDGE,
    };
  }

  /**
   * Tổng hợp âm thanh với chuỗi fallback giọng nói tiếng Việt THẬT 100%
   * (Edge Neural <-> Google Vietnamese TTS), TUYỆT ĐỐI không bao giờ phát tiếng sóng sin giả!
   */
  async synthesizeWithRealVoiceFallback({ text, config, outputPath }) {
    try {
      return await config.provider.synthesize({
        text,
        voiceId: config.voiceId,
        speed: config.speed,
        pitch: config.pitch,
        outputFile: outputPath,
      });
    } catch (primaryErr) {
      console.warn(`[TtsService] Provider ${config.provider.name} lỗi (${primaryErr.message}), chuyển sang giọng tiếng Việt thật dự phòng...`);

      // Nếu Edge/FPT/Viettel/Azure lỗi (ví dụ 429) -> fallback sang Google TTS tiếng Việt THẬT
      if (config.provider.name !== PROVIDERS.GOOGLE) {
        return await this.providers[PROVIDERS.GOOGLE].synthesize({
          text,
          speed: config.speed,
          outputFile: outputPath,
        });
      }

      // Nếu Google TTS lỗi -> fallback sang Edge Neural tiếng Việt THẬT
      return await this.providers[PROVIDERS.EDGE].synthesize({
        text,
        voiceId: config.voiceId || 'vi-VN-HoaiMyNeural',
        speed: config.speed,
        pitch: config.pitch,
        outputFile: outputPath,
      });
    }
  }

  /**
   * Tạo âm thanh nghe thử (preview) cho một giọng đọc - có cache mẫu mặc định để phát tức thì
   */
  async createPreview({ voiceId, text, speed = 1.0, pitch = 0.0 }) {
    const voice = this.findVoiceById(voiceId);
    if (!voice) {
      throw new Error(`Không tìm thấy giọng đọc với ID: ${voiceId}`);
    }

    const isDefaultSample = (!text || !text.trim()) && Number(speed) === 1.0 && Number(pitch) === 0.0;
    const previewText = text && text.trim() ? text.trim() : voice.sampleText;
    const config = this.resolveExecutionConfig(voice, speed, pitch);

    // Cache file nghe thử mặc định theo từng nhân vật -> bấm thử liên tục 16 nhân vật cực nhanh, tránh bị 429
    const safeId = voice.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const cachedFileName = `preview_cached_${safeId}_v2.mp3`;
    const cachedPath = path.join(database.audioDir, cachedFileName);

    if (isDefaultSample && fs.existsSync(cachedPath)) {
      const stat = fs.statSync(cachedPath);
      if (stat.size > 1000) {
        return {
          audioUrl: `/audio/${cachedFileName}`,
          fileName: cachedFileName,
          duration: Math.max(1, Math.round((stat.size / 5000) * 10) / 10),
          format: 'mp3',
          isFallback: config.isFallback,
          cached: true,
          voice: {
            id: voice.id,
            name: voice.name,
            gender: voice.gender,
            region: voice.region,
            provider: voice.provider,
          },
        };
      }
    }

    const fileName = isDefaultSample
      ? cachedFileName
      : `preview_${voice.provider}_${safeId}_${uuidv4().substring(0, 8)}.mp3`;
    const outputPath = path.join(database.audioDir, fileName);

    const result = await this.synthesizeWithRealVoiceFallback({
      text: previewText,
      config,
      outputPath,
    });

    return {
      audioUrl: `/audio/${path.basename(result.audioPath)}`,
      fileName: path.basename(result.audioPath),
      duration: result.duration,
      format: result.format,
      isFallback: config.isFallback,
      voice: {
        id: voice.id,
        name: voice.name,
        gender: voice.gender,
        region: voice.region,
        provider: voice.provider,
      },
    };
  }

  /**
   * Tổng hợp một đoạn âm thanh (chunk) cụ thể - đảm bảo 100% giọng đọc tiếng Việt thật
   */
  async synthesizeChunk({ chunkText, voiceId, speed = 1.0, pitch = 0.0, jobId, chunkIndex }) {
    const voice = this.findVoiceById(voiceId);
    if (!voice) {
      throw new Error(`Không tìm thấy giọng đọc với ID: ${voiceId}`);
    }

    const config = this.resolveExecutionConfig(voice, speed, pitch);
    const fileName = `job_${jobId}_chunk_${chunkIndex}_${uuidv4().substring(0, 8)}.mp3`;
    const outputPath = path.join(database.audioDir, fileName);

    const result = await this.synthesizeWithRealVoiceFallback({
      text: chunkText,
      config,
      outputPath,
    });

    return {
      ...result,
      isFallback: config.isFallback,
    };
  }
}

export default new TtsService();
