import type { Metadata } from 'next';
import Script from 'next/script';
import { Inter, Geist } from 'next/font/google';
import './globals.css';
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/auth-context";
import { WorkspaceProvider } from "@/contexts/workspace-context";
import { ThemeProvider } from "@/contexts/theme-context";
import { I18nProvider } from "@/contexts/i18n-context";
import { FeedbackProvider } from "@/contexts/feedback-context";
import { OnboardingProvider } from "@/contexts/onboarding-context";
import { OnboardingGuideDialog } from "@/components/onboarding-guide-dialog";

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const appName = process.env.NEXT_PUBLIC_APP_NAME || "PTIT Workspace";

export const metadata: Metadata = {
  title: `${appName} — Modern Project Management`,
  description: 'Productivity workspace for managing projects, tasks, teams, and workflows',
};

const themeInitScript = `
  (function() {
    try {
      var saved = localStorage.getItem('clickup_theme');
      var isDark = saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      var savedLocale = localStorage.getItem('clickup_locale');
      if (savedLocale) {
        document.documentElement.lang = savedLocale;
      }
    } catch (e) {}
  })();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", inter.variable, "font-sans", geist.variable)}
    >
      <body className="min-h-full bg-background text-foreground font-sans selection:bg-purple-600 selection:text-white transition-colors duration-150">
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <AuthProvider>
                <WorkspaceProvider>
                  <OnboardingProvider>
                    <TooltipProvider>{children}</TooltipProvider>
                    <OnboardingGuideDialog />
                  </OnboardingProvider>
                </WorkspaceProvider>
              </AuthProvider>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
