import { useCallback, useEffect, useState } from "react";
import { supabaseData } from "@/api/supabaseClient";

// Loads one page of an entity list, with loading/error state and optional live updates.
export function useList(entityName, query = {}, options = {}) {
  const { sort = "-created_date", limit = 200, realtime = false } = options;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const key = JSON.stringify(query);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await supabaseData.entities[entityName].filter(JSON.parse(key), { sort, limit });
      setItems(page.items || []);
    } catch (err) {
      setError(err?.message || "Could not load this list.");
    } finally {
      setLoading(false);
    }
  }, [entityName, key, sort, limit]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!realtime) return undefined;
    return supabaseData.entities[entityName].subscribe(() => load());
  }, [entityName, realtime, load]);

  return { items, loading, error, reload: load, setItems };
}

export default useList;