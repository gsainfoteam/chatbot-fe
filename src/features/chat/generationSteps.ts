import type { GenerationStatus, GenerationStep } from "../../api/generationProtocol";
import type { AgentStep, AgentStepStatus } from "../../api/widgetStreamEvents";

/** Adapt persisted generation snapshots to the shared widget progress UI. */
export function toAgentSteps(steps: GenerationStep[] = [], generationStatus?: GenerationStatus, active = true): AgentStep[] {
  return steps.flatMap((step): AgentStep[] => {
    let status: AgentStepStatus;
    switch (step.status) {
      case "running": case "done": case "failed": case "stopped": status = step.status; break;
      case "completed": status = "done"; break;
      case "cancelled": status = "stopped"; break;
      default: return [];
    }
    let label = step.label;
    // A terminal snapshot can arrive without a final step event. Never leave a
    // historical answer spinning, or overwrite tools that already finished.
    if (status === "running") {
      if (generationStatus === "completed") {
        status = "done";
        if (step.kind === "research") label = "자료를 찾아봤어요";
      } else if (generationStatus === "failed") status = "failed";
      else if (generationStatus === "cancelled" || !active) status = "stopped";
    }
    return [{ ...step, status, label }];
  });
}
