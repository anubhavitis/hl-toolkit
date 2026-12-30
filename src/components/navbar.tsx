import { Wrench } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { WalletButton } from "@/components/wallet-button";

export function Navbar() {
  return (
    <nav className="fixed inset-x-0 top-0 z-40 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-5 py-3">
        <span className="flex min-w-0 items-center gap-2.5 font-semibold">
          <Wrench className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate">HL ToolKit</span>
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <WalletButton />
        </div>
      </div>
    </nav>
  );
}
