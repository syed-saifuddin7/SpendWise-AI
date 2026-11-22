"use client";

// This file replaces the root layout, so it must bring its own document and
// styles. Keep it dependency-light: even a broken stylesheet can't hide it.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f6f7f9",
          color: "#111827",
          fontFamily: "system-ui, sans-serif",
          padding: 24,
        }}
      >
        <div
          role="alert"
          style={{
            maxWidth: 420,
            padding: 32,
            borderRadius: 18,
            background: "#fff",
            border: "1px solid #e5e7eb",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>
            SpendWise needs a restart
          </h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "#6b7280" }}>
            Something broke before the app could render. Your data is safe.
          </p>
          <button
            onClick={retry}
            style={{
              marginTop: 20,
              padding: "10px 18px",
              border: 0,
              borderRadius: 10,
              background: "#16a34a",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ marginTop: 18, fontSize: 11, color: "#9ca3af" }}>
              Reference: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
