"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Check,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { MicButton } from "./MicButton";
import { PitchScriptDialog } from "./PitchScriptDialog";
import { ChatMarkdown } from "./ChatMarkdown";
import { useCurrentUser } from "./current-user";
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

// Libellés lisibles des tools MCP dans le fil de discussion.
const TOOL_LABELS: Record<string, string> = {
  list_patients: "Recherche de patients",
  get_patient: "Lecture du dossier patient",
  create_patient: "Création d'un dossier patient",
  list_users: "Annuaire des utilisateurs",
  list_machines: "Catalogue matériel",
  list_medications: "Recherche de médicaments",
  get_stock: "État du stock",
  update_stock: "Mise à jour du stock",
  create_ordonnance_draft: "Brouillon d'ordonnance",
  create_perfadom_ordonnance: "Ordonnance PERFADOM",
  create_oah_ordonnance: "Ordonnance OAH",
  duplicate_ordonnance: "Renouvellement d'ordonnance",
  request_signature: "Demande de signature",
  sign_ordonnance: "Signature de l'ordonnance",
  reject_ordonnance: "Rejet de l'ordonnance",
  list_pending_signatures: "Ordonnances à signer",
  check_prescription_safety: "Contrôle de sécurité",
  list_visites_tournee: "Tournée du jour",
  get_itineraire_maps: "Itinéraire",
  mark_visite_effectuee: "Visite effectuée",
  send_email: "E-mail (simulé)",
  relancer_signataire: "Relance du signataire",
  add_constante: "Saisie de constantes",
  add_commentaire_patient: "Commentaire patient",
  add_suivi_rdv: "RDV de suivi planifié",
  list_suivi_semaine: "Suivis de la semaine",
  mark_suivi_done: "Suivi effectué",
  update_patient: "Mise à jour du dossier",
  get_medecin: "Fiche médecin",
  merge_patients: "Fusion de dossiers",
  suggest_materiel_perfusion: "Suggestion de matériel",
  get_audit_log: "Journal d'audit",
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
  initialInput,
}: {
  onChatComplete?: () => void;
  rightSlot?: ReactNode;
  initialInput?: string;
} = {}) {
  // L'utilisateur « connecté » vient du menu compte de la barre de
  // navigation (contexte global) — l'assistant agit avec ses droits.
  const { users, currentUser, setCurrentUserId } = useCurrentUser();
  const selectedUserId = currentUser?.id ?? "";
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const loadingRef = useRef(false);
  const chatUserRef = useRef<string | null>(null);

  // Conversation persistée par utilisateur (sessionStorage) : ouvrir une
  // fiche depuis le chat puis revenir sur l'Assistant ne perd pas le fil.
  useEffect(() => {
    if (!selectedUserId || loadingRef.current) return;
    let saved: Message[] = [];
    try {
      saved = JSON.parse(
        window.sessionStorage.getItem(`medic-demo:chat:${selectedUserId}`) ??
          "[]",
      ) as Message[];
    } catch {}
    chatUserRef.current = selectedUserId;
    setMessages(saved);
    setError(null);
  }, [selectedUserId]);

  useEffect(() => {
    if (!selectedUserId || chatUserRef.current !== selectedUserId) return;
    try {
      window.sessionStorage.setItem(
        `medic-demo:chat:${selectedUserId}`,
        JSON.stringify(messages),
      );
    } catch {}
  }, [messages, selectedUserId]);

  // Prompt pré-rempli (bouton « Demander à l'assistant » des fiches).
  useEffect(() => {
    if (initialInput) {
      setInput(initialInput);
      inputRef.current?.focus();
    }
  }, [initialInput]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const selectedUser = currentUser;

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
    loadingRef.current = true;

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
      loadingRef.current = false;
    }
  }

  function reset() {
    setMessages([]);
    setError(null);
    try {
      window.sessionStorage.removeItem(`medic-demo:chat:${selectedUserId}`);
    } catch {}
  }

  async function runPitchStep(step: { userPrenom: string; prompt: string }) {
    const u = users.find((x) => x.prenom === step.userPrenom);
    if (!u || loading) return;
    if (u.id !== selectedUserId) {
      loadingRef.current = true; // évite le reset automatique du changement d'utilisateur
      setCurrentUserId(u.id);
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
      {/* Compact bar: démo guidée + reset + mobile sheet trigger */}
      <div className="shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm p-2 flex items-center gap-2 flex-wrap">
        <PitchScriptDialog
          users={users}
          onRun={runPitchStep}
          loading={loading}
        />
        <span className="hidden md:inline text-[11px] text-slate-400">
          L'assistant agit avec les droits de l'utilisateur connecté (menu en
          haut à droite).
        </span>
        <div className="ml-auto flex items-center gap-2">
          {messages.length > 0 && (
            <Button
              onClick={reset}
              variant="ghost"
              size="sm"
              className="text-xs text-slate-500"
            >
              <RotateCcw className="h-3 w-3" />
              Nouvelle conversation
            </Button>
          )}
          {rightSlot}
        </div>
      </div>

      {/* Messages — fills remaining space */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-y-auto p-4 space-y-3"
      >
        {messages.length === 0 && selectedUser && (
          <EmptyState user={selectedUser} onPick={(t) => send(t)} />
        )}
        {messages.map((m, i) => (
          <MessageBlock key={i} message={m} />
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-brand-800 text-xs">
            <Loader2 className="h-3 w-3 animate-spin" />
            L'assistant travaille…
          </div>
        )}
      </div>

      {error && (
        <div className="shrink-0 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
          ⚠️ {error}
        </div>
      )}

      <div className="shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm p-2 flex gap-2 items-center">
        <Input
          ref={inputRef}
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
          className="bg-brand-700 hover:bg-brand-800 active:bg-brand-900"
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
    <div className="mx-auto max-w-lg pt-6 sm:pt-10">
      <div className="text-center">
        <p className="font-display text-lg font-semibold text-slate-900">
          Bonjour {user.prenom} 👋
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Demande-moi en langage naturel — ou pars d'un exemple :
        </p>
      </div>
      <div className="mt-4 grid gap-1.5">
        {list.map((ex, i) => (
          <button
            key={i}
            onClick={() => onPick(ex)}
            className="flex w-full items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 transition hover:border-brand-600/60 hover:bg-brand-50/40"
          >
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
            {ex}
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
          <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-brand-800 px-3.5 py-2 text-sm text-white shadow-sm">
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
    return <AssistantBubble text={message.content} />;
  }
  return (
    <div className="space-y-1">
      {message.content.map((b, i) => {
        if (b.type === "text" && b.text) {
          return <AssistantBubble key={i} text={b.text} />;
        }
        if (b.type === "tool_use") {
          return <ToolUse key={i} block={b} />;
        }
        return null;
      })}
    </div>
  );
}

function AssistantBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-start">
      <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-3.5 py-2 shadow-sm">
        <ChatMarkdown text={text} />
      </div>
    </div>
  );
}

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name;
}

function ToolUse({
  block,
}: {
  block: Extract<ContentBlock, { type: "tool_use" }>;
}) {
  return (
    <details className="group max-w-[92%] rounded-lg border border-slate-200 bg-slate-50/60 text-xs">
      <summary className="flex cursor-pointer select-none items-center gap-2 px-2.5 py-1.5 text-slate-600 hover:text-slate-900">
        <span className="grid h-4.5 w-4.5 shrink-0 place-items-center rounded bg-brand-50 text-brand-700">
          <Wrench className="h-3 w-3" />
        </span>
        <span className="font-medium">{toolLabel(block.name)}</span>
        <span className="font-mono text-[10px] text-slate-400">
          {block.name}
        </span>
      </summary>
      <pre className="overflow-x-auto border-t border-slate-200 px-2.5 py-1.5 text-slate-700">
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
  return (
    <details
      className={cn(
        "max-w-[92%] rounded-lg border text-xs",
        isError
          ? "border-red-200 bg-red-50 text-red-900"
          : "border-slate-200 bg-slate-50/60 text-slate-600",
      )}
    >
      <summary className="flex cursor-pointer select-none items-center gap-2 px-2.5 py-1.5 hover:text-slate-900">
        <span
          className={cn(
            "grid h-4.5 w-4.5 shrink-0 place-items-center rounded",
            isError
              ? "bg-red-100 text-red-700"
              : "bg-emerald-50 text-emerald-700",
          )}
        >
          {isError ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
        </span>
        <span className="font-medium">
          {isError ? "Erreur du tool" : "Résultat"}
        </span>
        <span className="text-[10px] opacity-60">
          {(block.content.length / 1000).toFixed(1).replace(".", ",")} k car.
        </span>
      </summary>
      <pre className="max-h-64 overflow-x-auto whitespace-pre-wrap border-t border-current/10 px-2.5 py-1.5">
        {block.content}
      </pre>
    </details>
  );
}
