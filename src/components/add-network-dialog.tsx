import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function AddNetworkDialog({ open, onReply }: { open: boolean; onReply: (ok: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onReply(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>One-time setup</DialogTitle>
          <DialogDescription>
            Hyperliquid purchases are signed on a network with ID 1337, which your wallet doesn't have yet. It is only used
            for signing and never holds funds. MetaMask may warn that the name and URL don't match its records, because
            that ID is listed as a public test network. You are switched back afterwards.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onReply(false)}>
            Cancel
          </Button>
          <Button onClick={() => onReply(true)}>Add network</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
