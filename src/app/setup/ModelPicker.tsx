"use client";

import { useEffect, useState } from "react";
import { modelBase, modelIds } from "@/lib/model-discovery";
import { debounce } from "@/lib/throttle";
import { discoverSetupModels } from "./model-actions";

export function ModelPicker({ provider, url, value, change, field }: { provider: string; url: string; value: string; change: (value: string) => void; field: string }) {
  const [result, setResult] = useState<{ key: string; models: string[]; error?: string }>();
  const key = `${provider}\n${url}`;
  const valid = !!modelBase(url);
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    const base = modelBase(url);
    if (!base) return;
    let cancelled = false;
    const abort = new AbortController();
    const run = debounce(async () => {
      try {
        let result = await discoverSetupModels({ provider, url });
        if (cancelled) return;
        if (result.browser) {
          const response = await fetch(`${base.href}/models`, { credentials: "omit", redirect: "error", signal: AbortSignal.any([abort.signal, AbortSignal.timeout(5000)]) });
          if (!response.ok) throw new Error();
          result = { models: modelIds(await response.json()) };
        }
        if (!cancelled) setResult({ key, models: result.models ?? [], error: result.error });
      } catch {
        // Issue #8: a hosted server cannot reach a model on this computer, and the browser check needs CORS.
        const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
        const error = local
          ? `Couldn't reach ${base.host} from this page. A hosted Orqestra server cannot use AI running on your computer; use the desktop app or a hosted AI service. To list models here, allow this site in the model server (for Ollama: OLLAMA_ORIGINS=${window.location.origin}).`
          : "Couldn't list models. You can still enter a model ID manually.";
        if (!cancelled) setResult({ key, models: [], error });
      }
    }, 400);
    run();
    return () => { cancelled = true; run.cancel(); abort.abort(); };
  }, [key, provider, url]);

  return <>
    <input id="aiModel" list="available-models" maxLength={150} className={field} value={value} onChange={(e) => change(e.target.value)} placeholder="Choose or type a model ID" aria-describedby="model-discovery-status" />
    <datalist id="available-models">{current?.models.map((id) => <option key={id} value={id} />)}</datalist>
    <p id="model-discovery-status" role="status" className="mt-1 text-xs text-muted">
      {!valid ? "Enter the service URL to find models." : !current ? "Looking for models…" : current.error ?? (current.models.length ? `${current.models.length} models found. Select one or type a model ID.` : "No models returned. Enter a model ID manually.")}
    </p>
    {current?.models.length ? <select aria-label="Available AI models" className={`${field} mt-2`} value={current.models.includes(value) ? value : ""} onChange={(e) => change(e.target.value)}>
      <option value="">Choose a discovered model</option>
      {current.models.map((id) => <option key={id} value={id}>{id}</option>)}
    </select> : null}
  </>;
}
