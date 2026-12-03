<script setup>
import { computed } from 'vue';

const props = defineProps({
  currentPage: {
    type: Number,
    required: true,
    default: 1,
  },
  totalPages: {
    type: Number,
    required: true,
    default: 1,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['change']);

const safeTotal = computed(() => Math.max(1, Number(props.totalPages) || 1));
const safeCurrent = computed(() => Math.min(safeTotal.value, Math.max(1, Number(props.currentPage) || 1)));

/**
 * Tạo danh sách nút phân trang thông minh kiểu:
 * < 1 2 3 ... 7 8 9 >
 * < 1 ... 4 5 6 ... 9 >
 */
const pageItems = computed(() => {
  const total = safeTotal.value;
  const current = safeCurrent.value;

  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  // Khi đang ở đầu (1..3) hoặc cuối (total-2..total): hiển thị 1 2 3 ... total-2 total-1 total
  if (current <= 3 || current >= total - 2) {
    return [1, 2, 3, '...', total - 2, total - 1, total];
  }

  // Khi đang ở giữa: hiển thị 1 ... current-1 current current+1 ... total
  return [1, '...', current - 1, current, current + 1, '...', total];
});

const goToPage = (page) => {
  if (props.disabled) return;
  if (typeof page !== 'number') return;
  if (page < 1 || page > safeTotal.value || page === safeCurrent.value) return;
  emit('change', page);
};
</script>

<template>
  <nav class="lsm-pagination" aria-label="Phân trang">
    <!-- Nút về trang trước (<) -->
    <button
      type="button"
      class="page-btn page-arrow"
      :disabled="safeCurrent <= 1 || disabled"
      @click="goToPage(safeCurrent - 1)"
      title="Trang trước"
      aria-label="Trang trước"
    >
      <i class="bi bi-chevron-left"></i>
    </button>

    <!-- Các nút số trang & dấu ... -->
    <template v-for="(item, index) in pageItems" :key="`${item}-${index}`">
      <span v-if="item === '...'" class="page-ellipsis" aria-hidden="true">...</span>
      <button
        v-else
        type="button"
        class="page-btn page-number"
        :class="{ active: item === safeCurrent }"
        :disabled="disabled"
        :aria-current="item === safeCurrent ? 'page' : undefined"
        @click="goToPage(item)"
      >
        {{ item }}
      </button>
    </template>

    <!-- Nút sang trang tiếp (>) -->
    <button
      type="button"
      class="page-btn page-arrow"
      :disabled="safeCurrent >= safeTotal || disabled"
      @click="goToPage(safeCurrent + 1)"
      title="Trang tiếp"
      aria-label="Trang tiếp"
    >
      <i class="bi bi-chevron-right"></i>
    </button>
  </nav>
</template>

<style scoped>
.lsm-pagination {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.page-btn {
  min-width: 34px;
  height: 34px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.16s ease;
  user-select: none;
}

.page-btn:hover:not(:disabled):not(.active) {
  background: var(--surface-hover);
  border-color: var(--border-focus);
  color: var(--text-primary);
}

.page-btn.active {
  background: linear-gradient(135deg, #5575f7 0%, #7684ff 100%);
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 2px 10px rgba(92, 124, 250, 0.36);
  cursor: default;
}

.page-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.page-ellipsis {
  min-width: 24px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 1px;
  user-select: none;
}

@media (max-width: 576px) {
  .page-btn {
    min-width: 30px;
    height: 30px;
    font-size: 12px;
    border-radius: 8px;
  }

  .page-ellipsis {
    min-width: 18px;
    height: 30px;
  }
}
</style>
