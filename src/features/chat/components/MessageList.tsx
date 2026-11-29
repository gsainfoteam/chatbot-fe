import { useChatStore } from "../chatStore";
import type { ChatThread, StreamingState } from "../types";
import UserMessage from "./UserMessage";
import AssistantMessage from "./AssistantMessage";

interface MessageListProps {
  thread: ChatThread;
  streaming: StreamingState | undefined;
}

/** 웹의 읽기 폭은 유지하고, 위젯처럼 메시지를 촘촘하게 배치합니다. */
export default function MessageList({
  thread,
  streaming,
}: MessageListProps) {
  const { feedbackBusy } = useChatStore();

  return (
    <div className="mx-auto flex w-full max-w-[832px] flex-col gap-3">
      {thread.messages.map((message) =>
        message.role === "user" ? (
          <UserMessage key={message.id} message={message} />
        ) : (
          <AssistantMessage
            key={message.id}
            thread={thread}
            message={message}
            isStreaming={streaming?.messageId === message.id}
            statusText={streaming?.statusText ?? ""}
            feedbackBusy={!!feedbackBusy[message.id]}
          />
        ),
      )}
    </div>
  );
}
