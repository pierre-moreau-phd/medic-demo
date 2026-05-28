"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Send, RotateCcw, Loader2 } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { MicButton } from "./MicButton";
import { PitchScriptDialog } from "./PitchScriptDialog";
import { cn } from "@/lib/utils";

type User = {
  id: string;
  role: "medecin" | "ide" | "psad_admin" | string;
  civilite: string;
  nom: string;
  prenom: string;
  specialite?: string | null;
};

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

type Message = {
  role: "user" | "assistant";
  content: string | ContentBlock[];
};

const ROLE_VARIANT: Record<string, "primary" | "success" | "warning" | "default"> = {
  medecin: "primary",
  ide: "success",
  psad_admin: "warning",
};

const ROLE_LABEL: Record<string, string> = {
  medecin: "Médecin",
  ide: "IDE",
  psad_admin: "PSAD admin",
};

const EXAMPLES: Record<string, string[]> = {
  medecin: [
    "Affiche les ordonnances en attente de ma signature",
    "Combien de masques nasaux taille M en stock ?",
    "Crée et signe une ordonnance Doliprane 1g pour le premier patient",
  ],
  ide: [
    "Quels patients me reste-t-il dans ma tournée aujourd'hui ?",
    "Donne-moi l'itinéraire vers mon prochain patient",
    "Relance le médecin pour qu'il signe l'ordonnance en attente",
    "Quels CPAP en stock ? Crée une ordonnance pour M. Kerval et demande signature à Marie",
  ],
  psad_admin: [
    "Stock par type de machine",
    "Ajoute 10 unités sur le concentrateur Inogen",
    "Affiche le journal d'audit des 20 dernières actions",
  ],
};

export function Chat({
  onChatComplete,
  rightSlot,
}: {
  onChatComplete?: () => void;
  rightSlot?: ReactNode;
} = {}) {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((d: { users: User[] }) => {
        setUsers(d.users);
        if (d.users.length > 0) setSelectedUserId(d.users[0].id);
      })
      .catch((e) => setError(`Impossible de charger les utilisateurs : ${e}`));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const selectedUser = users.find((u) => u.id === selectedUserId);

  async function send(text?: string, opts?: { userIdOverride?: string; baseMessages?: Message[] }) {
    const value = (text ?? input).trim();
    const userId = opts?.userIdOverride ?? selectedUserId;
    if (!value || !userId || loading) return;
    setError(null);
    const base = opts?.baseMessages ?? messages;
    const userMsg: Message = { role: "user", content: value };
    const next = [...base, userMsg];
    setMessages(next);
    setInput("");
    setLoading(true);

    // Local mutable state during the stream — committed via setMessages(...)
    const working: Message[] = [...next];
    let currentAssistantBlocks: ContentBlock[] = [];
    let pendingToolResults: Extract<ContentBlock, { type: "tool_result" }>[] = [];

    function pushAssistantSnapshot() {
      const cleaned = working.slice();
      // ensure the last assistant message reflects current blocks
      const last = cleaned[cleaned.length - 1];
      if (last?.role === "assistant") {
        cleaned[cleaned.length - 1] = {
          role: "assistant",
          content: [...currentAssistantBlocks],
        };
      } else {
        cleaned.push({
          role: "assistant",
          content: [...currentAssistantBlocks],
        });
      }
      // append pending tool_results as a new user message if any
      if (pendingToolResults.length > 0) {
        cleaned.push({
          role: "user",
          content: [...pendingToolResults],
        });
      }
      setMessages(cleaned);
    }

    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, messages: next }),
      });

      if (!r.ok || !r.body) {
        const data = await r.json().catch(() => ({}));
        throw new Error(data.error ?? `Erreur API (${r.status})`);
      }

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      reading: while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const evt = JSON.parse(line.slice(6)) as {
            event: string;
            data: any;
          };
          switch (evt.event) {
            case "turn_start":
              // Commit any pending tool_results from previous iteration into working
              if (pendingToolResults.length > 0) {
                working.push({ role: "user", content: [...pendingToolResults] });
                pendingToolResults = [];
              }
              currentAssistantBlocks = [];
              working.push({ role: "assistant", content: [] });
              break;
            case "text_block_start":
              currentAssistantBlocks.push({ type: "text", text: "" });
              pushAssistantSnapshot();
              break;
            case "text_delta": {
              const last =
                currentAssistantBlocks[currentAssistantBlocks.length - 1];
              if (last?.type === "text") {
                last.text += evt.data.text;
              } else {
                currentAssistantBlocks.push({ type: "text", text: evt.data.text });
              }
              pushAssistantSnapshot();
              break;
            }
            case "tool_use_start":
              currentAssistantBlocks.push({
                type: "tool_use",
                id: evt.data.id,
                name: evt.data.name,
                input: {},
              });
              pushAssistantSnapshot();
              break;
            case "tool_use_end": {
              // Update the last tool_use block with full input
              for (let i = currentAssistantBlocks.length - 1; i >= 0; i--) {
                const b = currentAssistantBlocks[i];
                if (b.type === "tool_use" && b.id === evt.data.id) {
                  b.input = evt.data.input ?? {};
                  break;
                }
              }
              pushAssistantSnapshot();
              break;
            }
            case "tool_result":
              pendingToolResults.push({
                type: "tool_result",
                tool_use_id: evt.data.tool_use_id,
                content: evt.data.content,
                is_error: evt.data.is_error,
              });
              pushAssistantSnapshot();
              break;
            case "done":
              if (evt.data?.messages) {
                setMessages(evt.data.messages);
              }
              break reading;
            case "error":
              throw new Error(evt.data?.message ?? "Erreur stream");
          }
        }
      }
      onChatComplete?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setMessages([]);
    setError(null);
  }

  async function runPitchStep(step: { userPrenom: string; prompt: string }) {
    const u = users.find((x) => x.prenom === step.userPrenom);
    if (!u || loading) return;
    if (u.id !== selectedUserId) {
      setSelectedUserId(u.id);
      // Reset locally and pass a fresh base, otherwise we'd hit the previous user's history
      setMessages([]);
      setError(null);
      await send(step.prompt, { userIdOverride: u.id, baseMessages: [] });
    } else {
      await send(step.prompt, { userIdOverride: u.id });
    }
  }

  return (
    <div className="flex flex-col gap-2.5 h-full min-h-0">
      {/* Compact bar: user picker + reset + mobile sheet trigger */}
      <div className="shrink-0 bg-white rounded-lg border border-slate-200 p-2 flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide ml-1">
          Connecté
        </span>
        <select
          value={selectedUserId}
          onChange={(e) => {
            setSelectedUserId(e.target.value);
            reset();
          }}
          className={cn(
            "h-8 px-2 text-sm border border-slate-200 rounded-md bg-white",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400",
            "appearance-none pr-7 bg-no-repeat bg-right",
          )}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'/%3e%3c/svg%3e\")",
            backgroundPosition: "right 0.5rem center",
            backgroundSize: "12px 12px",
          }}
        >
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.civilite} {u.prenom} {u.nom} — {ROLE_LABEL[u.role] ?? u.role}
            </option>
          ))}
        </select>
        {selectedUser && (
          <Badge variant={ROLE_VARIANT[selectedUser.role] ?? "default"}>
            {ROLE_LABEL[selectedUser.role] ?? selectedUser.role}
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-2">
          {messages.length > 0 && (
            <Button
              onClick={reset}
              variant="ghost"
              size="sm"
              className="text-xs text-slate-500"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          )}
          <PitchScriptDialog
            users={users}
            onRun={runPitchStep}
            loading={loading}
          />
          {rightSlot}
        </div>
      </div>

      {/* Messages — fills remaining space */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 bg-white rounded-lg border border-slate-200 overflow-y-auto p-4 space-y-3"
      >
        {messages.length === 0 && selectedUser && (
          <EmptyState user={selectedUser} onPick={(t) => send(t)} />
        )}
        {messages.map((m, i) => (
          <MessageBlock key={i} message={m} />
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-slate-500 text-xs">
            <Loader2 className="h-3 w-3 animate-spin" />
            Claude réfléchit…
          </div>
        )}
      </div>

      {error && (
        <div className="shrink-0 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
          ⚠️ {error}
        </div>
      )}

      <div className="shrink-0 bg-white rounded-lg border border-slate-200 p-2 flex gap-2 items-center">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={
            selectedUser
              ? `Demande à Claude (en tant que ${selectedUser.prenom})…`
              : "Sélectionne un utilisateur"
          }
          disabled={!selectedUserId || loading}
          className="border-0 shadow-none focus-visible:ring-0"
        />
        <MicButton
          disabled={!selectedUserId || loading}
          onTranscript={(text) => {
            setInput((prev) => (prev ? `${prev} ${text}` : text));
          }}
          onError={(msg) => setError(msg)}
        />
        <Button
          onClick={() => void send()}
          disabled={!input.trim() || !selectedUserId || loading}
          size="default"
        >
          <Send className="h-4 w-4" />
          Envoyer
        </Button>
      </div>
    </div>
  );
}

function EmptyState({
  user,
  onPick,
}: {
  user: User;
  onPick: (text: string) => void;
}) {
  const list = EXAMPLES[user.role] ?? [];
  return (
    <div className="text-slate-500">
      <p className="font-medium text-slate-700 mb-2">Bonjour {user.prenom} 👋</p>
      <p className="text-xs mb-3">Quelques idées pour démarrer :</p>
      <div className="space-y-1.5">
        {list.map((ex, i) => (
          <button
            key={i}
            onClick={() => onPick(ex)}
            className="block w-full text-left text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 px-2 py-1.5 rounded border border-slate-100 hover:border-slate-200 transition"
          >
            <span className="text-slate-400">→</span> <span className="italic">{ex}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const URL_RE = /(https?:\/\/[^\s]+)/g;

// Rend cliquables les URLs (ex : liens Google Maps) dans le texte de l'assistant.
function Linkify({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 underline break-all hover:text-blue-800"
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

function MessageBlock({ message }: { message: Message }) {
  if (message.role === "user") {
    if (typeof message.content === "string") {
      return (
        <div className="flex justify-end">
          <div className="bg-slate-900 text-white rounded-2xl rounded-tr-sm px-3.5 py-2 max-w-[85%] text-sm whitespace-pre-wrap">
            {message.content}
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-1">
        {message.content.map((b, i) =>
          b.type === "tool_result" ? <ToolResult key={i} block={b} /> : null,
        )}
      </div>
    );
  }

  if (typeof message.content === "string") {
    return (
      <div className="flex justify-start">
        <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-3.5 py-2 max-w-[85%] text-sm whitespace-pre-wrap">
          <Linkify text={message.content} />
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      {message.content.map((b, i) => {
        if (b.type === "text" && b.text) {
          return (
            <div key={i} className="flex justify-start">
              <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-3.5 py-2 max-w-[85%] text-sm whitespace-pre-wrap">
                <Linkify text={b.text} />
              </div>
            </div>
          );
        }
        if (b.type === "tool_use") {
          return <ToolUse key={i} block={b} />;
        }
        return null;
      })}
    </div>
  );
}

function ToolUse({
  block,
}: {
  block: Extract<ContentBlock, { type: "tool_use" }>;
}) {
  return (
    <details className="border border-blue-200 bg-blue-50 rounded-md text-xs">
      <summary className="cursor-pointer px-2.5 py-1.5 select-none flex items-center gap-1.5">
        <span className="text-blue-600">→</span>
        <span className="font-mono font-medium text-blue-900">{block.name}</span>
        <span className="text-blue-700">
          ({Object.keys(block.input ?? {}).join(", ") || "—"})
        </span>
      </summary>
      <pre className="px-2.5 py-1.5 border-t border-blue-200 overflow-x-auto text-blue-900 bg-blue-50/60">
        {JSON.stringify(block.input, null, 2)}
      </pre>
    </details>
  );
}

function ToolResult({
  block,
}: {
  block: Extract<ContentBlock, { type: "tool_result" }>;
}) {
  const isError = block.is_error;
  const cls = isError
    ? "border-red-200 bg-red-50 text-red-900"
    : "border-emerald-200 bg-emerald-50 text-emerald-900";
  const label = isError ? "🚫 résultat (erreur)" : "✓ résultat";
  return (
    <details className={`border ${cls} rounded-md text-xs`}>
      <summary className="cursor-pointer px-2.5 py-1.5 select-none flex items-center gap-2">
        <span>{label}</span>
        <span className="opacity-60">{block.content.length} chars</span>
      </summary>
      <pre className="px-2.5 py-1.5 border-t border-current/10 overflow-x-auto whitespace-pre-wrap max-h-64">
        {block.content}
      </pre>
    </details>
  );
}
