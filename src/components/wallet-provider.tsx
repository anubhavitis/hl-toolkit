import "@rainbow-me/rainbowkit/styles.css";
import type { ReactNode } from "react";
import { RainbowKitProvider, darkTheme, lightTheme } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { useTheme, type Theme } from "@/components/theme-provider";
import { wagmiConfig } from "@/lib/wagmi";

const queryClient = new QueryClient();

type RainbowTheme = ReturnType<typeof lightTheme>;

const matchApp = (base: RainbowTheme): RainbowTheme => ({
  ...base,
  colors: {
    ...base.colors,
    accentColor: "hsl(var(--primary))",
    accentColorForeground: "hsl(var(--primary-foreground))",
    connectButtonBackground: "hsl(var(--muted))",
    connectButtonText: "hsl(var(--foreground))",
    modalBackground: "hsl(var(--popover))",
    modalBorder: "transparent",
    generalBorder: "transparent",
    modalText: "hsl(var(--foreground))",
    modalTextSecondary: "hsl(var(--muted-foreground))",
    profileForeground: "hsl(var(--popover))",
    profileAction: "hsl(var(--muted))",
    profileActionHover: "hsl(var(--accent))",
  },
  fonts: { body: "inherit" },
  radii: { ...base.radii, connectButton: "9999px" },
  shadows: { ...base.shadows, connectButton: "none" },
});

const light = matchApp(lightTheme({ overlayBlur: "small" }));
const dark = matchApp(darkTheme({ overlayBlur: "small" }));
const THEMES: Record<Theme, React.ComponentProps<typeof RainbowKitProvider>["theme"]> = {
  light,
  dark,
  system: { lightMode: light, darkMode: dark },
};

export function WalletProvider({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={THEMES[theme]} locale="en-US" modalSize="compact">
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
