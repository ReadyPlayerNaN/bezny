import type { EditorialRecord } from "./editorial-records.js";

export const contributorSeeds: EditorialRecord[] = [
  {
    body: "Managing editor. Owns release briefs, checks source attribution, and signs off on corrections before publication.",
    id: "1",
    published: true,
    title: "Maya Chen",
  },
  {
    body: "Audience editor. Coordinates the newsroom events calendar and reviews accessibility information with venues.",
    id: "2",
    published: true,
    title: "Lina Haddad",
  },
  {
    body: "Translation editor. Reviews Czech copy and preserves attribution when stories are adapted for local audiences.",
    id: "3",
    published: true,
    title: "Tomáš Novák",
  },
  {
    body: "Contributing reporter. Covers community partnerships and follows up with local organizers on outstanding story pitches.",
    id: "4",
    published: false,
    title: "Sam Rivera",
  },
];
export const sectionSeeds: EditorialRecord[] = [
  {
    body: "Product announcements, change logs and release briefs. Check that draft dates have been confirmed before moving a story to published.",
    id: "1",
    published: true,
    title: "Releases",
  },
  {
    body: "Editorial checklists and internal processes. Verify links and review ownership when a policy changes.",
    id: "2",
    published: true,
    title: "Newsroom guides",
  },
  {
    body: "An unassigned desk for upcoming community events. Assign a contributor and link a venue information page when creating the first story.",
    id: "3",
    published: false,
    title: "Events desk",
  },
];
