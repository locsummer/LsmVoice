import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useNotificationStore = defineStore('notification', () => {
  const notifications = ref([]);
  const confirmState = ref({
    isOpen: false,
    title: 'Xác nhận thao tác',
    message: '',
    confirmText: 'Xác nhận',
    cancelText: 'Hủy',
    type: 'danger',
    resolve: null,
  });

  // Đã tắt toàn bộ popup/toast thông báo theo yêu cầu
  const add = () => {
    return null;
  };

  const remove = (id) => {
    notifications.value = notifications.value.filter((n) => n.id !== id);
  };

  const success = (message, title = 'Thành công') => {
    return add({ type: 'success', title, message });
  };

  const error = (message, title = 'Lỗi') => {
    return add({ type: 'danger', title, message, duration: 6000 });
  };

  const warning = (message, title = 'Cảnh báo') => {
    return add({ type: 'warning', title, message, duration: 5000 });
  };

  const info = (message, title = 'Thông báo') => {
    return add({ type: 'info', title, message });
  };

  const askConfirm = ({
    title = 'Xác nhận thao tác',
    message = 'Bạn có chắc chắn muốn thực hiện hành động này?',
    confirmText = 'Xác nhận',
    cancelText = 'Hủy',
    type = 'danger',
  } = {}) => {
    return new Promise((resolve) => {
      confirmState.value = {
        isOpen: true,
        title,
        message,
        confirmText,
        cancelText,
        type,
        resolve,
      };
    });
  };

  const handleConfirmResult = (confirmed) => {
    if (confirmState.value.resolve) {
      confirmState.value.resolve(confirmed);
    }
    confirmState.value.isOpen = false;
    confirmState.value.resolve = null;
  };

  return {
    notifications,
    confirmState,
    add,
    remove,
    success,
    error,
    warning,
    info,
    askConfirm,
    handleConfirmResult,
  };
});

