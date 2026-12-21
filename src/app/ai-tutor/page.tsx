import React, { Suspense } from "react";
import { Spinner } from "@/components/ui";
import AiTutorClient from "@/components/AiTutorClient";

export default function AiTutorPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Section 04</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-navy-800 dark:text-slate-100">AI Agent</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Step-by-step help with any question, formula or concept — answers cite real PYQs when available.
          </p>
        </div>
      </div>
      <Suspense
        fallback={
          <div className="card flex justify-center p-16 text-slate-400">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <AiTutorClient />
      </Suspense>
    </div>
  );
}
