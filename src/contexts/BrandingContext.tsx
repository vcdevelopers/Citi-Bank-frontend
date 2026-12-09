import React, { createContext, useContext, useState, useEffect } from 'react';

export interface BrandingData {
  brandName: string;
  brandLogo: string;
  tagline: string;
}

interface BrandingContextType extends BrandingData {
  isLoading: boolean;
  updateBranding: (data: Partial<BrandingData>) => Promise<boolean>;
  resetBranding: () => void;
}

const DEFAULT_BRAND_NAME = 'CitiBank CampusSpend';
const DEFAULT_TAGLINE = 'Enterprise Spend & Procurement';

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [brandName, setBrandName] = useState<string>(() => {
    try {
      return localStorage.getItem('app_brand_name') || DEFAULT_BRAND_NAME;
    } catch {
      return DEFAULT_BRAND_NAME;
    }
  });

  const [brandLogo, setBrandLogo] = useState<string>(() => {
    try {
      return localStorage.getItem('app_brand_logo') || '';
    } catch {
      return '';
    }
  });

  const [tagline, setTagline] = useState<string>(() => {
    try {
      return localStorage.getItem('app_brand_tagline') || DEFAULT_TAGLINE;
    } catch {
      return DEFAULT_TAGLINE;
    }
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sync with backend on mount
  useEffect(() => {
    fetchBranding();
    const handleRefresh = () => fetchBranding();
    window.addEventListener('permissions-updated', handleRefresh);
    window.addEventListener('storage', handleRefresh);
    return () => {
      window.removeEventListener('permissions-updated', handleRefresh);
      window.removeEventListener('storage', handleRefresh);
    };
  }, []);

  const fetchBranding = async () => {
    try {
      const token = localStorage.getItem('campusspend_token');
      const base = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.MODE === 'production' ? 'https://procurement.vibesandbox.live' : 'http://localhost:8000'));
      const res = await fetch(`${base}/api/setups/branding`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      if (res.ok) {
        const data = await res.json();
        if (data.brand_name) {
          setBrandName(data.brand_name);
          localStorage.setItem('app_brand_name', data.brand_name);
        }
        if (data.brand_logo !== undefined && data.brand_logo !== null) {
          setBrandLogo(data.brand_logo);
          localStorage.setItem('app_brand_logo', data.brand_logo);
        }
        if (data.tagline) {
          setTagline(data.tagline);
          localStorage.setItem('app_brand_tagline', data.tagline);
        }
      }
    } catch (err) {
      console.warn('Could not sync branding from server, using local fallback:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const updateBranding = async (newData: Partial<BrandingData>): Promise<boolean> => {
    try {
      const nextName = newData.brandName !== undefined ? newData.brandName : brandName;
      const nextLogo = newData.brandLogo !== undefined ? newData.brandLogo : brandLogo;
      const nextTagline = newData.tagline !== undefined ? newData.tagline : tagline;

      // Update local state immediately for instant feedback
      setBrandName(nextName);
      setBrandLogo(nextLogo);
      setTagline(nextTagline);

      try {
        localStorage.setItem('app_brand_name', nextName);
        localStorage.setItem('app_brand_logo', nextLogo);
        localStorage.setItem('app_brand_tagline', nextTagline);
      } catch (storageErr) {
        console.warn('LocalStorage quota or access issue:', storageErr);
      }

      // Sync with backend API
      const token = localStorage.getItem('campusspend_token');
      const base = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.MODE === 'production' ? 'https://procurement.vibesandbox.live' : 'http://localhost:8000'));
      
      const res = await fetch(`${base}/api/setups/branding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          brand_name: nextName,
          brand_logo: nextLogo,
          tagline: nextTagline
        })
      });

      return res.ok;
    } catch (err) {
      console.error('Failed to save branding to server:', err);
      return false;
    }
  };

  const resetBranding = () => {
    setBrandName(DEFAULT_BRAND_NAME);
    setBrandLogo('');
    setTagline(DEFAULT_TAGLINE);
    try {
      localStorage.removeItem('app_brand_name');
      localStorage.removeItem('app_brand_logo');
      localStorage.removeItem('app_brand_tagline');
    } catch (e) {
      // ignore
    }
  };

  return (
    <BrandingContext.Provider value={{ brandName, brandLogo, tagline, isLoading, updateBranding, resetBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (!context) {
    throw new Error('useBranding must be used within a BrandingProvider');
  }
  return context;
}
