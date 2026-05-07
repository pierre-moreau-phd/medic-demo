import { prisma } from "./db.js";

export type AuditStatus = "success" | "error" | "denied";

export async function logAudit(args: {
  userId?: string | null;
  role?: string | null;
  tool: string;
  args: unknown;
  result?: unknown;
  status?: AuditStatus;
  errorMsg?: string | null;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: args.userId ?? null,
      role: args.role ?? null,
      tool: args.tool,
      argsJson: JSON.stringify(args.args ?? {}),
      resultJson: args.result === undefined ? null : JSON.stringify(args.result),
      status: args.status ?? "success",
      errorMsg: args.errorMsg ?? null,
    },
  });
}
