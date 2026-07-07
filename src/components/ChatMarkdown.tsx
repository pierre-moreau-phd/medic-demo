"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// Rendu Markdown des réponses de l'assistant : tableaux GFM, listes, liens
// (les URLs nues sont autolinkées par remark-gfm), code, titres compacts.

const components: Components = {
  a: ({ node: _n, href, ...props }) => {
    // Liens internes (fiches /patients/…, /medecins/…) : navigation normale.
    // Liens externes (Maps…) : nouvel onglet.
    const internal = href?.startsWith("/");
    return (
      <a
        {...props}
        href={href}
        {...(internal ? {} : { target: "_blank", rel: "noreferrer" })}
        className="break-all font-medium text-brand-700 underline underline-offset-2 hover:text-brand-900"
      />
    );
  },
  p: ({ node: _n, ...props }) => <p {...props} className="my-1.5" />,
  strong: ({ node: _n, ...props }) => (
    <strong {...props} className="font-semibold" />
  ),
  ul: ({ node: _n, ...props }) => (
    <ul {...props} className="my-1.5 list-disc space-y-0.5 pl-5" />
  ),
  ol: ({ node: _n, ...props }) => (
    <ol {...props} className="my-1.5 list-decimal space-y-0.5 pl-5" />
  ),
  h1: ({ node: _n, ...props }) => (
    <p {...props} className="mb-1 mt-3 text-[13px] font-bold first:mt-0" />
  ),
  h2: ({ node: _n, ...props }) => (
    <p {...props} className="mb-1 mt-3 text-[13px] font-bold first:mt-0" />
  ),
  h3: ({ node: _n, ...props }) => (
    <p {...props} className="mb-1 mt-3 text-[13px] font-bold first:mt-0" />
  ),
  h4: ({ node: _n, ...props }) => (
    <p {...props} className="mb-1 mt-2 text-xs font-bold first:mt-0" />
  ),
  table: ({ node: _n, ...props }) => (
    <div className="my-2 overflow-x-auto rounded-lg border border-slate-200">
      <table {...props} className="w-full text-xs" />
    </div>
  ),
  thead: ({ node: _n, ...props }) => (
    <thead {...props} className="bg-slate-50 text-left" />
  ),
  th: ({ node: _n, ...props }) => (
    <th
      {...props}
      className="whitespace-nowrap border-b border-slate-200 px-2.5 py-1.5 font-semibold"
    />
  ),
  td: ({ node: _n, ...props }) => (
    <td
      {...props}
      className="border-b border-slate-100 px-2.5 py-1.5 align-top last:border-b-0"
    />
  ),
  code: ({ node: _n, ...props }) => (
    <code
      {...props}
      className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px]"
    />
  ),
  pre: ({ node: _n, ...props }) => (
    <pre
      {...props}
      className="my-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-slate-100"
    />
  ),
  hr: ({ node: _n, ...props }) => (
    <hr {...props} className="my-2.5 border-slate-200" />
  ),
  blockquote: ({ node: _n, ...props }) => (
    <blockquote
      {...props}
      className="my-1.5 border-l-2 border-brand-600 pl-2.5 text-slate-600"
    />
  ),
};

export function ChatMarkdown({ text }: { text: string }) {
  return (
    <div className="text-sm leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
