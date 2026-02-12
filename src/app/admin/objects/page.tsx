"use client";

/**
 * Collection Management — CRUD interface for artworks with bulk CSV import
 */

import { useEffect, useState, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAdminContext } from "../layout";

interface MuseumObject {
  id: string;
  title: string;
  artist: string | null;
  date: string | null;
  medium: string | null;
  department: string | null;
  isOnView: boolean;
  galleryLocation: string | null;
  primaryImageUrl: string | null;
  accessionNumber: string | null;
  dataSource: string;
  updatedAt: string;
  gallery: { name: string; galleryNumber: string | null } | null;
}

interface DepartmentCount {
  name: string;
  count: number;
}

export default function ObjectsPage() {
  const { selectedMuseumId } = useAdminContext();
  const [objects, setObjects] = useState<MuseumObject[]>([]);
  const [departments, setDepartments] = useState<DepartmentCount[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState<string>("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ created: number; updated: number; errors: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchObjects = useCallback(async () => {
    if (!selectedMuseumId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        view: "objects",
        museumId: selectedMuseumId,
        page: String(page),
        limit: "20",
      });
      if (search) params.set("search", search);
      if (selectedDept) params.set("department", selectedDept);

      const res = await fetch(`/api/admin/dashboard?${params}`);
      const json = await res.json();
      if (json.success) {
        setObjects(json.objects);
        setDepartments(json.departments);
        setTotal(json.pagination.total);
      }
    } catch (e) {
      console.error("Failed to fetch objects:", e);
    } finally {
      setLoading(false);
    }
  }, [selectedMuseumId, page, search, selectedDept]);

  useEffect(() => { fetchObjects(); }, [fetchObjects]);

  const handleDelete = async (objectId: string) => {
    if (!confirm("Delete this object? This cannot be undone.")) return;
    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "objects:delete", museumId: selectedMuseumId, objectId }),
    });
    fetchObjects();
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMuseumId) return;

    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const lines = text.split("\n").filter((l) => l.trim());
      if (lines.length < 2) throw new Error("CSV must have a header row and at least one data row");

      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/[^a-z_]/g, ""));
      const objectsToImport = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          if (values[idx]) obj[h] = values[idx];
        });

        objectsToImport.push({
          title: obj.title || obj.name || "",
          artist: obj.artist || obj.creator || null,
          date: obj.date || obj.year || null,
          medium: obj.medium || obj.material || null,
          department: obj.department || null,
          description: obj.description || null,
          galleryLocation: obj.gallery || obj.gallery_location || obj.gallerylocation || null,
          accessionNumber: obj.accession || obj.accession_number || obj.accessionnumber || null,
          primaryImageUrl: obj.image || obj.image_url || obj.imageurl || null,
          isOnView: obj.on_view !== "false" && obj.onview !== "false",
        });
      }

      const res = await fetch("/api/admin/dashboard/mutations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "objects:bulk-import", museumId: selectedMuseumId, objects: objectsToImport }),
      });
      const json = await res.json();
      if (json.success) {
        setImportResult(json.import);
        fetchObjects();
      }
    } catch (err) {
      setImportResult({ created: 0, updated: 0, errors: [err instanceof Error ? err.message : "Import failed"] });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddObject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data: Record<string, string> = {};
    formData.forEach((value, key) => { data[key] = value.toString(); });

    await fetch("/api/admin/dashboard/mutations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "objects:create",
        museumId: selectedMuseumId,
        ...data,
        isOnView: true,
      }),
    });
    setShowAddForm(false);
    fetchObjects();
  };

  if (!selectedMuseumId) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-medium text-foreground">Select a museum first</p>
          <p className="text-sm text-muted-foreground">Choose a museum from the dashboard to manage its collection.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Collection</h1>
          <p className="text-sm text-muted-foreground">{total.toLocaleString()} objects in collection</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleCSVImport}
          />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={importing}>
            {importing ? "Importing..." : "Import CSV"}
          </Button>
          <Button onClick={() => setShowAddForm(true)}>Add Object</Button>
        </div>
      </div>

      {/* Import result banner */}
      {importResult && (
        <Card className={`py-3 ${importResult.errors.length > 0 ? "border-amber-200 bg-amber-50/50" : "border-green-200 bg-green-50/50"}`}>
          <CardContent className="text-sm">
            <p className="font-medium">
              Import complete: {importResult.created} created, {importResult.updated} updated
              {importResult.errors.length > 0 && `, ${importResult.errors.length} errors`}
            </p>
            {importResult.errors.length > 0 && (
              <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
                {importResult.errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add form modal */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add New Object</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddObject} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input name="title" placeholder="Title *" required />
              <Input name="artist" placeholder="Artist" />
              <Input name="date" placeholder="Date / Period" />
              <Input name="medium" placeholder="Medium" />
              <Input name="department" placeholder="Department" />
              <Input name="galleryLocation" placeholder="Gallery Location" />
              <Input name="accessionNumber" placeholder="Accession Number" />
              <Input name="primaryImageUrl" placeholder="Image URL" />
              <div className="col-span-full flex gap-2">
                <Button type="submit" size="sm">Create</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search objects..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="max-w-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => { setSelectedDept(""); setPage(1); }}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              !selectedDept ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            All
          </button>
          {departments.slice(0, 8).map((d) => (
            <button
              key={d.name}
              onClick={() => { setSelectedDept(d.name || ""); setPage(1); }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                selectedDept === d.name ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {d.name} ({d.count})
            </button>
          ))}
        </div>
      </div>

      {/* Object table */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Object</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Artist</th>
                <th className="hidden px-4 py-3 text-left font-medium text-muted-foreground md:table-cell">Department</th>
                <th className="hidden px-4 py-3 text-left font-medium text-muted-foreground lg:table-cell">Gallery</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {objects.map((obj) => (
                <tr key={obj.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {obj.primaryImageUrl ? (
                        <img src={obj.primaryImageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
                          No img
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{obj.title}</p>
                        {obj.date && <p className="text-xs text-muted-foreground">{obj.date}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{obj.artist || "—"}</td>
                  <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{obj.department || "—"}</td>
                  <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                    {obj.gallery?.name || obj.galleryLocation || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={obj.isOnView ? "default" : "secondary"}>
                      {obj.isOnView ? "On View" : "Storage"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(obj.id)}
                      className="rounded-md px-2 py-1 text-xs text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {objects.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    No objects found. Add your first artwork or import a CSV.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Pagination */}
          {total > 20 && (
            <div className="flex items-center justify-between border-t px-4 py-3">
              <p className="text-xs text-muted-foreground">
                Page {page} of {Math.ceil(total / 20)}
              </p>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>
                  Previous
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setPage(page + 1)} disabled={page >= Math.ceil(total / 20)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
