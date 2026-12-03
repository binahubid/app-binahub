import { notFound } from "next/navigation";
import { ConsultantDocumentWorkspace } from "@/components/consultant-document-workspace";

export default async function ConsultantDocumentPage({ params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  if (kind !== "skp" && kind !== "invoice" && kind !== "bap") notFound();
  return <ConsultantDocumentWorkspace key={kind} id={id} kind={kind} />;
}
