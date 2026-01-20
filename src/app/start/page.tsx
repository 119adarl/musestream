"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Headphones,
  MapPin,
  Search,
  ChevronRight,
  Sparkles,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface MuseumSyncMeta {
  lastSyncedAt: string;
  sources: { type: string; name: string }[];
  artworkCount: number;
  sectionCount: number;
  isStale: boolean;
}

interface Museum {
  id: string;
  name: string;
  city: string;
  address?: string;
  provenance: string;
  hasLocalData: boolean;
  syncMeta?: MuseumSyncMeta;
}

function isStale(lastSyncedAt: string | undefined): boolean {
  if (!lastSyncedAt) return true;
  const lastSync = new Date(lastSyncedAt).getTime();
  const now = Date.now();
  const staleThreshold = 24 * 60 * 60 * 1000; // 24 hours
  return now - lastSync > staleThreshold;
}

function formatLastSync(lastSyncedAt: string): string {
  const date = new Date(lastSyncedAt);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);

  if (diffHours < 1) return "Just synced";
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  return `${diffDays} days ago`;
}

export default function StartPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMuseum, setSelectedMuseum] = useState<string | null>(null);
  const [museums, setMuseums] = useState<Museum[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingMuseumId, setSyncingMuseumId] = useState<string | null>(null);

  // Fetch museums on mount
  useEffect(() => {
    async function fetchMuseums() {
      try {
        const res = await fetch("/api/museum/resolve", { method: "GET" });
        const data = await res.json();
        if (data.success) {
          setMuseums(data.museums);
        }
      } catch (err) {
        console.error("Failed to fetch museums:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchMuseums();
  }, []);

  // Filter museums by search query
  const filteredMuseums = museums.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.city.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Handle refresh/sync
  const handleRefresh = useCallback(async (museumId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card selection

    setSyncingMuseumId(museumId);

    try {
      const res = await fetch("/api/museum/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId, forceRefresh: true }),
      });

      const data = await res.json();

      if (data.success && data.syncMeta) {
        // Update museum in list
        setMuseums((prev) =>
          prev.map((m) =>
            m.id === museumId
              ? {
                  ...m,
                  syncMeta: data.syncMeta,
                  provenance: "museum-verified",
                }
              : m
          )
        );
      }
    } catch (err) {
      console.error("Sync failed:", err);
    } finally {
      setSyncingMuseumId(null);
    }
  }, []);

  const handleStartTour = async () => {
    if (!selectedMuseum) return;

    // Sync before starting tour if needed
    const museum = museums.find((m) => m.id === selectedMuseum);
    if (museum && (!museum.syncMeta || isStale(museum.syncMeta.lastSyncedAt))) {
      setSyncingMuseumId(selectedMuseum);
      try {
        await fetch("/api/museum/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ museumId: selectedMuseum }),
        });
      } catch {
        // Continue even if sync fails
      }
      setSyncingMuseumId(null);
    }

    router.push(`/visit?museum=${selectedMuseum}`);
  };

  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="px-6 pt-12 pb-6"
      >
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-[var(--terracotta)]" />
          <span className="text-sm font-medium text-muted-foreground tracking-wide uppercase">
            Voice-First Tours
          </span>
        </div>
        <h1 className="font-serif text-4xl font-normal text-foreground tracking-tight">
          MuseStream
        </h1>
        <p className="text-muted-foreground mt-2 text-base leading-relaxed">
          Put on your headphones and let&apos;s explore a museum together.
        </p>
      </motion.header>

      {/* Headphones reminder */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="mx-6 mb-6"
      >
        <Card className="bg-[var(--sage)]/10 border-[var(--sage)]/20">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-full bg-[var(--sage)]/20">
              <Headphones className="w-6 h-6 text-[var(--sage)]" />
            </div>
            <div>
              <p className="font-medium text-foreground">Headphones ready?</p>
              <p className="text-sm text-muted-foreground">
                For the best experience, wear headphones
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
        className="px-6 mb-4"
      >
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search museums by name or city..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-14 text-base rounded-xl border-border bg-card"
          />
        </div>
      </motion.div>

      {/* Museum list */}
      <div className="flex-1 px-6 pb-32 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--terracotta)]" />
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.4 }}
            className="space-y-3"
          >
            {filteredMuseums.map((museum, index) => {
              const stale = !museum.syncMeta || isStale(museum.syncMeta.lastSyncedAt);
              const isSyncing = syncingMuseumId === museum.id;

              return (
                <motion.div
                  key={museum.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.4 + index * 0.1 }}
                >
                  <Card
                    className={`cursor-pointer transition-all duration-200 ${
                      selectedMuseum === museum.id
                        ? "ring-2 ring-[var(--terracotta)] bg-[var(--terracotta)]/5"
                        : "hover:bg-card/80"
                    }`}
                    onClick={() => setSelectedMuseum(museum.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`p-3 rounded-full transition-colors ${
                              selectedMuseum === museum.id
                                ? "bg-[var(--terracotta)]/20"
                                : "bg-muted"
                            }`}
                          >
                            <MapPin
                              className={`w-5 h-5 ${
                                selectedMuseum === museum.id
                                  ? "text-[var(--terracotta)]"
                                  : "text-muted-foreground"
                              }`}
                            />
                          </div>
                          <div>
                            <p className="font-medium text-foreground">
                              {museum.name}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {museum.city}
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          className={`w-5 h-5 transition-colors ${
                            selectedMuseum === museum.id
                              ? "text-[var(--terracotta)]"
                              : "text-muted-foreground"
                          }`}
                        />
                      </div>

                      {/* Sync status row */}
                      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {museum.syncMeta && !stale ? (
                            <>
                              <CheckCircle className="w-4 h-4 text-[var(--sage)]" />
                              <span className="text-xs text-muted-foreground">
                                Synced {formatLastSync(museum.syncMeta.lastSyncedAt)}
                              </span>
                              {museum.syncMeta.artworkCount > 0 && (
                                <span className="text-xs text-muted-foreground">
                                  • {museum.syncMeta.artworkCount} artworks
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-4 h-4 text-amber-500" />
                              <span className="text-xs text-amber-600 dark:text-amber-400">
                                {museum.syncMeta
                                  ? `Last synced ${formatLastSync(museum.syncMeta.lastSyncedAt)}`
                                  : "Not synced"}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Refresh button - only show if stale or never synced */}
                        {stale && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => handleRefresh(museum.id, e)}
                            disabled={isSyncing}
                            className="h-8 px-2 text-xs"
                          >
                            <AnimatePresence mode="wait">
                              {isSyncing ? (
                                <motion.div
                                  key="loading"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                >
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="refresh"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  className="flex items-center gap-1"
                                >
                                  <RefreshCw className="w-4 h-4" />
                                  <span>Refresh</span>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>

      {/* Fixed bottom CTA */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.6 }}
        className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background via-background to-transparent"
      >
        <Button
          onClick={handleStartTour}
          disabled={!selectedMuseum || syncingMuseumId !== null}
          className="w-full h-14 text-lg font-semibold rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white disabled:opacity-50 disabled:cursor-not-allowed touch-target"
        >
          {syncingMuseumId ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Syncing...
            </>
          ) : (
            <>
              Start Tour
              <ChevronRight className="w-5 h-5 ml-1" />
            </>
          )}
        </Button>
      </motion.div>
    </main>
  );
}
