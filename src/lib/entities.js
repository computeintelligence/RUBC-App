/**
 * A small data layer over Supabase for the app's library, church directory,
 * events, notes and media tables.
 *
 * Row Level Security is the authority: the browser uses the signed-in user's
 * session, so a member only sees what the policies allow.
 */

export const ENTITY_TABLES = {
  Member: "members",
  Note: "notes",
  Event: "events",
  EventReminder: "event_reminders",
  DailyVerse: "daily_verses",
  HeroSlide: "hero_slides",
  Notification: "notifications",
  BibleHighlight: "bible_highlights",
  Fund: "funds",
  Transaction: "transactions",
  LibraryItem: "library_items",
  MediaItem: "media_items",
  User: "profiles",
};

const order = (query, sort) => {
  const desc = String(sort).startsWith("-");
  return query.order(desc ? String(sort).slice(1) : sort, { ascending: !desc });
};

function buildEntity(supabase, table) {
  const from = () => supabase.from(table);

  return {
    async list(options = {}) {
      const { sort, limit = 200 } = typeof options === "string" ? { sort: options } : options;
      let query = from().select("*").limit(limit);
      if (sort) query = order(query, sort);
      const { data, error } = await query;
      if (error) throw error;
      return { items: data ?? [] };
    },

    async filter(where = {}, options = {}) {
      const { sort, limit = 200 } = options;
      let query = from().select("*").limit(limit);
      for (const [key, value] of Object.entries(where)) {
        if (value === undefined) continue;
        query = Array.isArray(value) ? query.in(key, value) : value === null ? query.is(key, null) : query.eq(key, value);
      }
      if (sort) query = order(query, sort);
      const { data, error } = await query;
      if (error) throw error;
      return { items: data ?? [] };
    },

    async get(id) {
      const { data, error } = await from().select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async create(values) {
      const { data, error } = await from().insert(values).select().single();
      if (error) throw error;
      return data;
    },

    async update(id, patch) {
      const { data, error } = await from().update(patch).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },

    async delete(id) {
      const { error } = await from().delete().eq("id", id);
      if (error) throw error;
      return { ok: true };
    },

    subscribe(onChange) {
      const channel = supabase
        .channel(`public:${table}:${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, () => onChange())
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    },
  };
}

export function createEntities(supabase) {
  const entities = {};
  for (const [name, table] of Object.entries(ENTITY_TABLES)) {
    entities[name] = buildEntity(supabase, table);
  }
  return entities;
}
