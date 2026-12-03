import { useState, type ReactNode } from "react";
import Button from "./Button";
import Dialog, { type DialogSize } from "./Dialog";
import {
  TriangleAlert as ExclamationTriangleIcon,
  Info as InfoIcon,
} from "lucide-react";

export type ConfirmDialogVariant = "primary" | "danger";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  onConfirm: () => void | Promise<void>;
  confirmLabel?: string;
  cancelLabel?: string;
  loadingLabel?: string;
  variant?: ConfirmDialogVariant;
  size?: DialogSize;
  fallbackErrorMessage?: string;
  /** 모달 컨테이너에 추가할 클래스 (예: 포털 밖 폰트 지정) */
  contentClassName?: string;
}

export default function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  confirmLabel = "확인",
  cancelLabel = "취소",
  loadingLabel = "처리 중...",
  variant = "primary",
  size = "sm",
  fallbackErrorMessage = "요청을 처리하지 못했습니다.",
  contentClassName,
}: ConfirmDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (loading) return;
    if (!nextOpen) setError(null);
    onOpenChange(nextOpen);
  };

  const handleConfirm = async () => {
    setLoading(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : fallbackErrorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      icon={
        variant === "danger" ? (
          <ExclamationTriangleIcon className="h-5 w-5" />
        ) : (
          <InfoIcon className="h-5 w-5" />
        )
      }
      iconClassName={
        variant === "danger"
          ? "bg-destructive/5 text-destructive ring-destructive/20"
          : "bg-chat-brand-50 text-chat-brand-strong ring-chat-brand-100"
      }
      size={size}
      contentClassName={contentClassName}
      closeDisabled={loading}
      bodyClassName="space-y-4 empty:hidden"
      footerClassName="peer-empty:border-t peer-empty:border-chat-border"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => handleOpenChange(false)}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            onClick={() => void handleConfirm()}
            loading={loading}
            loadingText={loadingLabel}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {error && (
        <p
          role="alert"
          className="whitespace-pre-line rounded-chat-md border border-red-100 bg-red-50 px-3.5 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
    </Dialog>
  );
}
