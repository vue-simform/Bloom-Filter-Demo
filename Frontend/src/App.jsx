import { useEffect, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const BUCKETS = 400;

// Same rule as the backend: 3-20 characters, letters, numbers, underscore.
const USERNAME_RULE = /^[a-z0-9_]{3,20}$/;
const RULE_HINT = "3-20 characters: letters, numbers or underscore only";

export default function App() {
  const [username, setUsername] = useState("");
  const [bitMap, setBitMap] = useState(null); // { m, buckets, counts }
  const [result, setResult] = useState(null); // { type, title, detail, bloom }
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadStats = async () => {
    try {
      const res = await fetch(`${API}/stats`);
      setStats(await res.json());
      const bitsRes = await fetch(`${API}/bits?buckets=${BUCKETS}`);
      setBitMap(await bitsRes.json());
      setError("");
    } catch {
      setError("Cannot reach the backend. Is it running on port 5000?");
    }
  };

  const normalized = username.trim().toLowerCase();
  const valid = USERNAME_RULE.test(normalized);
  const showHint = normalized.length > 0 && !valid;

  useEffect(() => {
    loadStats();
  }, []);

  // Register = check first, then save. The backend does both in one call.
  const register = async () => {
    const name = username.trim();
    if (!valid) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: name }),
      });
      const data = await res.json();
      if (res.status === 400) throw new Error(data.message);

      let view;
      if (res.ok && data.source === "bloom") {
        view = {
          type: "success",
          title: `Registered "${data.username}"`,
          detail: "Bloom filter found a 0 bit, so the name was definitely new. Saved without querying the database.",
        };
      } else if (res.ok) {
        view = {
          type: "warning",
          title: `Registered "${data.username}"`,
          detail: "All bits were 1 (false positive), so the database was checked and the name was actually free. Saved.",
        };
      } else if (res.status === 409) {
        view = {
          type: "danger",
          title: `"${data.username}" is taken`,
          detail: "All bits were 1, so the database was checked and it confirmed the name exists.",
        };
      } else {
        throw new Error(data.message);
      }
      setResult({ ...view, bloom: data.bloom });
      setError("");
    } catch (err) {
      setError(err.message || "Cannot reach the backend. Is it running on port 5000?");
    } finally {
      setLoading(false);
      loadStats();
    }
  };

  const onKey = (e) => e.key === "Enter" && register();

  return (
    <div className="page">
      <header>
        <h1>Bloom Filter</h1>
        <p>Username availability checker. A Bloom filter answers first and MongoDB is only asked when needed.</p>
      </header>

      <div className="layout">
      {stats && (
        <section className="card wide statsbar">
          <div className="grid">
            <Stat label="Total checks" value={stats.totalChecks} />
            <Stat label="DB queries saved" value={stats.dbHitsSaved} accent="green" />
            <Stat label="DB queries made" value={stats.dbHits} />
            <Stat label="False positives" value={stats.falsePositives} accent="amber" />
            <Stat label="Items in filter" value={stats.itemsAdded} />
            <Stat label="Bits set" value={`${stats.fillPercent}%`} />
          </div>
          <p className="muted">
            Filter size: {stats.filterBits.toLocaleString()} bits, {stats.hashesPerItem} positions per username
          </p>
        </section>
      )}
      <section className="card">
        <div className="row">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={onKey}
            placeholder="Enter a username"
            autoFocus
          />
          <button onClick={register} disabled={loading || !valid}>Register</button>
        </div>
        {showHint && <div className="hint">{RULE_HINT}</div>}

        {error && <div className="banner danger">{error}</div>}

        {result && (
          <div className={`banner ${result.type}`}>
            <strong>{result.title}</strong>
            <span>{result.detail}</span>
          </div>
        )}

        {result?.bloom && (
          <div className="bits">
            <h3>Bit positions checked</h3>
            <div className="chips">
              {result.bloom.map((b) => (
                <span key={b.position} className={`chip ${b.bit ? "one" : "zero"}`}>
                  #{b.position} = {b.bit}
                </span>
              ))}
            </div>
            <small>Any 0 means "definitely not in the set". All 1s means "probably in the set".</small>
          </div>
        )}
      </section>

      {bitMap && (
        <section className="card">
          <h3>Bit array</h3>
          <BitMap bitMap={bitMap} checked={result?.bloom} />
          <p className="muted">
            All {bitMap.m.toLocaleString()} bits, drawn as {bitMap.buckets} cells. Darker means more bits set.
            {result?.bloom && " Outlined cells hold the positions just checked."}
          </p>
        </section>
      )}

      </div>
    </div>
  );
}

// Draws the bit array as a grid. Each cell covers m / buckets bits; shade = how many are set.
function BitMap({ bitMap, checked }) {
  const { m, buckets, counts } = bitMap;
  const perCell = m / buckets;
  const highlighted = new Map();
  (checked || []).forEach((b) => highlighted.set(Math.floor((b.position * buckets) / m), b.bit));
  const max = Math.max(1, ...counts);

  return (
    <div className="bitmap">
      {counts.map((c, i) => {
        const hit = highlighted.has(i);
        const shade = c === 0 ? 0 : 0.25 + 0.75 * (c / max);
        return (
          <span
            key={i}
            className={`cell ${hit ? (highlighted.get(i) ? "hit-one" : "hit-zero") : ""}`}
            style={{ background: c ? `rgba(37, 99, 235, ${shade})` : undefined }}
            title={`bits ${Math.floor(i * perCell)}-${Math.floor((i + 1) * perCell) - 1}: ${c} set`}
          />
        );
      })}
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className={`stat ${accent || ""}`}>
      <div className="value">{value}</div>
      <div className="label">{label}</div>
    </div>
  );
}
