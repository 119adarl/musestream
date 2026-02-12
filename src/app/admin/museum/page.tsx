"use client";

/**
 * Museum Profile — Edit museum settings, API keys, and sync status
 */

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "../layout";

interface MuseumProfile {
  id: string;
  externalId: string;
  name: string;
  city: string;
  country: string | null;
  address: string | null;
  officialWebsite: string | null;
  apiEndpoint: string | null;
  iiifManifest: string | null;
  floorCount: number | null;
  entranceInfo: string | null;
  galleryCount: number;
  objectCount: number;
  syncStatus: string;
  lastSyncedAt: string | null;
  createdAt: string;
}

export default function MuseumProfilePage() {
  const { selectedMuseumId } = useAdminContext();
  const [museum, setMuseum] = useState<MuseumProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState<Partial<MuseumProfile>>({});

  const fetchMuseum = useCallback(async () => {
    if (!selectedMuseumId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dashboard?view=museums&museumId=${selectedMuseumId}`);
      const json = await res.json();
      if (json.success && json.museums.length > 0) {
        const m = json.museums[0];
        setMuseum(m);
        setFormData(m);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [selectedMuseumId]);

  useEffect(() => { fetchMuseum(); }, [fetchMuseum]);

  const saveChanges = async () => {
    if (!selectedMuseumId) return;
    setSaving(true);
    setSaved(false);
    try {
      const { id, externalId, galleryCount, objectCount, syncStatus, lastSyncedAt, createdAt, ...updateData } = formData as MuseumProfile;
      await fetch("/api/admin/dashboard/mutations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "museum:update", museumId: selectedMuseumId, ...updateData }),
      });
      setSaved(true);
      setEditMode(false);
      fetchMuseum();
      setTimeout(() => setSaved(false), 3000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  if (!selectedMuseumId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-medium text-foreground">Select a museum</p>
          <p className="text-sm text-muted-foreground">Choose a museum from the dashboard or create a new one.</p>
          <Button className="mt-4" onClick={() => window.location.href = "/admin/onboarding"}>
            Add Museum
          </Button>
        </div>
      </div>
    );
  }

  if (loading) return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  if (!museum) return <p>Museum not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{museum.name}</h1>
          <p className="text-sm text-muted-foreground">{museum.city}{museum.country ? `, ${museum.country}` : ""}</p>
        </div>
        <div className="flex items-center gap-3">
          {saved && <span className="text-sm text-green-600 font-medium">Saved!</span>}
          {editMode ? (
            <>
              <Button variant="ghost" onClick={() => { setEditMode(false); setFormData(museum); }}>Cancel</Button>
              <Button onClick={saveChanges} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditMode(true)}>Edit</Button>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Objects", value: museum.objectCount.toLocaleString() },
          { label: "Galleries", value: museum.galleryCount.toString() },
          { label: "Floors", value: museum.floorCount?.toString() || "—" },
          { label: "Sync Status", value: museum.syncStatus, isBadge: true },
        ].map((stat) => (
          <Card key={stat.label} className="py-3">
            <CardContent className="text-center">
              {stat.isBadge ? (
                <Badge variant={stat.value === "synced" ? "default" : "secondary"} className="text-sm">{stat.value}</Badge>
              ) : (
                <p className="text-xl font-bold text-foreground">{stat.value}</p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Profile form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Museum Name</label>
              <Input
                value={formData.name || ""}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                disabled={!editMode}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Slug</label>
              <Input value={museum.externalId} disabled className="font-mono text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">City</label>
                <Input value={formData.city || ""} onChange={(e) => setFormData({ ...formData, city: e.target.value })} disabled={!editMode} />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Country</label>
                <Input value={formData.country || ""} onChange={(e) => setFormData({ ...formData, country: e.target.value })} disabled={!editMode} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Address</label>
              <Input value={formData.address || ""} onChange={(e) => setFormData({ ...formData, address: e.target.value })} disabled={!editMode} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Data Sources &amp; API Keys</CardTitle>
            <CardDescription>Configure how we import your collection data</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Official Website</label>
              <Input value={formData.officialWebsite || ""} onChange={(e) => setFormData({ ...formData, officialWebsite: e.target.value })} disabled={!editMode} />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">API Endpoint</label>
              <Input value={formData.apiEndpoint || ""} onChange={(e) => setFormData({ ...formData, apiEndpoint: e.target.value })} disabled={!editMode} placeholder="https://..." className="font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">IIIF Manifest</label>
              <Input value={formData.iiifManifest || ""} onChange={(e) => setFormData({ ...formData, iiifManifest: e.target.value })} disabled={!editMode} placeholder="https://..." className="font-mono text-xs" />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Visitor Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Number of Floors</label>
                <Input
                  type="number"
                  value={formData.floorCount || ""}
                  onChange={(e) => setFormData({ ...formData, floorCount: parseInt(e.target.value) || null })}
                  disabled={!editMode}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Last Synced</label>
                <Input value={museum.lastSyncedAt ? new Date(museum.lastSyncedAt).toLocaleString() : "Never"} disabled />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Entrance Info</label>
              <textarea
                value={formData.entranceInfo || ""}
                onChange={(e) => setFormData({ ...formData, entranceInfo: e.target.value })}
                disabled={!editMode}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
