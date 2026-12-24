import { useStorageValue } from "@/entrypoints/hooks/useStorage.ts";
import { useOptionalAccess } from "@/entrypoints/hooks/useOptionalAccess.ts";
import { Platforms } from "@/entrypoints/enums/platforms.ts";
import { activeProblem, HealthProblem, healthKey, PlatformHealth } from "@/entrypoints/utils/health.ts";
import { enabledStores } from "@/entrypoints/utils/platformToggles.ts";

export interface CheckProblem {
    platform: Platforms;
    problem: HealthProblem;
}

// The stores whose list check has a problem to show, by the rule of the store rows' warnings.
export function useCheckProblems(): CheckProblem[] {
    const steamCheck = useStorageValue<boolean>("steamCheck");
    const epicCheck = useStorageValue<boolean>("epicCheck");
    const gogCheck = useStorageValue<boolean>("gogCheck");
    const indieGalaCheck = useStorageValue<boolean>("indieGalaCheck");
    const primeGamingCheck = useStorageValue<boolean>("primeGamingCheck");
    const {granted} = useOptionalAccess();
    const health: Record<Platforms, PlatformHealth | null> = {
        [Platforms.Steam]: useStorageValue<PlatformHealth>(healthKey(Platforms.Steam)),
        [Platforms.Epic]: useStorageValue<PlatformHealth>(healthKey(Platforms.Epic)),
        [Platforms.GOG]: useStorageValue<PlatformHealth>(healthKey(Platforms.GOG)),
        [Platforms.IndieGala]: useStorageValue<PlatformHealth>(healthKey(Platforms.IndieGala)),
        [Platforms.PrimeGaming]: useStorageValue<PlatformHealth>(healthKey(Platforms.PrimeGaming)),
    };
    return enabledStores({steamCheck, epicCheck, gogCheck, indieGalaCheck, primeGamingCheck}, granted).flatMap((platform) => {
        const error = activeProblem(health[platform]);
        return error ? [{ platform, problem: error.problem }] : [];
    });
}
