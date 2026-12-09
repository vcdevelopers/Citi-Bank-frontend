import { ReactNode } from 'react';
import { MainLayout } from './MainLayout';

interface EnterpriseLayoutProps {
  children: ReactNode;
}

export function EnterpriseLayout({ children }: EnterpriseLayoutProps) {
  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="pt-2">
          {children}
        </div>
      </div>
    </MainLayout>
  );
}
