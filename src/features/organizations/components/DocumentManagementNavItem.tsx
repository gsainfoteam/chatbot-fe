import { Link } from "react-router-dom";
import { Upload as UploadIcon } from "lucide-react";

interface DocumentManagementNavItemProps {
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
}

export default function DocumentManagementNavItem({
  variant,
  onNavigate,
}: DocumentManagementNavItemProps) {
  if (variant === "desktop") {
    return (
      <Link
        to="/upload"
        className="inline-flex items-center gap-1.5 rounded-chat-md px-4 py-2 text-sm font-medium text-chat-ink-2 transition-all duration-200 hover:bg-chat-hover hover:text-chat-ink"
      >
        <UploadIcon className="h-4 w-4" />
        문서 관리
      </Link>
    );
  }

  return (
    <Link
      to="/upload"
      onClick={onNavigate}
      className="flex w-full items-center justify-start gap-2 rounded-chat-md px-4 py-3 text-sm font-medium text-chat-ink-2 transition-all duration-200 hover:bg-chat-hover hover:text-chat-ink"
    >
      <UploadIcon className="h-4 w-4" />
      문서 관리
    </Link>
  );
}
