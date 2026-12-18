import { SmartsuppChat } from "@/components/chat/SmartsuppChat";
import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";
import { RevealObserver } from "@/components/motion/RevealObserver";
import { getPublicSettings } from "@/lib/publicData";

// Marketing shell (docs/07 §1). Static pages: no auth providers, no Convex client.
export default async function MarketingLayout({ children }: LayoutProps<"/">) {
  const settings = await getPublicSettings();
  return (
    <div className="overflow-x-clip bg-mv-ink text-mv-text">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-mv-crimson focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Nav />
      <main id="main">{children}</main>
      <Footer settings={settings} />
      <RevealObserver />
      <SmartsuppChat />
    </div>
  );
}
