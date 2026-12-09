import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { api } from '@/api/client';
import { Lock, ShieldCheck, Eye, EyeOff } from 'lucide-react';

export default function TenderingSettingsPage() {
  const [sealedBiddingEnabled, setSealedBiddingEnabled] = useState(false);
  const [hasOpenCode, setHasOpenCode] = useState(false);
  const [tenderOpenCode, setTenderOpenCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await api.get('setups/tendering-config/');
        if (res) {
          setSealedBiddingEnabled(!!res.sealed_bidding_enabled);
          setHasOpenCode(!!res.has_open_code);
        }
      } catch (err) {
        console.error('Failed to load tendering config:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.post('setups/tendering-config/', {
        sealed_bidding_enabled: sealedBiddingEnabled,
        tender_open_code: tenderOpenCode.trim() || undefined,
      });
      setHasOpenCode(!!res?.has_open_code);
      setTenderOpenCode('');
      toast({
        title: 'Settings Saved',
        description: 'Tendering & Auction settings have been updated.',
      });
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err?.message || 'Failed to save settings.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Tendering &amp; Auction Settings</h1>
          <p className="text-muted-foreground">
            Configure sealed-bid visibility and the secure opening code for Tendering &amp; Bidding.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Sealed Tendering &amp; Secure Opening Code
            </CardTitle>
            <CardDescription>
              When enabled, submitted quotation amounts remain hidden during the tendering period and can only be viewed after the deadline using the secure opening code.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
              <div className="space-y-0.5">
                <Label className="text-base font-semibold">Hide Tendering Amounts During Bidding</Label>
                <p className="text-xs text-muted-foreground">
                  Keep all vendor quotation amounts sealed until the tendering deadline passes and the opening code is entered.
                </p>
              </div>
              <Switch
                checked={sealedBiddingEnabled}
                onCheckedChange={setSealedBiddingEnabled}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tenderOpenCode" className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Secure Opening Code {hasOpenCode && <span className="text-xs text-emerald-600 font-medium">(Configured)</span>}
              </Label>
              <div className="relative">
                <Input
                  id="tenderOpenCode"
                  type={showCode ? 'text' : 'password'}
                  placeholder={hasOpenCode ? 'Enter new code to update existing code' : 'Set a secure opening code'}
                  value={tenderOpenCode}
                  onChange={(e) => setTenderOpenCode(e.target.value)}
                  disabled={loading}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCode(!showCode)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showCode ? 'Hide code' : 'Show code'}
                >
                  {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button onClick={handleSave} disabled={saving || loading}>
              {saving ? 'Saving...' : 'Save Tendering Settings'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
