import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';

/**
 * Confirmation dialog used for destructive/irreversible actions
 * (e.g. deleting a machine). Built on top of <Modal>.
 */
const ConfirmDialog = ({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
  loading = false,
}) => (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    size="sm"
    footer={
      <>
        <button
          onClick={onClose}
          disabled={loading}
          className="mechanical-button-secondary px-4 disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className={`px-4 py-2 rounded-lg font-medium text-white transition-colors disabled:opacity-50 ${
            danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {loading ? 'Working…' : confirmLabel}
        </button>
      </>
    }
  >
    <div className="flex items-start gap-3">
      {danger && (
        <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
          <AlertTriangle size={20} className="text-red-600" />
        </div>
      )}
      <p className="text-sm text-gray-600 pt-1">{message}</p>
    </div>
  </Modal>
);

export default ConfirmDialog;
