<script setup>
import { onMounted } from 'vue';
import { useHistoryStore } from '../stores/historyStore.js';
import { usePlayerStore } from '../stores/playerStore.js';
import { useNotificationStore } from '../stores/notificationStore.js';

const emit = defineEmits(['notify']);

const historyStore = useHistoryStore();
const playerStore = usePlayerStore();
const notification = useNotificationStore();

onMounted(() => {
  historyStore.loadHistory();
});

const formatTime = (seconds) => {
  if (!seconds || isNaN(seconds)) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const formatDate = (isoString) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  return d.toLocaleString('vi-VN');
};

const handleResume = (item) => {
  playerStore.loadTrack({
    title: item.title,
    voiceName: item.voice_name,
    audioUrl: item.job_id ? `/audio/job_${item.job_id}_full.mp3` : playerStore.currentAudioUrl,
    libraryId: item.library_id,
    jobId: item.job_id,
    resumePosition: item.last_position || 0,
    autoPlay: true,
  });
  emit('notify', {
    type: 'success',
    message: `Tiếp tục nghe "${item.title}" tại ${formatTime(item.last_position)}.`,
  });
};

const handleDelete = async (id) => {
  try {
    await historyStore.deleteItem(id);
    emit('notify', { type: 'info', message: 'Đã xóa bản ghi khỏi lịch sử.' });
  } catch (err) {
    emit('notify', { type: 'danger', message: err.message });
  }
};

const handleClearAll = async () => {
  const confirmed = await notification.askConfirm({
    title: 'Xóa toàn bộ lịch sử?',
    message: 'Toàn bộ danh sách bài nghe và vị trí phát đã lưu sẽ bị xóa sạch khỏi lịch sử cá nhân.',
    confirmText: 'Xóa toàn bộ',
    cancelText: 'Hủy',
    type: 'danger',
  });
  if (confirmed) {
    try {
      await historyStore.clearAll();
      notification.info('Đã xóa toàn bộ lịch sử nghe thành công.');
    } catch (err) {
      notification.error(err.message);
    }
  }
};
</script>

<template>
  <div class="container-fluid px-2 px-sm-3 px-lg-4 py-3 py-lg-4" style="max-width: 1480px;">
    <!-- Header (Hiển thị đầy đủ trên Desktop, trên Mobile chỉ hiện nếu có nút Xóa toàn bộ) -->
    <div
      class="panel-white p-3 p-md-4 mb-3 mb-md-4 justify-content-between align-items-start align-items-sm-center gap-3"
      :class="historyStore.historyList.length > 0 ? 'd-flex flex-column flex-sm-row' : 'd-none d-md-flex flex-sm-row'"
    >
      <div>
        <h1 class="page-title mb-1">Lịch sử nghe & Thống kê</h1>
        <p class="section-desc mb-0">
          Ghi nhận tiến trình phát âm thanh, tự động khôi phục vị trí dừng và thống kê thời lượng.
        </p>
      </div>

      <button
        v-if="historyStore.historyList.length > 0"
        class="btn-secondary-action text-danger"
        @click="handleClearAll"
      >
        <i class="bi bi-trash3 me-1"></i>
        <span>Xóa toàn bộ</span>
      </button>
    </div>

    <!-- 3 Thẻ thống kê Dashboard (2 cột trên + 1 cột dưới trên mobile giống ảnh mẫu) -->
    <div class="history-stats-shell mb-3 mb-md-4">
      <div class="row g-2.5 g-md-3">
        <div class="col-6 col-md-4">
          <div class="stat-glow-card stat-card-blue h-100">
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="stat-mini-icon icon-blue">
                <i class="bi bi-headphones"></i>
              </span>
              <span class="stat-mini-label">Tổng số lượt nghe</span>
            </div>
            <div class="stat-big-number">
              {{ historyStore.historyList.length }}
            </div>
            <div class="text-muted small mt-1 d-none d-md-block" style="font-size: 11.5px;">Các phiên đã khởi tạo</div>
          </div>
        </div>

        <div class="col-6 col-md-4">
          <div class="stat-glow-card stat-card-purple h-100">
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="stat-mini-icon icon-purple">
                <i class="bi bi-hourglass-split"></i>
              </span>
              <span class="stat-mini-label">Thời lượng đã nghe</span>
            </div>
            <div class="stat-big-number">
              {{ Math.round(historyStore.totalListenedDuration / 60) }} <span class="stat-unit">phút</span>
            </div>
            <div class="text-muted small mt-1 d-none d-md-block" style="font-size: 11.5px;">Tổng thời gian phát audio</div>
          </div>
        </div>

        <div class="col-12 col-md-4">
          <div class="stat-glow-card stat-card-green h-100">
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="stat-mini-icon icon-green">
                <i class="bi bi-check2-circle"></i>
              </span>
              <span class="stat-mini-label">Tác phẩm hoàn thành</span>
            </div>
            <div class="stat-big-number">
              {{ historyStore.historyList.filter((h) => h.completed).length }}
            </div>
            <div class="text-muted small mt-1 d-none d-md-block" style="font-size: 11.5px;">Đã nghe trọn vẹn</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Tìm kiếm trong lịch sử -->
    <div class="mb-3 mb-md-4">
      <div class="search-input-box">
        <i class="bi bi-search text-muted"></i>
        <input
          v-model="historyStore.searchQuery"
          type="text"
          class="search-input-field"
          placeholder="Tìm trong lịch sử"
        />
      </div>
    </div>

    <!-- Trạng thái trống -->
    <div
      v-if="historyStore.filteredHistory.length === 0"
      class="panel-white empty-state-card text-center py-5 px-3 my-3"
    >
      <div class="empty-illustration mb-3">
        <svg width="144" height="114" viewBox="0 0 144 114" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="histGlow" cx="50%" cy="52%" r="48%">
              <stop offset="0%" stop-color="#6b8eff" stop-opacity="0.34" />
              <stop offset="60%" stop-color="#9355ff" stop-opacity="0.16" />
              <stop offset="100%" stop-color="#9355ff" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="watchRing" x1="42" y1="24" x2="102" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#7fa4ff" />
              <stop offset="100%" stop-color="#a875ff" />
            </linearGradient>
            <linearGradient id="playCircle" x1="44" y1="68" x2="68" y2="92" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#5d83ff" />
              <stop offset="100%" stop-color="#8b62ff" />
            </linearGradient>
          </defs>
          <ellipse cx="72" cy="58" rx="64" ry="44" fill="url(#histGlow)" />
          <!-- Left waveform -->
          <g stroke="#7c96d6" stroke-width="2" stroke-linecap="round" opacity="0.6">
            <line x1="16" y1="53" x2="16" y2="63" />
            <line x1="22" y1="47" x2="22" y2="69" />
            <line x1="28" y1="42" x2="28" y2="74" />
            <line x1="34" y1="49" x2="34" y2="67" />
          </g>
          <!-- Right waveform -->
          <g stroke="#9b82d6" stroke-width="2" stroke-linecap="round" opacity="0.6">
            <line x1="110" y1="49" x2="110" y2="67" />
            <line x1="116" y1="42" x2="116" y2="74" />
            <line x1="122" y1="47" x2="122" y2="69" />
            <line x1="128" y1="53" x2="128" y2="63" />
          </g>
          <!-- Stopwatch top crown -->
          <rect x="64" y="14" width="16" height="5" rx="2.5" fill="url(#watchRing)" />
          <line x1="72" y1="19" x2="72" y2="25" stroke="url(#watchRing)" stroke-width="3" />
          <line x1="94" y1="26" x2="100" y2="32" stroke="url(#watchRing)" stroke-width="3" stroke-linecap="round" />
          <!-- Stopwatch body -->
          <circle cx="72" cy="58" r="32" fill="rgba(24, 28, 44, 0.85)" stroke="url(#watchRing)" stroke-width="2.5" />
          <circle cx="72" cy="58" r="25" stroke="rgba(255,255,255,0.14)" stroke-width="1.2" stroke-dasharray="3 4" />
          <!-- Clock hands -->
          <line x1="72" y1="58" x2="72" y2="41" stroke="#cbd5f5" stroke-width="2.4" stroke-linecap="round" />
          <line x1="72" y1="58" x2="84" y2="50" stroke="#7fa4ff" stroke-width="2.4" stroke-linecap="round" />
          <circle cx="72" cy="58" r="3" fill="#ffffff" />
          <!-- Play badge bottom-left -->
          <circle cx="52" cy="79" r="13" fill="url(#playCircle)" stroke="rgba(255,255,255,0.4)" stroke-width="1.4" />
          <path d="M49 74.2L57.5 79L49 83.8V74.2Z" fill="#ffffff" />
        </svg>
      </div>
      <h3 class="section-title mb-2" style="font-size: 16.5px;">Chưa có lịch sử nghe</h3>
      <p class="section-desc d-none d-sm-block mb-4" style="max-width: 460px; margin-left: auto; margin-right: auto;">
        Khi bạn phát các bản đọc audio, hệ thống sẽ tự động ghi nhớ vị trí và cập nhật dữ liệu tại đây.
      </p>
      <router-link to="/" class="btn-primary-action text-decoration-none mt-2 px-4">
        Bắt đầu nghe ngay
      </router-link>
    </div>

    <!-- Bảng danh sách lịch sử -->
    <div v-else class="panel-white overflow-hidden">
      <div class="table-responsive">
        <table class="table align-middle mb-0" style="color: var(--text-primary); background: transparent;">
          <thead style="background: var(--surface-soft);">
            <tr class="hairline-border-bottom">
              <th class="ps-4 py-3 control-label">Tiêu đề tác phẩm</th>
              <th class="py-3 control-label">Giọng đọc</th>
              <th class="py-3 control-label">Tiến độ phát</th>
              <th class="py-3 control-label">Thời điểm nghe</th>
              <th class="py-3 control-label">Trạng thái</th>
              <th class="text-end pe-4 py-3 control-label">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in historyStore.filteredHistory"
              :key="item.id"
              class="hairline-border-bottom transition-all"
            >
              <td class="ps-4 py-3 fw-semibold text-main text-truncate" style="max-width: 280px;">
                {{ item.title }}
              </td>
              <td class="py-3 small text-muted">
                {{ item.voice_name || 'Mặc định' }}
              </td>
              <td class="py-3 small font-monospace text-muted">
                {{ formatTime(item.last_position) }} / {{ formatTime(item.total_duration) }}
              </td>
              <td class="py-3 small text-muted">
                {{ formatDate(item.last_listened_at) }}
              </td>
              <td class="py-3 text-nowrap">
                <span
                  class="badge-neutral text-nowrap"
                  :style="item.completed ? 'color: var(--success); background: var(--success-soft); border-color: rgba(69,167,122,0.3);' : ''"
                >
                  {{ item.completed ? 'Đã hoàn thành' : 'Đang nghe dở' }}
                </span>
              </td>
              <td class="text-end pe-4 py-3">
                <div class="d-inline-flex align-items-center gap-2">
                  <button
                    class="btn-primary-action"
                    style="height: 36px; padding: 0 14px; font-size: 13px;"
                    @click="handleResume(item)"
                  >
                    <i class="bi bi-play-circle-fill"></i>
                    <span>Nghe tiếp</span>
                  </button>
                  <button
                    class="btn-ghost-action p-2 text-danger"
                    @click="handleDelete(item.id)"
                    title="Xóa khỏi lịch sử"
                  >
                    <i class="bi bi-trash3"></i>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.history-stats-shell {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 12px;
  box-shadow: var(--shadow-panel);
}

.stat-glow-card {
  border-radius: 14px;
  padding: 13px 12px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.stat-card-blue {
  background: linear-gradient(145deg, rgba(59, 130, 246, 0.14) 0%, rgba(24, 28, 44, 0.72) 100%);
  border-color: rgba(96, 165, 250, 0.3);
  box-shadow: inset 0 1px 0 rgba(147, 197, 253, 0.12);
}

.stat-card-purple {
  background: linear-gradient(145deg, rgba(168, 85, 247, 0.16) 0%, rgba(24, 28, 44, 0.72) 100%);
  border-color: rgba(168, 85, 247, 0.34);
  box-shadow: inset 0 1px 0 rgba(216, 180, 254, 0.12);
}

.stat-card-green {
  background: linear-gradient(145deg, rgba(34, 197, 94, 0.11) 0%, rgba(24, 28, 44, 0.72) 100%);
  border-color: rgba(52, 211, 153, 0.28);
  box-shadow: inset 0 1px 0 rgba(110, 231, 183, 0.1);
}

:root:not([data-bs-theme="dark"]) .stat-card-blue {
  background: linear-gradient(145deg, rgba(59, 130, 246, 0.09) 0%, #ffffff 100%);
}

:root:not([data-bs-theme="dark"]) .stat-card-purple {
  background: linear-gradient(145deg, rgba(121, 80, 242, 0.09) 0%, #ffffff 100%);
}

:root:not([data-bs-theme="dark"]) .stat-card-green {
  background: linear-gradient(145deg, rgba(43, 158, 102, 0.09) 0%, #ffffff 100%);
}

.stat-mini-icon {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  flex-shrink: 0;
}

.icon-blue {
  background: rgba(96, 165, 250, 0.18);
  color: #60a5fa;
}

.icon-purple {
  background: rgba(192, 132, 252, 0.18);
  color: #c084fc;
}

.icon-green {
  background: rgba(52, 211, 153, 0.18);
  color: #34d399;
}

.stat-mini-label {
  font-size: 11px;
  font-weight: 550;
  color: var(--text-secondary);
  line-height: 1.25;
  white-space: nowrap;
}

.stat-big-number {
  font-size: 26px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.stat-unit {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.search-input-box {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface-input);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 0 14px;
  height: 44px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.search-input-box:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.search-input-field {
  flex: 1;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
}

.search-input-field::placeholder {
  color: var(--text-muted);
}

.empty-state-card {
  padding-top: 2.75rem !important;
  padding-bottom: 2.75rem !important;
}

.empty-illustration {
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
