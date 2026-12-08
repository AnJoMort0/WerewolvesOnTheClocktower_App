import { Wand2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { getTranslation, type Language } from "@/lib/i18n";

export function CharacterGeneratorButton({ language }: { language: Language }) {
  const navigate = useNavigate();
  const text = getTranslation(language).ui.characterGenerator;

  return (
    <Button
      type="button"
      variant="secondary"
      onClick={() => {
        window.localStorage.setItem("preferred_language", language);
        navigate(`/characters?lang=${language}`);
      }}
      className="min-h-12 px-5 font-display text-base"
    >
      <Wand2 aria-hidden="true" className="h-4 w-4 text-gold" />
      {text.open}
    </Button>
  );
}
