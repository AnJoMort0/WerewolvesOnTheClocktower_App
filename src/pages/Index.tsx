import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, Crown, BookOpen, Download, QrCode, Languages } from "lucide-react";
import { CharacterGeneratorButton } from "@/components/game/CharacterGeneratorButton";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import villagerIcon from "@/assets/display/icons/villager.webp";
import { SUPPORTED_LANGUAGES, coerceLanguage, getToast, getTranslation, t, type Language } from "@/lib/i18n";
import { toast } from "sonner";
import { usePwaInstallPrompt } from "@/lib/pwaInstall";
import { getLanConfig, lanText, unlockLanHost, prepareLanStorage } from "@/lib/lanMode";
import { RoomQrScannerModal } from "@/components/RoomQrScannerModal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const generateRoomCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

const MAX_ROOM_CODE_ATTEMPTS = 8;

const Index = () => {
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState("");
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

  const createRoom = async () => {
    if (loading) return;
    setLoading(true);
    localStorage.setItem("preferred_language", language);

    for (let attempt = 0; attempt < MAX_ROOM_CODE_ATTEMPTS; attempt += 1) {
      const code = generateRoomCode();
      const { data, error } = await supabase
        .from("rooms")
        .insert({ code, language })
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
    if (joinCode.trim().length >= 4) {
      navigate(`/join/${joinCode.trim().toUpperCase()}`);
    }
  };
  const recoverGM = async () => {
    if (loading || (lan && !lanHost) || joinCode.trim().length < 4) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from("rooms").select("id").eq("code", joinCode.trim().toUpperCase()).maybeSingle();
      if (error) throw error;
      if (data) navigate(`/gm/${data.id}`);
      else toast.error(t("roomNotFound", language));
    } catch {
      toast.error(t("roomLoadError", language));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="w-full max-w-md text-center space-y-10"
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
          <p className="text-muted-foreground/40 text-xs font-body">
            por AnJoMorto e L_PT_1463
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
          <div className="space-y-2 text-left">
            <label htmlFor="home-language" className="font-display text-xs tracking-widest uppercase text-muted-foreground">
              {t("language", language)}
            </label>
            <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
              <SelectTrigger id="home-language" className="h-12 bg-secondary border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <SelectItem key={l.code} value={l.code}>
                    <span className="inline-flex items-center gap-2"><Languages aria-hidden="true" className="h-4 w-4" />{l.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {lan && !lanHost && (
            <div className="space-y-2">
              <Input type="password" inputMode="numeric" value={hostPin} onChange={event => setHostPin(event.target.value)} placeholder={lanText[language].pin} aria-label={lanText[language].pin} />
              <Button variant="secondary" className="w-full" onClick={async () => {
                if (await unlockLanHost(hostPin)) { await prepareLanStorage(); setLanHost(true); }
                else toast.error(lanText[language].error);
              }}>{lanText[language].unlock}</Button>
            </div>
          )}
          <Button
            onClick={createRoom}
            disabled={loading || (!!lan && !lanHost)}
            className="w-full h-14 text-lg font-display tracking-wider bg-primary hover:bg-blood-glow glow-blood transition-all duration-300"
          >
            <Crown className="mr-2 h-5 w-5" />
            {lan ? lanText[language].start : t("createRoom", language)}
          </Button>

          <div className="-mt-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <CharacterGeneratorButton language={language} />
              <SkinPackSelectButton
                language={language}
                contentAlign="center"
                className="h-8 w-9 border-transparent bg-transparent shadow-none text-muted-foreground hover:bg-accent hover:text-foreground"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  localStorage.setItem("preferred_language", language);
                  navigate(`/rulebook?lang=${language}`);
                }}
                className="h-8 px-3 text-xs text-muted-foreground hover:text-foreground"
              >
                <BookOpen className="mr-2 h-3.5 w-3.5" />
                {t("rulebook", language)}
              </Button>
              {!isInstalled && !lan && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    const outcome = await install();
                    if (outcome === "unavailable") {
                      toast.info(t("installAppUnavailable", language));
                    }
                  }}
                  className="h-8 px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Download className="mr-2 h-3.5 w-3.5" />
                  {t("installApp", language)}
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-muted-foreground text-sm font-display tracking-widest uppercase">{t("orJoin", language)}</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form className="flex gap-3" onSubmit={(event) => { event.preventDefault(); joinRoom(); }}>
            <Input
              aria-label={t("roomCode", language)}
              placeholder={t("roomCode", language)}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={6}
              className="h-14 text-center text-xl font-display tracking-[0.3em] bg-secondary border-border placeholder:text-muted-foreground/50 placeholder:tracking-normal placeholder:text-base"
            />
            <Button
              type="submit"
              disabled={joinCode.trim().length < 4}
              variant="secondary"
              className="h-14 px-6"
              aria-label={getTranslation(language).ui.actions.enter}
              title={getTranslation(language).ui.actions.enter}
            >
              <Users className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              onClick={() => setQrScannerOpen(true)}
              variant="secondary"
              className="h-14 px-4"
              aria-label={t("scanQr", language)}
              title={t("scanQr", language)}
            >
              <QrCode className="h-5 w-5" />
            </Button>
          </form>
          {(!lan || lanHost) && <Button type="button" variant="ghost" className="w-full -mt-2"
            disabled={loading || joinCode.trim().length < 4} onClick={() => void recoverGM()}>
            {getTranslation(language).ui.gmRoom.recoverGM}
          </Button>}
        </motion.div>
      </motion.div>
      <RoomQrScannerModal open={qrScannerOpen} language={language} onClose={() => setQrScannerOpen(false)}
        onScanned={(destination) => {
          setQrScannerOpen(false);
          const target = new URL(destination.href);
          if (target.origin === window.location.origin) navigate(`/join/${destination.code}`);
          else window.location.assign(destination.href);
        }} />
    </div>
  );
};

export default Index;
