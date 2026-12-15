import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Connections = { mcpUrl: string; connections: { id: string; name: string; createdAt: number }[] };

export const Connect = () => {
  const [data, setData] = useState<Connections | null>(null);
  const [copied, setCopied] = useState(false);
  const load = () => api<Connections>("/api/connections").then(setData);
  useEffect(() => {
    void load();
  }, []);

  const copy = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(data.mcpUrl);
    setCopied(true);
  };
  const disconnect = async (id: string) => {
    await api("/api/connections/revoke", { body: { id } });
    await load();
  };

  if (!data) return <p>Loading…</p>;
  return (
    <section className="flex flex-col gap-4">
      <div className="rounded-lg bg-white p-4 shadow-sm">
        <h2 className="text-xl font-semibold">Connect ChatGPT, Claude and other AI apps 🤖</h2>
        <p className="mt-2 text-sm text-slate-600">
          Add this address as a custom MCP connector in your AI app. When it asks, sign in and press Allow. It can only <strong>read</strong> your results.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="rounded bg-slate-100 px-2 py-1 text-sm break-all">{data.mcpUrl}</code>
          <button type="button" onClick={copy} className="rounded-lg border border-slate-300 px-3 py-1 text-sm">{copied ? "Copied ✓" : "Copy"}</button>
        </div>
      </div>
      <div className="rounded-lg bg-white p-4 shadow-sm">
        <h3 className="font-semibold">Connected apps</h3>
        {data.connections.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Nothing connected yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {data.connections.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span>{c.name}</span>
                <button type="button" onClick={() => disconnect(c.id)} className="rounded border border-red-300 px-2 py-1 text-red-700">Disconnect</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
