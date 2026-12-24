"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">The org chart could not be shown</h1>
      <p className="text-muted">Something went wrong while preparing it. Trying again usually fixes this.</p>
      <button onClick={reset} className="rounded-md bg-accent px-4 py-2 font-medium text-white">
        Try again
      </button>
    </main>
  );
}
