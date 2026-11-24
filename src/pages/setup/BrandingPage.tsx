import React, { useState, useRef, useEffect } from 'react';
import { SetupLayout } from '@/layouts/SetupLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useBranding } from '@/contexts/BrandingContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import {
  Building2,
  UploadCloud,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Sliders,
} from 'lucide-react';

export default function BrandingPage() {
  const { user } = useAuth();
  const { brandName: activeBrandName, brandLogo: activeBrandLogo, updateBranding, resetBranding } = useBranding();

  const [brandName, setBrandName] = useState(activeBrandName);
  const [brandLogo, setBrandLogo] = useState(activeBrandLogo);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [imageMeta, setImageMeta] = useState<{ width: number; height: number; size: string; type: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync initial values when active branding loads
  useEffect(() => {
    setBrandName(activeBrandName);
    setBrandLogo(activeBrandLogo);
  }, [activeBrandName, activeBrandLogo]);

  // If the user has access to this page, they can edit! (Respects granular RBAC permissions if explicitly revoked)
  const canEdit = Boolean(
    !user ||
    user.role === 'super_admin' ||
    !user.permissions ||
    Object.keys(user.permissions).length === 0 ||
    user.permissions['core:branding']?.modify !== false
  );

  // Auto-adjust media processor
  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid File',
        description: 'Please upload an image file (PNG, JPG, SVG, WebP).',
        variant: 'destructive',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target?.result as string;
      const img = new Image();
      img.onload = () => {
        // Auto-Adjust: scale and optimize resolution
        const MAX_DIMENSION = 512;
        let targetWidth = img.naturalWidth;
        let targetHeight = img.naturalHeight;

        if (targetWidth > MAX_DIMENSION || targetHeight > MAX_DIMENSION) {
          if (targetWidth > targetHeight) {
            targetHeight = Math.round((targetHeight * MAX_DIMENSION) / targetWidth);
            targetWidth = MAX_DIMENSION;
          } else {
            targetWidth = Math.round((targetWidth * MAX_DIMENSION) / targetHeight);
            targetHeight = MAX_DIMENSION;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          const autoAdjustedDataUrl = canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.95);
          setBrandLogo(autoAdjustedDataUrl);
        } else {
          setBrandLogo(rawDataUrl);
        }

        setImageMeta({
          width: img.naturalWidth,
          height: img.naturalHeight,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          type: file.type.split('/')[1]?.toUpperCase() || 'IMAGE'
        });

        toast({
          title: 'Media Auto-Adjusted',
          description: `Scaled from ${img.naturalWidth}×${img.naturalHeight}px to optimized ${targetWidth}×${targetHeight}px.`,
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!canEdit) return;
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processImageFile(e.target.files[0]);
    }
  };

  const handleSave = async () => {
    if (!canEdit) return;
    setIsSaving(true);
    try {
      const success = await updateBranding({
        brandName: brandName.trim() || 'CitiBank CampusSpend',
        brandLogo,
      });

      if (success) {
        toast({
          title: 'Branding Saved',
          description: 'Application branding and logo updated across all views in real time.',
        });
      } else {
        toast({
          title: 'Saved Locally',
          description: 'Branding updated locally in your browser session.',
        });
      }
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to update branding settings.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    resetBranding();
    setBrandName('CitiBank CampusSpend');
    setBrandLogo('');
    setImageMeta(null);
    toast({
      title: 'Reset to Default',
      description: 'Default branding values restored.',
    });
  };

  return (
    <SetupLayout>
      <div className="space-y-6 max-w-3xl">
        <Card className="border-border shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-xl flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  Branding & Identity
                </CardTitle>
                <CardDescription>
                  Set your organization name and brand logo. All uploaded media is auto-adjusted to fit both expanded and compressed sidebar modes.
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-xs gap-1.5 py-1">
                <Sparkles className="h-3 w-3 text-primary" />
                Auto-Adjust Active
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Brand Name */}
            <div className="space-y-2">
              <Label htmlFor="brand-name" className="text-sm font-semibold">
                Organization / Brand Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="brand-name"
                value={brandName}
                disabled={!canEdit}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g. CitiBank CampusSpend"
                className="font-medium"
              />
              <p className="text-xs text-muted-foreground">
                This name will appear on the top of the sidebar, page titles, and reports.
              </p>
            </div>

            {/* Media Upload Area */}
            <div className="space-y-2 pt-2">
              <Label className="text-sm font-semibold flex items-center justify-between">
                <span>Brand Media / Logo</span>
                {imageMeta && (
                  <span className="text-xs text-muted-foreground font-normal">
                    {imageMeta.type} • {imageMeta.width}×{imageMeta.height} • {imageMeta.size}
                  </span>
                )}
              </Label>

              {/* Dropzone */}
              <div
                onDragOver={(e) => { e.preventDefault(); if (canEdit) setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => { if (canEdit) fileInputRef.current?.click(); }}
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-primary bg-primary/5 scale-[0.99]'
                    : 'border-muted-foreground/20 hover:border-primary/50 hover:bg-muted/30'
                } ${!canEdit ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={!canEdit}
                  onChange={handleFileChange}
                  className="hidden"
                />

                {brandLogo ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="h-24 max-w-xs flex items-center justify-center">
                      <img
                        src={brandLogo}
                        alt="Logo preview"
                        className={`max-h-full max-w-full ${fitMode === 'contain' ? 'object-contain' : 'object-cover'} transition-all`}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {canEdit ? 'Click or drop a different image to replace' : 'Current active brand logo'}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <UploadCloud className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {canEdit ? 'Drop your brand logo here or click to browse' : 'No custom logo uploaded'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        PNG, JPG, SVG, or WebP. Auto-adjusted & centered automatically.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Auto-Adjust Options */}
            {brandLogo && (
              <div className="p-3.5 bg-muted/40 rounded-lg border border-border flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-foreground">Auto-Adjust Fit:</span>
                  <div className="inline-flex rounded-md border border-input bg-background p-0.5">
                    <button
                      type="button"
                      onClick={() => setFitMode('contain')}
                      className={`px-2.5 py-1 text-xs font-medium rounded ${
                        fitMode === 'contain' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Smart Contain
                    </button>
                    <button
                      type="button"
                      onClick={() => setFitMode('cover')}
                      className={`px-2.5 py-1 text-xs font-medium rounded ${
                        fitMode === 'cover' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Fill (Cover)
                    </button>
                  </div>
                </div>

                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => { setBrandLogo(''); setImageMeta(null); }}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7 text-xs"
                  >
                    Remove Logo
                  </Button>
                )}
              </div>
            )}
          </CardContent>

          {canEdit && (
            <CardFooter className="flex items-center justify-between border-t border-border pt-4 bg-muted/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>

              <Button
                onClick={handleSave}
                disabled={isSaving}
                className="gap-2 font-semibold shadow-sm"
              >
                {isSaving ? (
                  <>Saving...</>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Apply & Save Branding
                  </>
                )}
              </Button>
            </CardFooter>
          )}
        </Card>
      </div>
    </SetupLayout>
  );
}
