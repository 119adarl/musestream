"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Headphones,
  MapPin,
  Search,
  ChevronRight,
  Sparkles,
} from "lucide-react";

const SAMPLE_MUSEUMS = [
  { id: "met", name: "The Metropolitan Museum of Art", city: "New York" },
  { id: "aic", name: "Art Institute of Chicago", city: "Chicago" },
  { id: "smithsonian", name: "Smithsonian American Art Museum", city: "Washington D.C." },
];

export default function StartPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMuseum, setSelectedMuseum] = useState<string | null>(null);

  const filteredMuseums = SAMPLE_MUSEUMS.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.city.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleStartTour = () => {
    if (selectedMuseum) {
      router.push(`/visit?museum=${selectedMuseum}`);
    }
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
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="space-y-3"
        >
          {filteredMuseums.map((museum, index) => (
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
                <CardContent className="flex items-center justify-between p-4">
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
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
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
          disabled={!selectedMuseum}
          className="w-full h-14 text-lg font-semibold rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white disabled:opacity-50 disabled:cursor-not-allowed touch-target"
        >
          Start Tour
          <ChevronRight className="w-5 h-5 ml-1" />
        </Button>
      </motion.div>
    </main>
  );
}
