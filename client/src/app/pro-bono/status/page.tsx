import ProBonoApplicationStatus from '@/components/ProBono/ProBonoApplicationStatus';

interface ProBonoStatusPageProps {
  searchParams: Promise<{
    applicationId?: string;
    token?: string;
  }>;
}

export default async function ProBonoStatusPage({ searchParams }: ProBonoStatusPageProps) {
  const params = await searchParams;

  return (
    <ProBonoApplicationStatus
      applicationId={params.applicationId || ''}
      token={params.token || ''}
    />
  );
}
