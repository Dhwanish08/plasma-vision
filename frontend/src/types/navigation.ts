export type SectionId = "overview" | "chamber" | "telemetry" | "events";

export interface NavigationItem {
  id: SectionId;
  label: string;
  code: string;
  description: string;
}
