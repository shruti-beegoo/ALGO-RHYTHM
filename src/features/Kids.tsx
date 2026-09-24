import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Sprout, Heart, Wallet, PiggyBank, Plus } from "lucide-react";
import { completion } from "../engine";
import { money, type Goal } from "../types";
import { NumberField, Panel, SectionTitle } from "../ui";
import "./Kids.css";
const storageKey = "trustline-kids-wish";
function readWish() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (
      value &&
      typeof value.name === "string" &&
      value.name.trim() &&
      value.name.length <= 60 &&
      ["target", "saved", "allowance", "savePct", "sharePct"].every(
        (k) =>
          typeof value[k] === "number" &&
          Number.isFinite(value[k]) &&
          value[k] >= 0 &&
          value[k] <= 1e9,
      ) &&
      value.target > 0 &&
      value.savePct + value.sharePct <= 100
    )
      return value;
  } catch {
    /* Storage may be unavailable. The practice screen still works. */
  }
  return null;
}
export default function Kids() {
  const [initial] = useState(readWish);
  const [editing, setEditing] = useState(false);
  const [listing, setListing] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftPrice, setDraftPrice] = useState(0);
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState(false);
  const wishInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initial?.name ?? "My new bicycle"),
    [target, setTarget] = useState(initial?.target ?? 6000),
    [saved, setSaved] = useState(initial?.saved ?? 1500),
    [allowance, setAllowance] = useState(initial?.allowance ?? 300),
    [savePct, setSavePct] = useState(initial?.savePct ?? 60),
    [sharePct, setSharePct] = useState(initial?.sharePct ?? 10);
  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ name, target, saved, allowance, savePct, sharePct }),
      );
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [name, target, saved, allowance, savePct, sharePct]);
  useEffect(() => {
    if (editing) wishInput.current?.focus();
  }, [editing]);
  function openWish() {
    setDraftName("");
    setDraftPrice(0);
    setListing("");
    setNotice("");
    setEditing(true);
  }
  function extract() {
    const prices = [
      ...listing.matchAll(/(?:Rs\.?|MUR)\s*([\d,]+(?:\.\d{1,2})?)/gi),
    ];
    setDraftName(
      (listing.split("\n").find((line) => line.trim()) || "")
        .trim()
        .slice(0, 60),
    );
    setDraftPrice(
      prices.length === 1 ? Number(prices[0][1].replaceAll(",", "")) : 0,
    );
    setNotice(
      prices.length === 1
        ? "Check the name and price before adding your wish."
        : prices.length > 1
          ? "There is more than one price. Enter the full price of your wish below."
          : "We couldn't find a price. Enter it below.",
    );
  }
  const weeklySave = (allowance * savePct) / 100,
    weeklyShare = (allowance * sharePct) / 100,
    weeklySpend = Math.max(0, allowance - weeklySave - weeklyShare);
  const goal: Goal = {
    id: "kids",
    name,
    category: "Other",
    target,
    saved,
    months: 12,
    priority: 1,
    extras: 0,
    annualRate: 0,
  };
  const months = completion(goal, (weeklySave * 52) / 12);
  return (
    <div className="kids-page">
      <div className="welcome">
        <div>
          <span className="eyebrow">LITTLE SAVERS. BIG DREAMS.</span>
          <h1>
            A little wish. A bright future<span>.</span>
          </h1>
          <p>Choose something you love. Make a little room for it each week.</p>
        </div>
        <button className="primary" onClick={openWish}>
          <Plus size={17} /> Add my wish
        </button>
      </div>
      <div className="hero-grid">
        <section className="vision-card kids-adventure">
          <div className="hero-copy">
            <span className="pill light">
              <span className="live-dot" /> MY SAVINGS ADVENTURE
            </span>
            <h2>
              Big dreams start
              <br />
              with small steps.
            </h2>
            <p>
              A bicycle, a book, a new adventure.
              <br />
              What will you save for?
            </p>
            <button onClick={openWish}>
              Choose my wish <Plus size={17} />
            </button>
          </div>
          <div className="kids-adventure-art" aria-hidden="true">
            <span className="kids-coin kids-coin-one">Rs</span>
            <span className="kids-coin kids-coin-two">Rs</span>
            <span className="kids-star kids-star-one">✦</span>
            <span className="kids-star kids-star-two">✦</span>
            <div className="kids-piggy">
              <PiggyBank />
            </div>
          </div>
        </section>
        <Panel className="health-card">
          <div className="card-top">
            <span className="eyebrow">MY WEEKLY SAVINGS</span>
            <PiggyBank size={18} />
          </div>
          <div className="big-money">
            {money(weeklySave)}
            <span>/ week</span>
          </div>
          <p>Little steps towards {name || "my wish"}</p>
          <div className="capacity-bar">
            <span
              style={{ width: Math.min(100, (saved / target) * 100) + "%" }}
            />
          </div>
          <div className="health-row">
            <span>Already in my jar</span>
            <strong>{money(saved)}</strong>
          </div>
          <div className="health-row">
            <span>Still to save</span>
            <strong>{money(Math.max(0, target - saved))}</strong>
          </div>
        </Panel>
      </div>
      <p className="muted" role="status">
        {storageError
          ? "Your wish works here, but this browser couldn't save it. Keep this page open."
          : "Saved on this browser. A separate practice space. Your family's financial plan stays unchanged."}
      </p>
      {editing && (
        <Panel>
          <SectionTitle
            title="Add my wish"
            description="Type a name and price, or paste a listing to get started."
          />
          <details>
            <summary>Have a listing? Paste it here</summary>
            <label className="field">
              <span>Paste a listing</span>
              <textarea
                rows={3}
                maxLength={10000}
                value={listing}
                onChange={(e) => setListing(e.target.value)}
                placeholder={"My new bicycle\nRs 6,000"}
                style={{ width: "100%", padding: 12, font: "inherit" }}
              />
            </label>
            <button
              className="secondary"
              disabled={!listing.trim()}
              onClick={extract}
            >
              Find name and price
            </button>
          </details>
          {notice && <p role="status">{notice}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                !draftName.trim() ||
                !Number.isFinite(draftPrice) ||
                draftPrice <= 0 ||
                draftPrice > 1e9
              )
                return;
              setName(draftName.trim());
              setTarget(draftPrice);
              setSaved(0);
              setEditing(false);
            }}
          >
            <label className="field">
              <span>Wish name</span>
              <input
                ref={wishInput}
                required
                maxLength={60}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
              />
            </label>
            <NumberField
              label="Wish price (Rs)"
              min={1}
              value={draftPrice}
              onChange={setDraftPrice}
            />
            <p className="muted">
              Check the full price with an adult. A new wish starts with an
              empty jar and replaces your current practice wish.
            </p>
            <button
              className="primary"
              disabled={!draftName.trim() || draftPrice <= 0}
            >
              Save my wish
            </button>{" "}
            <button
              type="button"
              className="secondary"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </form>
        </Panel>
      )}
      <div className="two-col">
        <Panel>
          <h3 style={{ marginBottom: 24 }}>What would you love to save for?</h3>
          <label className="field">
            <span>My dream</span>
            <input
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <NumberField
            label="It costs (Rs)"
            min={1}
            value={target}
            onChange={(v) => setTarget(Math.max(1, v))}
          />
          <NumberField
            label="I've already saved (Rs)"
            value={saved}
            onChange={(v) => setSaved(Math.max(0, v))}
          />
          <NumberField
            label="My weekly pocket money (Rs)"
            value={allowance}
            onChange={(v) => setAllowance(Math.max(0, v))}
          />
          <div className="range-label">
            <span>Save for my dream</span>
            <strong>{savePct}%</strong>
          </div>
          <input
            aria-label="Percentage to save"
            type="range"
            min={0}
            max={100 - sharePct}
            step={5}
            value={savePct}
            onChange={(e) => setSavePct(+e.target.value)}
          />
          <div className="range-label">
            <span>Share with others</span>
            <strong>{sharePct}%</strong>
          </div>
          <input
            aria-label="Percentage to share"
            type="range"
            min={0}
            max={100 - savePct}
            step={5}
            value={sharePct}
            onChange={(e) => setSharePct(+e.target.value)}
          />
        </Panel>
        <Panel>
          <span className="eyebrow" style={{ justifyContent: "center" }}>
            MY DREAM JAR
          </span>
          <h2 style={{ textAlign: "center", marginTop: 12 }}>
            {name || "My next adventure"}
          </h2>
          <div
            className="kids-jar"
            style={
              {
                "--fill":
                  Math.min(100, (saved / Math.max(1, target)) * 100) + "%",
              } as CSSProperties
            }
          >
            <strong>
              {Math.min(100, Math.round((saved / Math.max(1, target)) * 100))}%
            </strong>
          </div>
          <div className="checkpoints kids-pocket-money">
            {[
              [PiggyBank, "Save", weeklySave],
              [Wallet, "Spend", weeklySpend],
              [Heart, "Share", weeklyShare],
            ].map(([Icon, label, value]) => {
              const I = Icon as typeof Sprout;
              return (
                <div className="checkpoint" key={label as string}>
                  <I size={20} />
                  <small style={{ display: "block", marginTop: 8 }}>
                    {label as string}
                  </small>
                  <strong>{money(value as number)}</strong>
                  <small>each week</small>
                </div>
              );
            })}
          </div>
          <div className="chat-answer">
            {saved >= target
              ? "You filled your dream jar! Time to celebrate your patience."
              : months === null
                ? "Even a small amount saved regularly is a start. Move a little pocket money to Save to find a path."
                : "Keep saving " +
                  money(weeklySave) +
                  " a week and you could get there in about " +
                  months +
                  " months. Every little step counts!"}
          </div>
          <p className="muted" style={{ marginTop: 18 }}>
            Uses the same goal engine. Weekly pocket money is converted using 52
            weeks ÷ 12 months. No price growth or interest is assumed.
          </p>
        </Panel>
      </div>
    </div>
  );
}
