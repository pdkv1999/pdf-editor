'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PDFEditor } from '@/components/editor/PDFEditor';
import { useAuthStore } from '@/store/auth-store';

interface EditorPageProps {
  params: { id: string };
}

export default function EditorPage({ params }: EditorPageProps) {
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated) router.push('/login');
  }, [isAuthenticated]);

  if (!isAuthenticated) return null;

  return <PDFEditor documentId={params.id} />;
}
