import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { PhoneActionScreen } from "@/components/game/PhoneActionScreen";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { NightScript } from "@/components/game/NightScript";
import { SkinPackContext } from "@/lib/skinPackContext";
import { LanguageContext, type Language } from "@/lib/i18n";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneView } from "@/lib/phoneActions";
import "@/index.css";

const players: PhoneView["players"] = [
  { id: "source", name: "Source", seat_position: 0, dead: false, redX: false, selectable: false, marker: "werewolf" },
  { id: "ghost", name: "Ghost", seat_position: 1, dead: true, redX: false, selectable: true, marker: null },
  { id: "living", name: "Living", seat_position: 2, dead: false, redX: false, selectable: true, marker: null },
];
const mode = new URLSearchParams(location.search).get("case") ?? "targets";
export function Fixture() {
  const [language, setLanguage] = useState<Language>("en");
  const [coal, setCoal] = useState(true);
  const [illusion, setIllusion] = useState("none");
  const [poison, setPoison] = useState(false);
  const [dead, setDead] = useState(false);
  const [selectionMode, setSelectionMode] = useState<PhoneView["mode"]>(PHONE_MODE.SHEPHERD_COMPARE);
  const [warningNumber, setWarningNumber] = useState(0);
  const session: PhoneView = { id: "selection", mode: selectionMode, participantIds: ["source"], sourcePlayerId: "source", votes: {}, players,
    targetCount: selectionMode === PHONE_MODE.SHEPHERD_COMPARE ? 2 : 1, minTargetCount: 1 };
  return <MemoryRouter initialEntries={["/play/fixture"]}><LanguageContext.Provider value={language}>
    <SkinPackContext.Provider value={{ skinPackId: mode === "skins" ? "seasonal" : "default", setSkinPackId: () => undefined, isDeviceChoiceSaved: true }}>
      <Toaster closeButton />
      <main className="mx-auto max-w-lg space-y-4 p-4">
        <nav className="flex gap-3">{(["en", "pt", "fr"] as const).map(code => <button key={code} onClick={() => setLanguage(code)}>{code.toUpperCase()}</button>)}</nav>
        {mode === "skins" && <SkinPackSelectButton language={language} showSeasonalNotice />}
        {mode === "targets" && <>
          <button onClick={() => setSelectionMode(PHONE_MODE.SHEPHERD_COMPARE)}>Shepherd</button>
          <button onClick={() => setSelectionMode(PHONE_MODE.COLOSSUS_RETALIATION)}>Colossus</button>
          <PhoneActionScreen session={session} playerId="source" language={language} pending={false} connected onSend={() => undefined} />
        </>}
        {mode === "santa" && <>
          <button onClick={() => setCoal(value => !value)}>Change delivered outcome</button>
          <PhoneActionScreen session={{ ...session, mode: PHONE_MODE.SANTA_DELIVER, completed: true, santaReveal: { targetPlayerId: "living", effect: coal ? "coal" : "immunity_full" } }} playerId="source" language={language} pending={false} connected onSend={() => undefined} />
        </>}
        {mode === "raven" && <>
          <button onClick={() => setIllusion("none")}>No Illusion</button>
          <button onClick={() => setIllusion("evil")}>Illusion on Evil</button>
          <button onClick={() => setIllusion("good")}>Illusion on Good</button>
          <button onClick={() => setPoison(value => !value)}>Poison Raven</button>
          <button onClick={() => setDead(value => !value)}>Toggle Evil death</button>
          <NightScript activeRoles={new Set(["v03", "e01", "v01"])} roleAssignments={{ raven: "v03", evil: "e01", good: "v01" }}
            players={["raven", "evil", "good"].map((id, seat_position) => ({ id, name: id, seat_position }))}
            permanentlyDead={new Set(dead ? ["evil"] : [])} poisonedPlayerId={poison ? "raven" : null} poisonedPlayerIds={new Set(poison ? ["raven"] : [])}
            illusionPlayerId={illusion === "none" ? null : illusion} illusionPlayerIds={new Set(illusion === "none" ? [] : [illusion])}
            nightNumber={2} onEndNight={() => undefined} shamanCharges={0} onShamanChargeToggle={() => undefined} lastNightDeadPlayerIds={[]}
            foxDisabled={false} onFoxDisabledToggle={() => undefined} />
        </>}
        {mode === "warnings" && <>
          <button onClick={() => { const next = warningNumber + 1; setWarningNumber(next); toast.warning(`Feedback ${next}`, { duration: Infinity }); }}>Add warning</button>
          <button onClick={() => toast.warning("Expiring feedback", { duration: 1200 })}>Add expiring warning</button>
        </>}
      </main>
    </SkinPackContext.Provider>
  </LanguageContext.Provider></MemoryRouter>;
}
createRoot(document.getElementById("root")!).render(<Fixture />);
