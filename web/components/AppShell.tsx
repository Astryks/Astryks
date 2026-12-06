"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

// Reserves room for SideNav's fixed 224px-wide left rail, and keeps the logged-in app's
// single-column feed at a comfortable reading width. SideNav (and BottomNav) only ever render
// once someone's signed in — so without this check, a logged-out visitor got the 224px gutter
// AND the 768px cap with nothing to justify either, squeezing the whole public marketing page
// into a narrow, off-center column on any wide desktop screen. Logged-out visitors now get the
// full width to work with; page.tsx handles its own section widths for the marketing layout.
export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const isApp = !loading && !!user;
  const pathname = usePathname() ?? "";
  // Browse-style screens (Learn deck, profiles, conversation list) use the extra room on tablets
  // and desktops; reading-style screens (feed, a single post, a chat) keep a comfortable column.
  const wide = /^\/(learn|me|user|post|home|messages$)/.test(pathname);

  if (!isApp) {
    return <main>{children}</main>;
  }

  return (
    <main className="md:pl-16 lg:pl-56">
      <div className={`${wide ? "max-w-3xl lg:max-w-4xl xl:max-w-5xl" : "max-w-3xl"} mx-auto px-4 md:px-6 py-6 md:py-10`}>{children}</div>
    </main>
  );
}
