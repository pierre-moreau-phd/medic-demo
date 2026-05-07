"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Send, RotateCcw, Loader2 } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { MicButton } from "./MicButton";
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
    "Quels CPAP avec stock dispo ? Crée une ordonnance pour le 1er patient et demande signature à Marie",
    "Liste les patients dont le nom commence par 'Mart'",
    "Ordonne une Ventoline pour le premier patient et tente de signer",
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

  async function send(text?: string) {
    const value = (text ?? input).trim();
    if (!value || !selectedUserId || loading) return;
    setError(null);
    const userMsg: Message = { role: "user", content: value };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: selectedUserId, messages: next }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Erreur API");
      setMessages(data.messages);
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
        {messages.length > 0 && (
          <Button
            onClick={reset}
            variant="ghost"
            size="sm"
            className="ml-auto text-xs text-slate-500"
          >
            <RotateCcw className="h-3 w-3" />
            Réinitialiser
          </Button>
        )}
        {rightSlot && <div className={messages.length > 0 ? "" : "ml-auto"}>{rightSlot}</div>}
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
          {message.content}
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
                {b.text}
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
