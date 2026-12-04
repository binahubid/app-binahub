import { notFound } from "next/navigation";
import { ConsultantDocumentWorkspace } from "@/components/consultant-document-workspace";
import { safeWorkReturn } from "@/lib/consultant-workflow";

export default async function ConsultantDocumentPage({ params, searchParams }: {
  params: Promise<{ id: string; kind: string }>;
  searchParams: Promise<{ term?: string | string[]; from?: string | string[] }>;
}) {
  const [{ id, kind }, query] = await Promise.all([params, searchParams]);
  if (kind !== "skp" && kind !== "invoice" && kind !== "bap") notFound();
  const term = typeof query.term === "string" ? Number(query.term) : 0;
  const initialTerm = kind !== "skp" && Number.isInteger(term) && term >= 1 && term <= 12 ? term : undefined;
  const from = safeWorkReturn(typeof query.from === "string" ? query.from : null);
  return <ConsultantDocumentWorkspace key={`${id}:${kind}:${initialTerm ?? ""}`}
    id={id} kind={kind} from={from} initialTerm={initialTerm} />;
}
