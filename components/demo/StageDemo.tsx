"use client";

import { useEffect, useState } from "react";
import { RespectSwitch } from "@/components/RespectSwitch";
import { demoSteps } from "@/data/demo";
import type { AiMode } from "@/lib/client/api";
import { dispatchAction, useBusState } from "@/lib/client/store";
import { type DemoStep, type Output, runStep } from "./run-step";
import { stripAudioTags } from "@/lib/ai/tags";

type Result = {
  modes: AiMode[];
  outputs: Output[];
  status: "running" | "done" | "error";
};

const speakerNames = { bestman: "Best man", aunt: "Aunt", uncle: "Uncle" };

function StepOutput({ output }: { output: Output }) {
  if (output.kind === "verdict") {
    const { headline, tastingNote, badge } = output.verdict;
    return (
      <article className="rounded-2xl border border-dispatch-deep bg-dispatch p-4">
        <p className="text-sm font-semibold">{badge}</p>
        <h2 className="my-1 text-xl">{headline}</h2>
        <p>{stripAudioTags(tastingNote)}</p>
      </article>
    );
  }
  if (output.kind === "script") {
    return (
      <ol aria-label="Dialogue script" className="space-y-2 rounded-2xl bg-match p-4">
        {output.lines.map(({ speaker, text }, index) => (
          <li key={index}><strong>{speakerNames[speaker]}</strong> · {stripAudioTags(text)}</li>
        ))}
      </ol>
    );
  }
  if (output.kind === "eulogy") {
    return (
      <article className="rounded-2xl bg-paper-deep p-4">
        <h2 className="mb-2 text-xl">Eulogy</h2>
        <p>{stripAudioTags(output.text)}</p>
      </article>
    );
  }
  return <p className="px-2">{stripAudioTags(output.text)}</p>;
}

export function StageDemo() {
  const { respectMode } = useBusState();
  const [selection, select] = useState<{ step: DemoStep }>();
  const [results, setResults] = useState<Record<string, Result>>({});

  useEffect(() => {
    if (!selection) return;

    const { step } = selection;
    const controller = new AbortController();
    const effectiveRespect = respectMode || step.id === "respect-mode";
    const key = `${step.id}/${respectMode}`;
    let result: Result = { modes: [], outputs: [], status: "running" };

    function publish(update: Partial<Result>) {
      if (controller.signal.aborted) return;
      result = { ...result, ...update };
      const snapshot = result;
      setResults((previous) => ({ ...previous, [key]: snapshot }));
    }

    void Promise.resolve().then(async () => {
      controller.signal.throwIfAborted();
      publish({});
      await runStep(
        step,
        effectiveRespect,
        controller.signal,
        (mode) => {
          if (!result.modes.includes(mode)) publish({ modes: [...result.modes, mode] });
        },
        (output) => publish({ outputs: [...result.outputs, output] }),
      );
      publish({ status: "done" });
    }).catch(() => publish({ status: "error" }));

    return () => controller.abort();
  }, [selection, respectMode]);

  return (
    <main className="space-y-6 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Stage demo</h1>
        <RespectSwitch checked={respectMode} onChange={(on) => dispatchAction({ type: "setRespect", on })} />
      </div>
      <ol className="space-y-5">
        {demoSteps.map((step) => {
          const result = results[`${step.id}/${respectMode}`];
          const selected = selection?.step === step;
          return (
            <li key={step.id} className="space-y-3">
              <button
                type="button"
                data-demo-step={step.id}
                data-demo-state={result?.status}
                data-demo-modes={result?.modes.join(" ")}
                onClick={() => select({ step })}
                className="chunky flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-dispatch px-4 py-3 text-left text-lg font-bold"
              >
                <span>{step.title}</span>
                {!!result?.modes.length && (
                  <span className="flex flex-col items-end gap-1">
                    {result.modes.map((mode) => (
                      <span key={mode} className="rounded-full bg-[#2A1E36] px-2 py-0.5 text-xs font-semibold text-[#FFF9F2]">{mode}</span>
                    ))}
                  </span>
                )}
              </button>
              {selected && result && (
                <div className="space-y-2 pt-1">
                  {result.outputs.map((output, index) => <StepOutput key={index} output={output} />)}
                  <p role="status" className="px-2 text-sm text-ink-soft">
                    {result.status === "running" && "Playing…"}
                    {result.status === "done" && "Complete"}
                    {result.status === "error" && "This step could not finish. Press it to retry."}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
