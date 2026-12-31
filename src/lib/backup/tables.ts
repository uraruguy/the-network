/**
 * Everything the owner wrote or built up, in insert (dependency) order. Left out on purpose:
 * sign-in and connection secrets (passkeys, recovery codes, tokens, API keys: set them up again
 * after a restore), push subscriptions, the audit log and the world cities.
 */
export const BACKUP_TABLES = [
  "locations",
  "categories",
  "people",
  "notes",
  "note_mentions",
  "reminders",
  "reminder_completions",
  "person_categories",
  "tags",
  "person_tags",
  "activities",
  "person_activities",
  "lists",
  "person_lists",
  "chat_threads",
  "chat_messages",
  "inbox_items",
  "import_jobs",
  "import_items",
  "import_people",
  "import_mentions",
  "import_commit_log",
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];
export type Row = Record<string, unknown>;
