import "@rainbow-me/rainbowkit/styles.css";
import type { ReactNode } from "react";
import { RainbowKitProvider, darkTheme, lightTheme } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { useTheme, type Theme } from "@/components/theme-provider";
import { wagmiConfig } from "@/lib/wagmi";

const queryClient = new QueryClient();
const light = lightTheme();
const dark = darkTheme();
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
        <RainbowKitProvider theme={THEMES[theme]} locale="en-US">
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
