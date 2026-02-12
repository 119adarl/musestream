"use client";

/**
 * Custom Branding — White-label settings for museum tours
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdminContext } from "../layout";

interface BrandingData {
  logoUrl: string | null;
  faviconUrl: string | null;
  coverImageUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  headingFont: string | null;
  bodyFont: string | null;
  welcomeMessage: string | null;
  tourCompletionMessage: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  websiteUrl: string | null;
  showMuseStreamBranding: boolean;
  enableFeedback: boolean;
  enableQA: boolean;
}

const DEFAULT_BRANDING: BrandingData = {
  logoUrl: null, faviconUrl: null, coverImageUrl: null,
  primaryColor: "#8B4513", secondaryColor: "#6B8E6B", accentColor: "#D4A574",
  backgroundColor: "#F7F5F2", textColor: "#2D2A27",
  headingFont: null, bodyFont: null,
  welcomeMessage: null, tourCompletionMessage: null,
  supportEmail: null, supportPhone: null, websiteUrl: null,
  showMuseStreamBranding: true, enableFeedback: true, enableQA: true,
};

export default function BrandingPage() {
  const { selectedMuseumId } = useAdminContext();
  const [branding, setBranding] = useState<BrandingData>(DEFAULT_BRANDING);
  const [museumName, setMuseumName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const fetchBranding = useCallback(async () => {
    if (!selectedMuseumId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dashboard?view=branding&museumId=${selectedMuseumId}`);
      const json = await res.json();
      if (json.success) {
        setBranding({ ...DEFAULT_BRANDING, ...(json.branding || {}) });
        setMuseumName(json.museum?.name || "");
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [selectedMuseumId]);

  useEffect(() => { fetchBranding(); }, [fetchBranding]);

  const saveBranding = async () => {
    if (!selectedMuseumId) return;
    setSaving(true);
    setSaved(false);
    try {
      await fetch("/api/admin/dashboard/mutations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "branding:update", museumId: selectedMuseumId, ...branding }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const updateField = (field: keyof BrandingData, value: string | boolean) => {
    setBranding((prev) => ({ ...prev, [field]: value }));
  };

  if (!selectedMuseumId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <p className="text-lg font-medium text-foreground">Select a museum first</p>
      </div>
    );
  }

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Branding</h1>
          <p className="text-sm text-muted-foreground">Customize the look and feel of your tours for {museumName}</p>
        </div>
        <div className="flex items-center gap-3">
          {saved && <span className="text-sm text-green-600 font-medium">Saved!</span>}
          <Button onClick={saveBranding} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Color palette */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Color Palette</CardTitle>
            <CardDescription>Define your museum&apos;s brand colors for tours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { key: "primaryColor" as const, label: "Primary (CTA buttons, active states)" },
              { key: "secondaryColor" as const, label: "Secondary (subtle accents)" },
              { key: "accentColor" as const, label: "Accent (highlights)" },
              { key: "backgroundColor" as const, label: "Background" },
              { key: "textColor" as const, label: "Text" },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3">
                <input
                  type="color"
                  value={branding[key]}
                  onChange={(e) => updateField(key, e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border"
                />
                <div className="flex-1">
                  <Input
                    value={branding[key]}
                    onChange={(e) => updateField(key, e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <span className="text-xs text-muted-foreground w-48 hidden sm:block">{label}</span>
              </div>
            ))}

            {/* Color preview */}
            <div className="mt-4 overflow-hidden rounded-xl border">
              <div className="p-4" style={{ backgroundColor: branding.backgroundColor, color: branding.textColor }}>
                <p className="text-sm font-semibold">{museumName}</p>
                <p className="text-xs opacity-70">Preview of your brand colors</p>
                <div className="mt-3 flex gap-2">
                  <button
                    className="rounded-lg px-4 py-2 text-xs font-medium text-white"
                    style={{ backgroundColor: branding.primaryColor }}
                  >
                    Start Tour
                  </button>
                  <button
                    className="rounded-lg px-4 py-2 text-xs font-medium"
                    style={{ backgroundColor: branding.secondaryColor, color: branding.textColor }}
                  >
                    Learn More
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Logo & images */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logo &amp; Images</CardTitle>
            <CardDescription>Brand assets displayed in tours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Logo URL</label>
              <Input
                value={branding.logoUrl || ""}
                onChange={(e) => updateField("logoUrl", e.target.value)}
                placeholder="https://your-museum.com/logo.png"
              />
              {branding.logoUrl && (
                <img src={branding.logoUrl} alt="Logo preview" className="mt-2 h-12 object-contain" />
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Cover Image URL</label>
              <Input
                value={branding.coverImageUrl || ""}
                onChange={(e) => updateField("coverImageUrl", e.target.value)}
                placeholder="https://your-museum.com/hero.jpg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Favicon URL</label>
              <Input
                value={branding.faviconUrl || ""}
                onChange={(e) => updateField("faviconUrl", e.target.value)}
                placeholder="https://your-museum.com/favicon.ico"
              />
            </div>
          </CardContent>
        </Card>

        {/* Typography */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Typography</CardTitle>
            <CardDescription>Custom fonts from Google Fonts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Heading Font</label>
              <Input
                value={branding.headingFont || ""}
                onChange={(e) => updateField("headingFont", e.target.value)}
                placeholder="e.g., Playfair Display, Merriweather"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Body Font</label>
              <Input
                value={branding.bodyFont || ""}
                onChange={(e) => updateField("bodyFont", e.target.value)}
                placeholder="e.g., Inter, Source Sans Pro"
              />
            </div>
          </CardContent>
        </Card>

        {/* Tour messages */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tour Messages</CardTitle>
            <CardDescription>Custom text shown to visitors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Welcome Message</label>
              <textarea
                value={branding.welcomeMessage || ""}
                onChange={(e) => updateField("welcomeMessage", e.target.value)}
                placeholder="Welcome to our museum! Put on headphones and start exploring..."
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                rows={3}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Tour Completion Message</label>
              <textarea
                value={branding.tourCompletionMessage || ""}
                onChange={(e) => updateField("tourCompletionMessage", e.target.value)}
                placeholder="Thank you for visiting! We hope you enjoyed your tour."
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Contact & features */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact &amp; Features</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              value={branding.supportEmail || ""}
              onChange={(e) => updateField("supportEmail", e.target.value)}
              placeholder="Support email"
            />
            <Input
              value={branding.supportPhone || ""}
              onChange={(e) => updateField("supportPhone", e.target.value)}
              placeholder="Support phone"
            />
            <Input
              value={branding.websiteUrl || ""}
              onChange={(e) => updateField("websiteUrl", e.target.value)}
              placeholder="Museum website URL"
            />
            <div className="space-y-3 pt-2">
              {[
                { key: "showMuseStreamBranding" as const, label: "Show \"Powered by MuseStream\" badge" },
                { key: "enableFeedback" as const, label: "Enable visitor feedback" },
                { key: "enableQA" as const, label: "Enable Q&A feature" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={branding[key]}
                    onChange={(e) => updateField(key, e.target.checked)}
                    className="h-4 w-4 rounded border-border"
                  />
                  <span className="text-sm text-foreground">{label}</span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
