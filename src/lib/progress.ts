export enum StepKind {
  ToManual = "toManual",
  Move = "move",
  Buy = "buy",
  ToUnified = "toUnified",
}

export enum StepStatus {
  Todo = "todo",
  Active = "active",
  Done = "done",
  Failed = "failed",
}

export type Result = { ok: boolean; text?: string };
export type Step = { kind: StepKind; status: StepStatus };
export type Progress = { steps: Step[]; results: Result[]; needsWallet: boolean };

const closeActive = (steps: Step[], status: StepStatus) =>
  steps.map((step) => (step.status === StepStatus.Active ? { ...step, status } : step));

export const plan = (kinds: StepKind[]): Progress => ({
  steps: kinds.map((kind) => ({ kind, status: StepStatus.Todo })),
  results: [],
  needsWallet: false,
});

// Starting a step completes the one before it, unless that one already failed.
export const begin = (progress: Progress, kind: StepKind, needsWallet = true): Progress => ({
  ...progress,
  needsWallet,
  steps: closeActive(progress.steps, StepStatus.Done).map((step) =>
    step.kind === kind ? { ...step, status: StepStatus.Active } : step,
  ),
});

export const settle = (progress: Progress, result: Result): Progress => ({
  steps: closeActive(progress.steps, result.ok ? StepStatus.Done : StepStatus.Failed),
  results: result.text ? [...progress.results, result] : progress.results,
  needsWallet: false,
});
