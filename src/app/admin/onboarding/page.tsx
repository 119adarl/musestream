"use client";

/**
 * Museum Onboarding Wizard — Step-by-step museum signup with logo, floor plans, API keys
 */

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdminContext } from "../layout";

interface WizardData {
  // Step 1: Basic info
  name: string;
  externalId: string;
  city: string;
  country: string;
  address: string;
  officialWebsite: string;
  // Step 2: Layout
  floorCount: string;
  entranceInfo: string;
  // Step 3: Data sources
  apiEndpoint: string;
  iiifManifest: string;
  // Step 4: Branding
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
}

const STEPS = [
  { id: 1, title: "Museum Info", description: "Basic information about your museum" },
  { id: 2, title: "Layout", description: "Building layout and visitor info" },
  { id: 3, title: "Data Sources", description: "API keys and collection data endpoints" },
  { id: 4, title: "Branding", description: "Visual identity for your tours" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { setSelectedMuseum } = useAdminContext();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<WizardData>({
    name: "", externalId: "", city: "", country: "", address: "", officialWebsite: "",
    floorCount: "", entranceInfo: "",
    apiEndpoint: "", iiifManifest: "",
    logoUrl: "", primaryColor: "#8B4513", secondaryColor: "#6B8E6B",
  });

  const updateField = (field: keyof WizardData, value: string) => {
    setData((prev) => ({ ...prev, [field]: value }));
    // Auto-generate slug from name
    if (field === "name" && !data.externalId) {
      setData((prev) => ({
        ...prev,
        [field]: value,
        externalId: value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20),
      }));
    }
  };

  const handleSubmit = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/dashboard/mutations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "onboarding:create",
          ...data,
          floorCount: data.floorCount ? parseInt(data.floorCount, 10) : null,
          primaryColor: data.primaryColor,
          secondaryColor: data.secondaryColor,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to create museum");

      setSelectedMuseum(json.museum.id, json.museum.name);
      router.push("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create museum");
    } finally {
      setSaving(false);
    }
  }, [data, router, setSelectedMuseum]);

  const canProceed = () => {
    switch (step) {
      case 1: return data.name && data.externalId && data.city;
      case 2: return true; // Optional
      case 3: return true; // Optional
      case 4: return true; // Optional
      default: return false;
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Add Your Museum</h1>
        <p className="text-sm text-muted-foreground">Set up your museum on MuseStream in a few minutes.</p>
      </div>

      {/* Progress steps */}
      <div className="flex items-center gap-2">
        {STEPS.map((s) => (
          <div key={s.id} className="flex items-center gap-2">
            <button
              onClick={() => s.id <= step && setStep(s.id)}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                s.id === step
                  ? "bg-primary text-primary-foreground"
                  : s.id < step
                    ? "bg-primary/20 text-primary cursor-pointer"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {s.id < step ? (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                s.id
              )}
            </button>
            {s.id < STEPS.length && (
              <div className={`h-0.5 w-8 rounded ${s.id < step ? "bg-primary/30" : "bg-muted"}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      <Card>
        <CardHeader>
          <CardTitle>{STEPS[step - 1].title}</CardTitle>
          <CardDescription>{STEPS[step - 1].description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 1 && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Museum Name *</label>
                <Input value={data.name} onChange={(e) => updateField("name", e.target.value)} placeholder="e.g., Metropolitan Museum of Art" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">URL Slug *</label>
                <Input value={data.externalId} onChange={(e) => updateField("externalId", e.target.value)} placeholder="e.g., met" className="font-mono" />
                <p className="mt-1 text-[10px] text-muted-foreground">This will be used in tour URLs: musestream.app/visit?museum={data.externalId || "slug"}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">City *</label>
                  <Input value={data.city} onChange={(e) => updateField("city", e.target.value)} placeholder="New York" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Country</label>
                  <Input value={data.country} onChange={(e) => updateField("country", e.target.value)} placeholder="United States" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Address</label>
                <Input value={data.address} onChange={(e) => updateField("address", e.target.value)} placeholder="1000 Fifth Avenue, New York, NY 10028" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Official Website</label>
                <Input value={data.officialWebsite} onChange={(e) => updateField("officialWebsite", e.target.value)} placeholder="https://www.metmuseum.org" />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Number of Floors</label>
                <Input type="number" value={data.floorCount} onChange={(e) => updateField("floorCount", e.target.value)} placeholder="3" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Entrance Information</label>
                <textarea
                  value={data.entranceInfo}
                  onChange={(e) => updateField("entranceInfo", e.target.value)}
                  placeholder="Main entrance is on Fifth Avenue. Visitors enter through the Great Hall..."
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  rows={4}
                />
              </div>
              <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">Floor Plans</p>
                <p className="mt-1 text-xs">You can upload floor plan images after setup in the Wayfinding section.</p>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
                <p className="font-medium">Optional: Data Source Integration</p>
                <p className="mt-1 text-xs">If your museum has a public API or IIIF manifest, we can automatically import your collection data.</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Museum API Endpoint</label>
                <Input value={data.apiEndpoint} onChange={(e) => updateField("apiEndpoint", e.target.value)} placeholder="https://collectionapi.metmuseum.org/public/collection/v1" />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">IIIF Collection Manifest</label>
                <Input value={data.iiifManifest} onChange={(e) => updateField("iiifManifest", e.target.value)} placeholder="https://your-museum.org/iiif/collection/manifest.json" />
              </div>
              <p className="text-xs text-muted-foreground">No API? No problem. You can manually add objects or import a CSV later.</p>
            </>
          )}

          {step === 4 && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Logo URL</label>
                <Input value={data.logoUrl} onChange={(e) => updateField("logoUrl", e.target.value)} placeholder="https://your-museum.com/logo.png" />
                {data.logoUrl && <img src={data.logoUrl} alt="Logo" className="mt-2 h-12 object-contain" />}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Primary Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={data.primaryColor} onChange={(e) => updateField("primaryColor", e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                    <Input value={data.primaryColor} onChange={(e) => updateField("primaryColor", e.target.value)} className="font-mono text-xs" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Secondary Color</label>
                  <div className="flex gap-2">
                    <input type="color" value={data.secondaryColor} onChange={(e) => updateField("secondaryColor", e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                    <Input value={data.secondaryColor} onChange={(e) => updateField("secondaryColor", e.target.value)} className="font-mono text-xs" />
                  </div>
                </div>
              </div>
              <div className="mt-4 overflow-hidden rounded-xl border">
                <div className="p-4" style={{ backgroundColor: "#F7F5F2" }}>
                  <div className="flex items-center gap-3">
                    {data.logoUrl && <img src={data.logoUrl} alt="" className="h-8 object-contain" />}
                    <span className="font-semibold">{data.name || "Your Museum"}</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button className="rounded-lg px-4 py-2 text-xs font-medium text-white" style={{ backgroundColor: data.primaryColor }}>Start Tour</button>
                    <button className="rounded-lg px-4 py-2 text-xs font-medium" style={{ backgroundColor: data.secondaryColor, color: "#fff" }}>Explore</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Error */}
          {error && <p className="text-sm text-destructive">{error}</p>}

          {/* Navigation */}
          <div className="flex justify-between pt-4">
            <Button
              variant="ghost"
              onClick={() => setStep(Math.max(1, step - 1))}
              disabled={step === 1}
            >
              Back
            </Button>
            {step < 4 ? (
              <Button onClick={() => setStep(step + 1)} disabled={!canProceed()}>
                Continue
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={saving || !data.name || !data.externalId}>
                {saving ? "Creating..." : "Create Museum"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
