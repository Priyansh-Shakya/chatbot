"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorMessage } from "@/core/api/client";
import { Switch } from "@/core/ui/switch";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { Badge, ErrorNote } from "@/core/ui/misc";
import { useMatureMode } from "./useMatureMode";

/** The 18+ switch. Lives on the browse page (and settings) so nobody has to dig for it. */
export function MatureSwitch() {
  const mature = useMatureMode();
  const router = useRouter();
  const [gateOpen, setGateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(next: boolean) {
    setError(null);
    if (!mature.signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (next && !mature.ageConfirmed) {
      setGateOpen(true);
      return;
    }
    try {
      await mature.setEnabled(next);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function confirmAndEnable() {
    setError(null);
    try {
      await mature.confirmAge();
      await mature.setEnabled(true);
      setGateOpen(false);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Badge tone="mature">18+</Badge>
        <span className="text-sm">Mature</span>
        <Switch label="Show mature content" checked={mature.enabled} onChange={onChange} disabled={mature.busy || mature.resolving} />
      </div>
      {error && !gateOpen && <p className="text-xs text-danger">{error}</p>}

      <Modal open={gateOpen} onClose={() => setGateOpen(false)} title="Mature content">
        <div className="space-y-4 text-sm">
          <p>
            Mature mode shows characters and chats meant for adults only, which may include sexual themes. Continue only if you are 18
            or older and it is legal where you live.
          </p>
          {error && <ErrorNote message={error} />}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setGateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmAndEnable} disabled={mature.busy}>
              I am 18 or older
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
