import { useState } from "react";
import { ScanLine, Upload } from "lucide-react";
import { NumberField, Panel, SectionTitle, type FeatureProps } from "../ui";
import { api } from "../api";
export default function Capture({
  plan,
  update,
  notify,
  navigate,
  token,
}: FeatureProps) {
  const [text, setText] = useState(""),
    [name, setName] = useState(""),
    [price, setPrice] = useState(0),
    [review, setReview] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const extract = async (value: string) => {
    setBusy(true);
    setError("");
    if (!token) {
      const match = value.match(/(?:Rs\.?|MUR)\s*([\d,]+(?:\.\d{1,2})?)/i);
      setName(value.split("\n").find((line) => line.trim())?.trim().slice(0, 80) ?? "");
      setPrice(match ? Number(match[1].replaceAll(",", "")) : 0);
      setReview(true);
      setError(match ? "" : "No rupee price was found. Enter the amount manually.");
      setBusy(false);
      return;
    }
    try {
      const result = await api<{
        name: string;
        target: number | null;
        warning: string | null;
      }>("/tools/capture", token, { text: value });
      setName(result.name);
      setPrice(result.target ?? 0);
      setReview(true);
      setError(result.warning ?? "");
    } catch (e) {
      setReview(false);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <SectionTitle
        eyebrow="FROM AN IDEA TO A PLAN"
        title="Capture your next goal"
        description="Bring a listing into your plan, then confirm the details before anything is created."
      />
      <div className="notice">
        <ScanLine size={18} />
        <span>
          Text capture demo: paste a listing or upload a small .txt quotation.
          The parser recognises Rs or MUR prices. Screenshot OCR, PDF parsing
          and AI extraction are future integrations.
        </span>
      </div>
      <div className="two-col">
        <Panel>
          <label className="field">
            <span>Paste your listing or quotation</span>
            <textarea
              rows={9}
              maxLength={10000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setReview(false);
              }}
              placeholder={
                "Work laptop\nPrice: Rs 38,000\nOptional warranty available"
              }
              style={{
                font: "inherit",
                padding: 15,
                border: "1px solid #dce3d6",
                borderRadius: 8,
                resize: "vertical",
                width: "100%",
              }}
            />
          </label>
          <label className="field">
            <span>
              <Upload size={13} /> Or upload a text quotation (up to 100 KB)
            </span>
            <input
              type="file"
              accept=".txt,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (
                  file.size > 100000 ||
                  !file.name.toLowerCase().endsWith(".txt")
                ) {
                  setError("Choose a .txt file smaller than 100 KB.");
                  return;
                }
                try {
                  const value = await file.text();
                  setText(value);
                  setReview(false);
                  setError("");
                } catch {
                  setError(
                    "That file could not be read. Try pasting the listing instead.",
                  );
                }
              }}
            />
          </label>
          <button
            className="primary"
            disabled={!text.trim() || busy}
            onClick={() => void extract(text)}
          >
            {busy ? "Reading quotation…" : "Review extracted details"}
          </button>
        </Panel>
        <Panel>
          <SectionTitle
            title="You're the final check"
            description="A listed price may omit fees, ownership costs, or conditions."
          />
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          {review ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return;
                update({
                  ...plan,
                  goals: [
                    ...plan.goals,
                    {
                      id: crypto.randomUUID(),
                      name: name.trim(),
                      category: "Other",
                      target: price,
                      saved: 0,
                      months: 12,
                      priority: plan.goals.length + 1,
                      annualRate: 0,
                      extras: 0,
                    },
                  ],
                }, "Goal created from reviewed text capture");
                notify(
                  "Confirmed goal created. Edit its category, deadline and assumptions in My goals.",
                );
                navigate("goals");
              }}
            >
              <label className="field">
                <span>Confirm goal name</span>
                <input
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <NumberField
                label="Confirm target price (Rs)"
                min={1}
                value={price}
                onChange={setPrice}
              />
              <p className="muted" style={{ marginBottom: 20 }}>
                Starts with a 12-month horizon, no savings, and zero price
                change. Edit these assumptions after creation.
              </p>
              <button className="primary" disabled={plan.goals.length >= 30}>
                Confirm and create goal
              </button>
            </form>
          ) : (
            <div className="empty">
              <ScanLine size={30} />
              <p>Extracted details will appear here for your review.</p>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
