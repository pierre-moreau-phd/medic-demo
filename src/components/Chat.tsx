"use client";

import { useEffect, useRef, useState } from "react";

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

const ROLE_BADGE: Record<string, string> = {
  medecin: "bg-blue-100 text-blue-800 border-blue-200",
  ide: "bg-emerald-100 text-emerald-800 border-emerald-200",
  psad_admin: "bg-amber-100 text-amber-800 border-amber-200",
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
}: {
  onChatComplete?: () => void;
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
    <div className="flex flex-col gap-3">
      {/* User picker */}
      <div className="bg-white rounded-lg border border-slate-200 p-3 flex items-center gap-2 flex-wrap">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide mr-1">
          Connecté
        </span>
        {users.map((u) => {
          const active = u.id === selectedUserId;
          return (
            <button
              key={u.id}
              onClick={() => {
                setSelectedUserId(u.id);
                reset();
              }}
              className={`text-xs px-2.5 py-1 rounded-md border transition flex items-center gap-1.5 ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 hover:border-slate-400 bg-white"
              }`}
            >
              <span className="font-medium">
                {u.civilite} {u.prenom} {u.nom}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  active
                    ? "bg-white/10 text-white border-white/20"
                    : ROLE_BADGE[u.role] ?? "bg-slate-100"
                }`}
              >
                {ROLE_LABEL[u.role] ?? u.role}
              </span>
            </button>
          );
        })}
        {messages.length > 0 && (
          <button
            onClick={reset}
            className="ml-auto text-xs text-slate-500 hover:text-slate-700 underline"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="bg-white rounded-lg border border-slate-200 h-[60vh] overflow-y-auto p-4 space-y-3"
      >
        {messages.length === 0 && selectedUser && (
          <EmptyState user={selectedUser} onPick={(t) => send(t)} />
        )}
        {messages.map((m, i) => (
          <MessageBlock key={i} message={m} />
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-slate-500 text-xs">
            <span className="inline-block w-2 h-2 rounded-full bg-slate-400 animate-pulse" />
            Claude réfléchit…
          </div>
        )}
      </div>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
          ⚠️ {error}
        </div>
      )}

      <div className="bg-white rounded-lg border border-slate-200 p-2 flex gap-2">
        <input
          type="text"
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
          className="flex-1 px-3 py-1.5 outline-none text-sm bg-transparent disabled:text-slate-400"
        />
        <button
          onClick={() => void send()}
          disabled={!input.trim() || !selectedUserId || loading}
          className="px-3.5 py-1.5 bg-slate-900 text-white rounded-md text-sm font-medium disabled:opacity-30"
        >
          Envoyer
        </button>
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
          <div className="bg-slate-900 text-white rounded-2xl rounded-tr-sm px-3.5 py-2 max-w-[80%] text-sm whitespace-pre-wrap">
            {message.content}
          </div>
        </div>
      );
    }
    // user message containing tool_results
    return (
      <div className="space-y-1">
        {message.content.map((b, i) =>
          b.type === "tool_result" ? <ToolResult key={i} block={b} /> : null,
        )}
      </div>
    );
  }

  // assistant
  if (typeof message.content === "string") {
    return (
      <div className="flex justify-start">
        <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-3.5 py-2 max-w-[80%] text-sm whitespace-pre-wrap">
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
              <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-3.5 py-2 max-w-[80%] text-sm whitespace-pre-wrap">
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
