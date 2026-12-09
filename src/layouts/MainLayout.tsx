import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAuth } from '@/contexts/AuthContext';
import { useSidebarCollapse } from '@/contexts/SidebarCollapseContext';
import { cn } from '@/lib/utils';
import { AIAssistant } from '@/components/AIAssistant';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { user } = useAuth();
  const { isCollapsed } = useSidebarCollapse();

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className={cn("transition-all duration-300 ease-in-out", isCollapsed ? "lg:pl-16" : "lg:pl-64")}>
        <Header />
        <main className="p-6 space-y-4">
          <div>
            {children}
          </div>
        </main>
      </div>
      <AIAssistant />
    </div>
  );
}
