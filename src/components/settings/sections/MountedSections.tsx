"use client";
import { ConnectedAppsSection } from "./ConnectedAppsSection";
import { SecuritySection } from "./SecuritySection";
import { SectionPage } from "../SettingsShell";

/**
 * Pages for the sections other tracks own: the Auth track builds <SecuritySection/>, the AI track
 * <ConnectedAppsSection/>. This file only gives them the settings chrome (title, back button).
 */
export function SecurityPage() {
  return (
    <SectionPage id="security">
      <SecuritySection />
    </SectionPage>
  );
}

export function ConnectedAppsPage() {
  return (
    <SectionPage id="apps">
      <ConnectedAppsSection />
    </SectionPage>
  );
}
