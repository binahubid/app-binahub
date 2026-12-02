import { SalesInbox } from '../_components/sales-inbox';

export default async function AdminAcquisitionPage({ searchParams }: {
  searchParams: Promise<{ jenis?: string | string[] }>;
}) {
  const params = await searchParams;
  return <SalesInbox initialKind={typeof params.jenis === 'string' ? params.jenis : undefined} />;
}
