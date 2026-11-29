import { ConsolePage } from "@/features/console/ConsolePage";
import { UnansweredQuestionsSection } from "@/features/unanswered-questions";

export default function UnansweredQuestionsPage() {
  return (
    <ConsolePage>
      <UnansweredQuestionsSection standalone />
    </ConsolePage>
  );
}
