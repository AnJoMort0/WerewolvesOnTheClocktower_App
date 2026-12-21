import { generateRoomCode, isRoomClosed, successorRoom } from "@/lib/roomClosure";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LogIn, Baby, Crown, BookOpen, Download, QrCode, Languages, Monitor } from "lucide-react";
import { CharacterGeneratorButton } from "@/components/game/CharacterGeneratorButton";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import villagerIcon from "@/assets/display/icons/villager.webp";
import { SUPPORTED_LANGUAGES, coerceLanguage, getToast, getTranslation, t, type Language } from "@/lib/i18n";
import { toast } from "sonner";
import { usePwaInstallPrompt } from "@/lib/pwaInstall";
import { getLanConfig, lanText, unlockLanHost, prepareLanStorage } from "@/lib/lanMode";
import { RoomQrScannerModal } from "@/components/RoomQrScannerModal";
import { parseRoomQrDestination } from "@/lib/roomQr";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";

const MAX_ROOM_CODE_ATTEMPTS = 8;

const Index = () => {
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState("");
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const validCode = parseRoomQrDestination(joinCode, window.location.origin) !== null;
  const [loading, setLoading] = useState(false);
  const [hostPin, setHostPin] = useState("");
  const [lanHost, setLanHost] = useState(getLanConfig()?.host ?? false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const lan = getLanConfig();
  const [language, setLanguage] = useState<Language>(() => {
    const stored = localStorage.getItem("preferred_language");
    return coerceLanguage(stored);
  });
  const { isInstalled, install } = usePwaInstallPrompt();

  const text = getTranslation(language).ui.home;

  const createRoom = async (beginnerMode = false) => {
    if (loading) return;
    setLoading(true);
    localStorage.setItem("preferred_language", language);

    for (let attempt = 0; attempt < MAX_ROOM_CODE_ATTEMPTS; attempt += 1) {
      const code = generateRoomCode();
      const { data, error } = await supabase
        .from("rooms")
        .insert({ code, language, ...(beginnerMode ? { phase_state: { phase: "night", number: 1, beginnerMode: true } } : {}) })
        .select()
        .single();

      if (data && !error) {
        navigate(`/gm/${data.id}`);
        setLoading(false);
        return;
      }

      if (error?.code !== "23505") {
        console.error("Failed to create room.", {
          code: error?.code,
          message: error?.message,
          details: error?.details,
          hint: error?.hint,
        });
        toast.error(getToast("genericError", language));
        setLoading(false);
        return;
      }
    }

    toast.error(getToast("genericError", language));
    setLoading(false);
  };

  const joinRoom = () => {
    if (validCode) {
      navigate(`/join/${joinCode.trim().toUpperCase()}`);
    }
  };
  const recoverGM = async () => {
    if (loading || (lan && !lanHost) || !validCode) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from("rooms").select("id, game_over_state").eq("code", joinCode.trim().toUpperCase()).maybeSingle();
      if (error) throw error;
      const successor = successorRoom(data?.game_over_state);
      if (successor) navigate("/gm/" + successor);
      else if (data && isRoomClosed(data.game_over_state)) toast.error(t("roomClosed", language));
      else if (data) navigate(`/gm/${data.id}`);
      else toast.error(t("roomNotFound", language));
    } catch {
      toast.error(t("roomLoadError", language));
    } finally {
      setLoading(false);
    }
  };
  const openDisplay = async () => {
    if (loading || !validCode) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from("rooms").select("id,game_over_state").eq("code", joinCode.trim().toUpperCase()).maybeSingle();
      if (error) throw error;
      if (data) navigate(`/display/${data.id}`);
      else toast.error(t("roomNotFound", language));
    } catch { toast.error(t("roomLoadError", language)); }
    finally { setLoading(false); }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-8 sm:py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="w-full max-w-md text-center space-y-6 sm:space-y-8"
      >
        <div className="space-y-3">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            <img src={villagerIcon} alt="" className="mx-auto h-12 w-12 opacity-60" />
          </motion.div>
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-wide text-gradient-blood">
            {t("appTitle", language)}
          </h1>
          <p className="text-muted-foreground text-xs font-body">
            {t("byline", language)}
          </p>
          <p className="text-muted-foreground text-lg">
            {t("appTagline", language)}
          </p>
          {lan && <p className="text-xs text-amber-300/80">{lanText[language].mode}</p>}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="space-y-6"
        >
          {lan && !lanHost && (
            <div className="space-y-2">
              <Input type="password" inputMode="numeric" value={hostPin} onChange={event => setHostPin(event.target.value)} placeholder={lanText[language].pin} aria-label={lanText[language].pin} />
              <Button variant="secondary" className="w-full" onClick={async () => {
                if (await unlockLanHost(hostPin)) { await prepareLanStorage(); setLanHost(true); }
                else toast.error(lanText[language].error);
              }}>{lanText[language].unlock}</Button>
            </div>
          )}
          <div className="space-y-1">
            <Button
              onClick={() => void createRoom()}
              disabled={loading || (!!lan && !lanHost)}
              className="w-full h-14 text-lg font-display tracking-wider bg-primary hover:bg-blood-glow glow-blood transition-all duration-300"
            >
              <Crown className="mr-2 h-5 w-5" />
              {lan ? lanText[language].start : t("createRoom", language)}
            </Button>

            <Button type="button" variant="ghost" size="sm" onClick={() => void createRoom(true)}
              disabled={loading || (!!lan && !lanHost)} className="min-h-10 px-3 font-display text-muted-foreground hover:text-foreground">
              <Baby aria-hidden="true" />{text.createBeginnerRoom}
            </Button>
          </div>

          <form className="flex min-w-0 items-center gap-2" onSubmit={(event) => { event.preventDefault(); joinRoom(); }}>
            <Input
              id="home-room-code"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              aria-label={t("roomCode", language)}
              placeholder={t("roomCode", language)}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={6}
              className="min-w-0 h-12 flex-1 text-center text-lg font-display tracking-[0.15em] bg-secondary border-border placeholder:text-muted-foreground placeholder:tracking-normal placeholder:text-sm"
            />
            <Button
              type="submit"
              disabled={!validCode}
              variant="secondary"
              className="h-12 min-w-24 shrink-0 border border-gold/40 px-3 font-display text-base disabled:opacity-75"
            >
              <LogIn aria-hidden="true" className="h-5 w-5" />
              {text.joinRoom}
            </Button>
            <Button
              type="button"
              onClick={() => setQrScannerOpen(true)}
              variant="ghost"
              className="h-12 w-11 shrink-0 px-0 text-muted-foreground hover:text-foreground"
              aria-label={t("scanQr", language)}
              title={t("scanQr", language)}
            >
              <QrCode className="h-5 w-5" />
            </Button>
          </form>
          {(!lan || lanHost) && validCode && <Button type="button" variant="outline" size="sm" className="border-border/60 bg-transparent text-muted-foreground"
            disabled={loading} onClick={() => setRecoveryOpen(true)}>
            {getTranslation(language).ui.gmRoom.recoverGM}
          </Button>}
          {validCode && <Button type="button" variant="outline" className="min-h-11" disabled={loading} onClick={() => void openDisplay()}>
            <Monitor aria-hidden="true" />{getTranslation(language).ui.roomDisplay.title}
          </Button>}
          <nav className="flex flex-wrap justify-center gap-2 pt-2" aria-label={t("appTitle", language)}>
            <Select value={language} onValueChange={(value) => {
              setLanguage(value as Language);
              localStorage.setItem("preferred_language", value);
            }}>
              <SelectTrigger aria-label={t("language", language)} className="min-h-11 w-auto gap-2 bg-secondary px-3">
                <Languages aria-hidden="true" className="h-4 w-4" /><span>{t("language", language)}</span>
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_LANGUAGES.map((item) => <SelectItem key={item.code} value={item.code}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <SkinPackSelectButton language={language} showLabel contentAlign="center" className="min-h-11 h-auto w-auto gap-2 px-3" />
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => {
              localStorage.setItem("preferred_language", language);
              navigate(`/rulebook?lang=${language}`);
            }}><BookOpen aria-hidden="true" />{t("rulebook", language)}</Button>
          </nav>
          <section aria-labelledby="home-analog-heading" className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-gold/20" />
              <h2 id="home-analog-heading" className="font-display text-sm tracking-wide text-gold">{text.playWithoutDevices}</h2>
              <div className="h-px flex-1 bg-gold/20" />
            </div>
            <CharacterGeneratorButton language={language} />
            <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">{text.analogDescription}</p>
          </section>
          <div className="flex flex-col items-center gap-2">
            {!isInstalled && !lan && <Button type="button" variant="outline" size="sm" className="border-border/60 bg-transparent text-muted-foreground" onClick={async () => {
              if (await install() === "unavailable") toast.info(t("installAppUnavailable", language));
            }}><Download aria-hidden="true" />{t("installApp", language)}</Button>}
          </div>
        </motion.div>
      </motion.div>
      <Dialog open={recoveryOpen} onOpenChange={setRecoveryOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{getTranslation(language).ui.gmRoom.recoverGM}</DialogTitle>
            <DialogDescription>{text.recoverDescription}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" autoFocus onClick={() => setRecoveryOpen(false)}>{text.cancel}</Button>
            <Button disabled={loading} onClick={() => { setRecoveryOpen(false); void recoverGM(); }}>{getTranslation(language).ui.actions.confirm}</Button>
          </div>
        </DialogContent>
      </Dialog>
      <RoomQrScannerModal open={qrScannerOpen} language={language} onClose={() => setQrScannerOpen(false)}
        onScanned={(destination) => {
          setQrScannerOpen(false);
          const target = new URL(destination.href);
          if (target.origin === window.location.origin) navigate(`/join/${destination.code}`);
          else window.location.assign(destination.href);
        }} />
    </main>
  );
};

export default Index;
