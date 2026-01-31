"use client";

/**
 * Screen Reader Utilities
 * 
 * Helper components and functions for screen reader compatibility.
 */

import React, { useEffect, useRef, useCallback } from "react";

/**
 * Visually hidden content for screen readers only
 */
interface ScreenReaderOnlyProps {
  children: React.ReactNode;
  as?: React.ElementType;
  className?: string;
}

export function ScreenReaderOnly({ 
  children, 
  as: Component = "span",
  className = "",
}: ScreenReaderOnlyProps) {
  return (
    <Component
      className={`sr-only ${className}`}
      aria-hidden="false"
    >
      {children}
    </Component>
  );
}

/**
 * Live announcer for dynamic content
 */
interface AnnouncerProps {
  message: string;
  priority?: "polite" | "assertive";
  clearDelay?: number;
}

export function Announcer({ 
  message, 
  priority = "polite",
  clearDelay = 3000,
}: AnnouncerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && message) {
      ref.current.textContent = message;
      
      // Clear after delay to allow re-announcement of same message
      const timer = setTimeout(() => {
        if (ref.current) {
          ref.current.textContent = "";
        }
      }, clearDelay);
      
      return () => clearTimeout(timer);
    }
  }, [message, clearDelay]);

  return (
    <div
      ref={ref}
      role="status"
      aria-live={priority}
      aria-atomic="true"
      className="sr-only"
    />
  );
}

/**
 * Skip link target marker
 */
export function skipLinkTarget(id: string): React.HTMLAttributes<HTMLElement> {
  return {
    id,
    tabIndex: -1,
    "aria-label": "Main content",
  };
}

/**
 * Hook for programmatic announcements
 */
export function useAnnounce() {
  const announceRef = useRef<((message: string, priority?: "polite" | "assertive") => void) | null>(null);
  
  const createAnnouncer = useCallback(() => {
    // Create or get existing live region
    let liveRegion = document.getElementById("sr-live-region");
    let assertiveRegion = document.getElementById("sr-assertive-region");
    
    if (!liveRegion) {
      liveRegion = document.createElement("div");
      liveRegion.id = "sr-live-region";
      liveRegion.setAttribute("role", "status");
      liveRegion.setAttribute("aria-live", "polite");
      liveRegion.setAttribute("aria-atomic", "true");
      liveRegion.className = "sr-only";
      document.body.appendChild(liveRegion);
    }
    
    if (!assertiveRegion) {
      assertiveRegion = document.createElement("div");
      assertiveRegion.id = "sr-assertive-region";
      assertiveRegion.setAttribute("role", "alert");
      assertiveRegion.setAttribute("aria-live", "assertive");
      assertiveRegion.setAttribute("aria-atomic", "true");
      assertiveRegion.className = "sr-only";
      document.body.appendChild(assertiveRegion);
    }
    
    return (message: string, priority: "polite" | "assertive" = "polite") => {
      const region = priority === "assertive" ? assertiveRegion : liveRegion;
      if (region) {
        region.textContent = "";
        setTimeout(() => {
          region!.textContent = message;
        }, 50);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      announceRef.current = createAnnouncer();
    }
  }, [createAnnouncer]);

  const announce = useCallback((message: string, priority?: "polite" | "assertive") => {
    if (announceRef.current) {
      announceRef.current(message, priority);
    }
  }, []);

  return announce;
}

/**
 * Accessible description list
 */
interface DescriptionItemProps {
  term: string;
  description: string;
}

export function AccessibleDescriptionList({ 
  items 
}: { 
  items: DescriptionItemProps[] 
}) {
  return (
    <dl className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex justify-between">
          <dt className="text-muted-foreground">{item.term}</dt>
          <dd className="font-medium">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Focus trap for modals
 */
export function useFocusTrap(isActive: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!isActive || !containerRef.current) return;
    
    const container = containerRef.current;
    const focusableElements = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    
    if (focusableElements.length === 0) return;
    
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    
    // Focus first element
    firstElement?.focus();
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      
      if (e.shiftKey && document.activeElement === firstElement) {
        e.preventDefault();
        lastElement?.focus();
      } else if (!e.shiftKey && document.activeElement === lastElement) {
        e.preventDefault();
        firstElement?.focus();
      }
    };
    
    container.addEventListener("keydown", handleKeyDown);
    return () => container.removeEventListener("keydown", handleKeyDown);
  }, [isActive]);
  
  return containerRef;
}

/**
 * Skip navigation link component
 */
export function SkipToMainContent({ 
  targetId = "main-content",
  label,
}: {
  targetId?: string;
  label?: string;
}) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) {
      target.focus();
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <a
      href={`#${targetId}`}
      onClick={handleClick}
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-[var(--terracotta)] focus:text-white focus:px-4 focus:py-2 focus:rounded-lg focus:outline-none"
    >
      {label || "Skip to main content"}
    </a>
  );
}

/**
 * Roving tabindex for list navigation
 */
export function useRovingTabIndex(itemCount: number) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  
  const handleKeyDown = useCallback((e: React.KeyboardEvent, index: number) => {
    let newIndex = index;
    
    switch (e.key) {
      case "ArrowDown":
      case "ArrowRight":
        e.preventDefault();
        newIndex = (index + 1) % itemCount;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        e.preventDefault();
        newIndex = (index - 1 + itemCount) % itemCount;
        break;
      case "Home":
        e.preventDefault();
        newIndex = 0;
        break;
      case "End":
        e.preventDefault();
        newIndex = itemCount - 1;
        break;
      default:
        return;
    }
    
    setActiveIndex(newIndex);
  }, [itemCount]);
  
  const getTabIndex = useCallback((index: number) => {
    return index === activeIndex ? 0 : -1;
  }, [activeIndex]);
  
  return {
    activeIndex,
    setActiveIndex,
    handleKeyDown,
    getTabIndex,
  };
}
